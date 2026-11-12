import type { Metadata } from "next";
import Link from "next/link";
import { Fingerprint } from "lucide-react";
import { COR_TIPO, ItemAgenda } from "@/components/item-agenda";
import { Cabecalho, Vazio, campoAuto, classeBotao, cx } from "@/components/ui";
import { listarHorarios, listarJornadas, listarPessoas } from "@/lib/data/repositorio";
import { usuarioAtual } from "@/lib/sessao";
import { NOMES_DIA, horaParaMinutos, momentoLocal } from "@/lib/tempo";
import type { DiaSemana, Horario, JornadaPonto, TipoHorario } from "@/lib/types";

export const metadata: Metadata = { title: "Minha semana" };

function Jornada({ j }: { j?: JornadaPonto }) {
  if (!j?.entrada) return null;
  return (
    <p className="mb-2 flex items-center gap-1.5 text-xs text-muted">
      <Fingerprint className="size-3.5" aria-hidden />
      Ponto {j.entrada}
      {j.saida ? `–${j.saida}` : j.saidaIntervalo ? `–${j.saidaIntervalo}` : ""}
    </p>
  );
}

function resumoHoras(h: Horario[]) {
  const min = (t: TipoHorario) =>
    h.filter((x) => x.tipo === t).reduce((s, x) => s + ((horaParaMinutos(x.fim) ?? 0) - (horaParaMinutos(x.inicio) ?? 0)), 0);
  const fmt = (m: number) => `${Math.floor(m / 60)}h${m % 60 ? String(m % 60).padStart(2, "0") : ""}`;
  return [
    { rotulo: "Aulas", valor: h.filter((x) => x.tipo === "Aula").length, extra: fmt(min("Aula")), tipo: "Aula" as const },
    { rotulo: "Planejamento", valor: fmt(min("Planejamento")), tipo: "Planejamento" as const },
    { rotulo: "Reuniões", valor: fmt(min("Reunião")), tipo: "Reunião" as const },
    { rotulo: "Plantões", valor: fmt(min("Plantão")), tipo: "Plantão" as const },
  ];
}

export default async function Agenda({ searchParams }: { searchParams: Promise<{ dia?: string; pessoa?: string }> }) {
  const u = await usuarioAtual();
  const sp = await searchParams;
  const agora = momentoLocal();
  const pessoas = u.gestao ? await listarPessoas() : [];
  const alvo = u.gestao && sp.pessoa ? sp.pessoa : u.email;
  const nomeAlvo = pessoas.find((p) => p.email === alvo)?.nome;
  const [horarios, jornadas] = await Promise.all([listarHorarios(alvo), listarJornadas(alvo)]);

  const dias = ([1, 2, 3, 4, 5, 6, 0] as DiaSemana[]).filter(
    (d) => d >= 1 && d <= 5 ? true : horarios.some((h) => h.dia === d) || jornadas.some((j) => j.dia === d && j.entrada),
  );
  const pedido = Number(sp.dia);
  const diaSel = (dias.includes(pedido as DiaSemana) ? pedido : dias.includes(agora.dia) ? agora.dia : 1) as DiaSemana;
  const doDia = (d: DiaSemana) => horarios.filter((h) => h.dia === d);
  const jornadaDe = (d: DiaSemana) => jornadas.find((j) => j.dia === d);
  const q = (d: DiaSemana) => `/agenda?dia=${d}${sp.pessoa ? `&pessoa=${encodeURIComponent(sp.pessoa)}` : ""}`;

  return (
    <>
      <Cabecalho
        titulo={nomeAlvo && alvo !== u.email ? `Semana de ${nomeAlvo}` : "Minha semana"}
        subtitulo="Aulas, planejamento, reuniões e plantões. Os horários vêm da planilha montada pela coordenação."
        acao={
          u.gestao && (
            <form className="flex gap-2">
              <select name="pessoa" defaultValue={alvo} className={campoAuto}>
                {pessoas.map((p) => (
                  <option key={p.email} value={p.email}>
                    {p.nome}
                  </option>
                ))}
              </select>
              <button className={classeBotao("secundario")}>Ver</button>
            </form>
          )
        }
      />

      {horarios.length === 0 ? (
        <Vazio titulo="Nenhum horário cadastrado" texto="Quando a coordenação preencher a aba Horarios da planilha, sua semana aparece aqui." />
      ) : (
        <>
          <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {resumoHoras(horarios).map((r) => (
              <div key={r.rotulo} className={cx("rounded-xl border-l-4 px-3 py-2", COR_TIPO[r.tipo])}>
                <p className="text-lg font-semibold tabular-nums">
                  {r.valor}
                  {r.extra && <span className="ml-1 text-xs font-normal text-muted">({r.extra})</span>}
                </p>
                <p className="text-xs text-muted">{r.rotulo} por semana</p>
              </div>
            ))}
          </div>

          {/* Celular: um dia por vez */}
          <div className="lg:hidden">
            <nav className="mb-3 grid grid-flow-col gap-1" aria-label="Dias da semana">
              {dias.map((d) => (
                <Link
                  key={d}
                  href={q(d)}
                  scroll={false}
                  aria-current={d === diaSel ? "page" : undefined}
                  className={cx(
                    "rounded-xl py-2 text-center text-sm font-medium",
                    d === diaSel ? "bg-ink text-white dark:bg-accent dark:text-on-accent" : "border border-line bg-surface text-muted",
                    d === agora.dia && d !== diaSel && "border-accent text-text",
                  )}
                >
                  {NOMES_DIA[d].slice(0, 3)}
                </Link>
              ))}
            </nav>
            <Jornada j={jornadaDe(diaSel)} />
            {doDia(diaSel).length ? (
              <ul className="space-y-1.5">
                {doDia(diaSel).map((h, i) => (
                  <ItemAgenda key={i} h={h} />
                ))}
              </ul>
            ) : (
              <Vazio titulo="Dia livre" />
            )}
          </div>

          {/* Computador: semana inteira */}
          <div className="hidden gap-3 lg:grid" style={{ gridTemplateColumns: `repeat(${dias.length}, minmax(0, 1fr))` }}>
            {dias.map((d) => (
              <section key={d} className={cx("rounded-2xl border bg-surface p-3", d === agora.dia ? "border-accent" : "border-line")}>
                <h2 className="mb-1 text-sm font-semibold">
                  {NOMES_DIA[d]}
                  {d === agora.dia && <span className="ml-1.5 text-xs font-normal text-accent-strong">hoje</span>}
                </h2>
                <Jornada j={jornadaDe(d)} />
                <ul className="space-y-1.5">
                  {doDia(d).map((h, i) => (
                    <ItemAgenda key={i} h={h} />
                  ))}
                </ul>
              </section>
            ))}
          </div>
        </>
      )}
    </>
  );
}
