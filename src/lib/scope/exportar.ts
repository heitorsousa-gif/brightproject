import "server-only";
import ExcelJS from "exceljs";
import { CRITERIOS_MYP, type GrupoMYP } from "./disciplinas";
import type { AgendaTurma, AulaSequencia, DiaDoAno } from "./cronograma";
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

export function nomeDoArquivo(p: PlanoScope, turma: string) {
  return `SCOPE - ${p.ano} - ${p.componente.toUpperCase()} - ${turma.toUpperCase()}.xlsx`;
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
  seq: AulaSequencia[];
  agenda: AgendaTurma; // turma desta planilha
  turmas: AgendaTurma[]; // todas as turmas da série (aba de datas)
  professor: string;
  bncc: Map<string, ItemBNCC>;
  incluirBNCC: boolean;
  programa: "PYP" | "MYP" | "DP";
}): Promise<Buffer> {
  const { plano, unidades, dias, seq, agenda, turmas, professor, bncc, incluirBNCC, programa } = opcoes;
  const wb = new ExcelJS.Workbook();
  wb.creator = "Bright Bee Escola";
  const ws = wb.addWorksheet(`SCOPE ${plano.ano}`, { views: [{ state: "frozen", ySplit: 5 }] });
  ws.columns = [{ width: 16 }, { width: 16 }, { width: 22 }, { width: 30 }, { width: 8 }, { width: 55 }, { width: 38 }, { width: 28 }, { width: 30 }];

  // Cabeçalho (linhas 1 a 4)
  const info = [`SÉRIE: ${agenda.turma}`, `ANO: ${plano.ano}`, `AULAS: ${plano.componente}`, `PROFESSOR: ${professor}`];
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

  // Uma linha por dia; nos dias de aula desta turma entra a aula da vez do planejamento da série
  const porData = new Map(agenda.dias.map((l) => [l.data, l]));
  const unidadePorId = new Map(unidades.map((u) => [u.id, u]));
  const ordemUnidade = new Map([...unidades].sort((a, b) => a.ordem - b.ordem).map((u, i) => [u.id, i + 1]));
  let r = 6;
  for (const d of dias) {
    const l = porData.get(d.data);
    ws.mergeCells(`A${r}:B${r}`);
    const row = ws.getRow(r);
    row.getCell(1).value = dataPorExtenso(d.data);
    row.getCell(3).value = d.evento;
    const a = l?.aula;
    if (l) row.getCell(5).value = a?.aulas ?? l.aulasGrade;
    if (a) {
      const u = unidadePorId.get(a.unidadeId);
      if (u) {
        const detalhe =
          a.numeroNaUnidade === 1
            ? programa === "PYP"
              ? [u.contextoGlobal && `Theme: ${u.contextoGlobal}`, u.enunciado && `Central idea: ${u.enunciado}`]
              : programa === "MYP"
                ? [u.conceitoChave && `Key concept: ${u.conceitoChave}`, u.contextoGlobal && `Global context: ${u.contextoGlobal}`]
                : [u.tok && `TOK: ${u.tok}`]
            : [];
        row.getCell(4).value = [`Unidade ${ordemUnidade.get(u.id)}: ${u.titulo} (${a.numeroNaUnidade}/${a.totalNaUnidade})`, ...detalhe.filter(Boolean)].join("\n");
      }
      const codigos = incluirBNCC && a.bncc.length ? `\nBNCC: ${a.bncc.join(", ")}` : "";
      row.getCell(6).value = `${a.conteudo}${codigos}`.trim();
      const crit = a.criterios.length ? ` (Criteria ${a.criterios.join(", ")})` : "";
      row.getCell(7).value = a.tipoAvaliacao ? `${a.tipoAvaliacao}: ${a.avaliacao}${crit}`.trim() : a.avaliacao;
      row.getCell(8).value = a.recursos;
      row.getCell(9).value = a.interdisciplinar;
    }
    row.eachCell({ includeEmpty: true }, (cel, col) => {
      if (col > 9) return;
      cel.alignment = { vertical: "top", wrapText: true };
      cel.border = bordas;
      if (d.semAula) cel.fill = { type: "pattern", pattern: "solid", fgColor: { argb: CINZA } };
    });
    r++;
  }

  // Aba extra com o detalhe das unidades (IB do programa da série + BNCC por extenso)
  const wu = wb.addWorksheet(programa === "PYP" ? "UNIDADES PYP" : programa === "DP" ? "UNIDADES DP" : "UNIDADES MYP");
  const colunasIB: [string, (u: UnidadeScope) => string][] =
    programa === "PYP"
      ? [["Transdisciplinary theme", (u) => u.contextoGlobal], ["Central idea", (u) => u.enunciado], ["Key concepts", (u) => u.conceitoChave], ["Related concepts", (u) => u.conceitosRelacionados], ["Lines of inquiry", (u) => u.linhasInvestigacao], ["Learner profile", (u) => u.perfilAprendiz.join(", ")]]
      : programa === "DP"
        ? [["TOK", (u) => u.tok], ["CAS", (u) => u.cas]]
        : [
            ["Key concept", (u) => u.conceitoChave],
            ["Related concepts", (u) => u.conceitosRelacionados],
            ["Global context", (u) => u.contextoGlobal],
            ["Statement of inquiry", (u) => u.enunciado],
            ["Assessment criteria", (u) => u.criterios.map((c) => `${c}: ${CRITERIOS_MYP[plano.grupoMYP as GrupoMYP]?.["ABCD".indexOf(c)] ?? ""}`).join("\n")],
          ];
  wu.columns = [
    { header: "Unidade", width: 30 },
    { header: "Eixo", width: 30 },
    { header: "Período", width: 22 },
    { header: "Aulas", width: 8 },
    ...colunasIB.map(([h]) => ({ header: h, width: 28 })),
    { header: "ATL", width: 22 },
    { header: "BNCC", width: 70 },
  ];
  for (const u of unidades) {
    const fmt = (d?: string) => (d ? d.split("-").reverse().join("/") : "");
    const diasDaUnidade = agenda.dias.filter((l) => l.aula?.unidadeId === u.id);
    const codigos = [...new Set([...u.bncc, ...seq.filter((a) => a.unidadeId === u.id).flatMap((a) => a.bncc)])];
    wu.addRow([
      u.titulo,
      u.eixo ? `${u.eixo} - ${plano.eixos[u.eixo - 1] ?? ""}` : "",
      diasDaUnidade.length ? `${fmt(diasDaUnidade[0].data)} a ${fmt(diasDaUnidade.at(-1)!.data)} (${agenda.turma})` : "",
      seq.filter((a) => a.unidadeId === u.id).length,
      ...colunasIB.map(([, f]) => f(u)),
      u.atl.join(", "),
      codigos.map((c) => `${c} - ${bncc.get(c)?.t ?? ""}`).join("\n"),
    ]);
  }
  wu.getRow(1).font = { bold: true };
  wu.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: AMARELO } };
  wu.eachRow((row) => row.eachCell((c) => ((c.alignment = { vertical: "top", wrapText: true }), (c.border = bordas))));

  // Aba com a data de cada aula em cada turma da série
  const wt = wb.addWorksheet("DATAS POR TURMA");
  wt.columns = [{ header: "Aula", width: 8 }, { header: "Unidade", width: 28 }, { header: "Conteúdo", width: 50 }, ...turmas.map((t) => ({ header: t.turma, width: 14 }))];
  for (const a of seq) {
    const u = unidadePorId.get(a.unidadeId);
    wt.addRow([a.numero, u?.titulo ?? "", a.conteudo, ...turmas.map((t) => t.dias.find((d) => d.aula?.id === a.id)?.data.split("-").reverse().join("/") ?? "sem data")]);
  }
  wt.getRow(1).font = { bold: true };
  wt.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: AMARELO } };
  wt.eachRow((row) => row.eachCell((c) => ((c.alignment = { vertical: "top", wrapText: true }), (c.border = bordas))));

  return Buffer.from(await wb.xlsx.writeBuffer());
}
