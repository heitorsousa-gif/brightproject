/**
 * Liga o nome da disciplina usado no colégio (como aparece na grade de horários)
 * ao componente da BNCC e ao grupo de disciplinas do MYP.
 * A ordem importa: a primeira regra que casar com o nome vence.
 */
export type GrupoMYP =
  | "Language and literature"
  | "Language acquisition"
  | "Individuals and societies"
  | "Sciences"
  | "Mathematics"
  | "Arts"
  | "Physical and health education"
  | "Design"
  | "Interdisciplinary";

interface Regra {
  padrao: RegExp;
  bncc: string[]; // componentes da BNCC sugeridos (o professor pode trocar)
  grupo: GrupoMYP;
}

const REGRAS: Regra[] = [
  { padrao: /socioemocional|mentoria|academia|\bmyp\b/, bncc: [], grupo: "Interdisciplinary" },
  { padrao: /cidadania digital|digital (literacy|citizenship)|letramento digital|tecnolog|rob[oó]tica|program/, bncc: ["Computação"], grupo: "Design" },
  { padrao: /design/, bncc: ["Computação", "Arte"], grupo: "Design" },
  { padrao: /financial|financeira/, bncc: ["Matemática"], grupo: "Mathematics" },
  { padrao: /math|matem|[aá]lgebra|geometria/, bncc: ["Matemática"], grupo: "Mathematics" },
  { padrao: /\beng\b|english|ingles|language\W*acq/, bncc: ["Língua Inglesa"], grupo: "Language acquisition" },
  { padrao: /portugu|l\s*&\s*p|literatura|reda[cç]|texto|public speaking|orat/, bncc: ["Língua Portuguesa"], grupo: "Language and literature" },
  { padrao: /hist[oó]ria/, bncc: ["História"], grupo: "Individuals and societies" },
  { padrao: /geogra/, bncc: ["Geografia"], grupo: "Individuals and societies" },
  { padrao: /ethics|[ée]tica|moral|filosof|sociolog/, bncc: ["Ensino Religioso"], grupo: "Individuals and societies" },
  { padrao: /ci[eê]ncia|scien|biolog|f[ií]sica|qu[ií]mica/, bncc: ["Ciências"], grupo: "Sciences" },
  { padrao: /arts?\b|arte|m[uú]sica|teatro|dan[cç]a/, bncc: ["Arte"], grupo: "Arts" },
  { padrao: /\bpe\b|educa[cç][aã]o f[ií]sica|esporte|physical/, bncc: ["Educação Física"], grupo: "Physical and health education" },
];

const normalizar = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export function classificarDisciplina(nome: string): { bncc: string[]; grupo: GrupoMYP } {
  const n = normalizar(nome);
  const r = REGRAS.find((x) => x.padrao.test(n));
  return r ? { bncc: r.bncc, grupo: r.grupo } : { bncc: [], grupo: "Interdisciplinary" };
}

/** Critérios de avaliação do MYP por grupo de disciplinas (A a D). */
export const CRITERIOS_MYP: Record<GrupoMYP, [string, string, string, string]> = {
  "Language and literature": ["Analysing", "Organizing", "Producing text", "Using language"],
  "Language acquisition": ["Listening", "Reading", "Speaking", "Writing"],
  "Individuals and societies": ["Knowing and understanding", "Investigating", "Communicating", "Thinking critically"],
  Sciences: ["Knowing and understanding", "Inquiring and designing", "Processing and evaluating", "Reflecting on the impacts of science"],
  Mathematics: ["Knowing and understanding", "Investigating patterns", "Communicating", "Applying mathematics in real-life contexts"],
  Arts: ["Investigating", "Developing", "Creating/Performing", "Evaluating"],
  "Physical and health education": ["Knowing and understanding", "Planning for performance", "Applying and performing", "Reflecting and improving performance"],
  Design: ["Inquiring and analysing", "Developing ideas", "Creating the solution", "Evaluating"],
  Interdisciplinary: ["Evaluating", "Synthesizing", "Reflecting", "Communicating"],
};

export const GRUPOS_MYP = Object.keys(CRITERIOS_MYP) as GrupoMYP[];

export const CONCEITOS_CHAVE_MYP = [
  "Aesthetics", "Change", "Communication", "Communities", "Connections", "Creativity", "Culture", "Development",
  "Form", "Global interactions", "Identity", "Logic", "Perspective", "Relationships", "Systems", "Time, place and space",
];

export const CONTEXTOS_GLOBAIS_MYP = [
  "Identities and relationships",
  "Orientation in space and time",
  "Personal and cultural expression",
  "Scientific and technical innovation",
  "Globalization and sustainability",
  "Fairness and development",
];

export const ATL_MYP = ["Thinking", "Research", "Communication", "Social", "Self-management"];

/** "G6 M1", "G6A", "Grade 6" -> "G6". */
export function serieDaTurma(turma: string): string {
  const t = turma.toUpperCase().replace(/GRADE\s*/, "G");
  const m = /\b(K\d|G\d{1,2})/.exec(t);
  return m ? m[1] : t.trim();
}
