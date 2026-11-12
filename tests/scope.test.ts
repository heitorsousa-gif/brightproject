import { describe, expect, it } from "vitest";
import { agendaTurma, aulasPorDia, diasDoAno, encontros, sequencia } from "../src/lib/scope/cronograma";
import { classificarDisciplina, serieDaTurma, sugerirATL, sugerirConceitoMYP, sugerirContextoGlobal, sugerirTemaPYP } from "../src/lib/scope/disciplinas";
import type { AulaScope, EventoCalendario, Horario, UnidadeScope } from "../src/lib/types";

const cal: EventoCalendario[] = [
  { inicio: "2027-02-08", fim: "2027-02-09", titulo: "Carnaval", tipo: "Recesso", segmento: "Todos", observacao: "" },
  { inicio: "2027-04-21", fim: "2027-04-21", titulo: "Tiradentes", tipo: "Feriado", segmento: "Todos", observacao: "" },
  { inicio: "2027-03-10", fim: "2027-03-10", titulo: "Recesso só do PYP", tipo: "Recesso", segmento: "PYP", observacao: "" },
  { inicio: "2027-03-15", fim: "2027-03-15", titulo: "Conselho de classe", tipo: "Conselho", segmento: "MYP", observacao: "" },
];

const h = (dia: Horario["dia"], atividade: string, turma = "G6 M1"): Horario => ({
  email: "p@brightbee.com.br", dia, inicio: "07:00", fim: "07:40", tipo: "Aula", atividade, turma, sala: "",
});

const unidade = (id: string, conteudos: string[] = [], somativa = ""): UnidadeScope => ({
  id, planoId: "x", ordem: 1, eixo: 1, titulo: `Unidade ${id}`, conceitoChave: "", conceitosRelacionados: "",
  contextoGlobal: "", enunciado: "", criterios: ["A"], atl: [], bncc: ["EF06CO09"], linhasInvestigacao: "", perfilAprendiz: [],
  tok: "", cas: "", conteudos, somativa, recursos: "Chromebooks", interdisciplinar: "Português",
});

let seqId = 0;
const aula = (unidadeId: string, ordem: number, extra: Partial<AulaScope> = {}): AulaScope => ({
  id: `a${++seqId}`, planoId: "x", unidadeId, ordem, aulas: null, conteudo: `Conteúdo ${unidadeId}${ordem}`, tipoAvaliacao: "", avaliacao: "",
  recursos: "", interdisciplinar: "", bncc: [], criterios: [], atl: [], ...extra,
});

describe("dias do ano", () => {
  const dias = diasDoAno(2027, cal, "MYP");
  it("pula domingos, como o modelo do colégio", () => {
    expect(dias.some((d) => d.data === "2027-01-03")).toBe(false); // domingo
    expect(dias[0].data).toBe("2027-01-01");
  });
  it("marca feriado, recesso e eventos do segmento", () => {
    expect(dias.find((d) => d.data === "2027-04-21")).toMatchObject({ evento: "FERIADO", semAula: true });
    expect(dias.find((d) => d.data === "2027-02-08")).toMatchObject({ evento: "RECESSO", semAula: true });
    expect(dias.find((d) => d.data === "2027-03-15")).toMatchObject({ evento: "CONSELHO DE CLASSE", semAula: false });
    expect(dias.find((d) => d.data === "2027-03-10")?.semAula).toBe(false); // recesso de outro segmento
  });
});

describe("aulas da turma", () => {
  it("conta só a disciplina do SCOPE naquela turma", () => {
    const m = aulasPorDia([h(1, "Cidadania Digital"), h(1, "Cidadania Digital"), h(3, "Matemática"), h(4, "Cidadania Digital", "G6 M2")], "G6 M1", "Cidadania Digital");
    expect([...m.entries()]).toEqual([[1, 2]]);
  });
});

describe("planejamento da série e datas de cada turma", () => {
  const dias = diasDoAno(2027, cal, "MYP");
  const m1 = encontros(dias, new Map([[1, 2]]), "2027-02-01", "2027-03-31"); // M1: segundas
  const m2 = encontros(dias, new Map([[2, 2]]), "2027-02-01", "2027-03-31"); // M2: terças

  it("tira feriados e recesso das datas de cada turma", () => {
    expect(m1.map((e) => e.data)).not.toContain("2027-02-08"); // carnaval (segunda)
    expect(m2.map((e) => e.data)).not.toContain("2027-02-09"); // carnaval (terça)
  });

  it("a sequência segue a ordem das unidades e das aulas dentro delas", () => {
    const b = { ...unidade("b"), ordem: 2 };
    const seq = sequencia([b, unidade("a")], [aula("b", 1), aula("a", 2), aula("a", 1)]);
    expect(seq.map((x) => x.conteudo)).toEqual(["Conteúdo a1", "Conteúdo a2", "Conteúdo b1"]);
    expect(seq.map((x) => x.numero)).toEqual([1, 2, 3]);
    expect(seq[1]).toMatchObject({ numeroNaUnidade: 2, totalNaUnidade: 2 });
  });

  it("o mesmo planejamento cai em datas diferentes para cada turma", () => {
    const seq = sequencia([unidade("a")], [aula("a", 1), aula("a", 2)]);
    const a1 = agendaTurma("G6 M1", m1, dias, seq);
    const a2 = agendaTurma("G6 M2", m2, dias, seq);
    expect(a1.dias[0]).toMatchObject({ data: "2027-02-01", aula: { numero: 1 } });
    expect(a2.dias[0]).toMatchObject({ data: "2027-02-02", aula: { numero: 1 } });
    expect(a1.dias[1].data).toBe("2027-02-15"); // pula o carnaval
    expect(a2.dias[1].data).toBe("2027-02-16");
    expect(a1.dias[2].aula).toBeNull(); // ainda sem aula planejada
    expect(a1.semAula).toBe(m1.length - 2);
  });

  it("avisa quando o planejamento tem mais aulas do que o calendário da turma", () => {
    const seq = sequencia([unidade("a")], Array.from({ length: m1.length + 3 }, (_, i) => aula("a", i + 1)));
    expect(agendaTurma("G6 M1", m1, dias, seq).semData).toBe(3);
  });
});

describe("disciplinas", () => {
  it("liga a disciplina do colégio à BNCC certa em cada etapa e ao MYP", () => {
    expect(classificarDisciplina("Cidadania Digital/Digital Literacy")).toEqual({ bncc: ["Computação", "Competências gerais"], grupo: "Design" });
    expect(classificarDisciplina("ALGEBRA").bncc[0]).toBe("Matemática");
    expect(classificarDisciplina("ALGEBRA", "EM").bncc[0]).toBe("Matemática e suas Tecnologias");
    expect(classificarDisciplina("FÍSICA", "EF").bncc[0]).toBe("Ciências");
    expect(classificarDisciplina("FÍSICA", "EM").bncc[0]).toBe("Ciências da Natureza e suas Tecnologias");
    expect(classificarDisciplina("HISTORIA", "EM").bncc[0]).toBe("Ciências Humanas e Sociais Aplicadas");
    expect(classificarDisciplina("ENG LANGUAGE' ACQ")).toMatchObject({ grupo: "Language acquisition", bncc: ["Língua Inglesa", "Competências gerais"] });
    expect(classificarDisciplina("L&P TEXTO", "EM").bncc).toEqual(["Língua Portuguesa", "Linguagens e suas Tecnologias", "Competências gerais"]);
    expect(classificarDisciplina("ED SOCIOEMOCIONAL")).toEqual({ bncc: ["Competências gerais"], grupo: "Interdisciplinary" });
    expect(classificarDisciplina("Matemática", "EI").bncc).toContain("Espaços, tempos, quantidades, relações e transformações");
  });
  it("série a partir da turma", () => {
    expect(serieDaTurma("G6 M1")).toBe("G6");
    expect(serieDaTurma("Grade 7")).toBe("G7");
    expect(serieDaTurma("G10A")).toBe("G10");
  });
  it("sugere elementos do IB pelas palavras do professor", () => {
    expect(sugerirContextoGlobal("algoritmos de recomendação e dados pessoais")[0]).toBe("Scientific and technical innovation");
    expect(sugerirConceitoMYP("identidade digital e perfil")[0]).toBe("Identity");
    expect(sugerirTemaPYP("os animais e o meio ambiente")[0]).toBe("Sharing the planet");
    expect(sugerirATL("debate em grupo")).toEqual(expect.arrayContaining(["Communication", "Social"]));
  });
});
