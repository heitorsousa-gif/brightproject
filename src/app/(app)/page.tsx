import Link from "next/link";
import { CalendarClock, CalendarDays, ChevronRight, Fingerprint, ListChecks } from "lucide-react";
import { FaixaNotificacoes } from "@/components/notificacoes";
import { CartaoPlataforma } from "@/components/plataformas";
import { ItemAgenda } from "@/components/item-agenda";
import { Cartao, Selo, TituloCartao, Vazio } from "@/components/ui";
import {
  listarCalendario,
  listarHorarios,
  listarJornadas,
  listarPendencias,
  listarPlataformas,
} from "@/lib/data/repositorio";
import { eventosDaPessoa, situacaoDoDia } from "@/lib/notificacoes/planejador";
import { ordenarPorPrazo, situacaoPrazo } from "@/lib/pendencias";
import { usuarioAtual } from "@/lib/sessao";
import { formatarData, formatarDataLonga, horaParaMinutos, momentoLocal, somarDias } from "@/lib/tempo";
import { NOMES_MARCACAO, type Marcacao } from "@/lib/types";
import { CorEvento } from "./calendario/cores";
import { InicioGestao } from "./inicio-gestao";
import { chavePublicaVapid } from "@/lib/notificacoes/push";

function saudacao(min: number) {
  if (min < 12 * 60) return "Bom dia";
  if (min < 18 * 60) return "Boa tarde";
  return "Boa noite";
}

export default async function Inicio() {
  const u = await usuarioAtual();
  if (u.gestao) return <InicioGestao u={u} />;
  const agora = momentoLocal();
  const [pendencias, horarios, jornadas, calendario, plataformas] = await Promise.all([
    listarPendencias(u.email),
    listarHorarios(u.email),
    listarJornadas(u.email),
    listarCalendario(),
    listarPlataformas(u.pessoa),
  ]);
  const atalhos = plataformas.filter((p) => p.destaque).slice(0, 8);

  const abertas = pendencias.filter((p) => !p.concluida && !p.sinalizada).sort(ordenarPorPrazo);
  const atrasadas = abertas.filter((p) => p.prazo && p.prazo < agora.data).length;
  const hoje = horarios.filter((h) => h.dia === agora.dia);
  const jornada = jornadas.find((j) => j.dia === agora.dia);
  const situacao = u.pessoa ? situacaoDoDia(calendario, u.pessoa, agora.data) : { semAvisos: false, motivo: undefined };
  const eventosHoje = u.pessoa ? eventosDaPessoa(calendario, u.pessoa, agora.data) : [];
  const alvos = u.pessoa ? [u.pessoa.segmento, ...u.pessoa.grupos].map((s) => s.toLowerCase()) : [];
  const proximos = calendario
    .filter((e) => e.fim >= agora.data && e.inicio <= somarDias(agora.data, 45))
    .filter((e) => ["todos", ""].includes(e.segmento.toLowerCase()) || alvos.includes(e.segmento.toLowerCase()))
    .slice(0, 4);

  return (
    <>
      <div className="mb-5">
        <p className="text-sm text-muted">{formatarDataLonga(agora.data)}</p>
        <h1 className="text-2xl font-semibold tracking-tight">
          {saudacao(agora.minutos)}, {u.primeiroNome}
        </h1>
        {eventosHoje.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {eventosHoje.map((e) => (
              <CorEvento key={e.titulo} tipo={e.tipo}>
                {e.titulo}
              </CorEvento>
            ))}
          </div>
        )}
      </div>

      <FaixaNotificacoes chavePublica={chavePublicaVapid()} />

      {atalhos.length > 0 && (
        <section className="mb-5">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">Atalhos</h2>
            <Link href="/plataformas" className="text-sm text-muted hover:text-text">
              Todas as plataformas
            </Link>
          </div>
          <ul className="grid grid-cols-2 gap-2 lg:grid-cols-4">
            {atalhos.map((p) => (
              <li key={p.nome} className="min-w-0">
                <CartaoPlataforma p={p} compacto />
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Cartao className="md:row-span-2">
          <TituloCartao
            icone={<ListChecks className="size-4" aria-hidden />}
            acao={
              <Link href="/pendencias" className="text-sm text-muted hover:text-text">
                Ver todas
              </Link>
            }
          >
            Pendências
          </TituloCartao>
          {abertas.length === 0 ? (
            <Vazio titulo="Nenhuma pendência aberta" texto="Quando a coordenação ou a secretaria lançar algo, aparece aqui." />
          ) : (
            <>
              <p className="mb-3 text-3xl font-semibold tabular-nums">
                {abertas.length}
                <span className="ml-2 text-sm font-normal text-muted">
                  {abertas.length === 1 ? "aberta" : "abertas"}
                  {atrasadas > 0 && <span className="text-danger"> · {atrasadas} atrasada{atrasadas > 1 && "s"}</span>}
                </span>
              </p>
              <ul className="divide-y divide-line">
                {abertas.slice(0, 5).map((p) => {
                  const s = situacaoPrazo(p.prazo, agora.data);
                  return (
                    <li key={p.id}>
                      <Link href="/pendencias" className="flex items-center justify-between gap-3 py-2.5 hover:opacity-80">
                        <span className="min-w-0 truncate text-sm font-medium">{p.titulo}</span>
                        <Selo tom={s.tom}>{s.rotulo}</Selo>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </Cartao>

        <Cartao>
          <TituloCartao
            icone={<CalendarClock className="size-4" aria-hidden />}
            acao={
              <Link href="/agenda" className="text-sm text-muted hover:text-text">
                Semana
              </Link>
            }
          >
            Hoje
          </TituloCartao>
          {situacao.semAvisos ? (
            <Vazio titulo={situacao.motivo ?? "Sem expediente"} texto="Aproveite o descanso." />
          ) : hoje.length === 0 ? (
            <Vazio titulo="Nada na agenda de hoje" />
          ) : (
            <ul className="space-y-1.5">
              {hoje.map((h, i) => {
                const ini = horaParaMinutos(h.inicio)!;
                const fim = horaParaMinutos(h.fim) ?? ini;
                return <ItemAgenda key={i} h={h} agora={agora.minutos >= ini && agora.minutos < fim} />;
              })}
            </ul>
          )}
        </Cartao>

        <Cartao>
          <TituloCartao
            icone={<Fingerprint className="size-4" aria-hidden />}
            acao={
              <Link href="/ponto" className="text-sm text-muted hover:text-text">
                Detalhes
              </Link>
            }
          >
            Ponto hoje
          </TituloCartao>
          {jornada && !situacao.semAvisos ? (
            <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {(Object.keys(NOMES_MARCACAO) as Marcacao[])
                .filter((m) => jornada[m])
                .map((m) => {
                  const passou = agora.minutos > horaParaMinutos(jornada[m])!;
                  return (
                    <div key={m} className={`rounded-xl bg-surface-2 px-3 py-2 ${passou ? "opacity-60" : ""}`}>
                      <dt className="text-xs text-muted">{NOMES_MARCACAO[m]}</dt>
                      <dd className="text-lg font-semibold tabular-nums">{jornada[m]}</dd>
                    </div>
                  );
                })}
            </dl>
          ) : (
            <Vazio titulo="Sem jornada cadastrada para hoje" />
          )}
        </Cartao>

        <Cartao className="md:col-span-2">
          <TituloCartao
            icone={<CalendarDays className="size-4" aria-hidden />}
            acao={
              <Link href="/calendario" className="text-sm text-muted hover:text-text">
                Calendário
              </Link>
            }
          >
            Próximos eventos
          </TituloCartao>
          {proximos.length === 0 ? (
            <Vazio titulo="Nada nos próximos 45 dias" />
          ) : (
            <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {proximos.map((e) => (
                <li key={e.inicio + e.titulo} className="flex items-center gap-3 rounded-xl bg-surface-2 px-3 py-2">
                  <div className="w-12 shrink-0 text-center">
                    <p className="text-lg leading-none font-semibold tabular-nums">{e.inicio.slice(8)}</p>
                    <p className="text-[11px] uppercase text-muted">
                      {new Date(e.inicio + "T12:00").toLocaleString("pt-BR", { month: "short" }).replace(".", "")}
                    </p>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{e.titulo}</p>
                    <p className="text-xs text-muted">
                      {e.fim !== e.inicio ? `até ${formatarData(e.fim)} · ` : ""}
                      {e.segmento}
                    </p>
                  </div>
                  <CorEvento tipo={e.tipo} />
                  <ChevronRight className="size-4 text-muted" aria-hidden />
                </li>
              ))}
            </ul>
          )}
        </Cartao>
      </div>
    </>
  );
}
