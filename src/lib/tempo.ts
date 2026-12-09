import { FUSO } from "./config";
import type { DiaSemana } from "./types";

export interface MomentoLocal {
  data: string; // AAAA-MM-DD
  hora: string; // HH:MM
  minutos: number; // minutos desde 00:00
  dia: DiaSemana;
}

const formatador = new Intl.DateTimeFormat("en-CA", {
  timeZone: FUSO,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  weekday: "short",
});

const DIAS_EN: Record<string, DiaSemana> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

/** Data e hora no fuso do colégio, independente do fuso do servidor. */
export function momentoLocal(agora: Date = new Date()): MomentoLocal {
  const partes = Object.fromEntries(formatador.formatToParts(agora).map((p) => [p.type, p.value]));
  const hora = `${partes.hour}:${partes.minute}`;
  return {
    data: `${partes.year}-${partes.month}-${partes.day}`,
    hora,
    minutos: Number(partes.hour) * 60 + Number(partes.minute),
    dia: DIAS_EN[partes.weekday as string],
  };
}

export function horaParaMinutos(hora: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hora);
  if (!m) return null;
  return Number(m[1]) * 60 + Number(m[2]);
}

export function minutosParaHora(min: number): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

/** Diferença em dias entre duas datas AAAA-MM-DD (b - a). */
export function diasEntre(a: string, b: string): number {
  const da = Date.UTC(+a.slice(0, 4), +a.slice(5, 7) - 1, +a.slice(8, 10));
  const db = Date.UTC(+b.slice(0, 4), +b.slice(5, 7) - 1, +b.slice(8, 10));
  return Math.round((db - da) / 86_400_000);
}

export function somarDias(data: string, dias: number): string {
  const d = new Date(Date.UTC(+data.slice(0, 4), +data.slice(5, 7) - 1, +data.slice(8, 10) + dias));
  return d.toISOString().slice(0, 10);
}

export function diaDaSemana(data: string): DiaSemana {
  return new Date(Date.UTC(+data.slice(0, 4), +data.slice(5, 7) - 1, +data.slice(8, 10))).getUTCDay() as DiaSemana;
}

export const NOMES_DIA: Record<DiaSemana, string> = {
  0: "Domingo",
  1: "Segunda",
  2: "Terça",
  3: "Quarta",
  4: "Quinta",
  5: "Sexta",
  6: "Sábado",
};

export const MESES = [
  "janeiro", "fevereiro", "março", "abril", "maio", "junho",
  "julho", "agosto", "setembro", "outubro", "novembro", "dezembro",
];

/** "12/11" ou "12/11/2026" */
export function formatarData(data: string | null, comAno = false): string {
  if (!data) return "";
  const [a, m, d] = data.split("-");
  return comAno ? `${d}/${m}/${a}` : `${d}/${m}`;
}

export function formatarDataLonga(data: string): string {
  const [, m, d] = data.split("-");
  return `${NOMES_DIA[diaDaSemana(data)]}, ${Number(d)} de ${MESES[Number(m) - 1]}`;
}

// ---------- leitura tolerante do que vem da planilha ----------

/** Aceita 2026-11-12, 12/11/2026, 12/11/26, 12-11-2026. */
export function lerData(valor: string | undefined): string | null {
  const v = (valor ?? "").trim();
  if (!v) return null;
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(v);
  if (m) return `${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}`;
  m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})(?:[\sT,]|$)/.exec(v);
  if (m) {
    const ano = m[3].length === 2 ? `20${m[3]}` : m[3];
    return `${ano}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  }
  return null;
}

/** Aceita 7:30, 07:30, 07:30:00, 7h30, 7h. */
export function lerHora(valor: string | undefined): string {
  const v = (valor ?? "").trim().toLowerCase();
  const m = /^(\d{1,2})\s*[:h]\s*(\d{2})?/.exec(v);
  if (!m) return "";
  const h = Number(m[1]);
  const min = Number(m[2] ?? 0);
  if (h > 23 || min > 59) return "";
  return minutosParaHora(h * 60 + min);
}

export function lerBooleano(valor: string | undefined): boolean {
  const v = (valor ?? "").trim().toLowerCase();
  return ["true", "verdadeiro", "sim", "s", "x", "1", "✓", "✔", "ok"].includes(v);
}

const DIAS_PT: [RegExp, DiaSemana][] = [
  [/^dom/, 0],
  [/^seg|^2/, 1],
  [/^ter|^3/, 2],
  [/^qua(?!i)|^4/, 3],
  [/^qui|^5/, 4],
  [/^sex|^6/, 5],
  [/^s[aá]b|^7/, 6],
];

/** Aceita "Seg", "Segunda", "segunda-feira", "2ª". */
export function lerDiaSemana(valor: string | undefined): DiaSemana | null {
  const v = (valor ?? "").trim().toLowerCase();
  if (!v) return null;
  for (const [re, dia] of DIAS_PT) if (re.test(v)) return dia;
  return null;
}
