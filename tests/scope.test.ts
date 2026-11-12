import { describe, expect, it } from "vitest";
import { aulasPorDia, diasDoAno, distribuir, encontros } from "../src/lib/scope/cronograma";
import { classificarDisciplina, serieDaTurma } from "../src/lib/scope/disciplinas";
import type { EventoCalendario, Horario, UnidadeScope } from "../src/lib/types";

const cal: EventoCalendario[] = [
  { inicio: "2027-02-08", fim: "2027-02-09", titulo: "Carnaval", tipo: "Recesso", segmento: "Todos", observacao: "" },
  { inicio: "2027-04-21", fim: "2027-04-21", titulo: "Tiradentes", tipo: "Feriado", segmento: "Todos", observacao: "" },
  { inicio: "2027-03-10", fim: "2027-03-10", titulo: "Recesso só do PYP", tipo: "Recesso", segmento: "PYP", observacao: "" },
  { inicio: "2027-03-15", fim: "2027-03-15", titulo: "Conselho de classe", tipo: "Conselho", segmento: "MYP", observacao: "" },
];

const h = (dia: Horario["dia"], atividade: string, turma = "G6 M1"): Horario => ({
  email: "p@brightbee.com.br", dia, inicio: "07:00", fim: "07:40", tipo: "Aula", atividade, turma, sala: "",
});

const unidade = (id: string, ordem: number, aulas: number, conteudos: string[] = [], somativa = ""): UnidadeScope => ({
  id, planoId: "x", ordem, eixo: ordem, titulo: `Unidade ${id}`, aulas, conceitoChave: "", conceitosRelacionados: "",
  contextoGlobal: "", enunciado: "", criterios: [], atl: [], bncc: ["EF06CO09"], conteudos, somativa, recursos: "", interdisciplinar: "",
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

describe("distribuição", () => {
  const dias = diasDoAno(2027, cal, "MYP");
  const lista = encontros(dias, new Map([[1, 1], [3, 1]]), "2027-02-01", "2027-04-30"); // seg e qua

  it("tira feriados e recesso das datas", () => {
    expect(lista.map((e) => e.data)).not.toContain("2027-02-08");
    expect(lista.map((e) => e.data)).not.toContain("2027-04-21");
    expect(lista[0].data).toBe("2027-02-01");
  });

  it("encaixa os conteúdos em sequência e põe a somativa no último encontro", () => {
    const c = distribuir(lista, [unidade("a", 1, 3, ["Intro", "Debate", "Projeto"], "Podcast"), unidade("b", 2, 2, ["X"])]);
    const a = c.linhas.filter((l) => l.unidadeId === "a");
    expect(a.map((l) => l.conteudo)).toEqual(["Intro", "Debate", "Projeto"]);
    expect(a.at(-1)?.avaliacao).toBe("Summative: Podcast");
    expect(c.unidades[1]).toMatchObject({ alocadas: 2, encontrosSemConteudo: 1 });
    expect(c.aulasSobrando).toBe(c.aulasDisponiveis - 5);
  });

  it("unidade sem quantidade divide o restante do ano", () => {
    const c = distribuir(lista, [unidade("a", 1, 4), unidade("b", 2, 0), unidade("c", 3, 0)]);
    const [, b, cc] = c.unidades;
    expect(Math.abs(b.alocadas - cc.alocadas)).toBeLessThanOrEqual(2);
    expect(c.aulasSobrando).toBe(0); // o resto vai para a última unidade automática
    expect(c.aulasPlanejadas).toBe(c.aulasDisponiveis);
  });

  it("avisa quando o calendário não comporta o planejado", () => {
    const c = distribuir(lista.slice(0, 3), [unidade("a", 1, 5)]);
    expect(c.unidades[0]).toMatchObject({ planejadas: 5, alocadas: 3 });
  });

  it("ajuste feito à mão vence a distribuição automática", () => {
    const c = distribuir(lista, [unidade("a", 1, 3, ["Intro"])], [{ planoId: "x", data: lista[0].data, conteudo: "Aula trocada" }]);
    expect(c.linhas[0]).toMatchObject({ conteudo: "Aula trocada", ajustado: true });
  });
});

describe("disciplinas", () => {
  it("liga a disciplina do colégio à BNCC e ao MYP", () => {
    expect(classificarDisciplina("Cidadania Digital/Digital Literacy")).toEqual({ bncc: ["Computação"], grupo: "Design" });
    expect(classificarDisciplina("ALGEBRA")).toMatchObject({ grupo: "Mathematics" });
    expect(classificarDisciplina("ENG LANGUAGE' ACQ")).toMatchObject({ grupo: "Language acquisition" });
    expect(classificarDisciplina("L&P TEXTO")).toMatchObject({ bncc: ["Língua Portuguesa"] });
    expect(classificarDisciplina("ED SOCIOEMOCIONAL")).toMatchObject({ grupo: "Interdisciplinary" });
  });
  it("série a partir da turma", () => {
    expect(serieDaTurma("G6 M1")).toBe("G6");
    expect(serieDaTurma("Grade 7")).toBe("G7");
    expect(serieDaTurma("G10A")).toBe("G10");
  });
});
