import { describe, expect, it } from "vitest";
import { encontrarData, interpretarDemandas, lerCelulaData, lerTextoColado, resolverDestinatarios, type PessoaAlvo } from "../src/lib/demandas/importar";

const pessoas: PessoaAlvo[] = [
  { email: "ana@bb.com", nome: "Ana Ribeiro", perfil: "professor", segmento: "MYP", grupos: ["Matemática", "MYP", "G6"] },
  { email: "diego@bb.com", nome: "Diego Alves", perfil: "professor", segmento: "MYP", grupos: ["Língua Inglesa", "MYP"] },
  { email: "carla@bb.com", nome: "Carla Mendes", perfil: "professor", segmento: "PYP", grupos: ["PYP", "G2"] },
  { email: "lucas@bb.com", nome: "Lucas Prado", perfil: "professor", segmento: "MYP", grupos: ["Cidadania Digital", "G6"] },
  { email: "elisa@bb.com", nome: "Elisa Martins", perfil: "coordenacao", segmento: "MYP", grupos: ["Coordenação"] },
];
const hoje = "2026-12-09";
const ler = (texto: string, extra: Partial<Parameters<typeof interpretarDemandas>[1]> = {}) =>
  interpretarDemandas(lerTextoColado(texto), { pessoas, paraPadrao: "", prazoPadrao: null, hoje, ...extra });

describe("destinatários", () => {
  it("entende nomes, e-mails, grupos, segmentos e 'todos'", () => {
    expect(resolverDestinatarios("Ana Ribeiro", pessoas).emails).toEqual(["ana@bb.com"]);
    expect(resolverDestinatarios("prof. Diego", pessoas).emails).toEqual(["diego@bb.com"]);
    expect(resolverDestinatarios("lucas@bb.com", pessoas).emails).toEqual(["lucas@bb.com"]);
    expect(resolverDestinatarios("Professores MYP", pessoas).emails.sort()).toEqual(["ana@bb.com", "diego@bb.com", "lucas@bb.com"]);
    expect(resolverDestinatarios("Todos os professores", pessoas).emails).toHaveLength(4);
    expect(resolverDestinatarios("matemática; Carla", pessoas).emails).toEqual(["ana@bb.com", "carla@bb.com"]);
    expect(resolverDestinatarios("G6", pessoas).emails).toEqual(["ana@bb.com", "lucas@bb.com"]);
    expect(resolverDestinatarios("coordenação", pessoas).emails).toEqual(["elisa@bb.com"]);
  });
  it("devolve o que não encontrou", () => {
    expect(resolverDestinatarios("Ana e Fulano", pessoas)).toEqual({ emails: ["ana@bb.com"], naoEncontrados: ["Fulano"] });
  });
});

describe("datas", () => {
  it("vários formatos, e sem ano assume o próximo quando já passou", () => {
    expect(encontrarData("até 15/03", hoje)?.data).toBe("2027-03-15");
    expect(encontrarData("prazo 20/12", hoje)?.data).toBe("2026-12-20");
    expect(encontrarData("15/03/2027", hoje)?.data).toBe("2027-03-15");
    expect(encontrarData("entregar dia 5 de fevereiro", hoje)?.data).toBe("2027-02-05");
    expect(lerCelulaData("46447", hoje)).toBe("2027-03-01"); // número de série do Excel
  });
});

describe("tabela copiada de uma planilha", () => {
  it("com cabeçalho, em qualquer ordem", () => {
    const r = ler("Prazo\tPara\tDemanda\tDescrição\n15/03/2027\tProfessores MYP\tEntregar unit planner\tNo Drive da coordenação\n20/03/2027\tCarla\tRelatório do G2\t");
    expect(r).toHaveLength(2);
    expect(r[0]).toMatchObject({ titulo: "Entregar unit planner", descricao: "No Drive da coordenação", prazo: "2027-03-15", erros: [] });
    expect(r[0].emails).toHaveLength(3);
    expect(r[1]).toMatchObject({ emails: ["carla@bb.com"], titulo: "Relatório do G2" });
  });
  it("CSV com ponto e vírgula", () => {
    const r = ler('Professor;Tarefa;Data\nAna Ribeiro;"Lançar notas; 3º tri";10/12/2026');
    expect(r[0]).toMatchObject({ emails: ["ana@bb.com"], titulo: "Lançar notas; 3º tri", prazo: "2026-12-10" });
  });
  it("sem cabeçalho: descobre as colunas pelo conteúdo", () => {
    const r = ler("Ana Ribeiro\tEntregar planner\t15/03\nDiego Alves\tCorrigir provas\t16/03");
    expect(r.map((x) => [x.emails[0], x.titulo, x.prazo])).toEqual([
      ["ana@bb.com", "Entregar planner", "2027-03-15"],
      ["diego@bb.com", "Corrigir provas", "2027-03-16"],
    ]);
  });
});

describe("lista de um documento", () => {
  it("uma demanda por linha, com prazo e destinatário no meio do texto", () => {
    const r = ler("• Lançar notas do 1º trimestre - até 15/03 - Professores MYP\n2. Reunião de pais: preparar relatórios - 20/03 - Carla\n- Enviar SCOPE para: Lucas Prado");
    expect(r[0]).toMatchObject({ titulo: "Lançar notas do 1º trimestre", prazo: "2027-03-15" });
    expect(r[0].emails).toHaveLength(3);
    expect(r[1]).toMatchObject({ titulo: "Reunião de pais", descricao: "preparar relatórios", prazo: "2027-03-20", emails: ["carla@bb.com"] });
    expect(r[2]).toMatchObject({ titulo: "Enviar SCOPE", emails: ["lucas@bb.com"] });
  });
  it("usa o destinatário e o prazo padrão quando a linha não diz", () => {
    const r = ler("Atualizar diário de classe\nAssinar termo de imagem (até 18/12)", { paraPadrao: "Todos os professores", prazoPadrao: "2026-12-15" });
    expect(r[0]).toMatchObject({ prazo: "2026-12-15", erros: [] });
    expect(r[0].emails).toHaveLength(4);
    expect(r[1]).toMatchObject({ titulo: "Assinar termo de imagem", prazo: "2026-12-18" });
  });
});

describe("conferência antes de importar", () => {
  it("aponta o que falta e não repete demanda aberta", () => {
    const r = ler("Para\tDemanda\nFulano\tAlgo\n\tSem destinatário\nAna Ribeiro\tLançar notas", {
      abertas: [{ email: "ana@bb.com", titulo: "Lançar notas" }],
    });
    expect(r[0].erros[0]).toContain("Não encontrei: Fulano");
    expect(r[1].erros).toContain("Não diz para quem é");
    expect(r[2].erros).toContain("Já existe para todos");
  });
});
