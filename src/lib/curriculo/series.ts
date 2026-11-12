/**
 * Correspondência entre as séries do colégio (K1 a G12), os programas do IB e a BNCC.
 * ATENÇÃO: confirmar com a coordenação, principalmente a Educação Infantil (K1 a K5).
 */
export interface Serie {
  codigo: string;
  nomeBR: string;
  programa: "PYP" | "MYP" | "DP";
  anoPrograma?: string; // ex.: "MYP 1", "DP 2"
  bncc: { etapa: "EI" | "EF" | "EM"; ano?: number; grupo?: string };
}

export const SERIES: Serie[] = [
  { codigo: "K1", nomeBR: "Educação Infantil (2 anos)", programa: "PYP", bncc: { etapa: "EI", grupo: "Crianças bem pequenas" } },
  { codigo: "K2", nomeBR: "Educação Infantil (3 anos)", programa: "PYP", bncc: { etapa: "EI", grupo: "Crianças bem pequenas" } },
  { codigo: "K3", nomeBR: "Educação Infantil (4 anos)", programa: "PYP", bncc: { etapa: "EI", grupo: "Crianças pequenas" } },
  { codigo: "K4", nomeBR: "Educação Infantil (5 anos)", programa: "PYP", bncc: { etapa: "EI", grupo: "Crianças pequenas" } },
  { codigo: "G1", nomeBR: "1º ano EF", programa: "PYP", bncc: { etapa: "EF", ano: 1 } },
  { codigo: "G2", nomeBR: "2º ano EF", programa: "PYP", bncc: { etapa: "EF", ano: 2 } },
  { codigo: "G3", nomeBR: "3º ano EF", programa: "PYP", bncc: { etapa: "EF", ano: 3 } },
  { codigo: "G4", nomeBR: "4º ano EF", programa: "PYP", bncc: { etapa: "EF", ano: 4 } },
  { codigo: "G5", nomeBR: "5º ano EF", programa: "PYP", bncc: { etapa: "EF", ano: 5 } },
  { codigo: "G6", nomeBR: "6º ano EF", programa: "MYP", anoPrograma: "MYP 1", bncc: { etapa: "EF", ano: 6 } },
  { codigo: "G7", nomeBR: "7º ano EF", programa: "MYP", anoPrograma: "MYP 2", bncc: { etapa: "EF", ano: 7 } },
  { codigo: "G8", nomeBR: "8º ano EF", programa: "MYP", anoPrograma: "MYP 3", bncc: { etapa: "EF", ano: 8 } },
  { codigo: "G9", nomeBR: "9º ano EF", programa: "MYP", anoPrograma: "MYP 4", bncc: { etapa: "EF", ano: 9 } },
  { codigo: "G10", nomeBR: "1ª série EM", programa: "MYP", anoPrograma: "MYP 5", bncc: { etapa: "EM", ano: 1 } },
  { codigo: "G11", nomeBR: "2ª série EM", programa: "DP", anoPrograma: "DP 1", bncc: { etapa: "EM", ano: 2 } },
  { codigo: "G12", nomeBR: "3ª série EM", programa: "DP", anoPrograma: "DP 2", bncc: { etapa: "EM", ano: 3 } },
];

export const serie = (codigo: string) => SERIES.find((s) => s.codigo === codigo.toUpperCase());
