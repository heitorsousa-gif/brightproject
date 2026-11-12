/**
 * Monta o cronograma do SCOPE a partir de três coisas que o professor não precisa digitar:
 * a grade da turma, o calendário escolar e as unidades com os conteúdos em sequência.
 * Funções puras, cobertas por tests/scope.test.ts.
 */
import { diaDaSemana, somarDias } from "../tempo";
import type { AjusteScope, DiaSemana, EventoCalendario, Horario, UnidadeScope } from "../types";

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

export interface LinhaCronograma extends Encontro {
  unidadeId: string | null;
  unidade: string;
  numero: number; // encontro dentro da unidade (1, 2, 3...)
  totalNaUnidade: number;
  conteudo: string;
  avaliacao: string;
  recursos: string;
  interdisciplinar: string;
  bncc: string[];
  ajustado: boolean;
}

export interface ResumoUnidade {
  id: string;
  titulo: string;
  planejadas: number; // aulas pedidas (0 = automático)
  alocadas: number; // aulas que couberam no calendário
  encontros: number;
  inicio: string | null;
  fim: string | null;
  conteudosSemData: number; // conteúdos listados que não couberam
  encontrosSemConteudo: number;
}

export interface Cronograma {
  linhas: LinhaCronograma[];
  unidades: ResumoUnidade[];
  aulasDisponiveis: number;
  aulasPlanejadas: number;
  aulasSobrando: number; // depois da última unidade
}

/**
 * Distribui as unidades, na ordem, pelos encontros reais.
 * Unidade com "aulas" = 0 divide igualmente o que sobrar depois das unidades com quantidade fixa.
 * Cada encontro recebe o próximo conteúdo da lista da unidade; o último encontro recebe a avaliação somativa.
 */
export function distribuir(lista: Encontro[], unidades: UnidadeScope[], ajustes: AjusteScope[] = []): Cronograma {
  const ordem = [...unidades].sort((a, b) => a.ordem - b.ordem);
  const disponiveis = lista.reduce((s, e) => s + e.aulas, 0);
  const fixas = ordem.reduce((s, u) => s + Math.max(0, u.aulas || 0), 0);
  const automaticas = ordem.filter((u) => !(u.aulas > 0));
  const cotaAuto = automaticas.length ? Math.max(1, Math.floor(Math.max(0, disponiveis - fixas) / automaticas.length)) : 0;
  const meta = new Map(ordem.map((u) => [u.id, u.aulas > 0 ? u.aulas : cotaAuto]));
  // o resto da divisão vai para a última unidade automática, para não sobrar aula sem unidade
  const sobra = disponiveis - fixas - cotaAuto * automaticas.length;
  if (automaticas.length && sobra > 0) {
    const ultima = automaticas[automaticas.length - 1];
    meta.set(ultima.id, cotaAuto + sobra);
  }

  const porUnidade = new Map<string, Encontro[]>();
  const semUnidade: Encontro[] = [];
  let i = 0;
  let usado = 0;
  for (const e of lista) {
    while (i < ordem.length && usado >= (meta.get(ordem[i].id) ?? 0)) {
      i++;
      usado = 0;
    }
    if (i >= ordem.length) {
      semUnidade.push(e);
      continue;
    }
    const u = ordem[i];
    porUnidade.set(u.id, [...(porUnidade.get(u.id) ?? []), e]);
    usado += e.aulas;
  }

  const ajustePorData = new Map(ajustes.map((a) => [a.data, a]));
  const linhas: LinhaCronograma[] = [];
  const resumo: ResumoUnidade[] = [];
  for (const u of ordem) {
    const encs = porUnidade.get(u.id) ?? [];
    encs.forEach((e, k) => {
      const ultimo = k === encs.length - 1;
      linhas.push({
        ...e,
        unidadeId: u.id,
        unidade: u.titulo,
        numero: k + 1,
        totalNaUnidade: encs.length,
        conteudo: u.conteudos[k] ?? "",
        avaliacao: ultimo && u.somativa ? `Summative: ${u.somativa}` : "",
        recursos: u.recursos,
        interdisciplinar: k === 0 ? u.interdisciplinar : "",
        bncc: u.bncc,
        ajustado: false,
      });
    });
    resumo.push({
      id: u.id,
      titulo: u.titulo,
      planejadas: u.aulas > 0 ? u.aulas : 0,
      alocadas: encs.reduce((s, e) => s + e.aulas, 0),
      encontros: encs.length,
      inicio: encs[0]?.data ?? null,
      fim: encs.at(-1)?.data ?? null,
      conteudosSemData: Math.max(0, u.conteudos.length - encs.length),
      encontrosSemConteudo: Math.max(0, encs.length - u.conteudos.length),
    });
  }
  for (const e of semUnidade) {
    linhas.push({ ...e, unidadeId: null, unidade: "", numero: 0, totalNaUnidade: 0, conteudo: "", avaliacao: "", recursos: "", interdisciplinar: "", bncc: [], ajustado: false });
  }
  linhas.sort((a, b) => a.data.localeCompare(b.data));
  for (const l of linhas) {
    const a = ajustePorData.get(l.data);
    if (!a) continue;
    if (a.conteudo !== undefined) l.conteudo = a.conteudo;
    if (a.avaliacao !== undefined) l.avaliacao = a.avaliacao;
    if (a.recursos !== undefined) l.recursos = a.recursos;
    if (a.bncc !== undefined) l.bncc = a.bncc;
    l.ajustado = true;
  }

  return {
    linhas,
    unidades: resumo,
    aulasDisponiveis: disponiveis,
    aulasPlanejadas: ordem.reduce((s, u) => s + (meta.get(u.id) ?? 0), 0),
    aulasSobrando: semUnidade.reduce((s, e) => s + e.aulas, 0),
  };
}
