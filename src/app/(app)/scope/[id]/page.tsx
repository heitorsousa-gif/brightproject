import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarX, CircleCheck, Download, FileSpreadsheet } from "lucide-react";
import { BotaoAcao } from "@/components/botao-acao";
import { Abas, Cartao, Selo, TituloCartao, Vazio, classeBotao, cx } from "@/components/ui";
import { componentesBNCC } from "@/lib/curriculo/bncc";
import { CRITERIOS_MYP, GRUPOS_MYP, type GrupoMYP } from "@/lib/scope/disciplinas";
import { bnccDoPlano, carregarScope } from "@/lib/scope/servico";
import { usuarioAtual } from "@/lib/sessao";
import { MESES, NOMES_DIA, diaDaSemana, formatarData } from "@/lib/tempo";
import { alternarEntregaScope } from "../acoes";
import { FormCabecalho } from "./form-cabecalho";
import { Planejamento, type AulaTela } from "./planejamento";

export const metadata: Metadata = { title: "SCOPE" };

const nomeCurto = (turma: string, serie: string) => turma.replace(new RegExp(`^${serie}\\s*`, "i"), "").trim() || turma;

export default async function ScopeDetalhe({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ aba?: string; turma?: string }>;
}) {
  const u = await usuarioAtual();
  const { id } = await params;
  const sp = await searchParams;
  const aba = sp.aba ?? "unidades";
  const s = await carregarScope(id, u);
  if (!s) notFound();
  const { plano, unidades, seq, turmas, professor, podeEditar, programa } = s;
  const criterios = CRITERIOS_MYP[plano.grupoMYP as GrupoMYP] ?? CRITERIOS_MYP.Interdisciplinary;
  const candidatos = bnccDoPlano(plano.serie, plano.componentesBNCC).map((i) => ({ c: i.c, t: i.t, ut: i.ut }));
  const aulasTela: AulaTela[] = seq.map((a) => ({
    ...a,
    datas: turmas.flatMap((t) => {
      const d = t.dias.find((x) => x.aula?.id === a.id);
      return d ? [{ turma: t.turma, data: d.data }] : [];
    }),
  }));
  const menorAno = Math.min(...turmas.map((t) => t.encontros));
  const turmaSel = turmas.find((t) => t.turma === sp.turma) ?? turmas[0];

  return (
    <>
      <p className="mb-2 text-sm">
        <Link href="/scope" className="text-muted hover:text-text">
          ← SCOPEs
        </Link>
      </p>
      <header className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight">
            Planejamento {plano.serie} · {plano.componente} · {plano.ano}
          </h1>
          <p className="mt-1 text-sm text-muted">
            {professor} · vale para {turmas.map((t) => t.turma).join(", ")} · {programa}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {plano.status === "entregue" ? <Selo tom="sucesso">Entregue</Selo> : <Selo tom="info">Em preenchimento</Selo>}
          <a href="#exportar" className={classeBotao("primario")}>
            <Download className="size-4" aria-hidden /> Exportar planilha
          </a>
          {podeEditar && (
            <BotaoAcao acao={alternarEntregaScope.bind(null, plano.id)} className={classeBotao("secundario")}>
              <CircleCheck className="size-4" aria-hidden /> {plano.status === "entregue" ? "Voltar a editar" : "Marcar como entregue"}
            </BotaoAcao>
          )}
        </div>
      </header>

      <Cartao className="mb-4">
        <div className="flex flex-wrap items-baseline gap-x-6 gap-y-1">
          <p>
            <span className="text-2xl font-semibold tabular-nums">{seq.length}</span>
            <span className="text-muted"> aulas planejadas em {unidades.length} {unidades.length === 1 ? "unidade" : "unidades"}</span>
          </p>
          {turmas.map((t) => (
            <p key={t.turma} className="text-sm">
              <b>{nomeCurto(t.turma, plano.serie)}</b> <span className="text-muted">tem {t.encontros} dias de aula</span>
              {t.semData > 0 && <span className="text-danger"> · {t.semData} aulas não cabem</span>}
            </p>
          ))}
        </div>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-surface-2">
          <div className="h-full rounded-full bg-accent" style={{ width: `${Math.min(100, Math.round((seq.length / Math.max(1, menorAno)) * 100))}%` }} />
        </div>
        <p className="mt-2 text-xs text-muted">
          O planejamento é o que vale. As datas são uma previsão tirada da grade e do calendário (já sem feriados, recesso e férias); na prática
          podem mudar por faltas ou eventos, e tudo bem.
        </p>
      </Cartao>

      <Abas
        ativo={aba}
        itens={[
          { id: "unidades", rotulo: "Unidades e aulas", href: `/scope/${plano.id}` },
          { id: "turmas", rotulo: "Datas previstas por turma", href: `/scope/${plano.id}?aba=turmas` },
          ...(podeEditar ? [{ id: "cabecalho", rotulo: "Cabeçalho", href: `/scope/${plano.id}?aba=cabecalho` }] : []),
        ]}
      />

      {aba === "unidades" && (
        <Planejamento
          planoId={plano.id}
          programa={programa}
          unidades={unidades}
          aulas={aulasTela}
          eixos={plano.eixos}
          criteriosNomes={criterios}
          candidatos={candidatos}
          podeEditar={podeEditar}
        />
      )}

      {aba === "turmas" && turmaSel && (
        <div>
          <div className="mb-4 flex flex-wrap gap-1">
            {turmas.map((t) => (
              <Link
                key={t.turma}
                href={`/scope/${plano.id}?aba=turmas&turma=${encodeURIComponent(t.turma)}`}
                className={cx("rounded-full px-3.5 py-1.5 text-sm font-medium", t.turma === turmaSel.turma ? "bg-ink text-white dark:bg-accent dark:text-on-accent" : "border border-line bg-surface text-muted")}
              >
                {t.turma}
              </Link>
            ))}
          </div>
          {seq.length === 0 && <Vazio titulo="Nenhuma aula planejada ainda" texto="Crie as unidades e as aulas na primeira aba. As datas aparecem aqui." />}
          {[...new Set([...turmaSel.dias.map((d) => d.data), ...turmaSel.perdidos.map((d) => d.data)].map((d) => d.slice(0, 7)))].sort().map((m) => (
            <section key={m} className="mb-6">
              <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-muted">
                {MESES[Number(m.slice(5)) - 1]} {m.slice(0, 4)}
              </h2>
              <ul className="space-y-1.5">
                {[
                  ...turmaSel.dias.filter((d) => d.data.startsWith(m)).map((d) => ({ ...d, perdido: "" })),
                  ...turmaSel.perdidos.filter((d) => d.data.startsWith(m)).map((d) => ({ data: d.data, aulasGrade: 0, evento: "", aula: null, perdido: d.evento })),
                ]
                  .sort((a, b) => a.data.localeCompare(b.data))
                  .map((d) =>
                    d.perdido ? (
                      <li key={d.data} className="flex items-center gap-3 rounded-xl bg-surface-2 px-3 py-2 text-sm text-muted">
                        <span className="w-14 shrink-0 font-semibold tabular-nums">{formatarData(d.data)}</span>
                        <CalendarX className="size-4" aria-hidden /> Sem aula: {d.perdido}
                      </li>
                    ) : (
                      <li key={d.data} className={cx("flex gap-3 rounded-xl border bg-surface px-3 py-2.5", d.aula ? "border-line" : "border-dashed border-line")}>
                        <div className="w-14 shrink-0">
                          <p className="font-semibold tabular-nums">{formatarData(d.data)}</p>
                          <p className="text-xs text-muted">
                            {NOMES_DIA[diaDaSemana(d.data)].slice(0, 3)} · {d.aula?.aulas ?? d.aulasGrade}
                          </p>
                        </div>
                        <div className="min-w-0 flex-1 text-sm">
                          {d.evento && <span className="mb-0.5 inline-block rounded bg-violet-soft px-1.5 py-0.5 text-xs text-violet">{d.evento}</span>}
                          {d.aula ? (
                            <>
                              <p className="text-xs text-muted">
                                Aula {d.aula.numero} · {unidades.find((x) => x.id === d.aula!.unidadeId)?.titulo}
                              </p>
                              <p>{d.aula.conteudo || "Sem conteúdo"}</p>
                              {d.aula.tipoAvaliacao && (
                                <p className="font-medium text-accent-strong">
                                  {d.aula.tipoAvaliacao}: {d.aula.avaliacao}
                                </p>
                              )}
                            </>
                          ) : (
                            <p className="text-muted">Nenhuma aula prevista para este dia</p>
                          )}
                        </div>
                      </li>
                    ),
                  )}
              </ul>
            </section>
          ))}
        </div>
      )}

      {aba === "cabecalho" && podeEditar && (
        <FormCabecalho
          planoId={plano.id}
          eixos={plano.eixos}
          inicio={plano.inicio}
          fim={plano.fim}
          grupo={plano.grupoMYP}
          grupos={GRUPOS_MYP}
          componentes={componentesBNCC()}
          componentesBNCC={plano.componentesBNCC}
        />
      )}

      <Cartao id="exportar" className="mt-8 scroll-mt-20">
        <TituloCartao icone={<FileSpreadsheet className="size-4" aria-hidden />}>Planilha no padrão do colégio</TituloCartao>
        <p className="text-sm text-muted">
          A tabela do colégio (Data, Evento, Unidade {programa}, Aulas, Conteúdo, Assessment, Recursos, Proposta interdisciplinar) preenchida com este
          planejamento, nas datas de cada turma. Inclui as abas com os elementos do {programa} por unidade e as datas de cada aula em todas as turmas.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          {turmas.map((t) => (
            <a key={t.turma} href={`/api/scope/${plano.id}/planilha?turma=${encodeURIComponent(t.turma)}`} className={classeBotao("primario")}>
              <Download className="size-4" aria-hidden /> Planilha {t.turma}
            </a>
          ))}
        </div>
      </Cartao>
    </>
  );
}
