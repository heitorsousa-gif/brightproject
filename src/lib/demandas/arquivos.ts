import "server-only";
import ExcelJS from "exceljs";
import JSZip from "jszip";
import { lerTextoColado } from "./importar";

const TAMANHO_MAXIMO = 5 * 1024 * 1024;

/** Lê um arquivo enviado pela secretaria e devolve linhas e colunas, como se tivesse sido colado. */
export async function lerArquivoDemandas(arquivo: File): Promise<string[][]> {
  if (arquivo.size > TAMANHO_MAXIMO) throw new Error("Arquivo grande demais (máximo 5 MB).");
  const nome = arquivo.name.toLowerCase();
  const bytes = Buffer.from(await arquivo.arrayBuffer());
  if (nome.endsWith(".xlsx")) return lerXlsx(bytes);
  if (nome.endsWith(".docx")) return lerDocx(bytes);
  if (/\.(csv|tsv|txt)$/.test(nome)) {
    let texto = bytes.toString("utf8");
    if (texto.includes("�")) texto = bytes.toString("latin1"); // CSV salvo pelo Excel em Windows
    return lerTextoColado(texto.replace(/^﻿/, ""));
  }
  throw new Error("Formato não aceito. Envie .xlsx, .csv, .txt ou .docx (no Google, use Arquivo > Fazer download).");
}

async function lerXlsx(bytes: Buffer): Promise<string[][]> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(bytes as unknown as ArrayBuffer);
  const ws = wb.worksheets.find((w) => w.rowCount > 0);
  if (!ws) return [];
  const linhas: string[][] = [];
  ws.eachRow({ includeEmpty: false }, (row) => {
    const cels: string[] = [];
    row.eachCell({ includeEmpty: true }, (cel, col) => {
      const v = cel.value;
      let texto = "";
      if (v instanceof Date) texto = `${String(v.getUTCDate()).padStart(2, "0")}/${String(v.getUTCMonth() + 1).padStart(2, "0")}/${v.getUTCFullYear()}`;
      else if (v && typeof v === "object" && "richText" in v) texto = v.richText.map((t) => t.text).join("");
      else if (v && typeof v === "object" && "text" in v) texto = String(v.text);
      else if (v && typeof v === "object" && "result" in v) texto = String(v.result ?? "");
      else texto = v == null ? "" : String(v);
      cels[col - 1] = texto.trim();
    });
    linhas.push(Array.from(cels, (c) => c ?? ""));
  });
  return linhas;
}

const textoXml = (xml: string) =>
  [...xml.matchAll(/<w:t(?:\s[^>]*)?>([^<]*)<\/w:t>|<w:tab\/>|<w:br\/>/g)]
    .map((m) => (m[1] !== undefined ? m[1] : " "))
    .join("")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .trim();

/** Word/Google Docs: se houver tabela, usa as linhas da tabela; senão, um parágrafo por linha. */
async function lerDocx(bytes: Buffer): Promise<string[][]> {
  const zip = await JSZip.loadAsync(bytes);
  const xml = await zip.file("word/document.xml")?.async("string");
  if (!xml) throw new Error("Não consegui ler este documento.");
  const tabelas = xml.match(/<w:tbl>[\s\S]*?<\/w:tbl>/g) ?? [];
  if (tabelas.length) {
    const maior = [...tabelas].sort((a, b) => b.length - a.length)[0] ?? "";
    return (maior.match(/<w:tr[ >][\s\S]*?<\/w:tr>/g) ?? []).map((tr) => (tr.match(/<w:tc>[\s\S]*?<\/w:tc>/g) ?? []).map(textoXml));
  }
  return (xml.match(/<w:p[ >][\s\S]*?<\/w:p>/g) ?? []).map((p) => [textoXml(p)]).filter((l) => l[0]);
}
