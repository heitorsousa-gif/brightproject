"use client";

import Link from "next/link";
import { useActionState, useState, useTransition } from "react";
import { CircleCheck, Download, FileUp, TriangleAlert } from "lucide-react";
import { campo, classeBotao, cx, Selo } from "@/components/ui";
import { analisarImportacao, confirmarImportacao, type ResultadoAnalise } from "./acoes";

const EXEMPLO = `Lançar notas do 1º trimestre - até 15/03 - Professores MYP
Entregar unit planner: versão final no Drive - 20/03 - Ana Ribeiro
Atualizar diário de classe (até 05/03)
Reunião de pais: preparar relatórios - 25/03 - Professores PYP`;

const dataCurta = (d: string | null) => (d ? d.split("-").reverse().join("/") : "sem prazo");

export function FormImportar({ grupos }: { grupos: string[] }) {
  const [texto, setTexto] = useState("");
  const [arquivo, setArquivo] = useState("");
  const [estado, analisar, analisando] = useActionState<ResultadoAnalise, FormData>(analisarImportacao, {});
  const [importando, iniciar] = useTransition();
  const [feito, setFeito] = useState<number | null>(null);
  const linhas = estado.linhas ?? [];
  const boas = linhas.filter((l) => !l.erros.length);
  const totalPessoas = boas.reduce((s, l) => s + l.emails.length, 0);

  if (feito !== null)
    return (
      <div className="rounded-2xl border border-success/40 bg-success-soft p-5">
        <p className="flex items-center gap-2 text-lg font-semibold text-success">
          <CircleCheck className="size-5" aria-hidden /> {feito} demandas criadas
        </p>
        <p className="mt-1 text-sm">
          Cada professor já vê a sua em Pendências. O aviso no celular sai agora, se estiver dentro do horário permitido, ou na abertura da
          próxima janela.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link href="/coordenacao" className={classeBotao("primario")}>
            Ver o painel de demandas
          </Link>
          <button onClick={() => (setFeito(null), setTexto(""), setArquivo(""))} className={classeBotao("secundario")}>
            Importar mais
          </button>
        </div>
      </div>
    );

  return (
    <div className="space-y-5">
      <form action={analisar} className="rounded-2xl border border-line bg-surface p-4 sm:p-5">
        <label className="block">
          <span className="mb-1 block text-sm font-medium">1. Cole as demandas aqui</span>
          <textarea
            id="importar-texto"
            name="texto"
            rows={8}
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            className={cx(campo, "font-mono text-xs sm:text-sm")}
            placeholder={"Copie de uma planilha (com ou sem cabeçalho) ou de um documento (uma demanda por linha) e cole.\nEx.: Lançar notas - até 15/03 - Professores MYP"}
          />
        </label>
        <div className="mt-2 flex flex-wrap items-center gap-3 text-sm">
          <button type="button" onClick={() => setTexto(EXEMPLO)} className="text-accent-strong underline">
            Colar um exemplo
          </button>
          <span className="text-muted">ou</span>
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 hover:bg-surface-2">
            <FileUp className="size-4" aria-hidden /> {arquivo || "Enviar arquivo (.xlsx, .csv, .docx)"}
            <input
              type="file"
              name="arquivo"
              accept=".xlsx,.csv,.tsv,.txt,.docx"
              className="sr-only"
              onChange={(e) => setArquivo(e.target.files?.[0]?.name ?? "")}
            />
          </label>
          <a href="/api/demandas/modelo" className="inline-flex items-center gap-1 text-muted underline hover:text-text">
            <Download className="size-3.5" aria-hidden /> Baixar planilha modelo
          </a>
        </div>

        <p className="mt-5 mb-1 text-sm font-medium">2. Para as linhas que não dizem para quem ou até quando</p>
        <div className="grid gap-2 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1 block text-xs text-muted">Para quem</span>
            <input id="importar-para" name="paraPadrao" list="importar-grupos" className={campo} placeholder="Ex.: Todos os professores" />
            <datalist id="importar-grupos">
              {grupos.map((g) => (
                <option key={g} value={g} />
              ))}
            </datalist>
          </label>
          <label className="block">
            <span className="mb-1 block text-xs text-muted">Prazo</span>
            <input id="importar-prazo" name="prazoPadrao" type="date" className={campo} />
          </label>
        </div>

        {estado.erro && <p className="mt-3 text-sm text-danger">{estado.erro}</p>}
        <button disabled={analisando} className={classeBotao("primario", "mt-4")}>
          {analisando ? "Lendo..." : "3. Ver como vai ficar"}
        </button>
      </form>

      {linhas.length > 0 && (
        <section className="rounded-2xl border border-line bg-surface p-4 sm:p-5">
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-lg font-semibold">Confira antes de importar</h2>
            <p className="text-sm text-muted">
              {boas.length} de {linhas.length} linhas prontas · {totalPessoas} demandas no total (uma por pessoa)
            </p>
          </div>
          <ul className="divide-y divide-line">
            {linhas.map((l) => (
              <li key={l.linha} className={cx("flex flex-wrap items-start gap-x-3 gap-y-1 py-3", l.erros.length > 0 && "opacity-70")}>
                <span className="w-8 shrink-0 text-xs text-muted tabular-nums">#{l.linha}</span>
                <div className="min-w-0 flex-1 basis-64">
                  <p className="font-medium">{l.titulo || <span className="text-danger">sem texto</span>}</p>
                  {l.descricao && <p className="text-sm text-muted">{l.descricao}</p>}
                  <p className="mt-0.5 text-xs text-muted">
                    Para: {l.emails.length ? l.emails.map((e) => estado.nomes?.[e]?.split(" ")[0] ?? e).join(", ") : l.para || "ninguém"} · Prazo:{" "}
                    {dataCurta(l.prazo)}
                  </p>
                  {[...l.erros, ...l.avisos].map((m) => (
                    <p key={m} className={cx("mt-0.5 flex items-center gap-1 text-xs", l.erros.includes(m) ? "text-danger" : "text-warning")}>
                      <TriangleAlert className="size-3.5 shrink-0" aria-hidden /> {m}
                    </p>
                  ))}
                </div>
                {l.erros.length ? <Selo tom="perigo">Não será importada</Selo> : <Selo tom="sucesso">{l.emails.length === 1 ? "1 pessoa" : `${l.emails.length} pessoas`}</Selo>}
              </li>
            ))}
          </ul>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button
              disabled={importando || !boas.length}
              onClick={() =>
                iniciar(async () => setFeito(await confirmarImportacao(boas.map((l) => ({ emails: l.emails, titulo: l.titulo, descricao: l.descricao, prazo: l.prazo })))))
              }
              className={classeBotao("primario")}
            >
              {importando ? "Importando..." : `Importar ${totalPessoas} demandas`}
            </button>
            <span className="text-xs text-muted">Linhas com problema ficam de fora. Corrija o texto e veja a prévia de novo, se quiser.</span>
          </div>
        </section>
      )}
    </div>
  );
}
