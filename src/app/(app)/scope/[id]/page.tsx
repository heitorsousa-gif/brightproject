import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarX, CircleCheck, Download, FileSpreadsheet, Plus } from "lucide-react";
import { BotaoAcao } from "@/components/botao-acao";
import { Abas, Cartao, Selo, TituloCartao, Vazio, classeBotao, cx } from "@/components/ui";
import { componentesBNCC } from "@/lib/curriculo/bncc";
import { CRITERIOS_MYP, GRUPOS_MYP, type GrupoMYP } from "@/lib/scope/disciplinas";
import { bnccDoPlano, carregarScope } from "@/lib/scope/servico";
import { usuarioAtual } from "@/lib/sessao";
import { MESES, NOMES_DIA, diaDaSemana, diasEntre, formatarData } from "@/lib/tempo";
import { alternarEntregaScope, novaUnidadeScope } from "../acoes";
import { EditorUnidade } from "./editor-unidade";
import { FormCabecalho } from "./form-cabecalho";
import { LinhaDia, type DadosLinha } from "./linha-dia";

export const metadata: Metadata = { title: "SCOPE" };

const CORES = ["bg-accent", "bg-info", "bg-violet", "bg-success", "bg-danger", "bg-warning"];

export default async function ScopeDetalhe({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ aba?: string }>;
}) {
  const u = await usuarioAtual();
  const { id } = await params;
  const { aba = "unidades" } = await searchParams;
  const s = await carregarScope(id, u);
  if (!s) notFound();
  const { plano, unidades, cronograma, perdidos, professor, podeEditar } = s;
  const criterios = CRITERIOS_MYP[plano.grupoMYP as GrupoMYP] ?? CRITERIOS_MYP.Interdisciplinary;
  const candidatos = bnccDoPlano(plano.serie, plano.componentesBNCC).map((i) => ({ c: i.c, t: i.t, ut: i.ut }));
  const duracao = Math.max(1, diasEntre(plano.inicio, plano.fim));
  const pos = (d: string) => `${(diasEntre(plano.inicio, d) / duracao) * 100}%`;
  const diferenca = cronograma.aulasDisponiveis - cronograma.aulasPlanejadas;
  const eventoPorData = new Map(s.dias.map((d) => [d.data, d.evento]));
  const ordem = new Map(unidades.map((x, i) => [x.id, i + 1]));
  const resumoPorId = new Map(cronograma.unidades.map((r) => [r.id, r]));

  // linhas do cronograma + aulas perdidas, agrupadas por mês
  const linhas: (DadosLinha | { perdido: true; data: string; evento: string })[] = [
    ...cronograma.linhas.map((l) => ({
      data: l.data,
      diaSemana: NOMES_DIA[diaDaSemana(l.data)].slice(0, 3),
      aulas: l.aulas,
      unidade: l.unidade,
      numeroUnidade: l.unidadeId ? (ordem.get(l.unidadeId) ?? 0) : 0,
      numero: l.numero,
      total: l.totalNaUnidade,
      conteudo: l.conteudo,
      avaliacao: l.avaliacao,
      recursos: l.recursos,
      bncc: l.bncc,
      ajustado: l.ajustado,
      evento: eventoPorData.get(l.data) ?? "",
    })),
    ...perdidos.map((p) => ({ perdido: true as const, data: p.data, evento: p.evento })),
  ].sort((a, b) => a.data.localeCompare(b.data));
  const meses = [...new Set(linhas.map((l) => l.data.slice(0, 7)))];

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
            {plano.componente} · {plano.serie} · {plano.ano}
          </h1>
          <p className="mt-1 text-sm text-muted">
            {professor} · datas da turma {plano.turma} · {formatarData(plano.inicio)} a {formatarData(plano.fim, true)} · {plano.grupoMYP}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {plano.status === "entregue" ? <Selo tom="sucesso">Entregue</Selo> : <Selo tom="alerta">Rascunho</Selo>}
          <a href={`/api/scope/${plano.id}/planilha`} className={classeBotao("primario")}>
            <Download className="size-4" aria-hidden /> Baixar planilha
          </a>
          {podeEditar && (
            <BotaoAcao acao={alternarEntregaScope.bind(null, plano.id)} className={classeBotao("secundario")}>
              <CircleCheck className="size-4" aria-hidden /> {plano.status === "entregue" ? "Voltar para rascunho" : "Marcar como entregue"}
            </BotaoAcao>
          )}
        </div>
      </header>

      <Cartao className="mb-4">
        <div className="grid grid-cols-3 gap-2 text-center sm:text-left">
          <div>
            <p className="text-2xl font-semibold tabular-nums">{cronograma.aulasDisponiveis}</p>
            <p className="text-xs text-muted">aulas no calendário</p>
          </div>
          <div>
            <p className="text-2xl font-semibold tabular-nums">{cronograma.aulasPlanejadas}</p>
            <p className="text-xs text-muted">aulas planejadas</p>
          </div>
          <div>
            <p className={cx("text-2xl font-semibold tabular-nums", diferenca < 0 ? "text-danger" : diferenca > 0 ? "text-warning" : "text-success")}>
              {diferenca === 0 ? "0" : diferenca > 0 ? `+${diferenca}` : diferenca}
            </p>
            <p className="text-xs text-muted">{diferenca < 0 ? "faltam aulas" : diferenca > 0 ? "aulas sobrando" : "tudo encaixado"}</p>
          </div>
        </div>
        {/* linha do ano: onde cada unidade cai no calendário */}
        <div className="mt-4">
          <div className="relative h-7 overflow-hidden rounded-lg bg-surface-2">
            {cronograma.unidades.map(
              (r, i) =>
                r.inicio && (
                  <div
                    key={r.id}
                    title={`${r.titulo}: ${formatarData(r.inicio)} a ${formatarData(r.fim)}`}
                    className={cx("absolute inset-y-0", CORES[i % CORES.length])}
                    style={{ left: pos(r.inicio), width: `calc(${pos(r.fim!)} - ${pos(r.inicio)} + 4px)` }}
                  />
                ),
            )}
            {perdidos.map((p) => (
              <div key={p.data} title={`${formatarData(p.data)}: ${p.evento}`} className="absolute inset-y-0 w-0.5 bg-bg" style={{ left: pos(p.data) }} />
            ))}
            {cronograma.unidades.map(
              (r, i) =>
                r.inicio && (
                  <span
                    key={`rotulo-${r.id}`}
                    className={cx("pointer-events-none absolute inset-y-0 z-10 flex items-center px-1.5 text-xs font-semibold", i % CORES.length ? "text-white" : "text-on-accent")}
                    style={{ left: pos(r.inicio) }}
                  >
                    U{i + 1}
                  </span>
                ),
            )}
          </div>
          <div className="mt-1 flex justify-between text-xs text-muted">
            {[...new Set(s.dias.filter((d) => d.data >= plano.inicio && d.data <= plano.fim).map((d) => d.data.slice(5, 7)))].map((m) => (
              <span key={m}>{MESES[Number(m) - 1].slice(0, 3)}</span>
            ))}
          </div>
          {perdidos.length > 0 && (
            <p className="mt-2 flex items-center gap-1.5 text-xs text-muted">
              <CalendarX className="size-3.5" aria-hidden /> {perdidos.length} dias de aula desta turma caem em feriado, recesso ou férias e já foram descontados.
            </p>
          )}
        </div>
      </Cartao>

      <Abas
        ativo={aba}
        itens={[
          { id: "unidades", rotulo: `Unidades MYP (${unidades.length})`, href: `/scope/${plano.id}` },
          { id: "cronograma", rotulo: `Cronograma (${cronograma.linhas.length} encontros)`, href: `/scope/${plano.id}?aba=cronograma` },
          ...(podeEditar ? [{ id: "cabecalho", rotulo: "Cabeçalho e período", href: `/scope/${plano.id}?aba=cabecalho` }] : []),
        ]}
      />

      {aba === "unidades" && (
        <div className="space-y-3">
          {unidades.length === 0 && <Vazio titulo="Nenhuma unidade" texto="Adicione a primeira unidade para distribuir as aulas do ano." />}
          {unidades.map((x, i) => (
            <EditorUnidade
              key={x.id + x.ordem}
              planoId={plano.id}
              unidade={x}
              numero={i + 1}
              total={unidades.length}
              eixos={plano.eixos}
              criteriosNomes={criterios}
              candidatos={candidatos}
              resumo={resumoPorId.get(x.id)}
              podeEditar={podeEditar}
            />
          ))}
          {podeEditar && (
            <BotaoAcao acao={novaUnidadeScope.bind(null, plano.id)} className={classeBotao("secundario")}>
              <Plus className="size-4" aria-hidden /> Adicionar unidade
            </BotaoAcao>
          )}
        </div>
      )}

      {aba === "cronograma" && (
        <div className="space-y-6">
          <p className="text-sm text-muted">
            Cada dia vem da grade da turma {plano.turma} cruzada com o calendário. Edite um dia só quando precisar: o ajuste fica salvo mesmo
            se as unidades mudarem.
          </p>
          {meses.map((m) => (
            <section key={m}>
              <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-muted">
                {MESES[Number(m.slice(5)) - 1]} {m.slice(0, 4)}
              </h2>
              <ul className="space-y-1.5">
                {linhas
                  .filter((l) => l.data.startsWith(m))
                  .map((l) =>
                    "perdido" in l ? (
                      <li key={l.data} className="flex items-center gap-3 rounded-xl bg-surface-2 px-3 py-2 text-sm text-muted">
                        <span className="w-14 shrink-0 font-semibold tabular-nums">{formatarData(l.data)}</span>
                        <CalendarX className="size-4" aria-hidden /> Sem aula: {l.evento}
                      </li>
                    ) : (
                      <LinhaDia key={l.data} planoId={plano.id} l={l} podeEditar={podeEditar} />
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

      <Cartao className="mt-8">
        <TituloCartao icone={<FileSpreadsheet className="size-4" aria-hidden />}>Planilha no padrão do colégio</TituloCartao>
        <p className="text-sm text-muted">
          Mesmo cabeçalho e mesmas colunas do modelo (Data, Evento, Unidade MYP, Aulas, Conteúdo, Assessment, Recursos, Proposta
          interdisciplinar), uma linha por dia de segunda a sábado, mais uma aba com o detalhe MYP e BNCC de cada unidade.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <a href={`/api/scope/${plano.id}/planilha`} className={classeBotao("primario")}>
            <Download className="size-4" aria-hidden /> Com códigos BNCC no conteúdo
          </a>
          <a href={`/api/scope/${plano.id}/planilha?bncc=nao`} className={classeBotao("secundario")}>
            Sem códigos BNCC
          </a>
        </div>
      </Cartao>
    </>
  );
}
