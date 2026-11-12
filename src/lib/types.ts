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
