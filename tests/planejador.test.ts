import { describe, expect, it } from "vitest";
import { planejarAvisos, type EntradaPlanejador } from "../src/lib/notificacoes/planejador";
import type { ConfigApp, Pendencia, Pessoa } from "../src/lib/types";

const config: ConfigApp = {
  janelaInicio: "07:00",
  janelaFim: "18:00",
  diasEnvio: [1, 2, 3, 4, 5],
  horaResumo: "07:30",
  horaAlertaPrazo: "13:00",
  diasAlertaPrazo: [3, 1, 0],
  pontoAntecedenciaMin: 10,
  pontoMarcacoes: ["entrada"],
};

const ana: Pessoa = {
  email: "ana@brightbee.com.br",
  nome: "Ana Ribeiro",
  perfil: "professor",
  segmento: "MYP",
  grupos: ["Matemática"],
  ativo: true,
  setor: "Professores MYP",
  cargo: "",
  ramal: "",
  telefone: "",
};
const gustavo: Pessoa = { ...ana, email: "gu@brightbee.com.br", nome: "Gustavo", perfil: "funcionario", segmento: "Administrativo", grupos: [] };

const pend = (p: Partial<Pendencia>): Pendencia => ({
  id: Math.random().toString(),
  email: ana.email,
  titulo: "Tarefa",
  descricao: "",
  prazo: null,
  criadaPor: "",
  criadaEm: "",
  sinalizada: false,
  concluida: false,
  concluidaEm: "",
  ...p,
});

// Quinta-feira, 12/11/2026. São Paulo é UTC-3: 10:30Z = 07:30 local.
const em = (horaLocal: string, data = "2026-11-12") => new Date(`${data}T${horaLocal}:00-03:00`);

const base = (over: Partial<EntradaPlanejador> = {}): EntradaPlanejador => ({
  agora: em("07:30"),
  config,
  pessoas: [ana],
  pendencias: [
    pend({ titulo: "Notas", prazo: "2026-11-10" }),
    pend({ titulo: "Planner", prazo: "2026-11-12" }),
    pend({ titulo: "Diário", prazo: "2026-11-15" }),
    pend({ titulo: "Feita", prazo: "2026-11-12", concluida: true }),
    pend({ titulo: "Entregue", prazo: "2026-11-12", sinalizada: true }),
  ],
  jornadas: [
    { email: ana.email, dia: 4, entrada: "07:20", saidaIntervalo: "12:00", voltaIntervalo: "", saida: "" },
    { email: gustavo.email, dia: 4, entrada: "06:45", saidaIntervalo: "", voltaIntervalo: "", saida: "15:45" },
  ],
  calendario: [],
  jaEnviadas: new Set(),
  ...over,
});

describe("resumo diário", () => {
  it("resume as pendências abertas, ignorando concluídas e já sinalizadas", () => {
    const [resumo] = planejarAvisos(base()).filter((a) => a.tipo === "resumo");
    expect(resumo.titulo).toBe("Você tem 3 pendências abertas");
    expect(resumo.corpo).toContain("1 atrasada");
    expect(resumo.corpo).toContain("1 vence hoje");
    expect(resumo.corpo).toContain("Próxima: Planner (até 12/11)");
  });

  it("não sai antes do horário configurado", () => {
    expect(planejarAvisos(base({ agora: em("07:25") })).some((a) => a.tipo === "resumo")).toBe(false);
  });

  it("não sai duas vezes no mesmo dia", () => {
    const jaEnviadas = new Set([`resumo:${ana.email}:2026-11-12`]);
    expect(planejarAvisos(base({ jaEnviadas })).some((a) => a.tipo === "resumo")).toBe(false);
  });

  it("respeita a janela legal: nada depois das 18h", () => {
    expect(planejarAvisos(base({ agora: em("18:30") })).filter((a) => a.tipo !== "ponto")).toEqual([]);
  });

  it("não envia no fim de semana", () => {
    expect(planejarAvisos(base({ agora: em("09:00", "2026-11-14") }))).toEqual([]);
  });

  it("não envia em feriado", () => {
    const calendario = [{ inicio: "2026-11-12", fim: "2026-11-12", titulo: "Feriado", tipo: "Feriado" as const, segmento: "Todos", observacao: "" }];
    expect(planejarAvisos(base({ calendario }))).toEqual([]);
  });

  it("recesso silencia professores, mas não funcionários", () => {
    const calendario = [{ inicio: "2026-11-10", fim: "2026-11-20", titulo: "Recesso", tipo: "Recesso" as const, segmento: "Todos", observacao: "" }];
    const avisos = planejarAvisos(base({ calendario, pessoas: [ana, gustavo], agora: em("06:36") }));
    expect(avisos.map((a) => a.email)).toEqual([gustavo.email]);
  });

  it("evento de outro segmento não afeta a pessoa", () => {
    const calendario = [{ inicio: "2026-11-12", fim: "2026-11-12", titulo: "Recesso PYP", tipo: "Recesso" as const, segmento: "PYP", observacao: "" }];
    expect(planejarAvisos(base({ calendario })).some((a) => a.tipo === "resumo")).toBe(true);
  });
});

describe("alerta de prazo", () => {
  it("avisa às 13h sobre o que vence em 3, 1 ou 0 dias", () => {
    const [alerta] = planejarAvisos(base({ agora: em("13:05") })).filter((a) => a.tipo === "prazo");
    expect(alerta.corpo).toBe("Planner (vence hoje) · Diário (vence em 3 dias)");
    expect(alerta.titulo).toBe("1 pendência vence hoje");
  });

  it("não alerta antes do horário", () => {
    expect(planejarAvisos(base({ agora: em("12:00") })).some((a) => a.tipo === "prazo")).toBe(false);
  });
});

describe("lembrete de ponto", () => {
  it("chega 10 minutos antes da entrada", () => {
    const avisos = planejarAvisos(base({ agora: em("07:10"), pendencias: [] }));
    expect(avisos).toHaveLength(1);
    expect(avisos[0].titulo).toBe("Ponto: entrada às 07:20");
    expect(avisos[0].chave).toBe(`ponto:${ana.email}:2026-11-12:entrada`);
  });

  it("não chega cedo demais nem muito depois", () => {
    expect(planejarAvisos(base({ agora: em("07:05"), pendencias: [] }))).toEqual([]);
    expect(planejarAvisos(base({ agora: em("07:30"), pendencias: [] }))).toEqual([]);
  });

  it("respeita o horário de cada pessoa, mesmo antes da janela geral", () => {
    const avisos = planejarAvisos(base({ agora: em("06:36"), pessoas: [ana, gustavo], pendencias: [] }));
    expect(avisos.map((a) => a.email)).toEqual([gustavo.email]);
  });

  it("só lembra as marcações configuradas", () => {
    const c = { ...config, pontoMarcacoes: ["entrada", "saidaIntervalo"] as ConfigApp["pontoMarcacoes"] };
    const avisos = planejarAvisos(base({ agora: em("11:52"), pendencias: [], config: c }));
    expect(avisos.map((a) => a.titulo)).toEqual(["Ponto: saída para intervalo às 12:00"]);
  });
});
