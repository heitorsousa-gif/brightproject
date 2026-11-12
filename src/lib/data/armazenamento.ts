/**
 * Acesso às abas da planilha como tabelas simples.
 * A primeira linha de cada aba é o cabeçalho. As chaves de cada linha são o cabeçalho
 * normalizado (sem acento, minúsculo, só letras e números), então "Concluída?" vira "concluida".
 */
export type Linha = Record<string, string>;

export interface Armazenamento {
  readonly nome: string;
  ler(aba: string): Promise<Linha[]>;
  adicionar(aba: string, linhas: Linha[]): Promise<void>;
  atualizar(aba: string, filtro: (l: Linha) => boolean, mudancas: Linha): Promise<number>;
  remover(aba: string, filtro: (l: Linha) => boolean): Promise<number>;
}

export function normalizarChave(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

export function linhaVazia(valores: string[]): boolean {
  return valores.every((v) => (v ?? "").toString().trim() === "");
}

export const ABAS = {
  pessoas: "Pessoas",
  pendencias: "Pendencias",
  horarios: "Horarios",
  ponto: "Ponto",
  calendario: "Calendario",
  curriculo: "Curriculo",
  plataformas: "Plataformas",
  scopePlanos: "ScopePlanos",
  scopeUnidades: "ScopeUnidades",
  scopeAjustes: "ScopeAjustes",
  config: "Config",
  inscricoes: "_Inscricoes",
  envios: "_Envios",
} as const;
