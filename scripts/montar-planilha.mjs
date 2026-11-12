#!/usr/bin/env node
/**
 * Monta a planilha do Google com todas as abas, cabeçalhos, caixas de seleção e listas suspensas,
 * copiando os dados de exemplo de data/exemplo.
 *
 * Antes:
 *   1. Crie uma planilha vazia no Google Drive do colégio.
 *   2. Compartilhe com o e-mail da conta de serviço como Editor.
 *   3. Preencha GOOGLE_SHEETS_ID e GOOGLE_SERVICE_ACCOUNT_JSON no .env.local
 *
 * Uso:  node --env-file=.env.local scripts/montar-planilha.mjs [--sem-exemplos]
 */
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import Papa from "papaparse";
import { GoogleAuth } from "google-auth-library";

const id = process.env.GOOGLE_SHEETS_ID;
const bruto = process.env.GOOGLE_SERVICE_ACCOUNT_JSON ?? "";
if (!id || !bruto) {
  console.error("Defina GOOGLE_SHEETS_ID e GOOGLE_SERVICE_ACCOUNT_JSON.");
  process.exit(1);
}
const credentials = JSON.parse(bruto.trim().startsWith("{") ? bruto : Buffer.from(bruto, "base64").toString("utf8"));
const semExemplos = process.argv.includes("--sem-exemplos");
const cliente = await new GoogleAuth({ credentials, scopes: ["https://www.googleapis.com/auth/spreadsheets"] }).getClient();
const api = async (url, method = "GET", data) =>
  (await cliente.request({ url: `https://sheets.googleapis.com/v4/spreadsheets/${id}${url}`, method, data })).data;

const ORDEM = ["Pessoas", "Pendencias", "Horarios", "Ponto", "Calendario", "Curriculo", "Plataformas", "ScopePlanos", "ScopeUnidades", "ScopeAulas", "Config", "_Inscricoes", "_Envios"];
const DIAS = ["Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado", "Domingo"];
// Validações por aba: nome da coluna -> caixa de seleção ou lista de opções
const VALIDACOES = {
  Pessoas: {
    Perfil: ["professor", "funcionario", "coordenacao", "secretaria", "admin"],
    Segmento: ["PYP", "MYP", "DP", "Administrativo"],
    Ativo: true,
    "Mostrar telefone": true,
  },
  Pendencias: { Sinalizada: true, "Concluída": true, Prazo: "data" },
  Horarios: { Dia: DIAS, Tipo: ["Aula", "Planejamento", "Reunião", "Plantão", "Intervalo", "Outro"] },
  Ponto: { Dia: DIAS },
  Calendario: {
    Data: "data",
    "Data fim": "data",
    Tipo: ["Feriado", "Recesso", "Férias", "Reunião", "Avaliação", "Conselho", "Evento", "Início/Fim de período", "Outro"],
    Segmento: ["Todos", "PYP", "MYP", "DP"],
  },
  Curriculo: { Programa: ["PYP", "MYP", "DP", "BNCC"] },
  Plataformas: { Destaque: true, Ativo: true },
  ScopePlanos: { Status: ["rascunho", "entregue"], "Início": "data", Fim: "data" },
  ScopeAulas: { Data: "data", "Tipo de avaliação": ["Formative", "Summative"] },
};

const pasta = path.join(process.cwd(), "data", "exemplo");
const abasCsv = Object.fromEntries(
  readdirSync(pasta)
    .filter((f) => f.endsWith(".csv"))
    .map((f) => [f.replace(".csv", ""), Papa.parse(readFileSync(path.join(pasta, f), "utf8").trim(), { skipEmptyLines: true }).data]),
);

// Datas digitadas como dd/mm/aaaa e horário de Brasília
await api(":batchUpdate", "POST", {
  requests: [{ updateSpreadsheetProperties: { properties: { locale: "pt_BR", timeZone: "America/Sao_Paulo" }, fields: "locale,timeZone" } }],
});

const info = await api("?fields=sheets.properties");
const existentes = new Map(info.sheets.map((s) => [s.properties.title, s.properties.sheetId]));
const novas = ORDEM.filter((t) => !existentes.has(t));
if (novas.length) {
  const r = await api(":batchUpdate", "POST", { requests: novas.map((title) => ({ addSheet: { properties: { title } } })) });
  r.replies.forEach((rep) => existentes.set(rep.addSheet.properties.title, rep.addSheet.properties.sheetId));
  console.log("Abas criadas:", novas.join(", "));
}

for (const aba of ORDEM) {
  const [cabecalho, ...linhas] = abasCsv[aba];
  const celula = (v) => (v === "TRUE" ? true : v === "FALSE" ? false : v);
  const comExemplos = !semExemplos || aba === "Config" || aba === "Plataformas";
  // as abas do SCOPE são preenchidas pelo app; com --sem-exemplos ficam só com o cabeçalho
  const valores = (comExemplos ? [cabecalho, ...linhas] : [cabecalho]).map((l) => l.map(celula));
  await api(`/values/${encodeURIComponent(`'${aba}'!A1`)}?valueInputOption=USER_ENTERED`, "PUT", { values: valores });
  const sheetId = existentes.get(aba);
  const pedidos = [
    { updateSheetProperties: { properties: { sheetId, gridProperties: { frozenRowCount: 1 } }, fields: "gridProperties.frozenRowCount" } },
    {
      repeatCell: {
        range: { sheetId, startRowIndex: 0, endRowIndex: 1 },
        cell: { userEnteredFormat: { textFormat: { bold: true }, backgroundColor: { red: 0.99, green: 0.95, blue: 0.83 } } },
        fields: "userEnteredFormat(textFormat,backgroundColor)",
      },
    },
  ];
  for (const [coluna, regra] of Object.entries(VALIDACOES[aba] ?? {})) {
    const i = cabecalho.indexOf(coluna);
    if (i < 0) continue;
    const range = { sheetId, startRowIndex: 1, endRowIndex: 2000, startColumnIndex: i, endColumnIndex: i + 1 };
    const rule =
      regra === true
        ? { condition: { type: "BOOLEAN" } }
        : regra === "data"
          ? { condition: { type: "DATE_IS_VALID" }, inputMessage: "Data no formato dd/mm/aaaa", strict: false }
          : { condition: { type: "ONE_OF_LIST", values: regra.map((v) => ({ userEnteredValue: v })) }, showCustomUi: true, strict: false };
    pedidos.push({ setDataValidation: { range, rule } });
    if (regra === "data") {
      pedidos.push({
        repeatCell: { range, cell: { userEnteredFormat: { numberFormat: { type: "DATE", pattern: "dd/mm/yyyy" } } }, fields: "userEnteredFormat.numberFormat" },
      });
    }
  }
  if (aba.startsWith("_")) {
    pedidos.push({ updateSheetProperties: { properties: { sheetId, hidden: true }, fields: "hidden" } });
  }
  await api(":batchUpdate", "POST", { requests: pedidos });
  console.log(`✓ ${aba}: ${valores.length - 1} linhas`);
}
console.log("Pronto. As abas que começam com _ ficam ocultas: são usadas pelo app.");
