import "server-only";
import dados from "../../../data/bncc.json";

export interface ItemBNCC {
  c: string; // código
  e: "EI" | "EF" | "EM" | "GERAL";
  a?: number[]; // anos (EF)
  g?: string; // grupo etário (EI)
  comp: string;
  area: string;
  ut?: string;
  oc?: string;
  t: string;
}

const itens = dados.itens as ItemBNCC[];
export const FONTE_BNCC = { fonte: dados.fonte, licenca: dados.licenca, total: dados.total };

const semAcento = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const indice = itens.map((i) => semAcento(`${i.c} ${i.t} ${i.comp} ${i.ut ?? ""} ${i.oc ?? ""}`));

export interface FiltroBNCC {
  q?: string;
  etapa?: string;
  ano?: number;
  grupo?: string;
  componente?: string;
}

export function buscarBNCC(f: FiltroBNCC, limite = 60) {
  const termos = semAcento(f.q ?? "").split(/\s+/).filter(Boolean);
  const resultado: ItemBNCC[] = [];
  let total = 0;
  itens.forEach((item, i) => {
    if (f.etapa && item.e !== f.etapa && item.e !== "GERAL") return;
    if (item.e === "GERAL" && f.componente !== "Competências gerais") return;
    if (f.ano && item.e === "EF" && !item.a?.includes(f.ano)) return;
    if (f.grupo && item.e === "EI" && item.g !== f.grupo) return;
    if (f.componente && item.comp !== f.componente) return;
    if (termos.some((t) => !indice[i].includes(t))) return;
    total++;
    if (resultado.length < limite) resultado.push(item);
  });
  return { total, itens: resultado };
}

export function componentesBNCC(etapa?: string): string[] {
  return [...new Set(itens.filter((i) => !etapa || i.e === etapa).map((i) => i.comp))].sort((a, b) =>
    a.localeCompare(b, "pt-BR"),
  );
}

const porCodigo = new Map(itens.map((i) => [i.c, i]));
export const itemBNCC = (codigo: string) => porCodigo.get(codigo.trim().toUpperCase());
