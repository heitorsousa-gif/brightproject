export type Perfil = "professor" | "funcionario" | "coordenacao" | "secretaria" | "admin";

export const PERFIS_GESTAO: Perfil[] = ["coordenacao", "secretaria", "admin"];

export type DiaSemana = 0 | 1 | 2 | 3 | 4 | 5 | 6; // 0 = domingo

export interface Pessoa {
  email: string;
  nome: string;
  perfil: Perfil;
  segmento: string; // PYP, MYP, DP, Administrativo...
  grupos: string[];
  ativo: boolean;
  // diretório de colaboradores
  setor: string;
  cargo: string;
  ramal: string;
  telefone: string; // só preenchido quando a pessoa autorizou mostrar
}

export interface Pendencia {
  id: string;
  email: string;
  titulo: string;
  descricao: string;
  prazo: string | null; // AAAA-MM-DD
  criadaPor: string;
  criadaEm: string;
  sinalizada: boolean; // professor marcou "já entreguei"
  sinalizadaEm: string;
  concluida: boolean; // coordenação confirmou
  concluidaEm: string;
}

export type TipoHorario = "Aula" | "Planejamento" | "Reunião" | "Plantão" | "Intervalo" | "Outro";

export interface Horario {
  email: string;
  dia: DiaSemana;
  inicio: string; // HH:MM
  fim: string;
  tipo: TipoHorario;
  atividade: string;
  turma: string;
  sala: string;
}

export type Marcacao = "entrada" | "saidaIntervalo" | "voltaIntervalo" | "saida";

export const NOMES_MARCACAO: Record<Marcacao, string> = {
  entrada: "Entrada",
  saidaIntervalo: "Saída para intervalo",
  voltaIntervalo: "Volta do intervalo",
  saida: "Saída",
};

export interface JornadaPonto {
  email: string;
  dia: DiaSemana;
  entrada: string;
  saidaIntervalo: string;
  voltaIntervalo: string;
  saida: string;
}

export type TipoEvento =
  | "Feriado"
  | "Recesso"
  | "Férias"
  | "Reunião"
  | "Avaliação"
  | "Conselho"
  | "Evento"
  | "Início/Fim de período"
  | "Outro";

export interface EventoCalendario {
  inicio: string; // AAAA-MM-DD
  fim: string; // AAAA-MM-DD (igual ao início quando é um dia só)
  titulo: string;
  tipo: TipoEvento;
  segmento: string; // "Todos" ou PYP/MYP/DP...
  observacao: string;
}

export interface ItemCurriculoEscola {
  programa: string; // PYP, MYP, DP, BNCC
  serie: string; // K1..G12 ou vazio
  area: string;
  titulo: string;
  descricao: string;
  link: string;
}

export interface Plataforma {
  nome: string;
  descricao: string;
  link: string;
  categoria: string;
  paraQuem: string[]; // vazio ou "Todos" = todo mundo; senão segmentos, grupos ou perfis
  destaque: boolean; // aparece nos atalhos da tela inicial
}

export interface ConfigApp {
  janelaInicio: string; // HH:MM
  janelaFim: string;
  diasEnvio: DiaSemana[];
  horaResumo: string;
  horaAlertaPrazo: string;
  diasAlertaPrazo: number[];
  pontoAntecedenciaMin: number;
  pontoMarcacoes: Marcacao[];
  anoLetivoInicio?: string; // AAAA-MM-DD, usado pelo SCOPE
  anoLetivoFim?: string;
}

export interface InscricaoPush {
  email: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  dispositivo: string;
  criadaEm: string;
}

export interface Envio {
  chave: string;
  email: string;
  tipo: string;
  titulo: string;
  corpo: string;
  url: string;
  enviadoEm: string;
}

// ---------------- SCOPE (planejamento anual) ----------------

export type StatusScope = "rascunho" | "entregue";

export interface PlanoScope {
  id: string;
  email: string; // professor dono
  componente: string; // nome da disciplina no colégio (ex.: Cidadania Digital)
  serie: string; // G6
  turma: string; // turma de referência para as datas (ex.: G6 M1)
  ano: number;
  eixos: string[]; // até 4 eixos temáticos do cabeçalho
  grupoMYP: string;
  componentesBNCC: string[];
  inicio: string; // AAAA-MM-DD
  fim: string;
  status: StatusScope;
  atualizadoEm: string;
}

export interface UnidadeScope {
  id: string;
  planoId: string;
  ordem: number;
  eixo: number; // 1 a 4 (0 = sem eixo)
  titulo: string;
  // MYP
  conceitoChave: string; // no PYP pode ter vários, separados por "; "
  conceitosRelacionados: string;
  contextoGlobal: string; // MYP: global context | PYP: transdisciplinary theme
  enunciado: string; // MYP: statement of inquiry | PYP: central idea
  criterios: string[]; // A, B, C, D
  atl: string[];
  bncc: string[];
  // PYP
  linhasInvestigacao: string;
  perfilAprendiz: string[];
  // DP
  tok: string;
  cas: string;
  // opcional: lista de conteúdos para lançar nas próximas aulas, se o professor quiser
  conteudos: string[];
  somativa: string;
  recursos: string;
  interdisciplinar: string;
}

export type TipoAvaliacao = "" | "Formative" | "Summative";

/**
 * Uma aula do planejamento da série, na sequência da unidade (Aula 1, Aula 2...).
 * Não tem data: cada turma (M1, M2, M3) dá essa aula no seu próprio dia, calculado pela grade e pelo calendário.
 */
export interface AulaScope {
  id: string;
  planoId: string;
  unidadeId: string;
  ordem: number; // posição dentro da unidade
  aulas: number | null; // tempos de aula; null = conforme a grade de cada turma
  conteudo: string;
  tipoAvaliacao: TipoAvaliacao;
  avaliacao: string;
  recursos: string;
  interdisciplinar: string;
  bncc: string[];
  criterios: string[];
  atl: string[];
}
