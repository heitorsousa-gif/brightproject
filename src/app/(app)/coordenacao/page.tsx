import type { Metadata } from "next";
import Link from "next/link";
import { Check, ExternalLink, FileUp, RotateCcw, Search } from "lucide-react";
import { BotaoAcao } from "@/components/botao-acao";
import { Cabecalho, Cartao, Selo, TituloCartao, Vazio, campo, campoAuto, classeBotao, cx } from "@/components/ui";
import { listarPendencias, listarPessoas } from "@/lib/data/repositorio";
import { situacaoPrazo, statusPendencia } from "@/lib/pendencias";
import { exigirGestao } from "@/lib/sessao";
import { formatarData, momentoLocal } from "@/lib/tempo";
import { alternarConcluida } from "../acoes";
import { FormNovaPendencia } from "./form-nova";

export const metadata: Metadata = { title: "Coordenação" };

type Filtro = { status?: string; pessoa?: string; q?: string; nova?: string };

export default async function Coordenacao({ searchParams }: { searchParams: Promise<Filtro> }) {
  await exigirGestao();
  const f = await searchParams;
  const status = f.status ?? "pendentes";
  const hoje = momentoLocal().data;
  const [pessoas, pendencias] = await Promise.all([listarPessoas(), listarPendencias()]);
  const nome = new Map(pessoas.map((p) => [p.email, p.nome]));

  const abertas = pendencias.filter((p) => statusPendencia(p) === "aberta");
  const atrasadas = abertas.filter((p) => p.prazo && p.prazo < hoje);
  const aguardando = pendencias.filter((p) => statusPendencia(p) === "entregue");
  const concluidas = pendencias.filter((p) => p.concluida);

  const termo = (f.q ?? "").toLowerCase().trim();
  const lista = pendencias
    .filter((p) => {
      const s = statusPendencia(p);
      if (status === "pendentes" && s === "concluida") return false;
      if (status === "atrasadas" && !(s === "aberta" && p.prazo && p.prazo < hoje)) return false;
      if (status === "aguardando" && s !== "entregue") return false;
      if (status === "concluidas" && s !== "concluida") return false;
      if (f.pessoa && p.email !== f.pessoa) return false;
      if (termo && !`${p.titulo} ${nome.get(p.email) ?? p.email}`.toLowerCase().includes(termo)) return false;
      return true;
    })
    .sort((a, b) => {
      const peso = (p: typeof a) => ({ entregue: 0, aberta: 1, concluida: 2 })[statusPendencia(p)];
      return peso(a) - peso(b) || (a.prazo ?? "9999").localeCompare(b.prazo ?? "9999");
    });

  const professores = pessoas.filter((p) => p.perfil === "professor");
  const porPessoa = professores
    .map((p) => ({
      ...p,
      abertas: abertas.filter((x) => x.email === p.email).length,
      atrasadas: atrasadas.filter((x) => x.email === p.email).length,
    }))
    .sort((a, b) => b.atrasadas - a.atrasadas || b.abertas - a.abertas);

  const segmentos = [...new Set(professores.map((p) => p.segmento).filter(Boolean))].sort();
  const grupos = [...new Set(pessoas.flatMap((p) => p.grupos))].filter((g) => !segmentos.includes(g)).sort();
  const planilha = process.env.GOOGLE_SHEETS_ID;

  const numeros = [
    { rotulo: "Abertas", valor: abertas.length, status: "pendentes", tom: "" },
    { rotulo: "Atrasadas", valor: atrasadas.length, status: "atrasadas", tom: "text-danger" },
    { rotulo: "Aguardando confirmação", valor: aguardando.length, status: "aguardando", tom: "text-info" },
    { rotulo: "Concluídas", valor: concluidas.length, status: "concluidas", tom: "text-success" },
  ];

  return (
    <>
      <Cabecalho
        titulo="Demandas"
        subtitulo="Lance demandas e confirme as entregas. Tudo fica salvo na planilha, que também pode ser editada direto."
        acao={
          <div className="flex flex-wrap gap-2">
            <Link href="/coordenacao/importar" className={classeBotao("secundario")}>
              <FileUp className="size-4" aria-hidden /> Importar
            </Link>
            {planilha && (
            <a
              href={`https://docs.google.com/spreadsheets/d/${planilha}/edit`}
              target="_blank"
              rel="noreferrer"
              className={classeBotao("secundario")}
            >
              Abrir planilha <ExternalLink className="size-4" aria-hidden />
            </a>
            )}
          </div>
        }
      />

      <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {numeros.map((n) => (
          <Link
            key={n.status}
            href={`/coordenacao?status=${n.status}`}
            className={cx(
              "rounded-2xl border bg-surface px-4 py-3 transition hover:border-accent",
              status === n.status ? "border-accent" : "border-line",
            )}
          >
            <p className={cx("text-2xl font-semibold tabular-nums", n.tom)}>{n.valor}</p>
            <p className="text-xs text-muted">{n.rotulo}</p>
          </Link>
        ))}
      </div>

      <div className="mb-6">
        <FormNovaPendencia
          abertoInicial={f.nova === "1"}
          pessoas={pessoas.map((p) => ({ email: p.email, nome: p.nome, perfil: p.perfil, segmento: p.segmento }))}
          segmentos={segmentos}
          grupos={grupos}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_260px]">
        <Cartao className="min-w-0">
          <form className="mb-4 flex flex-wrap gap-2">
            <input type="hidden" name="status" value={status} />
            <div className="relative min-w-40 flex-1">
              <Search className="pointer-events-none absolute top-2.5 left-3 size-4 text-muted" aria-hidden />
              <input name="q" defaultValue={f.q} placeholder="Buscar" className={cx(campo, "pl-9")} />
            </div>
            <select name="pessoa" defaultValue={f.pessoa ?? ""} className={campoAuto}>
              <option value="">Todas as pessoas</option>
              {pessoas.map((p) => (
                <option key={p.email} value={p.email}>
                  {p.nome}
                </option>
              ))}
            </select>
            <button className={classeBotao("secundario")}>Filtrar</button>
          </form>

          {lista.length === 0 ? (
            <Vazio titulo="Nenhuma pendência com esses filtros" />
          ) : (
            <ul className="divide-y divide-line">
              {lista.map((p) => {
                const s = statusPendencia(p);
                const prazo = situacaoPrazo(p.prazo, hoje);
                return (
                  <li key={p.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-3">
                    <div className="min-w-0 flex-1 basis-60">
                      <p className="truncate font-medium">{p.titulo}</p>
                      <p className="truncate text-xs text-muted">
                        {nome.get(p.email) ?? p.email}
                        {p.prazo && <> · prazo {formatarData(p.prazo)}</>}
                      </p>
                    </div>
                    {s === "aberta" && <Selo tom={prazo.tom}>{prazo.rotulo}</Selo>}
                    {s === "entregue" && <Selo tom="info">Professor marcou entregue</Selo>}
                    {s === "concluida" && <Selo tom="sucesso">Concluída</Selo>}
                    {s === "concluida" ? (
                      <BotaoAcao
                        acao={alternarConcluida.bind(null, p.id, false)}
                        className={classeBotao("fantasma", "px-2.5")}
                        titulo="Reabrir"
                      >
                        <RotateCcw className="size-4" aria-hidden />
                        <span className="sr-only">Reabrir</span>
                      </BotaoAcao>
                    ) : (
                      <BotaoAcao
                        acao={alternarConcluida.bind(null, p.id, true)}
                        className={classeBotao(s === "entregue" ? "primario" : "secundario", "px-2.5")}
                        titulo="Confirmar conclusão"
                      >
                        <Check className="size-4" aria-hidden />
                        <span className="sm:hidden lg:inline">Concluir</span>
                      </BotaoAcao>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </Cartao>

        <Cartao>
          <TituloCartao>Por professor</TituloCartao>
          <ul className="space-y-1">
            {porPessoa.map((p) => (
              <li key={p.email}>
                <Link
                  href={`/coordenacao?status=pendentes&pessoa=${encodeURIComponent(p.email)}`}
                  className="flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-surface-2"
                >
                  <span className="truncate">{p.nome}</span>
                  <span className="flex shrink-0 gap-1">
                    {p.atrasadas > 0 && <Selo tom="perigo">{p.atrasadas}</Selo>}
                    <Selo>{p.abertas}</Selo>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-muted">Vermelho: atrasadas. Cinza: abertas.</p>
        </Cartao>
      </div>
    </>
  );
}
