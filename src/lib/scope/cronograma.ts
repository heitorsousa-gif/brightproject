/**
 * Monta o cronograma do SCOPE a partir de três coisas que o professor não precisa digitar:
 * a grade da turma, o calendário escolar e as unidades com os conteúdos em sequência.
 * Funções puras, cobertas por tests/scope.test.ts.
 */
import { diaDaSemana, somarDias } from "../tempo";
import type { AulaScope, DiaSemana, EventoCalendario, Horario, UnidadeScope } from "../types";

export interface DiaDoAno {
  data: string;
  evento: string; // texto da coluna EVENTO no padrão do colégio
  semAula: boolean; // feriado, férias ou recesso
}

const ROTULO: Partial<Record<EventoCalendario["tipo"], string>> = { Feriado: "FERIADO", Férias: "FÉRIAS", Recesso: "RECESSO" };
const SEM_AULA = new Set(["Feriado", "Férias", "Recesso"]);

/** Todos os dias do ano, menos domingos (como no modelo do colégio), com o evento do dia para o segmento. */
export function diasDoAno(ano: number, calendario: EventoCalendario[], segmento: string): DiaDoAno[] {
  const seg = segmento.toLowerCase();
  const dias: DiaDoAno[] = [];
  for (let d = `${ano}-01-01`; d.startsWith(String(ano)); d = somarDias(d, 1)) {
    if (diaDaSemana(d) === 0) continue;
    const ev = calendario.filter(
      (e) => d >= e.inicio && d <= e.fim && ["todos", "", seg].includes(e.segmento.toLowerCase()),
    );
    const rotulos = [...new Set(ev.map((e) => ROTULO[e.tipo] ?? e.titulo.toUpperCase()))];
    dias.push({ data: d, evento: rotulos.join(" / "), semAula: ev.some((e) => SEM_AULA.has(e.tipo)) });
  }
  return dias;
}

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");

/** Aulas do professor naquela turma e disciplina, contadas por dia da semana. */
export function aulasPorDia(horarios: Horario[], turma: string, componente: string): Map<DiaSemana, number> {
  const daTurma = horarios.filter((h) => h.tipo === "Aula" && norm(h.turma) === norm(turma));
  const c = norm(componente);
  const daDisciplina = daTurma.filter((h) => {
    const a = norm(h.atividade);
    return a && c && (a.includes(c) || c.includes(a));
  });
  const usadas = daDisciplina.length ? daDisciplina : daTurma;
  const mapa = new Map<DiaSemana, number>();
  for (const h of usadas) mapa.set(h.dia, (mapa.get(h.dia) ?? 0) + 1);
  return mapa;
}

export interface Encontro {
  data: string;
  aulas: number;
}

export function encontros(dias: DiaDoAno[], porDia: Map<DiaSemana, number>, inicio: string, fim: string): Encontro[] {
  return dias
    .filter((d) => d.data >= inicio && d.data <= fim && !d.semAula)
    .map((d) => ({ data: d.data, aulas: porDia.get(diaDaSemana(d.data)) ?? 0 }))
    .filter((e) => e.aulas > 0);
}

export interface AulaSequencia extends AulaScope {
  numero: number; // posição no ano (Aula 1, 2, 3...)
  numeroNaUnidade: number;
  totalNaUnidade: number;
}

/** Ordena as aulas do planejamento: unidade por unidade, na ordem de cada uma. */
export function sequencia(unidades: UnidadeScope[], aulas: AulaScope[]): AulaSequencia[] {
  const out: AulaSequencia[] = [];
  for (const u of [...unidades].sort((a, b) => a.ordem - b.ordem)) {
    const daUnidade = aulas.filter((a) => a.unidadeId === u.id).sort((a, b) => a.ordem - b.ordem);
    daUnidade.forEach((a, i) => out.push({ ...a, numero: out.length + 1, numeroNaUnidade: i + 1, totalNaUnidade: daUnidade.length }));
  }
  return out;
}

export interface DiaTurma {
  data: string;
  aulasGrade: number;
  evento: string;
  aula: AulaSequencia | null; // a aula do planejamento que cai neste dia para esta turma
}

export interface AgendaTurma {
  turma: string;
  dias: DiaTurma[];
  encontros: number; // dias de aula no ano
  semData: number; // aulas planejadas que não cabem no calendário desta turma
  semAula: number; // dias de aula ainda sem aula planejada
}

/** Encaixa a sequência do planejamento nos dias de aula de uma turma: Aula 1 no primeiro dia, Aula 2 no segundo... */
export function agendaTurma(turma: string, lista: Encontro[], dias: DiaDoAno[], seq: AulaSequencia[]): AgendaTurma {
  const evento = new Map(dias.map((d) => [d.data, d.evento]));
  const linhas = lista.map((e, i) => ({ data: e.data, aulasGrade: e.aulas, evento: evento.get(e.data) ?? "", aula: seq[i] ?? null }));
  return {
    turma,
    dias: linhas,
    encontros: lista.length,
    semData: Math.max(0, seq.length - lista.length),
    semAula: Math.max(0, lista.length - seq.length),
  };
}
