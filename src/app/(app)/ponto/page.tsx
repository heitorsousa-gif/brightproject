import type { Metadata } from "next";
import { BellRing, Info } from "lucide-react";
import { Cabecalho, Cartao, TituloCartao, Vazio, cx } from "@/components/ui";
import { lerConfig, listarCalendario, listarJornadas } from "@/lib/data/repositorio";
import { situacaoDoDia } from "@/lib/notificacoes/planejador";
import { usuarioAtual } from "@/lib/sessao";
import { NOMES_DIA, horaParaMinutos, minutosParaHora, momentoLocal } from "@/lib/tempo";
import { NOMES_MARCACAO, type DiaSemana, type Marcacao } from "@/lib/types";

export const metadata: Metadata = { title: "Ponto" };

const MARCACOES = Object.keys(NOMES_MARCACAO) as Marcacao[];

export default async function Ponto() {
  const u = await usuarioAtual();
  const agora = momentoLocal();
  const [jornadas, config, calendario] = await Promise.all([listarJornadas(u.email), lerConfig(), listarCalendario()]);
  const hoje = jornadas.find((j) => j.dia === agora.dia);
  const situacao = u.pessoa ? situacaoDoDia(calendario, u.pessoa, agora.data) : { semAvisos: false, motivo: undefined };

  const proxima = hoje && !situacao.semAvisos
    ? MARCACOES.filter((m) => hoje[m] && horaParaMinutos(hoje[m])! >= agora.minutos)[0]
    : undefined;
  const colunas = MARCACOES.filter((m) => jornadas.some((j) => j[m]));

  return (
    <>
      <Cabecalho titulo="Ponto eletrônico" subtitulo="Seus horários de registro, conforme cadastrados pelo RH/secretaria." />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Cartao>
          <TituloCartao>Hoje, {NOMES_DIA[agora.dia].toLowerCase()}</TituloCartao>
          {situacao.semAvisos ? (
            <Vazio titulo={situacao.motivo ?? "Sem expediente"} />
          ) : !hoje ? (
            <Vazio titulo="Sem jornada cadastrada para hoje" />
          ) : (
            <>
              {proxima ? (
                <div className="mb-3 rounded-xl bg-accent-soft px-4 py-3">
                  <p className="text-sm text-muted">Próximo registro</p>
                  <p className="text-3xl font-semibold tabular-nums">{hoje[proxima]}</p>
                  <p className="text-sm">{NOMES_MARCACAO[proxima]}</p>
                </div>
              ) : (
                <p className="mb-3 rounded-xl bg-success-soft px-4 py-3 text-sm text-success">Todos os registros de hoje já passaram.</p>
              )}
              <dl className="grid grid-cols-2 gap-2">
                {MARCACOES.filter((m) => hoje[m]).map((m) => (
                  <div key={m} className="rounded-xl bg-surface-2 px-3 py-2">
                    <dt className="text-xs text-muted">{NOMES_MARCACAO[m]}</dt>
                    <dd className="font-semibold tabular-nums">{hoje[m]}</dd>
                  </div>
                ))}
              </dl>
            </>
          )}
        </Cartao>

        <Cartao>
          <TituloCartao icone={<BellRing className="size-4" aria-hidden />}>Lembretes</TituloCartao>
          {config.pontoMarcacoes.length === 0 ? (
            <p className="text-sm text-muted">Os lembretes de ponto estão desligados no momento.</p>
          ) : (
            <p className="text-sm">
              Você recebe uma notificação <b>{config.pontoAntecedenciaMin} minutos antes</b> de:{" "}
              {config.pontoMarcacoes.map((m) => NOMES_MARCACAO[m].toLowerCase()).join(", ")}.
            </p>
          )}
          {hoje && config.pontoMarcacoes.some((m) => hoje[m]) && !situacao.semAvisos && (
            <p className="mt-2 text-sm text-muted">
              Hoje:{" "}
              {config.pontoMarcacoes
                .filter((m) => hoje[m])
                .map((m) => `às ${minutosParaHora(horaParaMinutos(hoje[m])! - config.pontoAntecedenciaMin)}`)
                .join(", ")}
            </p>
          )}
          <p className="mt-4 flex gap-2 rounded-xl bg-surface-2 px-3 py-2.5 text-xs text-muted">
            <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
            O app só lembra. O registro continua sendo feito no relógio ou sistema de ponto oficial do colégio. Em feriados não
            há lembrete.
          </p>
        </Cartao>
      </div>

      <Cartao className="mt-4 overflow-x-auto">
        <TituloCartao>Jornada da semana</TituloCartao>
        {jornadas.length === 0 ? (
          <Vazio titulo="Nenhuma jornada cadastrada" texto="A secretaria preenche a aba Ponto da planilha com os seus horários." />
        ) : (
          <table className="w-full min-w-[420px] text-sm">
            <thead>
              <tr className="text-left text-xs text-muted">
                <th className="py-2 pr-3 font-medium">Dia</th>
                {colunas.map((m) => (
                  <th key={m} className="py-2 pr-3 font-medium">
                    {NOMES_MARCACAO[m]}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {jornadas.map((j) => (
                <tr key={j.dia} className={cx(j.dia === agora.dia && "bg-accent-soft/60")}>
                  <td className="py-2 pr-3 font-medium">{NOMES_DIA[j.dia as DiaSemana]}</td>
                  {colunas.map((m) => (
                    <td key={m} className="py-2 pr-3 tabular-nums">
                      {j[m] || <span className="text-muted">–</span>}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Cartao>
    </>
  );
}
