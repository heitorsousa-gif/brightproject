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

export interface LinhaAula {
  data: string;
  aulasGrade: number; // quantidade de aulas pela grade da turma
  aulas: number; // quantidade usada (o professor pode mudar)
  evento: string; // evento do calendário no dia (reunião, avaliação...)
  registro: AulaScope | null; // null = aula ainda não preenchida
  numeroNaUnidade: number; // 1, 2, 3... entre as aulas preenchidas da mesma unidade
  totalNaUnidade: number;
}

export interface Cronograma {
  linhas: LinhaAula[];
  foraDoCalendario: AulaScope[]; // aulas preenchidas em datas que deixaram de ter aula
  total: number; // encontros no ano
  preenchidas: number;
  aulasNoAno: number;
  porMes: { mes: string; total: number; preenchidas: number }[];
  porUnidade: { id: string; encontros: number; aulas: number; inicio: string | null; fim: string | null }[];
}

const preenchida = (a: AulaScope) => !!(a.conteudo.trim() || a.unidadeId || a.avaliacao.trim() || a.recursos.trim() || a.bncc.length);

/** Junta as datas reais das aulas com o que o professor já preencheu. Nada é inventado: dia sem registro fica vazio. */
export function montarCronograma(lista: Encontro[], dias: DiaDoAno[], registros: AulaScope[], unidades: UnidadeScope[]): Cronograma {
  const evento = new Map(dias.map((d) => [d.data, d.evento]));
  const porData = new Map(registros.filter(preenchida).map((r) => [r.data, r]));
  const datas = new Set(lista.map((e) => e.data));
  const linhas: LinhaAula[] = lista.map((e) => {
    const r = porData.get(e.data) ?? null;
    return { data: e.data, aulasGrade: e.aulas, aulas: r?.aulas ?? e.aulas, evento: evento.get(e.data) ?? "", registro: r, numeroNaUnidade: 0, totalNaUnidade: 0 };
  });
  const porUnidade = unidades.map((u) => {
    const daUnidade = linhas.filter((l) => l.registro?.unidadeId === u.id);
    daUnidade.forEach((l, i) => ((l.numeroNaUnidade = i + 1), (l.totalNaUnidade = daUnidade.length)));
    return {
      id: u.id,
      encontros: daUnidade.length,
      aulas: daUnidade.reduce((s, l) => s + l.aulas, 0),
      inicio: daUnidade[0]?.data ?? null,
      fim: daUnidade.at(-1)?.data ?? null,
    };
  });
  const meses = [...new Set(linhas.map((l) => l.data.slice(0, 7)))];
  return {
    linhas,
    foraDoCalendario: [...porData.values()].filter((r) => !datas.has(r.data)),
    total: linhas.length,
    preenchidas: linhas.filter((l) => l.registro).length,
    aulasNoAno: linhas.reduce((s, l) => s + l.aulas, 0),
    porMes: meses.map((m) => {
      const doMes = linhas.filter((l) => l.data.startsWith(m));
      return { mes: m, total: doMes.length, preenchidas: doMes.filter((l) => l.registro).length };
    }),
    porUnidade,
  };
}

/**
 * Automação opcional: o professor tem uma lista de conteúdos da unidade e pede para lançar
 * nas próximas aulas vazias a partir de uma data. Não mexe em aula já preenchida.
 */
export function lancarConteudos(linhas: LinhaAula[], unidade: UnidadeScope, aPartirDe: string): AulaScope[] {
  const vazias = linhas.filter((l) => !l.registro && l.data >= aPartirDe).slice(0, unidade.conteudos.length);
  return vazias.map((l, i) => {
    const ultima = i === vazias.length - 1 && vazias.length === unidade.conteudos.length;
    return {
      planoId: unidade.planoId,
      data: l.data,
      unidadeId: unidade.id,
      aulas: null,
      conteudo: unidade.conteudos[i],
      tipoAvaliacao: ultima && unidade.somativa ? "Summative" : "",
      avaliacao: ultima && unidade.somativa ? unidade.somativa : "",
      recursos: unidade.recursos,
      interdisciplinar: i === 0 ? unidade.interdisciplinar : "",
      bncc: unidade.bncc,
      criterios: ultima && unidade.somativa ? unidade.criterios : [],
      atl: [],
    };
  });
}
