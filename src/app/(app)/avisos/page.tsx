import type { Metadata } from "next";
import Link from "next/link";
import { CalendarClock, Fingerprint, Inbox, ListChecks } from "lucide-react";
import { PainelNotificacoes } from "@/components/notificacoes";
import { Cabecalho, Cartao, TituloCartao, Vazio } from "@/components/ui";
import { lerConfig, listarEnvios } from "@/lib/data/repositorio";
import { usuarioAtual } from "@/lib/sessao";
import { NOMES_DIA, formatarData } from "@/lib/tempo";
import { NOMES_MARCACAO } from "@/lib/types";
import { chavePublicaVapid } from "@/lib/notificacoes/push";

export const metadata: Metadata = { title: "Avisos" };

const ICONE = { resumo: ListChecks, prazo: CalendarClock, ponto: Fingerprint } as const;

export default async function Avisos() {
  const u = await usuarioAtual();
  const [envios, c] = await Promise.all([listarEnvios(u.email), lerConfig()]);
  const recentes = envios.filter((e) => e.titulo).sort((a, b) => b.enviadoEm.localeCompare(a.enviadoEm)).slice(0, 40);
  const dias = c.diasEnvio.map((d) => NOMES_DIA[d].slice(0, 3).toLowerCase()).join(", ");

  return (
    <>
      <Cabecalho titulo="Avisos" subtitulo="As notificações chegam direto no celular ou computador, sem depender de e-mail, Chat ou WhatsApp." />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Cartao>
          <TituloCartao>Neste aparelho</TituloCartao>
          <PainelNotificacoes chavePublica={chavePublicaVapid()} />
          <p className="mt-4 text-xs text-muted">Ligue em cada aparelho onde quiser receber (celular, notebook, Chromebook).</p>
        </Cartao>
        <Cartao>
          <TituloCartao>Quando os avisos chegam</TituloCartao>
          <ul className="space-y-2 text-sm">
            <li>
              <b>Resumo das pendências:</b> {c.horaResumo}, nos dias {dias}.
            </li>
            <li>
              <b>Prazo chegando:</b> {c.horaAlertaPrazo}, quando faltam{" "}
              {c.diasAlertaPrazo.map((d) => (d === 0 ? "0 (no dia)" : d)).join(", ")} dias.
            </li>
            <li>
              <b>Ponto:</b> {c.pontoAntecedenciaMin} min antes de{" "}
              {c.pontoMarcacoes.map((m) => NOMES_MARCACAO[m].toLowerCase()).join(", ") || "nenhuma marcação"}.
            </li>
          </ul>
          <p className="mt-3 rounded-xl bg-surface-2 px-3 py-2 text-xs text-muted">
            Nada de pendência é enviado fora do horário {c.janelaInicio} às {c.janelaFim}, nem em feriados. Durante recesso e férias
            os professores não recebem avisos.
          </p>
        </Cartao>
      </div>

      <h2 className="mt-6 mb-2 text-sm font-semibold uppercase tracking-wide text-muted">Últimos avisos</h2>
      {recentes.length === 0 ? (
        <Vazio icone={<Inbox className="size-8" aria-hidden />} titulo="Nenhum aviso ainda" />
      ) : (
        <ul className="space-y-2">
          {recentes.map((e) => {
            const Icone = ICONE[e.tipo as keyof typeof ICONE] ?? Inbox;
            return (
              <li key={e.chave}>
                <Link href={e.url || "/"} className="flex gap-3 rounded-2xl border border-line bg-surface p-3.5 hover:border-accent">
                  <Icone className="mt-0.5 size-5 shrink-0 text-muted" aria-hidden />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <p className="font-medium">{e.titulo}</p>
                      <p className="shrink-0 text-xs text-muted tabular-nums">
                        {formatarData(e.enviadoEm.slice(0, 10))} {e.enviadoEm.slice(11, 16)}
                      </p>
                    </div>
                    <p className="text-sm text-muted">{e.corpo}</p>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
