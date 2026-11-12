/**
 * Elementos de referência dos programas do IB (nomes oficiais em inglês, explicação curta nossa).
 * Os guias completos do IB são material licenciado: ficam no Programme Resource Centre
 * e nos links que a coordenação cadastrar na aba "Curriculo".
 */
export interface Elemento {
  nome: string;
  pt?: string;
  nota?: string;
}

export interface Bloco {
  titulo: string;
  descricao?: string;
  itens: Elemento[];
}

export const PERFIL_DO_APRENDIZ: Bloco = {
  titulo: "IB learner profile",
  descricao: "Os 10 atributos valem para os três programas, do K1 ao G12. Tradução livre ao lado do nome oficial.",
  itens: [
    { nome: "Inquirers", pt: "Investigadores" },
    { nome: "Knowledgeable", pt: "Informados" },
    { nome: "Thinkers", pt: "Pensadores" },
    { nome: "Communicators", pt: "Comunicadores" },
    { nome: "Principled", pt: "Íntegros" },
    { nome: "Open-minded", pt: "De mente aberta" },
    { nome: "Caring", pt: "Solidários" },
    { nome: "Risk-takers", pt: "Corajosos" },
    { nome: "Balanced", pt: "Equilibrados" },
    { nome: "Reflective", pt: "Reflexivos" },
  ],
};

export const ATL: Bloco = {
  titulo: "Approaches to learning (ATL)",
  descricao: "As cinco categorias de habilidades usadas no PYP, MYP e DP.",
  itens: [
    { nome: "Thinking skills", pt: "Pensamento" },
    { nome: "Research skills", pt: "Pesquisa" },
    { nome: "Communication skills", pt: "Comunicação" },
    { nome: "Social skills", pt: "Sociais" },
    { nome: "Self-management skills", pt: "Autogestão" },
  ],
};

export const PROGRAMAS: Record<"PYP" | "MYP" | "DP", { nome: string; series: string; blocos: Bloco[] }> = {
  PYP: {
    nome: "Primary Years Programme",
    series: "K1 a G5",
    blocos: [
      {
        titulo: "Transdisciplinary themes",
        descricao: "Os seis temas que organizam o Programme of Inquiry.",
        itens: [
          { nome: "Who we are", pt: "Quem somos" },
          { nome: "Where we are in place and time", pt: "Onde estamos no espaço e no tempo" },
          { nome: "How we express ourselves", pt: "Como nos expressamos" },
          { nome: "How the world works", pt: "Como o mundo funciona" },
          { nome: "How we organize ourselves", pt: "Como nos organizamos" },
          { nome: "Sharing the planet", pt: "Compartilhando o planeta" },
        ],
      },
      {
        titulo: "Key concepts",
        itens: [
          { nome: "Form", pt: "Forma" },
          { nome: "Function", pt: "Função" },
          { nome: "Causation", pt: "Causa" },
          { nome: "Change", pt: "Mudança" },
          { nome: "Connection", pt: "Conexão" },
          { nome: "Perspective", pt: "Perspectiva" },
          { nome: "Responsibility", pt: "Responsabilidade" },
        ],
      },
      ATL,
      PERFIL_DO_APRENDIZ,
      {
        titulo: "Marcos do programa",
        itens: [
          { nome: "Unit of inquiry", pt: "Unidade de investigação" },
          { nome: "Programme of Inquiry (POI)", pt: "Programa de investigação do colégio" },
          { nome: "Exhibition", pt: "Projeto de encerramento do PYP, no G5" },
          { nome: "Agency / Action", pt: "Protagonismo e ação dos alunos" },
        ],
      },
    ],
  },
  MYP: {
    nome: "Middle Years Programme",
    series: "G6 a G10 (MYP 1 a 5)",
    blocos: [
      {
        titulo: "Key concepts",
        descricao: "Os 16 conceitos-chave do MYP.",
        itens: [
          "Aesthetics", "Change", "Communication", "Communities", "Connections", "Creativity",
          "Culture", "Development", "Form", "Global interactions", "Identity", "Logic",
          "Perspective", "Relationships", "Systems", "Time, place and space",
        ].map((nome) => ({ nome })),
      },
      {
        titulo: "Global contexts",
        itens: [
          { nome: "Identities and relationships", pt: "Identidades e relações" },
          { nome: "Orientation in space and time", pt: "Orientação no espaço e no tempo" },
          { nome: "Personal and cultural expression", pt: "Expressão pessoal e cultural" },
          { nome: "Scientific and technical innovation", pt: "Inovação científica e técnica" },
          { nome: "Globalization and sustainability", pt: "Globalização e sustentabilidade" },
          { nome: "Fairness and development", pt: "Equidade e desenvolvimento" },
        ],
      },
      {
        titulo: "Subject groups",
        itens: [
          { nome: "Language and literature" },
          { nome: "Language acquisition" },
          { nome: "Individuals and societies" },
          { nome: "Sciences" },
          { nome: "Mathematics" },
          { nome: "Arts" },
          { nome: "Physical and health education" },
          { nome: "Design" },
        ],
      },
      ATL,
      {
        titulo: "Projetos e avaliação",
        itens: [
          { nome: "Community project", pt: "Projeto comunitário", nota: "MYP 3 ou 4" },
          { nome: "Personal project", pt: "Projeto pessoal", nota: "MYP 5 (G10)" },
          { nome: "Service as action", pt: "Serviço como ação" },
          { nome: "Assessment criteria A to D", pt: "Critérios de avaliação A a D, notas de 1 a 8 por critério" },
        ],
      },
      PERFIL_DO_APRENDIZ,
    ],
  },
  DP: {
    nome: "Diploma Programme",
    series: "G11 e G12 (DP 1 e 2)",
    blocos: [
      {
        titulo: "Subject groups",
        descricao: "O aluno cursa uma disciplina de cada grupo (o grupo 6 pode ser trocado), sendo 3 ou 4 em Higher Level.",
        itens: [
          { nome: "Group 1: Studies in language and literature" },
          { nome: "Group 2: Language acquisition" },
          { nome: "Group 3: Individuals and societies" },
          { nome: "Group 4: Sciences" },
          { nome: "Group 5: Mathematics" },
          { nome: "Group 6: The arts" },
        ],
      },
      {
        titulo: "DP core",
        itens: [
          { nome: "Theory of Knowledge (TOK)", pt: "Teoria do Conhecimento" },
          { nome: "Extended Essay (EE)", pt: "Monografia" },
          { nome: "Creativity, Activity, Service (CAS)", pt: "Criatividade, Atividade, Serviço" },
        ],
      },
      {
        titulo: "Avaliação",
        itens: [
          { nome: "Internal assessment (IA)", pt: "Avaliação interna, corrigida pelo professor e moderada pelo IB" },
          { nome: "External assessment", pt: "Provas finais e trabalhos avaliados pelo IB" },
          { nome: "Pontuação", pt: "Até 7 pontos por disciplina e até 3 pontos do core, total máximo de 45" },
        ],
      },
      ATL,
      PERFIL_DO_APRENDIZ,
    ],
  },
};
