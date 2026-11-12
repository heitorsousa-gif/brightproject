import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Abas, Cabecalho, Cartao, Vazio, classeBotao, cx } from "@/components/ui";
import { listarCalendario } from "@/lib/data/repositorio";
import { usuarioAtual } from "@/lib/sessao";
import { MESES, diaDaSemana, formatarData, momentoLocal, somarDias } from "@/lib/tempo";
import type { EventoCalendario, TipoEvento } from "@/lib/types";
import { CorEvento, PONTO_EVENTO } from "./cores";

export const metadata: Metadata = { title: "Calendário escolar" };

function deslocarMes(mes: string, n: number) {
  const [a, m] = mes.split("-").map(Number);
  const d = new Date(Date.UTC(a, m - 1 + n, 1));
  return d.toISOString().slice(0, 7);
}

export default async function Calendario({ searchParams }: { searchParams: Promise<{ mes?: string; seg?: string }> }) {
  const u = await usuarioAtual();
  const sp = await searchParams;
  const hoje = momentoLocal().data;
  const mes = /^\d{4}-\d{2}$/.test(sp.mes ?? "") ? sp.mes! : hoje.slice(0, 7);
  const todos = await listarCalendario();
  const segmentos = [...new Set(todos.map((e) => e.segmento).filter((s) => s && s !== "Todos"))].sort();
  const seg = sp.seg ?? "";
  const eventos = todos.filter((e) => !seg || e.segmento === "Todos" || e.segmento === seg);

  const inicioMes = `${mes}-01`;
  const fimMes = somarDias(deslocarMes(mes, 1) + "-01", -1);
  const doMes = eventos.filter((e) => e.fim >= inicioMes && e.inicio <= fimMes);
  // grade começando na segunda-feira
  const recuo = (diaDaSemana(inicioMes) + 6) % 7;
  const primeiro = somarDias(inicioMes, -recuo);
  const semanas = Math.ceil((recuo + Number(fimMes.slice(8))) / 7);
  const dias = Array.from({ length: semanas * 7 }, (_, i) => somarDias(primeiro, i));
  const doDia = (d: string) => doMes.filter((e) => d >= e.inicio && d <= e.fim);
  const [ano, m] = mes.split("-");
  const link = (params: { mes?: string; seg?: string }) => {
    const p = new URLSearchParams({ mes: params.mes ?? mes, ...((params.seg ?? seg) ? { seg: params.seg ?? seg } : {}) });
    return `/calendario?${p}`;
  };
  const tipos = [...new Set(doMes.map((e) => e.tipo))] as TipoEvento[];

  return (
    <>
      <Cabecalho
        titulo="Calendário escolar"
        subtitulo={
          <>
            Mantido pela secretaria na aba Calendario da planilha.
            {u.gestao && " Para mudar uma data, edite a linha correspondente."}
          </>
        }
      />

      {segmentos.length > 0 && (
        <Abas
          ativo={seg || "todos"}
          itens={[{ id: "todos", rotulo: "Todos", href: link({ seg: "" }) }].concat(
            segmentos.map((s) => ({ id: s, rotulo: s, href: link({ seg: s }) })),
          )}
        />
      )}

      <Cartao className="p-3 sm:p-4">
        <div className="mb-3 flex items-center justify-between">
          <Link href={link({ mes: deslocarMes(mes, -1) })} className={classeBotao("fantasma", "px-2")} aria-label="Mês anterior">
            <ChevronLeft className="size-5" />
          </Link>
          <div className="text-center">
            <h2 className="text-lg font-semibold capitalize">
              {MESES[Number(m) - 1]} {ano}
            </h2>
            {mes !== hoje.slice(0, 7) && (
              <Link href={link({ mes: hoje.slice(0, 7) })} className="text-xs text-muted underline">
                voltar para hoje
              </Link>
            )}
          </div>
          <Link href={link({ mes: deslocarMes(mes, 1) })} className={classeBotao("fantasma", "px-2")} aria-label="Próximo mês">
            <ChevronRight className="size-5" />
          </Link>
        </div>

        <div className="grid grid-cols-7 text-center text-xs font-medium text-muted">
          {["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"].map((d) => (
            <div key={d} className="py-1">
              {d}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-px overflow-hidden rounded-xl border border-line bg-line">
          {dias.map((d) => {
            const ev = doDia(d);
            const fora = d.slice(0, 7) !== mes;
            const fds = [0, 6].includes(diaDaSemana(d));
            const feriado = ev.some((e) => e.tipo === "Feriado");
            return (
              <div
                key={d}
                className={cx(
                  "min-h-14 bg-surface p-1 sm:min-h-24 sm:p-1.5",
                  (fds || fora) && "bg-surface-2/70",
                  fora && "opacity-40",
                )}
              >
                <p
                  className={cx(
                    "mb-0.5 flex size-6 items-center justify-center rounded-full text-xs tabular-nums sm:text-sm",
                    d === hoje && "bg-ink font-semibold text-white dark:bg-accent dark:text-on-accent",
                    feriado && d !== hoje && "font-semibold text-danger",
                  )}
                >
                  {Number(d.slice(8))}
                </p>
                <div className="flex flex-wrap gap-0.5 sm:hidden">
                  {ev.slice(0, 3).map((e) => (
                    <span key={e.titulo} className={cx("size-1.5 rounded-full", PONTO_EVENTO[e.tipo])} />
                  ))}
                </div>
                <ul className="hidden space-y-0.5 sm:block">
                  {ev.slice(0, 3).map((e) => (
                    <li key={e.titulo} className="flex items-center gap-1 truncate text-[11px] leading-tight" title={e.titulo}>
                      <span className={cx("size-1.5 shrink-0 rounded-full", PONTO_EVENTO[e.tipo])} />
                      <span className="truncate">{e.titulo}</span>
                    </li>
                  ))}
                  {ev.length > 3 && <li className="text-[11px] text-muted">+{ev.length - 3}</li>}
                </ul>
              </div>
            );
          })}
        </div>
        {tipos.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted">
            {tipos.map((t) => (
              <span key={t} className="inline-flex items-center gap-1">
                <span className={cx("size-2 rounded-full", PONTO_EVENTO[t])} /> {t}
              </span>
            ))}
          </div>
        )}
      </Cartao>

      <h2 className="mt-6 mb-2 text-sm font-semibold uppercase tracking-wide text-muted">Eventos do mês</h2>
      {doMes.length === 0 ? (
        <Vazio titulo="Nenhum evento neste mês" />
      ) : (
        <ul className="space-y-2">
          {doMes.map((e: EventoCalendario) => (
            <li
              key={e.inicio + e.titulo}
              className={cx("flex items-center gap-3 rounded-xl border border-line bg-surface px-3 py-2.5", e.fim < hoje && "opacity-60")}
            >
              <div className="w-20 shrink-0 text-sm font-medium tabular-nums">
                {formatarData(e.inicio)}
                {e.fim !== e.inicio && <span className="text-muted"> a {formatarData(e.fim)}</span>}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">{e.titulo}</p>
                {(e.observacao || e.segmento !== "Todos") && (
                  <p className="text-xs text-muted">{[e.segmento !== "Todos" && e.segmento, e.observacao].filter(Boolean).join(" · ")}</p>
                )}
              </div>
              <CorEvento tipo={e.tipo} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
