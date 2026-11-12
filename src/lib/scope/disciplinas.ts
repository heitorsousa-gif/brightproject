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

type Area = "mat" | "lp" | "ing" | "arte" | "edf" | "hist" | "geo" | "filo" | "cien" | "er" | "comp" | "geral";

interface Regra {
  padrao: RegExp;
  area: Area;
  grupo: GrupoMYP;
}

const REGRAS: Regra[] = [
  { padrao: /socioemocional|mentoria|academia|tutoria|projeto de vida|\bmyp\b/, area: "geral", grupo: "Interdisciplinary" },
  { padrao: /cidadania digital|digital (literacy|citizenship)|letramento digital|tecnolog|rob[oó]tica|program|computa/, area: "comp", grupo: "Design" },
  { padrao: /design/, area: "comp", grupo: "Design" },
  { padrao: /financial|financeira/, area: "mat", grupo: "Mathematics" },
  { padrao: /math|matem|[aá]lgebra|geometria/, area: "mat", grupo: "Mathematics" },
  { padrao: /\beng\b|english|ingles|language\W*acq/, area: "ing", grupo: "Language acquisition" },
  { padrao: /portugu|l\s*&\s*p|literatura|reda[cç]|texto|public speaking|orat/, area: "lp", grupo: "Language and literature" },
  { padrao: /hist[oó]ria/, area: "hist", grupo: "Individuals and societies" },
  { padrao: /geogra/, area: "geo", grupo: "Individuals and societies" },
  { padrao: /filosof|sociolog/, area: "filo", grupo: "Individuals and societies" },
  { padrao: /ethics|[ée]tica|moral|religi/, area: "er", grupo: "Individuals and societies" },
  { padrao: /ci[eê]ncia|scien|biolog|f[ií]sica|qu[ií]mica/, area: "cien", grupo: "Sciences" },
  { padrao: /arts?\b|arte|m[uú]sica|teatro|dan[cç]a/, area: "arte", grupo: "Arts" },
  { padrao: /\bpe\b|educa[cç][aã]o f[ií]sica|esporte|physical/, area: "edf", grupo: "Physical and health education" },
];

const CAMPOS_EI = [
  "O eu, o outro e o nós",
  "Corpo, gestos e movimentos",
  "Traços, sons, cores e formas",
  "Escuta, fala, pensamento e imaginação",
  "Espaços, tempos, quantidades, relações e transformações",
];

/** Onde cada área está na BNCC em cada etapa (no Ensino Médio a BNCC é organizada por áreas). */
const BNCC_POR_ETAPA: Record<Area, { EI: string[]; EF: string[]; EM: string[] }> = {
  mat: { EI: CAMPOS_EI, EF: ["Matemática"], EM: ["Matemática e suas Tecnologias"] },
  lp: { EI: CAMPOS_EI, EF: ["Língua Portuguesa"], EM: ["Língua Portuguesa", "Linguagens e suas Tecnologias"] },
  ing: { EI: CAMPOS_EI, EF: ["Língua Inglesa"], EM: ["Linguagens e suas Tecnologias"] },
  arte: { EI: CAMPOS_EI, EF: ["Arte"], EM: ["Linguagens e suas Tecnologias"] },
  edf: { EI: CAMPOS_EI, EF: ["Educação Física"], EM: ["Linguagens e suas Tecnologias"] },
  hist: { EI: CAMPOS_EI, EF: ["História"], EM: ["Ciências Humanas e Sociais Aplicadas"] },
  geo: { EI: CAMPOS_EI, EF: ["Geografia"], EM: ["Ciências Humanas e Sociais Aplicadas"] },
  filo: { EI: CAMPOS_EI, EF: ["História", "Geografia"], EM: ["Ciências Humanas e Sociais Aplicadas"] },
  cien: { EI: CAMPOS_EI, EF: ["Ciências"], EM: ["Ciências da Natureza e suas Tecnologias"] },
  er: { EI: CAMPOS_EI, EF: ["Ensino Religioso"], EM: ["Ciências Humanas e Sociais Aplicadas"] },
  comp: { EI: ["Computação"], EF: ["Computação"], EM: ["Computação"] },
  geral: { EI: CAMPOS_EI, EF: ["Competências gerais"], EM: ["Competências gerais"] },
};

const normalizar = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/**
 * Componentes da BNCC e grupo do MYP para uma disciplina do colégio numa etapa (EI, EF ou EM).
 * Sem etapa, considera o Ensino Fundamental.
 */
export function classificarDisciplina(nome: string, etapa: "EI" | "EF" | "EM" = "EF"): { bncc: string[]; grupo: GrupoMYP } {
  const r = REGRAS.find((x) => x.padrao.test(normalizar(nome)));
  if (!r) return { bncc: ["Competências gerais"], grupo: "Interdisciplinary" };
  const lista = BNCC_POR_ETAPA[r.area][etapa];
  return { bncc: r.area === "geral" ? lista : [...lista, "Competências gerais"], grupo: r.grupo };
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

// ---------- PYP e DP ----------

export const TEMAS_PYP = [
  "Who we are",
  "Where we are in place and time",
  "How we express ourselves",
  "How the world works",
  "How we organize ourselves",
  "Sharing the planet",
];
export const CONCEITOS_PYP = ["Form", "Function", "Causation", "Change", "Connection", "Perspective", "Responsibility"];
export const PERFIL_APRENDIZ = [
  "Inquirers", "Knowledgeable", "Thinkers", "Communicators", "Principled",
  "Open-minded", "Caring", "Risk-takers", "Balanced", "Reflective",
];

// ---------- sugestões por palavras (o professor decide se aplica) ----------

type Dicionario = [RegExp, string][];

const SUG_CONTEXTO: Dicionario = [
  [/identidad|relac|famil|amizad|saude|emoc|autoestim|corpo/, "Identities and relationships"],
  [/histor|tempo|migra|explora|civiliza|mapa|territ|epoca/, "Orientation in space and time"],
  [/arte|cultur|express|crenc|valor|criativ|musica|literat|poes/, "Personal and cultural expression"],
  [/tecnolog|cienc|inova|digital|algoritm|dados|maquina|inteligencia artificial|\bia\b|program|internet/, "Scientific and technical innovation"],
  [/ambient|sustent|global|lixo|consum|recurso|clima|energia|agua/, "Globalization and sustainability"],
  [/direit|justic|igualdad|etica|cidadan|democr|pobreza|inclus|privacidad/, "Fairness and development"],
];
const SUG_CONCEITO_MYP: Dicionario = [
  [/identidad|perfil|eu\b/, "Identity"], [/relac|convivenc|empatia/, "Relationships"], [/sistema|algoritm|dados|rede|ecossistema/, "Systems"],
  [/mudanc|transform|evolu/, "Change"], [/comunic|midia|linguag|mensag/, "Communication"], [/comunidad|grupo social/, "Communities"],
  [/conex|internet|ligac/, "Connections"], [/criativ|inven|criar/, "Creativity"], [/cultur|tradic/, "Culture"],
  [/desenvolv|cresc|progres/, "Development"], [/forma\b|estrutur|formato/, "Form"], [/global|mundo|internacional/, "Global interactions"],
  [/logic|raciocin|argument|prova/, "Logic"], [/perspectiv|opiniao|ponto de vista|vies/, "Perspective"], [/tempo|espaco|lugar|localiz/, "Time, place and space"],
  [/estetic|beleza|design visual/, "Aesthetics"],
];
const SUG_TEMA_PYP: Dicionario = [
  [/identidad|corpo|saude|emoc|famil|sentiment|eu\b/, "Who we are"],
  [/histor|tempo|lugar|migra|antigamente|passado/, "Where we are in place and time"],
  [/arte|musica|express|cultur|historia contada|teatro/, "How we express ourselves"],
  [/cienc|natureza|forca|materia|experim|tecnolog|planeta terra|clima/, "How the world works"],
  [/comunidad|sistema|trabalho|organiz|regra|servico|dinheiro/, "How we organize ourselves"],
  [/ambient|animal|planta|recurso|sustent|lixo|agua|direit/, "Sharing the planet"],
];
const SUG_ATL: Dicionario = [
  [/pesquis|investig|fonte|entrevist|coleta/, "Research"],
  [/debat|apresent|comunic|explic|escrev|redig|podcast|video/, "Communication"],
  [/grupo|equipe|colabor|dupla|coletiv/, "Social"],
  [/reflex|organiz|planej|rotina|autoaval|metas|diario/, "Self-management"],
  [/analis|crit|resolv|problema|compar|argument|algoritm|projeto/, "Thinking"],
];

function sugerirDe(dic: Dicionario, texto: string, max: number) {
  const t = normalizar(texto);
  const pontos = new Map<string, number>();
  for (const [re, valor] of dic) {
    const n = (t.match(new RegExp(re.source, "g")) ?? []).length;
    if (n) pontos.set(valor, (pontos.get(valor) ?? 0) + n);
  }
  return [...pontos.entries()].sort((a, b) => b[1] - a[1]).slice(0, max).map(([v]) => v);
}

export const sugerirContextoGlobal = (texto: string) => sugerirDe(SUG_CONTEXTO, texto, 2);
export const sugerirConceitoMYP = (texto: string) => sugerirDe(SUG_CONCEITO_MYP, texto, 3);
export const sugerirTemaPYP = (texto: string) => sugerirDe(SUG_TEMA_PYP, texto, 2);
export const sugerirATL = (texto: string) => sugerirDe(SUG_ATL, texto, 3);

/** Dicionários das sugestões (usados também pela página de demonstração). */
export const DICIONARIOS_SUGESTAO = { contexto: SUG_CONTEXTO, conceito: SUG_CONCEITO_MYP, temaPYP: SUG_TEMA_PYP, atl: SUG_ATL };
