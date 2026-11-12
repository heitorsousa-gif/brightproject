"use client";

import { useMemo, useState, useTransition } from "react";
import { ArrowDown, ArrowUp, ChevronDown, ChevronUp, Pencil, Plus, Sparkles, Trash2, X } from "lucide-react";
import { campo, classeBotao, cx } from "@/components/ui";
import {
  ATL_MYP,
  CONCEITOS_CHAVE_MYP,
  CONCEITOS_PYP,
  CONTEXTOS_GLOBAIS_MYP,
  PERFIL_APRENDIZ,
  TEMAS_PYP,
  sugerirATL,
  sugerirConceitoMYP,
  sugerirContextoGlobal,
  sugerirTemaPYP,
} from "@/lib/scope/disciplinas";
import type { AulaScope, TipoAvaliacao, UnidadeScope } from "@/lib/types";
import {
  adicionarVariasAulasScope,
  excluirAulaScope,
  excluirUnidadeScope,
  moverAulaScope,
  moverUnidadeScope,
  novaUnidadeScope,
  salvarAulaScopeAcao,
  salvarUnidadeScope,
} from "../acoes";
import { sugerirBNCC, type Candidato } from "./sugestoes";

type Programa = "PYP" | "MYP" | "DP";

export interface AulaTela extends AulaScope {
  numero: number;
  numeroNaUnidade: number;
  totalNaUnidade: number;
  datas: { turma: string; data: string }[]; // quando cada turma dá esta aula
}

interface Props {
  planoId: string;
  programa: Programa;
  unidades: UnidadeScope[];
  aulas: AulaTela[];
  eixos: string[];
  criteriosNomes: string[];
  candidatos: Candidato[];
  podeEditar: boolean;
}

const curta = (d: string) => `${d.slice(8)}/${d.slice(5, 7)}`;
const lista = (s: string) => s.split(/;\s*/).map((x) => x.trim()).filter(Boolean);
const rotulo = "mb-1 block text-sm font-medium";
const chip = (on: boolean) => cx("cursor-pointer rounded-full border px-3 py-1 text-sm", on ? "border-accent bg-accent-soft" : "border-line");
const codigo = "inline-flex items-center gap-1 rounded-md bg-ink px-2 py-0.5 font-mono text-xs font-semibold text-white dark:bg-accent dark:text-on-accent";

/** Planejamento da série: unidades em ordem e, dentro de cada uma, as aulas em sequência. */
export function Planejamento(props: Props) {
  const { unidades, podeEditar, programa, planoId, eixos } = props;
  const ordenadas = [...unidades].sort((a, b) => a.ordem - b.ordem);
  return (
    <div className="space-y-4">
      {ordenadas.length === 0 && (
        <div className="rounded-2xl border border-dashed border-line p-5">
          <p className="font-medium">Comece pela primeira unidade</p>
          <p className="mt-1 text-sm text-muted">
            Crie a unidade e depois adicione as aulas dela, na ordem. As datas de cada turma são calculadas sozinhas.
          </p>
          {podeEditar && <div className="mt-3"><NovaUnidade planoId={planoId} programa={programa} eixos={eixos} /></div>}
        </div>
      )}
      {ordenadas.map((u, i) => (
        <BlocoUnidade key={u.id} {...props} unidade={u} numero={i + 1} total={ordenadas.length} />
      ))}
      {podeEditar && ordenadas.length > 0 && (
        <div className="rounded-2xl border border-dashed border-line p-4">
          <NovaUnidade planoId={planoId} programa={programa} eixos={eixos} />
        </div>
      )}
    </div>
  );
}

function NovaUnidade({ planoId, programa, eixos }: { planoId: string; programa: Programa; eixos: string[] }) {
  const [titulo, setTitulo] = useState("");
  const [eixo, setEixo] = useState(0);
  const [pendente, iniciar] = useTransition();
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (titulo.trim()) iniciar(async () => (await novaUnidadeScope(planoId, titulo, eixo), setTitulo("")));
      }}
      className="flex flex-wrap gap-2"
    >
      <input id="nova-unidade" value={titulo} onChange={(e) => setTitulo(e.target.value)} placeholder={`Nome da unidade ${programa}`} className={cx(campo, "w-auto min-w-48 flex-1")} />
      {eixos.some(Boolean) && (
        <select id="nova-unidade-eixo" value={eixo} onChange={(e) => setEixo(Number(e.target.value))} className={cx(campo, "w-auto")}>
          <option value={0}>Sem eixo</option>
          {eixos.map((x, i) => x && <option key={i} value={i + 1}>{`Eixo ${i + 1}`}</option>)}
        </select>
      )}
      <button disabled={pendente || !titulo.trim()} className={classeBotao("primario")}>
        <Plus className="size-4" aria-hidden /> Criar unidade
      </button>
    </form>
  );
}

function BlocoUnidade(props: Props & { unidade: UnidadeScope; numero: number; total: number }) {
  const { unidade: u, numero, total, aulas, programa, planoId, podeEditar, eixos, criteriosNomes } = props;
  const [editandoIB, setEditandoIB] = useState(false);
  const [aberta, setAberta] = useState<string | null>(null); // id da aula em edição ou "nova"
  const [colar, setColar] = useState(false);
  const [texto, setTexto] = useState("");
  const [pendente, iniciar] = useTransition();
  const [confirmar, setConfirmar] = useState(false);
  const daUnidade = aulas.filter((a) => a.unidadeId === u.id);
  const resumoIB =
    programa === "PYP"
      ? [u.contextoGlobal, u.conceitoChave].filter(Boolean).join(" · ")
      : programa === "DP"
        ? [u.tok && `TOK: ${u.tok}`].filter(Boolean).join("")
        : [u.conceitoChave && `Key concept: ${u.conceitoChave}`, u.contextoGlobal && `Global context: ${u.contextoGlobal}`, u.criterios.length && `Critérios ${u.criterios.join(", ")}`]
            .filter(Boolean)
            .join(" · ");

  return (
    <section className="rounded-2xl border border-line bg-surface">
      <header className="flex flex-wrap items-start gap-2 border-b border-line p-4">
        <div className="min-w-0 flex-1">
          <p className="text-xs font-medium uppercase tracking-wide text-muted">
            Unidade {numero}
            {u.eixo ? ` · Eixo ${u.eixo}${eixos[u.eixo - 1] ? `: ${eixos[u.eixo - 1]}` : ""}` : ""}
          </p>
          <h3 className="text-lg font-semibold">{u.titulo}</h3>
          <p className="text-sm text-muted">
            {daUnidade.length ? `${daUnidade.length} aulas (aula ${daUnidade[0].numero} a ${daUnidade.at(-1)!.numero} do ano)` : "Nenhuma aula ainda"}
            {resumoIB && ` · ${resumoIB}`}
          </p>
          {u.bncc.length > 0 && (
            <div className="mt-1.5 flex flex-wrap gap-1">
              {u.bncc.map((c) => (
                <span key={c} title={props.candidatos.find((x) => x.c === c)?.t} className={codigo}>
                  {c}
                </span>
              ))}
            </div>
          )}
        </div>
        {podeEditar && (
          <div className="flex flex-wrap gap-1">
            <button onClick={() => setEditandoIB(!editandoIB)} className={classeBotao("secundario", "px-2.5")}>
              {editandoIB ? <ChevronUp className="size-4" aria-hidden /> : <Pencil className="size-4" aria-hidden />} Unidade e {programa}
            </button>
            <button disabled={numero === 1 || pendente} onClick={() => iniciar(() => moverUnidadeScope(planoId, u.id, -1))} className={classeBotao("fantasma", "px-2")} title="Subir unidade">
              <ArrowUp className="size-4" aria-hidden />
              <span className="sr-only">Subir unidade</span>
            </button>
            <button disabled={numero === total || pendente} onClick={() => iniciar(() => moverUnidadeScope(planoId, u.id, 1))} className={classeBotao("fantasma", "px-2")} title="Descer unidade">
              <ArrowDown className="size-4" aria-hidden />
              <span className="sr-only">Descer unidade</span>
            </button>
          </div>
        )}
      </header>

      {editandoIB && (
        <div className="border-b border-line p-4">
          <FormUnidade {...props} aoFechar={() => setEditandoIB(false)} />
          <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
            {confirmar ? (
              <>
                <span className="text-sm text-danger">Excluir a unidade e as {daUnidade.length} aulas dela?</span>
                <button onClick={() => iniciar(() => excluirUnidadeScope(planoId, u.id))} className={classeBotao("secundario", "text-danger")}>
                  Sim, excluir
                </button>
                <button onClick={() => setConfirmar(false)} className={classeBotao("fantasma")}>
                  Não
                </button>
              </>
            ) : (
              <button onClick={() => setConfirmar(true)} className={classeBotao("fantasma", "text-danger")}>
                <Trash2 className="size-4" aria-hidden /> Excluir unidade
              </button>
            )}
          </div>
        </div>
      )}

      <ol className="divide-y divide-line">
        {daUnidade.map((a) =>
          aberta === a.id && podeEditar ? (
            <li key={a.id} className="p-4">
              <EditorAula {...props} unidade={u} aula={a} anterior={aulas.filter((x) => x.numero < a.numero).at(-1) ?? null} aoFechar={() => setAberta(null)} aoSalvar={() => setAberta(null)} />
            </li>
          ) : (
            <li key={a.id} className="flex items-start gap-3 px-4 py-3">
              <span className="flex size-9 shrink-0 flex-col items-center justify-center rounded-lg bg-surface-2 text-xs leading-tight">
                <b className="text-sm">{a.numero}</b>
              </span>
              <div className="min-w-0 flex-1">
                <p className={cx("text-sm", !a.conteudo && "italic text-muted")}>{a.conteudo || "Sem conteúdo"}</p>
                {(a.tipoAvaliacao || a.avaliacao) && (
                  <p className="text-sm font-medium text-accent-strong">
                    {a.tipoAvaliacao ? `${a.tipoAvaliacao}: ` : ""}
                    {a.avaliacao}
                    {a.criterios.length > 0 && ` (critérios ${a.criterios.join(", ")})`}
                  </p>
                )}
                {a.bncc.length > 0 && <p className="font-mono text-xs text-muted">{a.bncc.join(" · ")}</p>}
                <p className="mt-0.5 text-xs text-muted">
                  {a.datas.length ? `Previsão: ${a.datas.map((d) => `${d.turma.replace(/^\S+\s*/, "") || d.turma} ${curta(d.data)}`).join(" · ")}` : "Além do calendário das turmas"}
                </p>
              </div>
              {podeEditar && (
                <div className="flex shrink-0 gap-0.5">
                  <button onClick={() => setAberta(a.id)} className={classeBotao("fantasma", "px-2")} title="Editar aula">
                    <Pencil className="size-4" aria-hidden />
                    <span className="sr-only">Editar aula {a.numero}</span>
                  </button>
                  <button disabled={a.numeroNaUnidade === 1 || pendente} onClick={() => iniciar(() => moverAulaScope(planoId, a.id, -1))} className={classeBotao("fantasma", "px-2")} title="Subir aula">
                    <ArrowUp className="size-4" aria-hidden />
                    <span className="sr-only">Subir aula</span>
                  </button>
                  <button disabled={a.numeroNaUnidade === a.totalNaUnidade || pendente} onClick={() => iniciar(() => moverAulaScope(planoId, a.id, 1))} className={classeBotao("fantasma", "px-2")} title="Descer aula">
                    <ArrowDown className="size-4" aria-hidden />
                    <span className="sr-only">Descer aula</span>
                  </button>
                </div>
              )}
            </li>
          ),
        )}
        {aberta === "nova" && podeEditar && (
          <li className="p-4">
            <EditorAula
              {...props}
              unidade={u}
              aula={null}
              anterior={daUnidade.at(-1) ?? aulas.filter((x) => x.numero < (daUnidade[0]?.numero ?? Infinity)).at(-1) ?? null}
              aoFechar={() => setAberta(null)}
              aoSalvar={(continuar) => setAberta(continuar ? "nova" : null)}
            />
          </li>
        )}
      </ol>

      {podeEditar && aberta !== "nova" && (
        <div className="flex flex-wrap items-center gap-2 border-t border-line p-3">
          <button onClick={() => setAberta("nova")} className={classeBotao("secundario")}>
            <Plus className="size-4" aria-hidden /> Adicionar aula
          </button>
          <button onClick={() => setColar(!colar)} className="text-sm text-muted underline hover:text-text">
            {colar ? "Fechar" : "Colar várias aulas de uma vez"}
          </button>
          {colar && (
            <div className="w-full">
              <textarea id={`colar-${u.id}`} rows={5} value={texto} onChange={(e) => setTexto(e.target.value)} className={campo} placeholder={"Um conteúdo por linha\nCada linha vira uma aula da unidade"} />
              <button
                disabled={pendente || !texto.trim()}
                onClick={() => iniciar(async () => (await adicionarVariasAulasScope(planoId, u.id, texto), setTexto(""), setColar(false)))}
                className={classeBotao("primario", "mt-2")}
              >
                Criar {texto.split("\n").filter((l) => l.trim()).length || ""} aulas
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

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

function SeletorBNCC({ valor, setValor, texto, candidatos, atalhos }: { valor: string[]; setValor: (v: string[]) => void; texto: string; candidatos: Candidato[]; atalhos?: string[] }) {
  const [busca, setBusca] = useState("");
  const sugestoes = useMemo(() => sugerirBNCC(texto, candidatos, valor, 5), [texto, candidatos, valor]);
  const encontrados = useMemo(() => {
    const t = busca.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
    if (!t) return [];
    return candidatos.filter((c) => !valor.includes(c.c) && `${c.c} ${c.t}`.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().includes(t)).slice(0, 6);
  }, [busca, candidatos, valor]);
  const nome = new Map(candidatos.map((c) => [c.c, c.t]));
  const outros = (atalhos ?? []).filter((c) => !valor.includes(c));
  const item = (c: Candidato, fim?: () => void) => (
    <li key={c.c}>
      <button type="button" onClick={() => (setValor([...valor, c.c]), fim?.())} className="flex w-full items-start gap-2 rounded-lg px-2 py-1.5 text-left text-sm hover:bg-surface-2">
        <Plus className="mt-0.5 size-4 shrink-0 text-accent-strong" aria-hidden />
        <span>
          <b className="font-mono text-xs">{c.c}</b> {c.t}
        </span>
      </button>
    </li>
  );
  return (
    <fieldset>
      <legend className={rotulo}>BNCC</legend>
      <div className="flex flex-wrap gap-1.5">
        {valor.map((c) => (
          <button key={c} type="button" title={nome.get(c)} onClick={() => setValor(valor.filter((x) => x !== c))} className={codigo}>
            {c} <X className="size-3" aria-hidden />
            <span className="sr-only">remover</span>
          </button>
        ))}
        {!valor.length && <span className="text-sm text-muted">Nenhuma. Escreva o conteúdo e veja as sugestões.</span>}
      </div>
      {outros.length > 0 && (
        <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-muted">
          Da unidade:
          {outros.map((c) => (
            <button key={c} type="button" title={nome.get(c)} onClick={() => setValor([...valor, c])} className="rounded-md border border-line px-2 py-0.5 font-mono font-semibold hover:bg-surface-2">
              + {c}
            </button>
          ))}
        </div>
      )}
      {sugestoes.length > 0 && (
        <div className="mt-2">
          <p className="mb-1 flex items-center gap-1 text-xs font-medium uppercase tracking-wide text-muted">
            <Sparkles className="size-3.5" aria-hidden /> Sugestões
          </p>
          <ul className="space-y-1">{sugestoes.map((c) => item(c))}</ul>
        </div>
      )}
      <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar habilidade por código ou palavra" aria-label="Buscar habilidade da BNCC" className={cx(campo, "mt-2")} />
      {encontrados.length > 0 && <ul className="mt-1 space-y-1">{encontrados.map((c) => item(c, () => setBusca("")))}</ul>}
    </fieldset>
  );
}

function EditorAula({
  planoId,
  programa,
  unidade,
  aula,
  anterior,
  candidatos,
  criteriosNomes,
  aoFechar,
  aoSalvar,
}: Props & { unidade: UnidadeScope; aula: AulaTela | null; anterior: AulaTela | null; aoFechar: () => void; aoSalvar: (continuar: boolean) => void }) {
  const [pendente, iniciar] = useTransition();
  const [tempos, setTempos] = useState(aula?.aulas ? String(aula.aulas) : "");
  const [conteudo, setConteudo] = useState(aula?.conteudo ?? "");
  const [tipo, setTipo] = useState<TipoAvaliacao>(aula?.tipoAvaliacao ?? "");
  const [avaliacao, setAvaliacao] = useState(aula?.avaliacao ?? "");
  const [recursos, setRecursos] = useState(aula?.recursos ?? "");
  const [inter, setInter] = useState(aula?.interdisciplinar ?? "");
  const [bncc, setBncc] = useState<string[]>(aula?.bncc ?? []);
  const [criterios, setCriterios] = useState<string[]>(aula?.criterios ?? []);
  const [atl, setAtl] = useState<string[]>(aula?.atl ?? []);
  const [confirmar, setConfirmar] = useState(false);
  const textoAula = `${conteudo} ${avaliacao} ${unidade.titulo}`;
  const atlSugeridas = useMemo(() => sugerirATL(textoAula), [textoAula]);
  const alternar = (l: string[], set: (v: string[]) => void, v: string) => set(l.includes(v) ? l.filter((x) => x !== v) : [...l, v]);
  const id = aula?.id ?? `nova-${unidade.id}`;

  const salvar = (continuar: boolean) =>
    iniciar(async () => {
      await salvarAulaScopeAcao(planoId, {
        id: aula?.id,
        unidadeId: unidade.id,
        aulas: Number(tempos) || null,
        conteudo,
        tipoAvaliacao: tipo,
        avaliacao,
        recursos,
        interdisciplinar: inter,
        bncc,
        criterios,
        atl,
      });
      if (continuar) {
        // próxima aula em branco, mantendo só os recursos como atalho
        setConteudo("");
        setTipo("");
        setAvaliacao("");
        setBncc([]);
        setCriterios([]);
        setAtl([]);
        setInter("");
      }
      aoSalvar(continuar);
    });

  return (
    <div className="rounded-xl border border-accent p-4">
      <p className="mb-3 font-semibold">{aula ? `Aula ${aula.numero} · ${unidade.titulo}` : `Nova aula · ${unidade.titulo}`}</p>
      <label className="block">
        <span className={rotulo}>Conteúdo</span>
        <textarea id={`${id}-ct`} rows={3} autoFocus value={conteudo} onChange={(e) => setConteudo(e.target.value)} className={campo} placeholder="O que será trabalhado nesta aula" />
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
        {tipo && <input id={`${id}-av`} value={avaliacao} onChange={(e) => setAvaliacao(e.target.value)} className={campo} placeholder={tipo === "Summative" ? "Ex.: Apresentação do projeto" : "Ex.: Quiz no Wayground"} />}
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

      <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_1fr_110px]">
        <label className="block">
          <span className={rotulo}>Recursos</span>
          <input id={`${id}-rc`} value={recursos} onChange={(e) => setRecursos(e.target.value)} className={campo} placeholder="Chromebooks, slides, vídeo..." />
          {!recursos && anterior?.recursos && (
            <button type="button" onClick={() => setRecursos(anterior.recursos)} className="mt-1 text-left text-xs text-accent-strong underline">
              Usar os da aula anterior: {anterior.recursos}
            </button>
          )}
        </label>
        <label className="block">
          <span className={rotulo}>Proposta interdisciplinar</span>
          <input id={`${id}-in`} value={inter} onChange={(e) => setInter(e.target.value)} className={campo} placeholder="Opcional" />
        </label>
        <label className="block">
          <span className={rotulo}>Tempos</span>
          <input id={`${id}-qt`} type="number" min={1} max={12} value={tempos} onChange={(e) => setTempos(e.target.value)} className={campo} placeholder="grade" />
        </label>
      </div>

      <div className="mt-4">
        <SeletorBNCC valor={bncc} setValor={setBncc} texto={textoAula} candidatos={candidatos} atalhos={unidade.bncc} />
      </div>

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

      <div className="mt-5 flex flex-wrap items-center gap-2">
        <button disabled={pendente} onClick={() => salvar(false)} className={classeBotao("primario")}>
          {pendente ? "Salvando..." : "Salvar aula"}
        </button>
        {!aula && (
          <button disabled={pendente} onClick={() => salvar(true)} className={classeBotao("secundario")}>
            Salvar e adicionar a próxima
          </button>
        )}
        <button onClick={aoFechar} className={classeBotao("fantasma")}>
          Cancelar
        </button>
        <span className="flex-1" />
        {aula &&
          (confirmar ? (
            <>
              <span className="text-sm text-danger">Excluir esta aula?</span>
              <button onClick={() => iniciar(async () => (await excluirAulaScope(planoId, aula.id), aoFechar()))} className={classeBotao("secundario", "text-danger")}>
                Sim
              </button>
              <button onClick={() => setConfirmar(false)} className={classeBotao("fantasma")}>
                Não
              </button>
            </>
          ) : (
            <button onClick={() => setConfirmar(true)} className={classeBotao("fantasma", "text-danger")}>
              <Trash2 className="size-4" aria-hidden /> Excluir
            </button>
          ))}
      </div>
    </div>
  );
}

/** Elementos do IB da unidade (conforme o programa da série) e BNCC da unidade. */
function FormUnidade({ planoId, programa, unidade, eixos, criteriosNomes, candidatos, aulas, aoFechar }: Props & { unidade: UnidadeScope; aoFechar: () => void }) {
  const [u, setU] = useState(unidade);
  const [pendente, iniciar] = useTransition();
  const set = <K extends keyof UnidadeScope>(k: K, v: UnidadeScope[K]) => setU((x) => ({ ...x, [k]: v }));
  const alternar = (k: "criterios" | "atl" | "bncc" | "perfilAprendiz", v: string) =>
    setU((x) => ({ ...x, [k]: x[k].includes(v) ? x[k].filter((y) => y !== v) : [...x[k], v] }));
  const base = `${u.titulo} ${eixos[u.eixo - 1] ?? ""} ${u.enunciado} ${aulas.filter((a) => a.unidadeId === u.id).map((a) => a.conteudo).join(" ")}`;
  const sugContexto = useMemo(() => (programa === "PYP" ? sugerirTemaPYP(base) : sugerirContextoGlobal(base)), [base, programa]);
  const sugConceito = useMemo(() => sugerirConceitoMYP(base), [base]);

  return (
    <div>
      <div className="grid gap-3 sm:grid-cols-[1fr_200px]">
        <label className="block">
          <span className={rotulo}>Nome da unidade</span>
          <input id={`u-${u.id}-titulo`} value={u.titulo} onChange={(e) => set("titulo", e.target.value)} className={campo} />
        </label>
        <label className="block">
          <span className={rotulo}>Eixo</span>
          <select id={`u-${u.id}-eixo`} value={u.eixo} onChange={(e) => set("eixo", Number(e.target.value))} className={campo}>
            <option value={0}>Sem eixo</option>
            {eixos.map((e, i) => e && <option key={i} value={i + 1}>{`Eixo ${i + 1}`}</option>)}
          </select>
        </label>
      </div>

      {programa === "MYP" && (
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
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
            <legend className={rotulo}>Critérios de avaliação da unidade</legend>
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
        <div className="mt-3 grid gap-3">
          <label className="block">
            <span className={rotulo}>Transdisciplinary theme</span>
            <select id={`u-${u.id}-tema`} value={u.contextoGlobal} onChange={(e) => set("contextoGlobal", e.target.value)} className={campo}>
              <option value="">Escolha</option>
              {TEMAS_PYP.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
            {!u.contextoGlobal && <Sugestao valores={sugContexto} aplicar={(v) => set("contextoGlobal", v)} />}
          </label>
          <label className="block">
            <span className={rotulo}>Central idea</span>
            <textarea id={`u-${u.id}-ci`} rows={2} value={u.enunciado} onChange={(e) => set("enunciado", e.target.value)} className={campo} />
          </label>
          <fieldset>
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
          <label className="block">
            <span className={rotulo}>Lines of inquiry</span>
            <textarea id={`u-${u.id}-li`} rows={2} value={u.linhasInvestigacao} onChange={(e) => set("linhasInvestigacao", e.target.value)} className={campo} />
          </label>
          <fieldset>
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
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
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

      <fieldset className="mt-3">
        <legend className={rotulo}>ATL skills</legend>
        <div className="flex flex-wrap gap-2">
          {ATL_MYP.map((a) => (
            <button key={a} type="button" onClick={() => alternar("atl", a)} className={chip(u.atl.includes(a))}>
              {a}
            </button>
          ))}
        </div>
      </fieldset>

      <div className="mt-3">
        <SeletorBNCC valor={u.bncc} setValor={(v) => set("bncc", v)} texto={base} candidatos={candidatos} />
        <p className="mt-1 text-xs text-muted">A BNCC da unidade aparece como atalho em cada aula dela.</p>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <button disabled={pendente} onClick={() => iniciar(async () => (await salvarUnidadeScope(planoId, u), aoFechar()))} className={classeBotao("primario")}>
          {pendente ? "Salvando..." : "Salvar unidade"}
        </button>
        <button onClick={aoFechar} className={classeBotao("fantasma")}>
          <ChevronDown className="size-4 rotate-180" aria-hidden /> Fechar
        </button>
      </div>
    </div>
  );
}
