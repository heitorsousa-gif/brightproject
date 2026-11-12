import "server-only";
import ExcelJS from "exceljs";
import { CRITERIOS_MYP, type GrupoMYP } from "./disciplinas";
import type { Cronograma } from "./cronograma";
import type { DiaDoAno } from "./cronograma";
import type { PlanoScope, UnidadeScope } from "../types";
import type { ItemBNCC } from "../curriculo/bncc";

const DIAS = ["domingo", "segunda-feira", "terça-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sábado"];
const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

/** "quinta-feira, janeiro 01, 2027", igual à coluna DATA do modelo do colégio. */
export function dataPorExtenso(iso: string) {
  const [a, m, d] = iso.split("-").map(Number);
  const dia = new Date(Date.UTC(a, m - 1, d)).getUTCDay();
  return `${DIAS[dia]}, ${MESES[m - 1]} ${String(d).padStart(2, "0")}, ${a}`;
}

export function nomeDoArquivo(p: PlanoScope) {
  return `SCOPE - ${p.ano} - ${p.componente.toUpperCase()} - ${p.serie}.xlsx`;
}

const AMARELO = "FFFDF3D3";
const CINZA = "FFEDEDED";
const BORDA = { style: "thin" as const, color: { argb: "FFBFBFBF" } };
const bordas = { top: BORDA, left: BORDA, bottom: BORDA, right: BORDA };

/**
 * Gera a planilha no padrão do colégio: aba "SCOPE <ano>" com o mesmo cabeçalho e as mesmas colunas
 * (uma linha por dia, de segunda a sábado) e uma aba extra "UNIDADES MYP" com o detalhe de cada unidade.
 */
export async function gerarPlanilhaScope(opcoes: {
  plano: PlanoScope;
  unidades: UnidadeScope[];
  dias: DiaDoAno[];
  cronograma: Cronograma;
  professor: string;
  bncc: Map<string, ItemBNCC>;
  incluirBNCC: boolean;
}): Promise<Buffer> {
  const { plano, unidades, dias, cronograma, professor, bncc, incluirBNCC } = opcoes;
  const wb = new ExcelJS.Workbook();
  wb.creator = "Bright Bee Escola";
  const ws = wb.addWorksheet(`SCOPE ${plano.ano}`, { views: [{ state: "frozen", ySplit: 5 }] });
  ws.columns = [{ width: 16 }, { width: 16 }, { width: 22 }, { width: 30 }, { width: 8 }, { width: 55 }, { width: 38 }, { width: 28 }, { width: 30 }];

  // Cabeçalho (linhas 1 a 4)
  const info = [`SÉRIE: ${plano.serie}`, `ANO: ${plano.ano}`, `AULAS: ${plano.componente}`, `PROFESSOR: ${professor}`];
  ws.mergeCells("A1:B4");
  ws.mergeCells("D1:E4");
  ws.mergeCells("I1:I4");
  ws.getCell("D1").value = plano.componente;
  for (let r = 1; r <= 4; r++) {
    ws.getCell(`C${r}`).value = info[r - 1];
    ws.mergeCells(`F${r}:H${r}`);
    const eixo = plano.eixos[r - 1];
    ws.getCell(`F${r}`).value = `EIXO TEMÁTICO ${r} - ${eixo ?? ""}`.replace(/ - $/, " -");
  }
  for (let r = 1; r <= 4; r++)
    for (const c of "ABCDEFGHI") {
      const cel = ws.getCell(`${c}${r}`);
      cel.font = { bold: true };
      cel.alignment = { vertical: "middle", horizontal: c === "C" || c === "F" ? "left" : "center", wrapText: true };
      cel.border = bordas;
    }

  // Títulos das colunas (linha 5)
  ws.mergeCells("A5:B5");
  const titulos = ["DATA", "", "EVENTO", "UNIDADE MYP", "AULAS", "CONTEUDO", "FORMATIVE/SUMMATIVE ASSESSMENT (atividades)", "RECURSOS", "PROPOSTA INTERDISCIPLINAR MYP"];
  titulos.forEach((t, i) => {
    const cel = ws.getRow(5).getCell(i + 1);
    if (t) cel.value = t;
    cel.font = { bold: true };
    cel.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
    cel.fill = { type: "pattern", pattern: "solid", fgColor: { argb: AMARELO } };
    cel.border = bordas;
  });

  // Uma linha por dia
  const porData = new Map(cronograma.linhas.map((l) => [l.data, l]));
  const ordemUnidade = new Map(unidades.map((u, i) => [u.id, i + 1]));
  const unidadePorId = new Map(unidades.map((u) => [u.id, u]));
  let r = 6;
  for (const d of dias) {
    const l = porData.get(d.data);
    ws.mergeCells(`A${r}:B${r}`);
    const row = ws.getRow(r);
    row.getCell(1).value = dataPorExtenso(d.data);
    row.getCell(3).value = d.evento;
    if (l) {
      const u = l.unidadeId ? unidadePorId.get(l.unidadeId) : undefined;
      const n = l.unidadeId ? ordemUnidade.get(l.unidadeId) : undefined;
      if (u && n) {
        const detalhe =
          l.numero === 1
            ? [
                u.conceitoChave && `Key concept: ${u.conceitoChave}`,
                u.contextoGlobal && `Global context: ${u.contextoGlobal}`,
                u.criterios.length && `Criteria: ${u.criterios.join(", ")}`,
              ].filter(Boolean)
            : [];
        row.getCell(4).value = [`Unidade ${n}: ${u.titulo} (${l.numero}/${l.totalNaUnidade})`, ...detalhe].join("\n");
      }
      row.getCell(5).value = l.aulas;
      const codigos = incluirBNCC && l.bncc.length ? `\nBNCC: ${l.bncc.join(", ")}` : "";
      row.getCell(6).value = `${l.conteudo}${codigos}`.trim();
      row.getCell(7).value = l.avaliacao;
      row.getCell(8).value = l.recursos;
      row.getCell(9).value = l.interdisciplinar;
    }
    row.eachCell({ includeEmpty: true }, (cel, col) => {
      if (col > 9) return;
      cel.alignment = { vertical: "top", wrapText: true };
      cel.border = bordas;
      if (d.semAula) cel.fill = { type: "pattern", pattern: "solid", fgColor: { argb: CINZA } };
    });
    r++;
  }

  // Aba extra com o detalhe das unidades (MYP + BNCC por extenso)
  const wu = wb.addWorksheet("UNIDADES MYP");
  wu.columns = [
    { header: "Unidade", width: 30 },
    { header: "Eixo", width: 32 },
    { header: "Período", width: 20 },
    { header: "Aulas", width: 8 },
    { header: "Key concept", width: 16 },
    { header: "Related concepts", width: 22 },
    { header: "Global context", width: 24 },
    { header: "Statement of inquiry", width: 45 },
    { header: "Assessment criteria", width: 34 },
    { header: "ATL", width: 22 },
    { header: "BNCC", width: 70 },
    { header: "Summative assessment", width: 34 },
  ];
  const criterios = CRITERIOS_MYP[plano.grupoMYP as GrupoMYP];
  for (const u of unidades) {
    const resumo = cronograma.unidades.find((x) => x.id === u.id);
    const periodo = resumo?.inicio ? `${resumo.inicio.split("-").reverse().join("/")} a ${resumo.fim!.split("-").reverse().join("/")}` : "";
    wu.addRow([
      u.titulo,
      u.eixo ? `${u.eixo} - ${plano.eixos[u.eixo - 1] ?? ""}` : "",
      periodo,
      resumo?.alocadas ?? 0,
      u.conceitoChave,
      u.conceitosRelacionados,
      u.contextoGlobal,
      u.enunciado,
      u.criterios.map((c) => `${c}: ${criterios?.["ABCD".indexOf(c)] ?? ""}`).join("\n"),
      u.atl.join(", "),
      u.bncc.map((c) => `${c} - ${bncc.get(c)?.t ?? ""}`).join("\n"),
      u.somativa,
    ]);
  }
  wu.getRow(1).font = { bold: true };
  wu.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: AMARELO } };
  wu.eachRow((row) => row.eachCell((c) => ((c.alignment = { vertical: "top", wrapText: true }), (c.border = bordas))));

  return Buffer.from(await wb.xlsx.writeBuffer());
}
