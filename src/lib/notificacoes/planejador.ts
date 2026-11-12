/**
 * Decide quais avisos devem sair agora. É uma função pura (sem rede, sem planilha),
 * chamada pelo agendador a cada poucos minutos. O controle de duplicidade é feito
 * pela chave de cada aviso: uma chave já enviada nunca sai de novo.
 */
import { diasEntre, formatarData, horaParaMinutos, momentoLocal } from "../tempo";
import {
  type ConfigApp,
  type EventoCalendario,
  type JornadaPonto,
  NOMES_MARCACAO,
  type Pendencia,
  type Pessoa,
} from "../types";

export type TipoAviso = "resumo" | "prazo" | "ponto";

export interface Aviso {
  chave: string;
  email: string;
  tipo: TipoAviso;
  titulo: string;
  corpo: string;
  url: string;
}

export interface EntradaPlanejador {
  agora: Date;
  config: ConfigApp;
  pessoas: Pessoa[];
  pendencias: Pendencia[];
  jornadas: JornadaPonto[];
  calendario: EventoCalendario[];
  jaEnviadas: Set<string>;
  /** Minutos de tolerância para o agendador que roda em intervalos (padrão 15). */
  toleranciaMin?: number;
}

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

/** Eventos do calendário que valem para a pessoa na data. */
export function eventosDaPessoa(calendario: EventoCalendario[], pessoa: Pessoa, data: string) {
  const alvos = [pessoa.segmento, ...pessoa.grupos].map((s) => s.toLowerCase());
  return calendario.filter((e) => {
    if (data < e.inicio || data > e.fim) return false;
    const seg = e.segmento.toLowerCase();
    return seg === "todos" || seg === "" || alvos.includes(seg);
  });
}

/**
 * Situação do dia para a pessoa.
 * Feriado: ninguém recebe nada.
 * Recesso e férias: professores não recebem nada; os demais funcionários seguem normalmente.
 */
export function situacaoDoDia(calendario: EventoCalendario[], pessoa: Pessoa, data: string) {
  const eventos = eventosDaPessoa(calendario, pessoa, data);
  const feriado = eventos.find((e) => e.tipo === "Feriado");
  const pausa = eventos.find((e) => e.tipo === "Recesso" || e.tipo === "Férias");
  const docente = pessoa.perfil === "professor";
  const motivo = feriado?.titulo ?? (docente ? pausa?.titulo : undefined);
  return { semAvisos: !!motivo, motivo };
}

function descreverPrazo(dias: number): string {
  if (dias < 0) return dias === -1 ? "venceu ontem" : `venceu há ${-dias} dias`;
  if (dias === 0) return "vence hoje";
  if (dias === 1) return "vence amanhã";
  return `vence em ${dias} dias`;
}

export function planejarAvisos(e: EntradaPlanejador): Aviso[] {
  const agora = momentoLocal(e.agora);
  const { config: c } = e;
  const tolerancia = e.toleranciaMin ?? 15;
  const avisos: Aviso[] = [];
  const add = (a: Aviso) => {
    if (!e.jaEnviadas.has(a.chave)) avisos.push(a);
  };

  const inicioJanela = horaParaMinutos(c.janelaInicio) ?? 0;
  const fimJanela = horaParaMinutos(c.janelaFim) ?? 24 * 60;
  const dentroDaJanela = agora.minutos >= inicioJanela && agora.minutos <= fimJanela;
  const diaDeEnvio = c.diasEnvio.includes(agora.dia);

  for (const pessoa of e.pessoas) {
    const { semAvisos } = situacaoDoDia(e.calendario, pessoa, agora.data);
    if (semAvisos) continue;

    // ---------- Pendências (resumo diário e alerta de prazo) ----------
    if (dentroDaJanela && diaDeEnvio) {
      const abertas = e.pendencias
        .filter((p) => p.email === pessoa.email && !p.concluida && !p.sinalizada)
        .map((p) => ({ ...p, dias: p.prazo ? diasEntre(agora.data, p.prazo) : null }))
        .sort((a, b) => (a.dias ?? 9999) - (b.dias ?? 9999));

      const horaResumo = horaParaMinutos(c.horaResumo);
      if (abertas.length && horaResumo !== null && agora.minutos >= horaResumo) {
        const atrasadas = abertas.filter((p) => p.dias !== null && p.dias < 0).length;
        const hoje = abertas.filter((p) => p.dias === 0).length;
        const semana = abertas.filter((p) => p.dias !== null && p.dias > 0 && p.dias <= 7).length;
        const partes = [
          atrasadas && plural(atrasadas, "atrasada", "atrasadas"),
          hoje && plural(hoje, "vence hoje", "vencem hoje"),
          semana && `${semana} nos próximos 7 dias`,
        ].filter(Boolean);
        const proxima = abertas.find((p) => p.dias === null || p.dias >= 0);
        if (proxima) partes.push(`Próxima: ${proxima.titulo}${proxima.prazo ? ` (até ${formatarData(proxima.prazo)})` : ""}`);
        add({
          chave: `resumo:${pessoa.email}:${agora.data}`,
          email: pessoa.email,
          tipo: "resumo",
          titulo: `Você tem ${plural(abertas.length, "pendência aberta", "pendências abertas")}`,
          corpo: partes.join(" · "),
          url: "/pendencias",
        });
      }

      const horaAlerta = horaParaMinutos(c.horaAlertaPrazo);
      const proximas = abertas.filter((p) => p.dias !== null && c.diasAlertaPrazo.includes(p.dias));
      if (proximas.length && horaAlerta !== null && agora.minutos >= horaAlerta) {
        const vencemHoje = proximas.filter((p) => p.dias === 0);
        add({
          chave: `prazo:${pessoa.email}:${agora.data}`,
          email: pessoa.email,
          tipo: "prazo",
          titulo:
            vencemHoje.length === 1 && proximas.length === 1
              ? `Vence hoje: ${vencemHoje[0].titulo}`
              : vencemHoje.length
                ? `${plural(vencemHoje.length, "pendência vence", "pendências vencem")} hoje`
                : "Prazo chegando",
          corpo: proximas.map((p) => `${p.titulo} (${descreverPrazo(p.dias!)})`).join(" · "),
          url: "/pendencias",
        });
      }
    }

    // ---------- Ponto ----------
    // O lembrete acompanha a jornada da própria pessoa, então não depende da janela geral:
    // chega só alguns minutos antes de um horário em que ela já está trabalhando.
    const jornada = e.jornadas.find((j) => j.email === pessoa.email && j.dia === agora.dia);
    if (jornada) {
      for (const marcacao of c.pontoMarcacoes) {
        const hora = jornada[marcacao];
        const alvo = horaParaMinutos(hora);
        if (alvo === null) continue;
        const lembrete = alvo - c.pontoAntecedenciaMin;
        if (agora.minutos >= lembrete && agora.minutos < lembrete + tolerancia) {
          const nome = NOMES_MARCACAO[marcacao].toLowerCase();
          add({
            chave: `ponto:${pessoa.email}:${agora.data}:${marcacao}`,
            email: pessoa.email,
            tipo: "ponto",
            titulo: `Ponto: ${nome} às ${hora}`,
            corpo:
              marcacao === "entrada"
                ? `Bom dia, ${pessoa.nome.split(" ")[0]}! Sua entrada hoje é às ${hora}. Não esqueça de registrar o ponto.`
                : `Lembrete: registrar ${nome} às ${hora}.`,
            url: "/ponto",
          });
        }
      }
    }
  }
  return avisos;
}
