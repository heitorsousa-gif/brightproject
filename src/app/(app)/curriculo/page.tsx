import type { Metadata } from "next";
import { ExternalLink, Search } from "lucide-react";
import { Abas, Cabecalho, Cartao, Selo, TituloCartao, Vazio, campo, campoAuto, classeBotao, cx } from "@/components/ui";
import { buscarBNCC, componentesBNCC, FONTE_BNCC } from "@/lib/curriculo/bncc";
import { PROGRAMAS } from "@/lib/curriculo/ib";
import { SERIES, serie as acharSerie } from "@/lib/curriculo/series";
import { listarCurriculoEscola } from "@/lib/data/repositorio";
import { usuarioAtual } from "@/lib/sessao";

export const metadata: Metadata = { title: "Currículo" };

type Params = { programa?: string; serie?: string; q?: string; etapa?: string; componente?: string };

const ABAS = [
  { id: "PYP", rotulo: "PYP" },
  { id: "MYP", rotulo: "MYP" },
  { id: "DP", rotulo: "DP" },
  { id: "BNCC", rotulo: "BNCC" },
];

export default async function Curriculo({ searchParams }: { searchParams: Promise<Params> }) {
  await usuarioAtual();
  const sp = await searchParams;
  const programa = ABAS.some((a) => a.id === sp.programa) ? sp.programa! : "PYP";

  return (
    <>
      <Cabecalho
        titulo="Currículo"
        subtitulo="Consulta rápida dos programas do IB (K1 a G12) e da BNCC, com os materiais cadastrados pela coordenação."
      />
      <Abas ativo={programa} itens={ABAS.map((a) => ({ ...a, href: `/curriculo?programa=${a.id}` }))} />
      {programa === "BNCC" ? <PainelBNCC sp={sp} /> : <PainelIB programa={programa as "PYP" | "MYP" | "DP"} sp={sp} />}
    </>
  );
}

async function PainelIB({ programa, sp }: { programa: "PYP" | "MYP" | "DP"; sp: Params }) {
  const p = PROGRAMAS[programa];
  const series = SERIES.filter((s) => s.programa === programa);
  const filtroSerie = series.find((s) => s.codigo === sp.serie?.toUpperCase())?.codigo;
  const materiais = (await listarCurriculoEscola()).filter(
    (i) => i.programa === programa && (!filtroSerie || !i.serie || i.serie === filtroSerie),
  );

  return (
    <div className="space-y-4">
      <Cartao>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-lg font-semibold">{p.nome}</h2>
          <span className="text-sm text-muted">{p.series}</span>
        </div>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {series.map((s) => (
            <span key={s.codigo} className="rounded-lg bg-surface-2 px-2 py-1 text-xs">
              <b>{s.codigo}</b> <span className="text-muted">{s.nomeBR}{s.anoPrograma ? ` · ${s.anoPrograma}` : ""}</span>
            </span>
          ))}
        </div>
      </Cartao>

      <Cartao>
        <TituloCartao>Materiais do colégio</TituloCartao>
        <form className="mb-3 flex flex-wrap gap-2">
          <input type="hidden" name="programa" value={programa} />
          <select name="serie" defaultValue={filtroSerie ?? ""} className={campoAuto}>
            <option value="">Todas as séries</option>
            {series.map((s) => (
              <option key={s.codigo} value={s.codigo}>
                {s.codigo} · {s.nomeBR}
              </option>
            ))}
          </select>
          <button className={classeBotao("secundario")}>Filtrar</button>
        </form>
        {materiais.length === 0 ? (
          <Vazio titulo="Nada cadastrado ainda" texto="A coordenação pode adicionar unidades, planners e links na aba Curriculo da planilha." />
        ) : (
          <ul className="divide-y divide-line">
            {materiais.map((m, i) => (
              <li key={i} className="flex items-start gap-3 py-2.5">
                <Selo tom="destaque" className="mt-0.5">{m.serie || programa}</Selo>
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{m.titulo}</p>
                  <p className="text-sm text-muted">{[m.area, m.descricao].filter(Boolean).join(" · ")}</p>
                </div>
                {m.link && (
                  <a href={m.link} target="_blank" rel="noreferrer" className={classeBotao("fantasma", "px-2")} aria-label="Abrir">
                    <ExternalLink className="size-4" />
                  </a>
                )}
              </li>
            ))}
          </ul>
        )}
      </Cartao>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {p.blocos.map((b) => (
          <Cartao key={b.titulo}>
            <TituloCartao>{b.titulo}</TituloCartao>
            {b.descricao && <p className="-mt-1 mb-3 text-sm text-muted">{b.descricao}</p>}
            <ul className="space-y-1.5">
              {b.itens.map((i) => (
                <li key={i.nome} className="flex flex-wrap items-baseline justify-between gap-x-2 text-sm">
                  <span className="font-medium">{i.nome}</span>
                  {(i.pt || i.nota) && <span className="text-muted">{[i.pt, i.nota].filter(Boolean).join(" · ")}</span>}
                </li>
              ))}
            </ul>
          </Cartao>
        ))}
      </div>
      <p className="text-xs text-muted">
        Os guias oficiais do IB são material licenciado e ficam no Programme Resource Centre. Aqui aparecem só os nomes dos
        elementos e os materiais internos do colégio.
      </p>
    </div>
  );
}

function PainelBNCC({ sp }: { sp: Params }) {
  const s = sp.serie ? acharSerie(sp.serie) : undefined;
  const etapa = s?.bncc.etapa ?? (["EI", "EF", "EM"].includes(sp.etapa ?? "") ? sp.etapa : undefined);
  const componentes = componentesBNCC(etapa);
  const componente = componentes.includes(sp.componente ?? "") ? sp.componente : undefined;
  const r = buscarBNCC({ q: sp.q, etapa, ano: s?.bncc.ano, grupo: s?.bncc.grupo, componente });
  const filtrando = !!(sp.q || etapa || componente);

  return (
    <div>
      <form className="mb-4 grid gap-2 sm:grid-cols-[1fr_auto_auto_auto]">
        <input type="hidden" name="programa" value="BNCC" />
        <div className="relative">
          <Search className="pointer-events-none absolute top-2.5 left-3 size-4 text-muted" aria-hidden />
          <input name="q" defaultValue={sp.q} placeholder="Código (EF06MA01) ou palavra-chave" className={cx(campo, "pl-9")} />
        </div>
        <select name="serie" defaultValue={s?.codigo ?? ""} className={campo}>
          <option value="">Todas as séries</option>
          {SERIES.map((x) => (
            <option key={x.codigo} value={x.codigo}>
              {x.codigo} · {x.nomeBR}
            </option>
          ))}
        </select>
        <select name="componente" defaultValue={componente ?? ""} className={campo}>
          <option value="">Todos os componentes</option>
          {componentes.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <button className={classeBotao("primario")}>Buscar</button>
      </form>

      <p className="mb-3 text-sm text-muted">
        {filtrando ? `${r.total} resultado${r.total === 1 ? "" : "s"}` : `${FONTE_BNCC.total} aprendizagens`}
        {r.total > r.itens.length && `, mostrando os ${r.itens.length} primeiros`}
        {s && ` · ${s.codigo} corresponde a ${s.bncc.etapa === "EI" ? `EI, ${s.bncc.grupo}` : s.nomeBR}`}
        {s?.bncc.etapa === "EM" && " (as habilidades do EM valem para as três séries)"}
      </p>

      {r.itens.length === 0 ? (
        <Vazio titulo="Nada encontrado" texto="Tente outra palavra ou tire algum filtro." />
      ) : (
        <ul className="space-y-2">
          {r.itens.map((i) => (
            <li key={i.c} className="rounded-2xl border border-line bg-surface p-4">
              <div className="mb-1.5 flex flex-wrap items-center gap-2">
                <span className="rounded-md bg-ink px-2 py-0.5 font-mono text-xs font-semibold text-white dark:bg-accent dark:text-on-accent">
                  {i.c}
                </span>
                <span className="text-sm font-medium">{i.comp}</span>
                <span className="text-xs text-muted">
                  {i.e === "EF" && i.a && `${i.a.join("º, ")}º ano`}
                  {i.e === "EI" && i.g}
                  {i.e === "EM" && "Ensino Médio"}
                  {i.e === "GERAL" && "Todas as etapas"}
                </span>
              </div>
              <p className="text-sm leading-relaxed">{i.t}</p>
              {(i.ut || i.oc) && (
                <p className="mt-2 text-xs text-muted">
                  {i.ut && <b className="font-medium">{i.ut}</b>}
                  {i.ut && i.oc && " · "}
                  {i.oc}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
      <p className="mt-6 text-xs text-muted">
        Dados: {FONTE_BNCC.fonte}, licença {FONTE_BNCC.licenca}. Texto oficial da BNCC (MEC, 2018).
      </p>
    </div>
  );
}
