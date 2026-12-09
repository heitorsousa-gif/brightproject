import "server-only";
import { promises as fs } from "node:fs";
import path from "node:path";
import Papa from "papaparse";
import { type Armazenamento, type Linha, linhaVazia, normalizarChave } from "./armazenamento";

interface Aba {
  cabecalho: string[];
  linhas: string[][];
}

const PASTA_EXEMPLO = path.join(process.cwd(), "data", "exemplo");
const ARQUIVO = path.join(process.cwd(), ".data", "planilha.json");

/**
 * Planilha local para desenvolvimento e demonstração.
 * Na primeira execução copia os CSVs de data/exemplo para .data/planilha.json,
 * e as alterações feitas pelo app ficam gravadas nesse arquivo.
 */
export class ArmazenamentoLocal implements Armazenamento {
  readonly nome = "local";
  private dados: Record<string, Aba> | null = null;
  private fila: Promise<unknown> = Promise.resolve();

  private versao = 0;

  private async carregar(): Promise<Record<string, Aba>> {
    // relê o arquivo se alguém o editou por fora (como acontece com a planilha do Google)
    const mtime = await fs.stat(ARQUIVO).then((s) => s.mtimeMs).catch(() => 0);
    if (this.dados && mtime === this.versao) return this.dados;
    try {
      this.dados = JSON.parse(await fs.readFile(ARQUIVO, "utf8"));
      this.versao = mtime;
    } catch {
      this.dados = {};
      const arquivos = (await fs.readdir(PASTA_EXEMPLO)).filter((f) => f.endsWith(".csv"));
      for (const arquivo of arquivos) {
        const texto = await fs.readFile(path.join(PASTA_EXEMPLO, arquivo), "utf8");
        const { data } = Papa.parse<string[]>(texto.trim(), { skipEmptyLines: true });
        const [cabecalho, ...linhas] = data;
        this.dados[arquivo.replace(/\.csv$/, "")] = { cabecalho, linhas };
      }
      await this.salvar();
    }
    return this.dados!;
  }

  private async salvar() {
    await fs.mkdir(path.dirname(ARQUIVO), { recursive: true });
    await fs.writeFile(ARQUIVO, JSON.stringify(this.dados, null, 1));
    this.versao = (await fs.stat(ARQUIVO)).mtimeMs;
  }

  private emFila<T>(fn: () => Promise<T>): Promise<T> {
    const r = this.fila.then(fn, fn);
    this.fila = r.catch(() => undefined);
    return r;
  }

  private async aba(nome: string): Promise<Aba> {
    const dados = await this.carregar();
    if (!dados[nome]) dados[nome] = { cabecalho: [], linhas: [] };
    return dados[nome];
  }

  async ler(nome: string): Promise<Linha[]> {
    const aba = await this.aba(nome);
    const chaves = aba.cabecalho.map(normalizarChave);
    return aba.linhas
      .filter((l) => !linhaVazia(l))
      .map((l) => Object.fromEntries(chaves.map((c, i) => [c, (l[i] ?? "").toString()])));
  }

  adicionar(nome: string, linhas: Linha[]) {
    return this.emFila(async () => {
      const aba = await this.aba(nome);
      if (aba.cabecalho.length === 0 && linhas[0]) aba.cabecalho = Object.keys(linhas[0]);
      const chaves = aba.cabecalho.map(normalizarChave);
      for (const linha of linhas) aba.linhas.push(chaves.map((c) => linha[c] ?? ""));
      await this.salvar();
    });
  }

  atualizar(nome: string, filtro: (l: Linha) => boolean, mudancas: Linha) {
    return this.emFila(async () => {
      const aba = await this.aba(nome);
      const chaves = aba.cabecalho.map(normalizarChave);
      let n = 0;
      for (const valores of aba.linhas) {
        const linha = Object.fromEntries(chaves.map((c, i) => [c, valores[i] ?? ""]));
        if (linhaVazia(valores) || !filtro(linha)) continue;
        for (const [k, v] of Object.entries(mudancas)) {
          const i = chaves.indexOf(k);
          if (i >= 0) valores[i] = v;
        }
        n++;
      }
      if (n) await this.salvar();
      return n;
    });
  }

  remover(nome: string, filtro: (l: Linha) => boolean) {
    return this.emFila(async () => {
      const aba = await this.aba(nome);
      const chaves = aba.cabecalho.map(normalizarChave);
      const antes = aba.linhas.length;
      aba.linhas = aba.linhas.filter(
        (v) => !filtro(Object.fromEntries(chaves.map((c, i) => [c, v[i] ?? ""]))),
      );
      const n = antes - aba.linhas.length;
      if (n) await this.salvar();
      return n;
    });
  }
}
