"use client";

import { useMemo, useState, useTransition } from "react";
import { ArrowDown, ArrowUp, Pencil, Plus, Trash2, X } from "lucide-react";
import { campo, classeBotao, cx, Selo } from "@/components/ui";
import { ATL_MYP, CONCEITOS_CHAVE_MYP, CONTEXTOS_GLOBAIS_MYP } from "@/lib/scope/disciplinas";
import type { UnidadeScope } from "@/lib/types";
import { excluirUnidadeScope, moverUnidadeScope, salvarUnidadeScope } from "../acoes";

export interface Candidato {
  c: string;
  t: string;
  ut?: string;
}

interface Resumo {
  alocadas: number;
  encontros: number;
  inicio: string | null;
  fim: string | null;
  conteudosSemData: number;
  encontrosSemConteudo: number;
  planejadas: number;
}

const PARADAS = new Set("para pelo pela como com sem sobre entre uma umas uns dos das nos nas que ser mais the and with from into this that aula aulas unidade".split(" "));
const raiz = (p: string) => p.slice(0, 6);
const palavras = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().split(/[^a-z0-9]+/).filter((p) => p.length > 3 && !PARADAS.has(p)).map(raiz);

/** Sugere habilidades pela semelhança de palavras entre a unidade e o texto da habilidade. */
function sugerir(texto: string, candidatos: Candidato[], ja: string[], n = 6) {
  const alvo = new Set(palavras(texto));
  if (!alvo.size) return [];
  return candidatos
    .filter((c) => !ja.includes(c.c))
    .map((c) => ({ c, pontos: palavras(`${c.t} ${c.ut ?? ""}`).filter((p) => alvo.has(p)).length }))
    .filter((x) => x.pontos > 0)
    .sort((a, b) => b.pontos - a.pontos)
    .slice(0, n)
    .map((x) => x.c);
}

const dataCurta = (d: string | null) => (d ? d.slice(8) + "/" + d.slice(5, 7) : "");

export function EditorUnidade({
  planoId,
  unidade,
  numero,
  total,
  eixos,
  criteriosNomes,
  candidatos,
  resumo,
  podeEditar,
}: {
  planoId: string;
  unidade: UnidadeScope;
  numero: number;
  total: number;
  eixos: string[];
  criteriosNomes: string[];
  candidatos: Candidato[];
  resumo?: Resumo;
  podeEditar: boolean;
}) {
  const [editando, setEditando] = useState(false);
  const [confirmarExclusao, setConfirmarExclusao] = useState(false);
  const [pendente, iniciar] = useTransition();
  const [u, setU] = useState(unidade);
  const [conteudosTexto, setConteudosTexto] = useState(unidade.conteudos.join("\n"));
  const [busca, setBusca] = useState("");
  const textoUnidade = `${u.titulo} ${eixos[u.eixo - 1] ?? ""} ${conteudosTexto} ${u.enunciado}`;
  const sugestoes = useMemo(() => sugerir(textoUnidade, candidatos, u.bncc), [textoUnidade, candidatos, u.bncc]);
  const encontrados = useMemo(() => {
    const t = busca.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
    if (!t) return [];
    return candidatos
      .filter((c) => !u.bncc.includes(c.c) && `${c.c} ${c.t}`.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().includes(t))
      .slice(0, 8);
  }, [busca, candidatos, u.bncc]);
  const textoBNCC = new Map(candidatos.map((c) => [c.c, c.t]));
  const set = <K extends keyof UnidadeScope>(k: K, v: UnidadeScope[K]) => setU((x) => ({ ...x, [k]: v }));
  const alternar = (k: "criterios" | "atl" | "bncc", v: string) =>
    setU((x) => ({ ...x, [k]: x[k].includes(v) ? x[k].filter((y) => y !== v) : [...x[k], v] }));

  const avisos = resumo
    ? [
        resumo.planejadas > resumo.alocadas && `Faltam ${resumo.planejadas - resumo.alocadas} aulas no calendário`,
        resumo.conteudosSemData > 0 && `${resumo.conteudosSemData} conteúdos ficaram sem data`,
        resumo.encontrosSemConteudo > 0 && `${resumo.encontrosSemConteudo} encontros sem conteúdo`,
      ].filter(Boolean)
    : [];

  if (!editando) {
    return (
      <article className="rounded-2xl border border-line bg-surface p-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium uppercase tracking-wide text-muted">
              Unidade {numero}
              {u.eixo ? ` · Eixo ${u.eixo}` : ""}
            </p>
            <h3 className="text-lg font-semibold">{u.titulo}</h3>
            {resumo && (
              <p className="text-sm text-muted">
                {resumo.alocadas} aulas em {resumo.encontros} encontros
                {resumo.inicio && ` · ${dataCurta(resumo.inicio)} a ${dataCurta(resumo.fim)}`}
                {!unidade.aulas && " · divisão automática"}
              </p>
            )}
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
        {avisos.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {avisos.map((a) => (
              <Selo key={String(a)} tom="alerta">
                {a}
              </Selo>
            ))}
          </div>
        )}
        <dl className="mt-3 grid gap-x-4 gap-y-2 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-xs text-muted">Key concept</dt>
            <dd>{u.conceitoChave || <span className="text-muted">a definir</span>}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted">Global context</dt>
            <dd>{u.contextoGlobal || <span className="text-muted">a definir</span>}</dd>
          </div>
          {u.enunciado && (
            <div className="sm:col-span-2">
              <dt className="text-xs text-muted">Statement of inquiry</dt>
              <dd className="italic">{u.enunciado}</dd>
            </div>
          )}
          <div>
            <dt className="text-xs text-muted">Critérios</dt>
            <dd>{u.criterios.length ? u.criterios.map((c) => `${c} ${criteriosNomes["ABCD".indexOf(c)] ?? ""}`).join(" · ") : <span className="text-muted">a definir</span>}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted">ATL</dt>
            <dd>{u.atl.join(", ") || <span className="text-muted">a definir</span>}</dd>
          </div>
        </dl>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {u.bncc.length ? (
            u.bncc.map((c) => (
              <span key={c} title={textoBNCC.get(c)} className="rounded-md bg-ink px-2 py-0.5 font-mono text-xs font-semibold text-white dark:bg-accent dark:text-on-accent">
                {c}
              </span>
            ))
          ) : (
            <span className="text-sm text-muted">Nenhuma habilidade da BNCC ligada ainda.</span>
          )}
        </div>
        {u.conteudos.length > 0 && (
          <details className="mt-3">
            <summary className="cursor-pointer text-sm text-muted">{u.conteudos.length} conteúdos em sequência</summary>
            <ol className="mt-2 list-decimal space-y-0.5 pl-5 text-sm">
              {u.conteudos.map((c, i) => (
                <li key={i}>{c}</li>
              ))}
            </ol>
          </details>
        )}
        {u.somativa && <p className="mt-2 text-sm"><span className="text-muted">Somativa:</span> {u.somativa}</p>}
      </article>
    );
  }

  const salvar = () =>
    iniciar(async () => {
      await salvarUnidadeScope(planoId, { ...u, conteudos: conteudosTexto.split("\n") });
      setEditando(false);
    });

  const rotulo = "mb-1 block text-sm font-medium";
  const chip = (ativo: boolean) => cx("cursor-pointer rounded-full border px-3 py-1 text-sm", ativo ? "border-accent bg-accent-soft" : "border-line");

  return (
    <article className="rounded-2xl border border-accent bg-surface p-4">
      <div className="grid gap-3 sm:grid-cols-[1fr_140px_120px]">
        <label className="block">
          <span className={rotulo}>Título da unidade MYP</span>
          <input id={`u-${u.id}-titulo`} value={u.titulo} onChange={(e) => set("titulo", e.target.value)} className={campo} />
        </label>
        <label className="block">
          <span className={rotulo}>Eixo</span>
          <select id={`u-${u.id}-eixo`} value={u.eixo} onChange={(e) => set("eixo", Number(e.target.value))} className={campo}>
            <option value={0}>Sem eixo</option>
            {eixos.map((e, i) => e && <option key={i} value={i + 1}>{`Eixo ${i + 1}`}</option>)}
          </select>
        </label>
        <label className="block">
          <span className={rotulo}>Aulas</span>
          <input id={`u-${u.id}-aulas`} type="number" min={0} value={u.aulas || ""} placeholder="auto" onChange={(e) => set("aulas", Number(e.target.value))} className={campo} />
        </label>
      </div>
      <p className="mt-1 text-xs text-muted">Deixe as aulas em branco para o app dividir o restante do ano entre as unidades sem número.</p>

      <label className="mt-4 block">
        <span className={rotulo}>Conteúdos, um por linha, na ordem das aulas</span>
        <textarea
          id={`u-${u.id}-conteudos`}
          rows={7}
          value={conteudosTexto}
          onChange={(e) => setConteudosTexto(e.target.value)}
          className={campo}
          placeholder={"O que é identidade digital\nPegada digital\nPrivacidade das fotos"}
        />
        <span className="mt-1 block text-xs text-muted">
          {conteudosTexto.split("\n").filter((s) => s.trim()).length} conteúdos
          {resumo ? ` para ${resumo.encontros} encontros` : ""}. Cada linha vira um dia do cronograma.
        </span>
      </label>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className="block">
          <span className={rotulo}>Key concept</span>
          <select id={`u-${u.id}-kc`} value={u.conceitoChave} onChange={(e) => set("conceitoChave", e.target.value)} className={campo}>
            <option value="">Escolha</option>
            {CONCEITOS_CHAVE_MYP.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className={rotulo}>Global context</span>
          <select id={`u-${u.id}-gc`} value={u.contextoGlobal} onChange={(e) => set("contextoGlobal", e.target.value)} className={campo}>
            <option value="">Escolha</option>
            {CONTEXTOS_GLOBAIS_MYP.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className={rotulo}>Related concepts</span>
          <input id={`u-${u.id}-rc`} value={u.conceitosRelacionados} onChange={(e) => set("conceitosRelacionados", e.target.value)} className={campo} placeholder="Separe por ponto e vírgula" />
        </label>
        <label className="block">
          <span className={rotulo}>Avaliação somativa</span>
          <input id={`u-${u.id}-som`} value={u.somativa} onChange={(e) => set("somativa", e.target.value)} className={campo} placeholder="Vai no último encontro da unidade" />
        </label>
      </div>
      <label className="mt-3 block">
        <span className={rotulo}>Statement of inquiry</span>
        <textarea id={`u-${u.id}-soi`} rows={2} value={u.enunciado} onChange={(e) => set("enunciado", e.target.value)} className={campo} />
      </label>

      <fieldset className="mt-4">
        <legend className={rotulo}>Critérios de avaliação</legend>
        <div className="flex flex-wrap gap-2">
          {criteriosNomes.map((nome, i) => {
            const letra = "ABCD"[i];
            return (
              <label key={letra} className={chip(u.criterios.includes(letra))}>
                <input type="checkbox" className="sr-only" checked={u.criterios.includes(letra)} onChange={() => alternar("criterios", letra)} />
                <b>{letra}</b> {nome}
              </label>
            );
          })}
        </div>
      </fieldset>
      <fieldset className="mt-3">
        <legend className={rotulo}>ATL skills</legend>
        <div className="flex flex-wrap gap-2">
          {ATL_MYP.map((a) => (
            <label key={a} className={chip(u.atl.includes(a))}>
              <input type="checkbox" className="sr-only" checked={u.atl.includes(a)} onChange={() => alternar("atl", a)} />
              {a}
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="mt-4">
        <legend className={rotulo}>BNCC</legend>
        <div className="flex flex-wrap gap-1.5">
          {u.bncc.map((c) => (
            <button key={c} type="button" onClick={() => alternar("bncc", c)} title={textoBNCC.get(c)} className="inline-flex items-center gap-1 rounded-md bg-ink px-2 py-0.5 font-mono text-xs font-semibold text-white dark:bg-accent dark:text-on-accent">
              {c} <X className="size-3" aria-hidden />
              <span className="sr-only">remover</span>
            </button>
          ))}
          {!u.bncc.length && <span className="text-sm text-muted">Nenhuma ainda. Use as sugestões abaixo.</span>}
        </div>
        {sugestoes.length > 0 && (
          <div className="mt-3">
            <p className="mb-1 text-xs font-medium uppercase tracking-wide text-muted">Sugestões pelo tema da unidade</p>
            <ul className="space-y-1">
              {sugestoes.map((c) => (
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
          </div>
        )}
        <input id={`u-${u.id}-busca`} value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar outra habilidade por código ou palavra" className={cx(campo, "mt-2")} />
        {encontrados.length > 0 && (
          <ul className="mt-1 space-y-1">
            {encontrados.map((c) => (
              <li key={c.c}>
                <button type="button" onClick={() => (alternar("bncc", c.c), setBusca(""))} className="flex w-full items-start gap-2 rounded-lg px-2 py-1.5 text-left text-sm hover:bg-surface-2">
                  <Plus className="mt-0.5 size-4 shrink-0" aria-hidden />
                  <span>
                    <b className="font-mono text-xs">{c.c}</b> {c.t}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </fieldset>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className="block">
          <span className={rotulo}>Recursos</span>
          <input id={`u-${u.id}-rec`} value={u.recursos} onChange={(e) => set("recursos", e.target.value)} className={campo} placeholder="Repete em todas as aulas da unidade" />
        </label>
        <label className="block">
          <span className={rotulo}>Proposta interdisciplinar</span>
          <input id={`u-${u.id}-int`} value={u.interdisciplinar} onChange={(e) => set("interdisciplinar", e.target.value)} className={campo} />
        </label>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-2">
        <button onClick={salvar} disabled={pendente} className={classeBotao("primario")}>
          {pendente ? "Salvando..." : "Salvar unidade"}
        </button>
        <button onClick={() => (setU(unidade), setConteudosTexto(unidade.conteudos.join("\n")), setEditando(false))} className={classeBotao("fantasma")}>
          Cancelar
        </button>
        <span className="flex-1" />
        {confirmarExclusao ? (
          <>
            <span className="text-sm text-danger">Excluir esta unidade?</span>
            <button onClick={() => iniciar(() => excluirUnidadeScope(planoId, u.id))} className={classeBotao("secundario", "text-danger")}>
              Sim, excluir
            </button>
            <button onClick={() => setConfirmarExclusao(false)} className={classeBotao("fantasma")}>
              Não
            </button>
          </>
        ) : (
          <button onClick={() => setConfirmarExclusao(true)} className={classeBotao("fantasma", "text-danger")}>
            <Trash2 className="size-4" aria-hidden /> Excluir
          </button>
        )}
      </div>
    </article>
  );
}
