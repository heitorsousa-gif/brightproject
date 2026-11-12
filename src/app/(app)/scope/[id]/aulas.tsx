"use client";

import { useMemo, useState, useTransition } from "react";
import { CalendarX, Pencil, Plus, Sparkles, X } from "lucide-react";
import { campo, classeBotao, cx } from "@/components/ui";
import { ATL_MYP, sugerirATL } from "@/lib/scope/disciplinas";
import type { AulaScope, TipoAvaliacao } from "@/lib/types";
import { limparAulaScope, salvarAulaScopeAcao } from "../acoes";
import { sugerirBNCC, type Candidato } from "./sugestoes";

export interface LinhaTela {
  data: string;
  diaSemana: string;
  aulasGrade: number;
  aulas: number;
  evento: string;
  registro: AulaScope | null;
  numeroNaUnidade: number;
  totalNaUnidade: number;
}

export interface UnidadeResumo {
  id: string;
  titulo: string;
  bncc: string[];
}

interface Props {
  planoId: string;
  linhas: LinhaTela[];
  perdidos: { data: string; evento: string }[];
  unidades: UnidadeResumo[];
  candidatos: Candidato[];
  criteriosNomes: string[];
  programa: "PYP" | "MYP" | "DP";
  podeEditar: boolean;
}

const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const dataCurta = (d: string) => `${d.slice(8)}/${d.slice(5, 7)}`;
const nomeUnidade = (p: Props["programa"]) => (p === "PYP" ? "Unidade PYP" : p === "DP" ? "Unidade DP" : "Unidade MYP");

/** Lista de aulas do ano. Cada aula abre um formulário com os mesmos campos da planilha do colégio. */
export function ListaAulas(props: Props) {
  const { linhas, perdidos, podeEditar } = props;
  const [aberta, setAberta] = useState<string | null>(null);
  const [filtro, setFiltro] = useState<"todas" | "vazias" | "preenchidas">("todas");
  // última aula salva nesta tela: serve de "aula anterior" antes de a página recarregar os dados
  const [ultima, setUltima] = useState<AulaScope | null>(null);
  const itens = [
    ...linhas.filter((l) => filtro === "todas" || (filtro === "vazias" ? !l.registro : !!l.registro)).map((l) => ({ tipo: "aula" as const, data: l.data, l })),
    ...(filtro === "todas" ? perdidos.map((p) => ({ tipo: "perdido" as const, data: p.data, p })) : []),
  ].sort((a, b) => a.data.localeCompare(b.data));
  const meses = [...new Set(itens.map((i) => i.data.slice(0, 7)))];
  const proximaVazia = (depoisDe: string) => linhas.find((l) => l.data > depoisDe && !l.registro)?.data ?? null;

  return (
    <div>
      <div className="mb-4 flex flex-wrap gap-1">
        {(["todas", "vazias", "preenchidas"] as const).map((f) => (
          <button
            key={f}
            onClick={() => setFiltro(f)}
            className={cx("rounded-full px-3 py-1 text-sm font-medium", filtro === f ? "bg-ink text-white dark:bg-accent dark:text-on-accent" : "border border-line bg-surface text-muted")}
          >
            {f === "todas" ? "Todas" : f === "vazias" ? "A preencher" : "Preenchidas"}
          </button>
        ))}
      </div>
      {meses.length === 0 && <p className="text-sm text-muted">Nenhuma aula neste filtro.</p>}
      {meses.map((m) => (
        <section key={m} id={`mes-${m}`} className="mb-6 scroll-mt-20">
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-muted">
            {MESES[Number(m.slice(5)) - 1]} {m.slice(0, 4)}
          </h2>
          <ul className="space-y-1.5">
            {itens
              .filter((i) => i.data.startsWith(m))
              .map((i) =>
                i.tipo === "perdido" ? (
                  <li key={i.data} className="flex items-center gap-3 rounded-xl bg-surface-2 px-3 py-2 text-sm text-muted">
                    <span className="w-14 shrink-0 font-semibold tabular-nums">{dataCurta(i.data)}</span>
                    <CalendarX className="size-4" aria-hidden /> Sem aula: {i.p.evento}
                  </li>
                ) : aberta === i.data && podeEditar ? (
                  <EditorAula
                    key={i.data}
                    {...props}
                    linha={i.l}
                    anterior={
                      ultima && ultima.data < i.data && !linhas.some((l) => l.data > ultima.data && l.data < i.data && l.registro)
                        ? ultima
                        : ([...linhas].reverse().find((l) => l.data < i.data && l.registro)?.registro ?? null)
                    }
                    aoFechar={() => setAberta(null)}
                    aoSalvar={(salva, proxima) => {
                      setUltima(salva);
                      setAberta(proxima ? proximaVazia(i.data) : null);
                    }}
                  />
                ) : (
                  <ItemAula key={i.data} l={i.l} unidades={props.unidades} programa={props.programa} podeEditar={podeEditar} aoAbrir={() => setAberta(i.data)} />
                ),
              )}
          </ul>
        </section>
      ))}
    </div>
  );
}

function ItemAula({ l, unidades, programa, podeEditar, aoAbrir }: { l: LinhaTela; unidades: UnidadeResumo[]; programa: Props["programa"]; podeEditar: boolean; aoAbrir: () => void }) {
  const r = l.registro;
  const u = r && unidades.find((x) => x.id === r.unidadeId);
  return (
    <li className={cx("rounded-xl border bg-surface px-3 py-2.5", r ? "border-line" : "border-dashed border-line")}>
      <div className="flex items-start gap-3">
        <div className="w-14 shrink-0">
          <p className="font-semibold tabular-nums">{dataCurta(l.data)}</p>
          <p className="text-xs text-muted">
            {l.diaSemana} · {l.aulas} {l.aulas === 1 ? "aula" : "aulas"}
          </p>
        </div>
        <div className="min-w-0 flex-1">
          {(u || l.evento) && (
            <p className="text-xs text-muted">
              {u && `${nomeUnidade(programa)}: ${u.titulo} · ${l.numeroNaUnidade}/${l.totalNaUnidade}`}
              {l.evento && <span className="ml-1.5 rounded bg-violet-soft px-1.5 py-0.5 text-violet">{l.evento}</span>}
            </p>
          )}
          {r ? (
            <>
              <p className={cx("text-sm", !r.conteudo && "text-muted italic")}>{r.conteudo || "Sem conteúdo"}</p>
              {(r.tipoAvaliacao || r.avaliacao) && (
                <p className="mt-0.5 text-sm font-medium text-accent-strong">
                  {r.tipoAvaliacao ? `${r.tipoAvaliacao}: ` : ""}
                  {r.avaliacao}
                  {r.criterios.length > 0 && ` (critérios ${r.criterios.join(", ")})`}
                </p>
              )}
              {r.bncc.length > 0 && <p className="mt-0.5 font-mono text-xs text-muted">{r.bncc.join(" · ")}</p>}
            </>
          ) : (
            <p className="text-sm text-muted">Aula a preencher</p>
          )}
        </div>
        {podeEditar && (
          <button onClick={aoAbrir} className={classeBotao(r ? "fantasma" : "secundario", "shrink-0 px-2.5")}>
            {r ? <Pencil className="size-4" aria-hidden /> : <Plus className="size-4" aria-hidden />}
            <span className={r ? "sr-only" : ""}>{r ? "Editar" : "Preencher"}</span>
          </button>
        )}
      </div>
    </li>
  );
}

function EditorAula({
  planoId,
  linha,
  anterior,
  unidades,
  candidatos,
  criteriosNomes,
  programa,
  aoFechar,
  aoSalvar,
}: Props & { linha: LinhaTela; anterior: AulaScope | null; aoFechar: () => void; aoSalvar: (salva: AulaScope, proxima: boolean) => void }) {
  const r = linha.registro;
  const [pendente, iniciar] = useTransition();
  const [erro, setErro] = useState("");
  // Aula vazia: só a unidade é sugerida (a mesma da aula anterior). O resto começa em branco.
  const [unidadeId, setUnidadeId] = useState(r?.unidadeId ?? anterior?.unidadeId ?? "");
  const [novaUnidade, setNovaUnidade] = useState("");
  const [aulas, setAulas] = useState(String(r?.aulas ?? linha.aulasGrade));
  const [conteudo, setConteudo] = useState(r?.conteudo ?? "");
  const [tipo, setTipo] = useState<TipoAvaliacao>(r?.tipoAvaliacao ?? "");
  const [avaliacao, setAvaliacao] = useState(r?.avaliacao ?? "");
  const [recursos, setRecursos] = useState(r?.recursos ?? "");
  const [inter, setInter] = useState(r?.interdisciplinar ?? "");
  const [bncc, setBncc] = useState<string[]>(r?.bncc ?? []);
  const [criterios, setCriterios] = useState<string[]>(r?.criterios ?? []);
  const [atl, setAtl] = useState<string[]>(r?.atl ?? []);
  const [busca, setBusca] = useState("");

  const unidade = unidades.find((u) => u.id === unidadeId);
  const textoAula = `${conteudo} ${avaliacao} ${unidade?.titulo ?? novaUnidade}`;
  const sugestoes = useMemo(() => sugerirBNCC(textoAula, candidatos, bncc, 5), [textoAula, candidatos, bncc]);
  const daUnidade = (unidade?.bncc ?? []).filter((c) => !bncc.includes(c));
  const atlSugeridas = useMemo(() => sugerirATL(textoAula), [textoAula]);
  const encontrados = useMemo(() => {
    const t = busca.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
    if (!t) return [];
    return candidatos.filter((c) => !bncc.includes(c.c) && `${c.c} ${c.t}`.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().includes(t)).slice(0, 6);
  }, [busca, candidatos, bncc]);
  const texto = new Map(candidatos.map((c) => [c.c, c.t]));
  const alternar = (lista: string[], set: (v: string[]) => void, v: string) => set(lista.includes(v) ? lista.filter((x) => x !== v) : [...lista, v]);

  const salvar = (proxima: boolean) =>
    iniciar(async () => {
      setErro("");
      if (unidadeId === "__nova" && !novaUnidade.trim()) return setErro("Escreva o nome da nova unidade.");
      try {
        const dados = {
          data: linha.data,
          unidadeId: unidadeId === "__nova" ? `nova:${novaUnidade}` : unidadeId,
          aulas: Number(aulas) || null,
          conteudo,
          tipoAvaliacao: tipo,
          avaliacao,
          recursos,
          interdisciplinar: inter,
          bncc,
          criterios,
          atl,
        };
        const idUnidade = await salvarAulaScopeAcao(planoId, dados);
        aoSalvar({ ...dados, planoId, unidadeId: idUnidade }, proxima);
      } catch (e) {
        setErro((e as Error).message || "Não foi possível salvar.");
      }
    });

  const rotulo = "mb-1 block text-sm font-medium";
  const chip = (on: boolean) => cx("cursor-pointer rounded-full border px-3 py-1 text-sm", on ? "border-accent bg-accent-soft" : "border-line");
  const codigo = "inline-flex items-center gap-1 rounded-md bg-ink px-2 py-0.5 font-mono text-xs font-semibold text-white dark:bg-accent dark:text-on-accent";

  return (
    <li className="rounded-2xl border border-accent bg-surface p-4">
      <p className="mb-3 font-semibold">
        {dataCurta(linha.data)} · {linha.diaSemana}
        {linha.evento && <span className="ml-2 rounded bg-violet-soft px-1.5 py-0.5 text-xs font-normal text-violet">{linha.evento}</span>}
      </p>

      <div className="grid gap-3 sm:grid-cols-[1fr_110px]">
        <label className="block">
          <span className={rotulo}>{nomeUnidade(programa)}</span>
          <select id={`a-${linha.data}-un`} value={unidadeId} onChange={(e) => setUnidadeId(e.target.value)} className={campo}>
            <option value="">Sem unidade</option>
            {unidades.map((u) => (
              <option key={u.id} value={u.id}>
                {u.titulo}
              </option>
            ))}
            {unidadeId && unidadeId !== "__nova" && !unidade && <option value={unidadeId}>{anterior?.unidadeId === unidadeId ? "Unidade da aula anterior" : "Unidade"}</option>}
            <option value="__nova">+ Nova unidade</option>
          </select>
          {!r && anterior?.unidadeId && unidadeId === anterior.unidadeId && <span className="mt-1 block text-xs text-muted">Mesma unidade da aula anterior. Troque se precisar.</span>}
        </label>
        <label className="block">
          <span className={rotulo}>Aulas</span>
          <input id={`a-${linha.data}-qt`} type="number" min={1} max={12} value={aulas} onChange={(e) => setAulas(e.target.value)} className={campo} />
        </label>
      </div>
      {unidadeId === "__nova" && (
        <input id={`a-${linha.data}-nova`} autoFocus value={novaUnidade} onChange={(e) => setNovaUnidade(e.target.value)} placeholder="Nome da nova unidade" className={cx(campo, "mt-2")} />
      )}

      <label className="mt-3 block">
        <span className={rotulo}>Conteúdo</span>
        <textarea id={`a-${linha.data}-ct`} rows={3} value={conteudo} onChange={(e) => setConteudo(e.target.value)} className={campo} placeholder="O que será trabalhado nesta aula" />
      </label>

      <div className="mt-3">
        <span className={rotulo}>Formative / summative assessment</span>
        <div className="mb-2 flex flex-wrap gap-1">
          {(["", "Formative", "Summative"] as TipoAvaliacao[]).map((t) => (
            <button key={t || "nenhuma"} type="button" onClick={() => setTipo(t)} className={chip(tipo === t)}>
              {t || "Nenhuma"}
            </button>
          ))}
        </div>
        {tipo && (
          <input id={`a-${linha.data}-av`} value={avaliacao} onChange={(e) => setAvaliacao(e.target.value)} className={campo} placeholder={tipo === "Summative" ? "Ex.: Apresentação do projeto" : "Ex.: Quiz no Wayground"} />
        )}
        {tipo && programa === "MYP" && (
          <div className="mt-2 flex flex-wrap gap-2">
            {criteriosNomes.map((nome, i) => {
              const letra = "ABCD"[i];
              return (
                <button key={letra} type="button" onClick={() => alternar(criterios, setCriterios, letra)} className={chip(criterios.includes(letra))}>
                  <b>{letra}</b> {nome}
                </button>
              );
            })}
          </div>
        )}
      </div>

      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <label className="block">
          <span className={rotulo}>Recursos</span>
          <input id={`a-${linha.data}-rc`} value={recursos} onChange={(e) => setRecursos(e.target.value)} className={campo} placeholder="Chromebooks, slides, vídeo..." />
          {!recursos && anterior?.recursos && (
            <button type="button" onClick={() => setRecursos(anterior.recursos)} className="mt-1 text-xs text-accent-strong underline">
              Usar os da aula anterior: {anterior.recursos}
            </button>
          )}
        </label>
        <label className="block">
          <span className={rotulo}>Proposta interdisciplinar {programa}</span>
          <input id={`a-${linha.data}-in`} value={inter} onChange={(e) => setInter(e.target.value)} className={campo} placeholder="Opcional" />
        </label>
      </div>

      <fieldset className="mt-4">
        <legend className={rotulo}>BNCC</legend>
        <div className="flex flex-wrap gap-1.5">
          {bncc.map((c) => (
            <button key={c} type="button" title={texto.get(c)} onClick={() => alternar(bncc, setBncc, c)} className={codigo}>
              {c} <X className="size-3" aria-hidden />
              <span className="sr-only">remover</span>
            </button>
          ))}
          {!bncc.length && <span className="text-sm text-muted">Nenhuma. Escreva o conteúdo e veja as sugestões.</span>}
        </div>
        {daUnidade.length > 0 && (
          <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-muted">
            Da unidade:
            {daUnidade.map((c) => (
              <button key={c} type="button" title={texto.get(c)} onClick={() => setBncc([...bncc, c])} className="rounded-md border border-line px-2 py-0.5 font-mono font-semibold hover:bg-surface-2">
                + {c}
              </button>
            ))}
          </div>
        )}
        {sugestoes.length > 0 && (
          <div className="mt-3">
            <p className="mb-1 flex items-center gap-1 text-xs font-medium uppercase tracking-wide text-muted">
              <Sparkles className="size-3.5" aria-hidden /> Sugestões pelo conteúdo
            </p>
            <ul className="space-y-1">
              {sugestoes.map((c) => (
                <li key={c.c}>
                  <button type="button" onClick={() => setBncc([...bncc, c.c])} className="flex w-full items-start gap-2 rounded-lg px-2 py-1.5 text-left text-sm hover:bg-surface-2">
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
        <input id={`a-${linha.data}-bb`} value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar habilidade por código ou palavra" className={cx(campo, "mt-2")} />
        {encontrados.length > 0 && (
          <ul className="mt-1 space-y-1">
            {encontrados.map((c) => (
              <li key={c.c}>
                <button type="button" onClick={() => (setBncc([...bncc, c.c]), setBusca(""))} className="flex w-full items-start gap-2 rounded-lg px-2 py-1.5 text-left text-sm hover:bg-surface-2">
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

      <fieldset className="mt-4">
        <legend className={rotulo}>ATL skills</legend>
        <div className="flex flex-wrap gap-2">
          {ATL_MYP.map((a) => (
            <button key={a} type="button" onClick={() => alternar(atl, setAtl, a)} className={chip(atl.includes(a))}>
              {a}
              {!atl.includes(a) && atlSugeridas.includes(a) && <span className="ml-1 text-xs text-accent-strong">sugerida</span>}
            </button>
          ))}
        </div>
      </fieldset>

      {erro && <p className="mt-3 text-sm text-danger">{erro}</p>}
      <div className="mt-5 flex flex-wrap items-center gap-2">
        <button disabled={pendente} onClick={() => salvar(false)} className={classeBotao("primario")}>
          {pendente ? "Salvando..." : "Salvar aula"}
        </button>
        <button disabled={pendente} onClick={() => salvar(true)} className={classeBotao("secundario")}>
          Salvar e ir para a próxima
        </button>
        <button onClick={aoFechar} className={classeBotao("fantasma")}>
          Cancelar
        </button>
        <span className="flex-1" />
        {r && (
          <button disabled={pendente} onClick={() => iniciar(async () => (await limparAulaScope(planoId, linha.data), aoFechar()))} className={classeBotao("fantasma", "text-danger")}>
            Limpar aula
          </button>
        )}
      </div>
    </li>
  );
}
