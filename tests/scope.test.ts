import { describe, expect, it } from "vitest";
import { aulasPorDia, diasDoAno, encontros, lancarConteudos, montarCronograma } from "../src/lib/scope/cronograma";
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

const aula = (data: string, extra: Partial<AulaScope> = {}): AulaScope => ({
  planoId: "x", data, unidadeId: "", aulas: null, conteudo: "", tipoAvaliacao: "", avaliacao: "", recursos: "",
  interdisciplinar: "", bncc: [], criterios: [], atl: [], ...extra,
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

describe("cronograma aula a aula", () => {
  const dias = diasDoAno(2027, cal, "MYP");
  const lista = encontros(dias, new Map([[1, 2], [3, 1]]), "2027-02-01", "2027-04-30"); // seg (2 aulas) e qua (1)

  it("tira feriados e recesso das datas", () => {
    expect(lista.map((e) => e.data)).not.toContain("2027-02-08");
    expect(lista.map((e) => e.data)).not.toContain("2027-04-21");
    expect(lista[0]).toEqual({ data: "2027-02-01", aulas: 2 });
  });

  it("começa vazio: nenhuma aula vem preenchida", () => {
    const c = montarCronograma(lista, dias, [], [unidade("a")]);
    expect(c.preenchidas).toBe(0);
    expect(c.linhas.every((l) => l.registro === null)).toBe(true);
    expect(c.total).toBe(lista.length);
  });

  it("mostra o que o professor preencheu, com a numeração dentro da unidade", () => {
    const c = montarCronograma(
      lista,
      dias,
      [aula("2027-02-01", { unidadeId: "a", conteudo: "Intro" }), aula("2027-02-03", { unidadeId: "a", conteudo: "Debate", aulas: 2 })],
      [unidade("a")],
    );
    expect(c.preenchidas).toBe(2);
    expect(c.linhas[1]).toMatchObject({ numeroNaUnidade: 2, totalNaUnidade: 2, aulas: 2 });
    expect(c.porUnidade[0]).toMatchObject({ encontros: 2, aulas: 4, inicio: "2027-02-01" });
  });

  it("registro vazio não conta como preenchido", () => {
    const c = montarCronograma(lista, dias, [aula("2027-02-01")], []);
    expect(c.preenchidas).toBe(0);
  });

  it("avisa aula preenchida num dia que deixou de ter aula", () => {
    const c = montarCronograma(lista, dias, [aula("2027-04-21", { conteudo: "Era aula" })], []);
    expect(c.foraDoCalendario.map((a) => a.data)).toEqual(["2027-04-21"]);
  });

  it("lançar conteúdos é opcional e só usa aulas vazias", () => {
    const base = montarCronograma(lista, dias, [aula("2027-02-03", { conteudo: "Já preenchida" })], []);
    const novos = lancarConteudos(base.linhas, unidade("a", ["Intro", "Debate", "Projeto"], "Podcast"), "2027-02-01");
    expect(novos.map((n) => n.data)).toEqual(["2027-02-01", "2027-02-10", "2027-02-15"]);
    expect(novos.map((n) => n.conteudo)).toEqual(["Intro", "Debate", "Projeto"]);
    expect(novos[2]).toMatchObject({ tipoAvaliacao: "Summative", avaliacao: "Podcast", criterios: ["A"] });
    expect(novos[0].interdisciplinar).toBe("Português");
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
