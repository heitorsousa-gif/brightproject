"use client";

import { useMemo, useState, useTransition } from "react";
import { ArrowDown, ArrowUp, Pencil, Plus, Sparkles, Trash2, X } from "lucide-react";
import { campo, classeBotao, cx } from "@/components/ui";
import {
  ATL_MYP,
  CONCEITOS_CHAVE_MYP,
  CONCEITOS_PYP,
  CONTEXTOS_GLOBAIS_MYP,
  PERFIL_APRENDIZ,
  TEMAS_PYP,
  sugerirConceitoMYP,
  sugerirContextoGlobal,
  sugerirTemaPYP,
} from "@/lib/scope/disciplinas";
import type { UnidadeScope } from "@/lib/types";
import { excluirUnidadeScope, lancarConteudosScope, moverUnidadeScope, novaUnidadeScope, salvarUnidadeScope } from "../acoes";
import { sugerirBNCC, type Candidato } from "./sugestoes";

interface Resumo {
  encontros: number;
  aulas: number;
  inicio: string | null;
  fim: string | null;
}

const dataCurta = (d: string | null) => (d ? `${d.slice(8)}/${d.slice(5, 7)}` : "");
const lista = (s: string) => s.split(/;\s*/).map((x) => x.trim()).filter(Boolean);

function Sugestao({ valores, aplicar }: { valores: string[]; aplicar: (v: string) => void }) {
  if (!valores.length) return null;
  return (
    <span className="mt-1 flex flex-wrap items-center gap-1 text-xs text-muted">
      <Sparkles className="size-3.5" aria-hidden /> Sugestão:
      {valores.map((v) => (
        <button key={v} type="button" onClick={() => aplicar(v)} className="rounded-full border border-line px-2 py-0.5 hover:bg-surface-2">
          {v}
        </button>
      ))}
    </span>
  );
}

export function EditorUnidade({
  planoId,
  programa,
  unidade,
  numero,
  total,
  eixos,
  criteriosNomes,
  candidatos,
  resumo,
  textoAulas,
  proximaVazia,
  podeEditar,
}: {
  planoId: string;
  programa: "PYP" | "MYP" | "DP";
  unidade: UnidadeScope;
  numero: number;
  total: number;
  eixos: string[];
  criteriosNomes: string[];
  candidatos: Candidato[];
  resumo?: Resumo;
  textoAulas: string; // conteúdos já escritos nas aulas desta unidade (base das sugestões)
  proximaVazia: string | null;
  podeEditar: boolean;
}) {
  const [editando, setEditando] = useState(false);
  const [confirmar, setConfirmar] = useState(false);
  const [pendente, iniciar] = useTransition();
  const [u, setU] = useState(unidade);
  const [conteudosTexto, setConteudosTexto] = useState(unidade.conteudos.join("\n"));
  const [aPartirDe, setAPartirDe] = useState(proximaVazia ?? "");
  const [aviso, setAviso] = useState("");
  const set = <K extends keyof UnidadeScope>(k: K, v: UnidadeScope[K]) => setU((x) => ({ ...x, [k]: v }));
  const alternar = (k: "criterios" | "atl" | "bncc" | "perfilAprendiz", v: string) =>
    setU((x) => ({ ...x, [k]: x[k].includes(v) ? x[k].filter((y) => y !== v) : [...x[k], v] }));

  const base = `${u.titulo} ${eixos[u.eixo - 1] ?? ""} ${u.enunciado} ${conteudosTexto} ${textoAulas}`;
  const sugBNCC = useMemo(() => sugerirBNCC(base, candidatos, u.bncc, 5), [base, candidatos, u.bncc]);
  const sugContexto = useMemo(() => (programa === "PYP" ? sugerirTemaPYP(base) : sugerirContextoGlobal(base)), [base, programa]);
  const sugConceito = useMemo(() => sugerirConceitoMYP(base), [base]);
  const texto = new Map(candidatos.map((c) => [c.c, c.t]));
  const rotulo = "mb-1 block text-sm font-medium";
  const chip = (on: boolean) => cx("cursor-pointer rounded-full border px-3 py-1 text-sm", on ? "border-accent bg-accent-soft" : "border-line");
  const codigo = "inline-flex items-center gap-1 rounded-md bg-ink px-2 py-0.5 font-mono text-xs font-semibold text-white dark:bg-accent dark:text-on-accent";

  if (!editando) {
    const linhasIB: [string, string][] =
      programa === "PYP"
        ? [["Transdisciplinary theme", u.contextoGlobal], ["Central idea", u.enunciado], ["Key concepts", u.conceitoChave], ["Learner profile", u.perfilAprendiz.join(", ")]]
        : programa === "DP"
          ? [["TOK", u.tok], ["CAS", u.cas]]
          : [["Key concept", u.conceitoChave], ["Global context", u.contextoGlobal], ["Statement of inquiry", u.enunciado], ["Critérios", u.criterios.map((c) => `${c} ${criteriosNomes["ABCD".indexOf(c)] ?? ""}`).join(" · ")]];
    const preenchidos = linhasIB.filter(([, v]) => v);
    return (
      <article className="rounded-2xl border border-line bg-surface p-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium uppercase tracking-wide text-muted">
              Unidade {numero}
              {u.eixo ? ` · Eixo ${u.eixo}` : ""}
            </p>
            <h3 className="text-lg font-semibold">{u.titulo}</h3>
            <p className="text-sm text-muted">
              {resumo?.encontros ? `${resumo.encontros} aulas preenchidas · ${dataCurta(resumo.inicio)} a ${dataCurta(resumo.fim)}` : "Nenhuma aula ligada ainda"}
            </p>
          </div>
          {podeEditar && (
            <div className="flex gap-1">
              <button onClick={() => setEditando(true)} className={classeBotao("secundario", "px-2.5")}>
                <Pencil className="size-4" aria-hidden /> Editar
              </button>
              <button disabled={numero === 1 || pendente} onClick={() => iniciar(() => moverUnidadeScope(planoId, u.id, -1))} className={classeBotao("fantasma", "px-2")} title="Subir">
                <ArrowUp className="size-4" aria-hidden />
                <span className="sr-only">Subir</span>
              </button>
              <button disabled={numero === total || pendente} onClick={() => iniciar(() => moverUnidadeScope(planoId, u.id, 1))} className={classeBotao("fantasma", "px-2")} title="Descer">
                <ArrowDown className="size-4" aria-hidden />
                <span className="sr-only">Descer</span>
              </button>
            </div>
          )}
        </div>
        {preenchidos.length > 0 ? (
          <dl className="mt-3 grid gap-x-4 gap-y-2 text-sm sm:grid-cols-2">
            {preenchidos.map(([k, v]) => (
              <div key={k} className={k === "Statement of inquiry" || k === "Central idea" ? "sm:col-span-2" : ""}>
                <dt className="text-xs text-muted">{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        ) : (
          <p className="mt-2 text-sm text-muted">Elementos do {programa} ainda não preenchidos.</p>
        )}
        {u.bncc.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {u.bncc.map((c) => (
              <span key={c} title={texto.get(c)} className={codigo}>
                {c}
              </span>
            ))}
          </div>
        )}
      </article>
    );
  }

  const salvar = () =>
    iniciar(async () => {
      await salvarUnidadeScope(planoId, { ...u, conteudos: conteudosTexto.split("\n") });
      setEditando(false);
    });

  return (
    <article className="rounded-2xl border border-accent bg-surface p-4">
      <div className="grid gap-3 sm:grid-cols-[1fr_160px]">
        <label className="block">
          <span className={rotulo}>Título da unidade</span>
          <input id={`u-${u.id}-titulo`} value={u.titulo} onChange={(e) => set("titulo", e.target.value)} className={campo} />
        </label>
        <label className="block">
          <span className={rotulo}>Eixo</span>
          <select id={`u-${u.id}-eixo`} value={u.eixo} onChange={(e) => set("eixo", Number(e.target.value))} className={campo}>
            <option value={0}>Sem eixo</option>
            {eixos.map((e, i) => e && <option key={i} value={i + 1}>{`Eixo ${i + 1}: ${e.slice(0, 30)}`}</option>)}
          </select>
        </label>
      </div>

      {programa === "MYP" && (
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className={rotulo}>Key concept</span>
            <select id={`u-${u.id}-kc`} value={u.conceitoChave} onChange={(e) => set("conceitoChave", e.target.value)} className={campo}>
              <option value="">Escolha</option>
              {CONCEITOS_CHAVE_MYP.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
            {!u.conceitoChave && <Sugestao valores={sugConceito} aplicar={(v) => set("conceitoChave", v)} />}
          </label>
          <label className="block">
            <span className={rotulo}>Global context</span>
            <select id={`u-${u.id}-gc`} value={u.contextoGlobal} onChange={(e) => set("contextoGlobal", e.target.value)} className={campo}>
              <option value="">Escolha</option>
              {CONTEXTOS_GLOBAIS_MYP.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
            {!u.contextoGlobal && <Sugestao valores={sugContexto} aplicar={(v) => set("contextoGlobal", v)} />}
          </label>
          <label className="block sm:col-span-2">
            <span className={rotulo}>Related concepts</span>
            <input id={`u-${u.id}-rc`} value={u.conceitosRelacionados} onChange={(e) => set("conceitosRelacionados", e.target.value)} className={campo} placeholder="Separe por ponto e vírgula" />
          </label>
          <label className="block sm:col-span-2">
            <span className={rotulo}>Statement of inquiry</span>
            <textarea id={`u-${u.id}-soi`} rows={2} value={u.enunciado} onChange={(e) => set("enunciado", e.target.value)} className={campo} />
          </label>
          <fieldset className="sm:col-span-2">
            <legend className={rotulo}>Critérios de avaliação</legend>
            <div className="flex flex-wrap gap-2">
              {criteriosNomes.map((nome, i) => {
                const letra = "ABCD"[i];
                return (
                  <button key={letra} type="button" onClick={() => alternar("criterios", letra)} className={chip(u.criterios.includes(letra))}>
                    <b>{letra}</b> {nome}
                  </button>
                );
              })}
            </div>
          </fieldset>
        </div>
      )}

      {programa === "PYP" && (
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="block sm:col-span-2">
            <span className={rotulo}>Transdisciplinary theme</span>
            <select id={`u-${u.id}-tema`} value={u.contextoGlobal} onChange={(e) => set("contextoGlobal", e.target.value)} className={campo}>
              <option value="">Escolha</option>
              {TEMAS_PYP.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
            {!u.contextoGlobal && <Sugestao valores={sugContexto} aplicar={(v) => set("contextoGlobal", v)} />}
          </label>
          <label className="block sm:col-span-2">
            <span className={rotulo}>Central idea</span>
            <textarea id={`u-${u.id}-ci`} rows={2} value={u.enunciado} onChange={(e) => set("enunciado", e.target.value)} className={campo} />
          </label>
          <fieldset className="sm:col-span-2">
            <legend className={rotulo}>Key concepts</legend>
            <div className="flex flex-wrap gap-2">
              {CONCEITOS_PYP.map((c) => {
                const on = lista(u.conceitoChave).includes(c);
                return (
                  <button key={c} type="button" onClick={() => set("conceitoChave", (on ? lista(u.conceitoChave).filter((x) => x !== c) : [...lista(u.conceitoChave), c]).join("; "))} className={chip(on)}>
                    {c}
                  </button>
                );
              })}
            </div>
          </fieldset>
          <label className="block sm:col-span-2">
            <span className={rotulo}>Lines of inquiry</span>
            <textarea id={`u-${u.id}-li`} rows={2} value={u.linhasInvestigacao} onChange={(e) => set("linhasInvestigacao", e.target.value)} className={campo} placeholder="Uma por linha" />
          </label>
          <fieldset className="sm:col-span-2">
            <legend className={rotulo}>Learner profile</legend>
            <div className="flex flex-wrap gap-2">
              {PERFIL_APRENDIZ.map((p) => (
                <button key={p} type="button" onClick={() => alternar("perfilAprendiz", p)} className={chip(u.perfilAprendiz.includes(p))}>
                  {p}
                </button>
              ))}
            </div>
          </fieldset>
        </div>
      )}

      {programa === "DP" && (
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className={rotulo}>Conexão com TOK</span>
            <input id={`u-${u.id}-tok`} value={u.tok} onChange={(e) => set("tok", e.target.value)} className={campo} />
          </label>
          <label className="block">
            <span className={rotulo}>Conexão com CAS</span>
            <input id={`u-${u.id}-cas`} value={u.cas} onChange={(e) => set("cas", e.target.value)} className={campo} />
          </label>
        </div>
      )}

      <fieldset className="mt-4">
        <legend className={rotulo}>ATL skills</legend>
        <div className="flex flex-wrap gap-2">
          {ATL_MYP.map((a) => (
            <button key={a} type="button" onClick={() => alternar("atl", a)} className={chip(u.atl.includes(a))}>
              {a}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset className="mt-4">
        <legend className={rotulo}>BNCC da unidade (aparece como atalho em cada aula)</legend>
        <div className="flex flex-wrap gap-1.5">
          {u.bncc.map((c) => (
            <button key={c} type="button" title={texto.get(c)} onClick={() => alternar("bncc", c)} className={codigo}>
              {c} <X className="size-3" aria-hidden />
              <span className="sr-only">remover</span>
            </button>
          ))}
          {!u.bncc.length && <span className="text-sm text-muted">Nenhuma.</span>}
        </div>
        {sugBNCC.length > 0 && (
          <ul className="mt-2 space-y-1">
            {sugBNCC.map((c) => (
              <li key={c.c}>
                <button type="button" onClick={() => alternar("bncc", c.c)} className="flex w-full items-start gap-2 rounded-lg px-2 py-1.5 text-left text-sm hover:bg-surface-2">
                  <Plus className="mt-0.5 size-4 shrink-0 text-accent-strong" aria-hidden />
                  <span>
                    <b className="font-mono text-xs">{c.c}</b> {c.t}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </fieldset>

      <details className="mt-4 rounded-xl bg-surface-2 p-3">
        <summary className="cursor-pointer text-sm font-medium">Opcional: lançar uma lista de conteúdos nas próximas aulas vazias</summary>
        <p className="mt-2 text-xs text-muted">
          Escreva um conteúdo por linha. O app coloca cada linha numa aula vazia, em ordem, a partir da data escolhida. Aulas já preenchidas não
          mudam.
        </p>
        <textarea id={`u-${u.id}-conteudos`} rows={5} value={conteudosTexto} onChange={(e) => setConteudosTexto(e.target.value)} className={cx(campo, "mt-2")} />
        <div className="mt-2 flex flex-wrap items-end gap-2">
          <label className="block">
            <span className="mb-1 block text-xs text-muted">A partir de</span>
            <input id={`u-${u.id}-apartir`} type="date" value={aPartirDe} onChange={(e) => setAPartirDe(e.target.value)} className={cx(campo, "w-auto")} />
          </label>
          <input id={`u-${u.id}-som`} value={u.somativa} onChange={(e) => set("somativa", e.target.value)} className={cx(campo, "w-auto flex-1")} placeholder="Somativa na última (opcional)" />
          <button
            type="button"
            disabled={pendente || !conteudosTexto.trim() || !aPartirDe}
            onClick={() =>
              iniciar(async () => {
                await salvarUnidadeScope(planoId, { ...u, conteudos: conteudosTexto.split("\n") });
                const n = await lancarConteudosScope(planoId, u.id, aPartirDe);
                setAviso(n ? `${n} aulas preenchidas. Confira na aba Aulas.` : "Não encontrei aulas vazias a partir dessa data.");
              })
            }
            className={classeBotao("secundario")}
          >
            Lançar nas aulas
          </button>
        </div>
        {aviso && <p className="mt-2 text-sm text-success">{aviso}</p>}
      </details>

      <div className="mt-5 flex flex-wrap items-center gap-2">
        <button onClick={salvar} disabled={pendente} className={classeBotao("primario")}>
          {pendente ? "Salvando..." : "Salvar unidade"}
        </button>
        <button onClick={() => (setU(unidade), setEditando(false))} className={classeBotao("fantasma")}>
          Cancelar
        </button>
        <span className="flex-1" />
        {confirmar ? (
          <>
            <span className="text-sm text-danger">Excluir? As aulas ficam, só perdem a unidade.</span>
            <button onClick={() => iniciar(() => excluirUnidadeScope(planoId, u.id))} className={classeBotao("secundario", "text-danger")}>
              Sim, excluir
            </button>
            <button onClick={() => setConfirmar(false)} className={classeBotao("fantasma")}>
              Não
            </button>
          </>
        ) : (
          <button onClick={() => setConfirmar(true)} className={classeBotao("fantasma", "text-danger")}>
            <Trash2 className="size-4" aria-hidden /> Excluir
          </button>
        )}
      </div>
    </article>
  );
}

/** Campo rápido para criar uma unidade pelo nome. */
export function NovaUnidade({ planoId, programa }: { planoId: string; programa: "PYP" | "MYP" | "DP" }) {
  const [titulo, setTitulo] = useState("");
  const [pendente, iniciar] = useTransition();
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (titulo.trim()) iniciar(async () => (await novaUnidadeScope(planoId, titulo), setTitulo("")));
      }}
      className="flex flex-wrap gap-2"
    >
      <input id="nova-unidade" value={titulo} onChange={(e) => setTitulo(e.target.value)} placeholder={`Nome da nova unidade ${programa}`} className={cx(campo, "w-auto flex-1")} />
      <button disabled={pendente || !titulo.trim()} className={classeBotao("secundario")}>
        <Plus className="size-4" aria-hidden /> Criar unidade
      </button>
    </form>
  );
}
