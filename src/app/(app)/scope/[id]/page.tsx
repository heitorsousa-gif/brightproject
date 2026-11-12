import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarX, CircleCheck, Download, FileSpreadsheet } from "lucide-react";
import { BotaoAcao } from "@/components/botao-acao";
import { Abas, Cartao, Selo, TituloCartao, classeBotao, cx } from "@/components/ui";
import { componentesBNCC } from "@/lib/curriculo/bncc";
import { CRITERIOS_MYP, GRUPOS_MYP, type GrupoMYP } from "@/lib/scope/disciplinas";
import { bnccDoPlano, carregarScope } from "@/lib/scope/servico";
import { usuarioAtual } from "@/lib/sessao";
import { MESES, NOMES_DIA, diaDaSemana, formatarData } from "@/lib/tempo";
import { alternarEntregaScope } from "../acoes";
import { ListaAulas } from "./aulas";
import { EditorUnidade, NovaUnidade } from "./editor-unidade";
import { FormCabecalho } from "./form-cabecalho";

export const metadata: Metadata = { title: "SCOPE" };

export default async function ScopeDetalhe({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ aba?: string }> }) {
  const u = await usuarioAtual();
  const { id } = await params;
  const { aba = "aulas" } = await searchParams;
  const s = await carregarScope(id, u);
  if (!s) notFound();
  const { plano, unidades, cronograma, perdidos, professor, podeEditar, programa } = s;
  const criterios = CRITERIOS_MYP[plano.grupoMYP as GrupoMYP] ?? CRITERIOS_MYP.Interdisciplinary;
  const candidatos = bnccDoPlano(plano.serie, plano.componentesBNCC).map((i) => ({ c: i.c, t: i.t, ut: i.ut }));
  const pct = cronograma.total ? Math.round((cronograma.preenchidas / cronograma.total) * 100) : 0;
  const proximaVazia = cronograma.linhas.find((l) => !l.registro)?.data ?? null;
  const linhas = cronograma.linhas.map((l) => ({ ...l, diaSemana: NOMES_DIA[diaDaSemana(l.data)].slice(0, 3) }));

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
            {professor} · datas da turma {plano.turma} · {formatarData(plano.inicio)} a {formatarData(plano.fim, true)} · {programa}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {plano.status === "entregue" ? <Selo tom="sucesso">Entregue</Selo> : <Selo tom="info">Em preenchimento</Selo>}
          <a href={`/api/scope/${plano.id}/planilha`} className={classeBotao("primario")}>
            <Download className="size-4" aria-hidden /> Baixar planilha
          </a>
          {podeEditar && (
            <BotaoAcao acao={alternarEntregaScope.bind(null, plano.id)} className={classeBotao("secundario")}>
              <CircleCheck className="size-4" aria-hidden /> {plano.status === "entregue" ? "Voltar a editar" : "Marcar como entregue"}
            </BotaoAcao>
          )}
        </div>
      </header>

      <Cartao className="mb-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <p>
            <span className="text-2xl font-semibold tabular-nums">{cronograma.preenchidas}</span>
            <span className="text-muted"> de {cronograma.total} aulas preenchidas</span>
          </p>
          <p className="text-sm text-muted">{cronograma.aulasNoAno} aulas no ano, já sem feriados, recesso e férias</p>
        </div>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-surface-2">
          <div className="h-full rounded-full bg-accent" style={{ width: `${pct}%` }} />
        </div>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {cronograma.porMes.map((m) => (
            <a
              key={m.mes}
              href={`/scope/${plano.id}#mes-${m.mes}`}
              className={cx(
                "rounded-lg border px-2 py-1 text-xs tabular-nums",
                m.preenchidas === m.total ? "border-success/40 bg-success-soft text-success" : m.preenchidas ? "border-accent/40 bg-accent-soft" : "border-line text-muted",
              )}
            >
              {MESES[Number(m.mes.slice(5)) - 1].slice(0, 3)} {m.preenchidas}/{m.total}
            </a>
          ))}
        </div>
        {perdidos.length > 0 && (
          <p className="mt-3 flex items-center gap-1.5 text-xs text-muted">
            <CalendarX className="size-3.5" aria-hidden /> {perdidos.length} dias de aula desta turma caem em feriado, recesso ou férias e já ficaram de fora.
          </p>
        )}
        {cronograma.foraDoCalendario.length > 0 && (
          <p className="mt-2 text-xs text-warning">
            {cronograma.foraDoCalendario.length} aula(s) preenchida(s) em dia que deixou de ter aula:{" "}
            {cronograma.foraDoCalendario.map((a) => formatarData(a.data)).join(", ")}. Confira o calendário.
          </p>
        )}
      </Cartao>

      <Abas
        ativo={aba}
        itens={[
          { id: "aulas", rotulo: `Aulas (${cronograma.total})`, href: `/scope/${plano.id}` },
          { id: "unidades", rotulo: `Unidades ${programa} (${unidades.length})`, href: `/scope/${plano.id}?aba=unidades` },
          ...(podeEditar ? [{ id: "cabecalho", rotulo: "Cabeçalho e período", href: `/scope/${plano.id}?aba=cabecalho` }] : []),
        ]}
      />

      {aba === "aulas" && (
        <>
          {cronograma.preenchidas === 0 && podeEditar && (
            <p className="mb-4 rounded-xl bg-accent-soft px-4 py-3 text-sm">
              As datas já estão aqui, tiradas da grade da turma {plano.turma} e do calendário. Clique em <b>Preencher</b> em qualquer aula para
              começar. Depois de salvar, use <b>Salvar e ir para a próxima</b> para seguir mais rápido.
            </p>
          )}
          <ListaAulas
            planoId={plano.id}
            linhas={linhas}
            perdidos={perdidos.map((p) => ({ data: p.data, evento: p.evento }))}
            unidades={unidades.map((x) => ({ id: x.id, titulo: x.titulo, bncc: x.bncc }))}
            candidatos={candidatos}
            criteriosNomes={criterios}
            programa={programa}
            podeEditar={podeEditar}
          />
        </>
      )}

      {aba === "unidades" && (
        <div className="space-y-3">
          <p className="text-sm text-muted">
            Unidades são opcionais. Elas guardam os elementos do {programa} e aparecem como opção em cada aula. Também podem ser criadas direto
            na aula, em &quot;+ Nova unidade&quot;.
          </p>
          {unidades.map((x, i) => (
            <EditorUnidade
              key={x.id + x.ordem}
              planoId={plano.id}
              programa={programa}
              unidade={x}
              numero={i + 1}
              total={unidades.length}
              eixos={plano.eixos}
              criteriosNomes={criterios}
              candidatos={candidatos}
              resumo={cronograma.porUnidade.find((r) => r.id === x.id)}
              textoAulas={cronograma.linhas
                .filter((l) => l.registro?.unidadeId === x.id)
                .map((l) => l.registro!.conteudo)
                .join(" ")}
              proximaVazia={proximaVazia}
              podeEditar={podeEditar}
            />
          ))}
          {podeEditar && <NovaUnidade planoId={plano.id} programa={programa} />}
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
          Mesmo cabeçalho e colunas do modelo (Data, Evento, Unidade {programa}, Aulas, Conteúdo, Assessment, Recursos, Proposta interdisciplinar),
          uma linha por dia de segunda a sábado. Aulas ainda não preenchidas saem em branco.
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
