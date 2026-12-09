/**
 * Decide quais avisos devem sair agora. É uma função pura (sem rede, sem planilha),
 * chamada pelo agendador a cada poucos minutos. O controle de duplicidade é feito
 * pela chave de cada aviso: uma chave já enviada nunca sai de novo.
 */
import { diasEntre, formatarData, horaParaMinutos, lerData, momentoLocal } from "../tempo";
import {
  type ConfigApp,
  type EventoCalendario,
  type JornadaPonto,
  NOMES_MARCACAO,
  type Pendencia,
  type Pessoa,
} from "../types";

export type TipoAviso = "resumo" | "prazo" | "ponto" | "nova" | "entregue" | "confirmada";

export interface Aviso {
  chave: string;
  email: string;
  tipo: TipoAviso;
  titulo: string;
  corpo: string;
  url: string;
  /** Chaves extras a registrar como enviadas (um aviso pode juntar várias demandas). */
  marcar?: string[];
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

/** Avisos de acontecimentos (demanda nova, entrega, confirmação) só valem por alguns dias: depois disso não faz sentido avisar. */
export const DIAS_VALIDADE_EVENTO = 7;
const recente = (quando: string, hoje: string) => {
  const d = lerData(quando);
  return !!d && diasEntre(d, hoje) >= 0 && diasEntre(d, hoje) <= DIAS_VALIDADE_EVENTO;
};
const PERFIS_QUE_RECEBEM_ENTREGAS = ["coordenacao", "secretaria", "admin"];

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

    // ---------- Acontecimentos: um lado avisa o outro ----------
    if (dentroDaJanela && diaDeEnvio) {
      // 1) secretaria/coordenação lançou demanda nova (pelo app ou direto na planilha) -> professor
      const novas = e.pendencias.filter(
        (p) => p.email === pessoa.email && !p.concluida && !p.sinalizada && recente(p.criadaEm, agora.data) && !e.jaEnviadas.has(`nova:${pessoa.email}:${p.id}`),
      );
      if (novas.length) {
        add({
          chave: `nova:${pessoa.email}:${novas.map((p) => p.id).join("+")}`,
          email: pessoa.email,
          tipo: "nova",
          titulo: novas.length === 1 ? `Nova demanda: ${novas[0].titulo}` : `${novas.length} novas demandas`,
          corpo: novas.map((p) => `${p.titulo}${p.prazo ? ` (até ${formatarData(p.prazo)})` : ""}`).join(" · "),
          url: "/pendencias",
          marcar: novas.map((p) => `nova:${pessoa.email}:${p.id}`),
        });
      }

      // 2) professor marcou "já entreguei" -> quem lançou a demanda (ou a secretaria, se não souber quem foi)
      if (PERFIS_QUE_RECEBEM_ENTREGAS.includes(pessoa.perfil)) {
        const nome = new Map(e.pessoas.map((x) => [x.email, x.nome]));
        const lancadores = new Set(e.pessoas.filter((x) => PERFIS_QUE_RECEBEM_ENTREGAS.includes(x.perfil)).map((x) => x.email));
        const entregues = e.pendencias.filter((p) => {
          if (!p.sinalizada || p.concluida || !recente(p.sinalizadaEm, agora.data)) return false;
          if (e.jaEnviadas.has(`entregue:${pessoa.email}:${p.id}`)) return false;
          const dono = p.criadaPor.toLowerCase();
          return lancadores.has(dono) ? dono === pessoa.email : pessoa.perfil === "secretaria";
        });
        if (entregues.length) {
          const primeiro = nome.get(entregues[0].email) ?? entregues[0].email;
          add({
            chave: `entregue:${pessoa.email}:${entregues.map((p) => p.id).join("+")}`,
            email: pessoa.email,
            tipo: "entregue",
            titulo: entregues.length === 1 ? `${primeiro} marcou como entregue` : `${entregues.length} entregas para confirmar`,
            corpo: entregues.map((p) => `${nome.get(p.email)?.split(" ")[0] ?? p.email}: ${p.titulo}`).join(" · "),
            url: "/coordenacao?status=aguardando",
            marcar: entregues.map((p) => `entregue:${pessoa.email}:${p.id}`),
          });
        }
      }

      // 3) coordenação/secretaria confirmou a entrega -> professor
      const confirmadas = e.pendencias.filter(
        (p) => p.email === pessoa.email && p.concluida && recente(p.concluidaEm, agora.data) && !e.jaEnviadas.has(`confirmada:${pessoa.email}:${p.id}`),
      );
      if (confirmadas.length) {
        add({
          chave: `confirmada:${pessoa.email}:${confirmadas.map((p) => p.id).join("+")}`,
          email: pessoa.email,
          tipo: "confirmada",
          titulo: confirmadas.length === 1 ? `Entrega confirmada: ${confirmadas[0].titulo}` : `${confirmadas.length} entregas confirmadas`,
          corpo: confirmadas.length === 1 ? "A coordenação conferiu e deu como concluída. Obrigado!" : confirmadas.map((p) => p.titulo).join(" · "),
          url: "/pendencias?aba=concluida",
          marcar: confirmadas.map((p) => `confirmada:${pessoa.email}:${p.id}`),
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
