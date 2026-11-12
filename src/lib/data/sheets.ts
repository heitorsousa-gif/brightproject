import "server-only";
import { GoogleAuth } from "google-auth-library";
import { type Armazenamento, type Linha, linhaVazia, normalizarChave } from "./armazenamento";

const API = "https://sheets.googleapis.com/v4/spreadsheets";
const CACHE_MS = 30_000;

function lerCredenciais(): Record<string, string> {
  const bruto = process.env.GOOGLE_SERVICE_ACCOUNT_JSON ?? "";
  const texto = bruto.trim().startsWith("{") ? bruto : Buffer.from(bruto, "base64").toString("utf8");
  return JSON.parse(texto);
}

function letraColuna(indice: number): string {
  let s = "";
  let n = indice + 1;
  while (n > 0) {
    const r = (n - 1) % 26;
    s = String.fromCharCode(65 + r) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

/** "TRUE"/"FALSE" viram booleanos de verdade, para as caixas de seleção funcionarem em qualquer idioma da planilha. */
const celula = (v: string): string | boolean => (v === "TRUE" ? true : v === "FALSE" ? false : v);

const intervalo = (aba: string, resto = "") => encodeURIComponent(`'${aba.replace(/'/g, "''")}'${resto}`);

/**
 * Google Sheets como banco de dados. Usa uma conta de serviço com acesso de editor à planilha.
 * Leituras ficam em cache por 30 segundos para não estourar a cota da API.
 */
export class ArmazenamentoSheets implements Armazenamento {
  readonly nome = "google-sheets";
  private auth = new GoogleAuth({
    credentials: lerCredenciais(),
    scopes: ["https://www.googleapis.com/auth/spreadsheets"],
  });
  private cache = new Map<string, { em: number; valores: string[][] }>();

  constructor(private planilhaId: string) {}

  private async chamar<T>(url: string, method = "GET", data?: unknown): Promise<T> {
    const cliente = await this.auth.getClient();
    const res = await cliente.request<T>({ url: `${API}/${this.planilhaId}${url}`, method, data });
    return res.data;
  }

  private async valores(aba: string, forcar = false): Promise<string[][]> {
    const c = this.cache.get(aba);
    if (!forcar && c && Date.now() - c.em < CACHE_MS) return c.valores;
    const r = await this.chamar<{ values?: string[][] }>(
      `/values/${intervalo(aba)}?valueRenderOption=FORMATTED_VALUE`,
    );
    const valores = r.values ?? [];
    this.cache.set(aba, { em: Date.now(), valores });
    return valores;
  }

  async ler(aba: string): Promise<Linha[]> {
    const [cabecalho = [], ...linhas] = await this.valores(aba);
    const chaves = cabecalho.map(normalizarChave);
    return linhas
      .filter((l) => !linhaVazia(l))
      .map((l) => Object.fromEntries(chaves.map((c, i) => [c, (l[i] ?? "").toString()])));
  }

  async adicionar(aba: string, linhas: Linha[]) {
    const [cabecalho = []] = await this.valores(aba, true);
    const chaves = cabecalho.map(normalizarChave);
    await this.chamar(
      `/values/${intervalo(aba, "!A1")}:append?valueInputOption=USER_ENTERED&insertDataOption=OVERWRITE`,
      "POST",
      { values: linhas.map((l) => chaves.map((c) => celula(l[c] ?? ""))) },
    );
    this.cache.delete(aba);
  }

  async atualizar(aba: string, filtro: (l: Linha) => boolean, mudancas: Linha) {
    const [cabecalho = [], ...linhas] = await this.valores(aba, true);
    const chaves = cabecalho.map(normalizarChave);
    const data: { range: string; values: (string | boolean)[][] }[] = [];
    linhas.forEach((valores, i) => {
      if (linhaVazia(valores)) return;
      const linha = Object.fromEntries(chaves.map((c, j) => [c, valores[j] ?? ""]));
      if (!filtro(linha)) return;
      for (const [k, v] of Object.entries(mudancas)) {
        const col = chaves.indexOf(k);
        if (col >= 0) data.push({ range: `'${aba}'!${letraColuna(col)}${i + 2}`, values: [[celula(v)]] });
      }
    });
    if (data.length) {
      await this.chamar(`/values:batchUpdate`, "POST", { valueInputOption: "USER_ENTERED", data });
      this.cache.delete(aba);
    }
    return new Set(data.map((d) => d.range.replace(/^.*![A-Z]+/, ""))).size;
  }

  /** Limpa o conteúdo das linhas (a linha em branco é ignorada nas leituras). */
  async remover(aba: string, filtro: (l: Linha) => boolean) {
    const [cabecalho = [], ...linhas] = await this.valores(aba, true);
    const chaves = cabecalho.map(normalizarChave);
    const ranges: string[] = [];
    linhas.forEach((valores, i) => {
      if (linhaVazia(valores)) return;
      if (filtro(Object.fromEntries(chaves.map((c, j) => [c, valores[j] ?? ""])))) {
        ranges.push(`'${aba}'!A${i + 2}:${letraColuna(Math.max(chaves.length - 1, 0))}${i + 2}`);
      }
    });
    if (ranges.length) {
      await this.chamar(`/values:batchClear`, "POST", { ranges });
      this.cache.delete(aba);
    }
    return ranges.length;
  }
}
