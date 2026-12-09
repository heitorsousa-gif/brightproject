import { describe, expect, it } from "vitest";
import { lerData, lerDiaSemana, lerHora, lerBooleano, momentoLocal, diasEntre } from "../src/lib/tempo";

describe("leitura da planilha", () => {
  it("datas", () => {
    expect(lerData("12/11/2026")).toBe("2026-11-12");
    expect(lerData("1/2/27")).toBe("2027-02-01");
    expect(lerData("2026-11-12")).toBe("2026-11-12");
    expect(lerData("")).toBeNull();
    expect(lerData("12/11/2026 09:12")).toBe("2026-11-12");
    expect(lerData("12/11/2026 10:00:00")).toBe("2026-11-12");
  });
  it("horas", () => {
    expect(lerHora("7:30")).toBe("07:30");
    expect(lerHora("07:30:00")).toBe("07:30");
    expect(lerHora("7h")).toBe("07:00");
    expect(lerHora("25:00")).toBe("");
  });
  it("dias da semana", () => {
    expect(lerDiaSemana("Segunda")).toBe(1);
    expect(lerDiaSemana("terça-feira")).toBe(2);
    expect(lerDiaSemana("Qua")).toBe(3);
    expect(lerDiaSemana("quinta")).toBe(4);
    expect(lerDiaSemana("SEX")).toBe(5);
    expect(lerDiaSemana("sábado")).toBe(6);
  });
  it("caixas de seleção", () => {
    expect(lerBooleano("TRUE")).toBe(true);
    expect(lerBooleano("VERDADEIRO")).toBe(true);
    expect(lerBooleano("FALSE")).toBe(false);
    expect(lerBooleano("")).toBe(false);
  });
});

describe("fuso", () => {
  it("usa o horário de Brasília independente do servidor", () => {
    const m = momentoLocal(new Date("2026-11-12T02:30:00Z"));
    expect(m).toEqual({ data: "2026-11-11", hora: "23:30", minutos: 1410, dia: 3 });
  });
  it("conta dias", () => {
    expect(diasEntre("2026-11-12", "2026-11-15")).toBe(3);
    expect(diasEntre("2026-12-31", "2027-01-01")).toBe(1);
  });
});
