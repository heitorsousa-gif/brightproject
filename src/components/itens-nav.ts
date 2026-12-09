/**
 * Menu por visão. Cada perfil vê só o que usa no dia a dia:
 * professor (e funcionário), coordenação e secretaria. Admin vê tudo.
 * Fica fora do componente "use client" para poder ser usado também no servidor.
 */
import {
  BookOpen,
  Bell,
  CalendarClock,
  CalendarDays,
  ClipboardList,
  Contact,
  FileUp,
  Fingerprint,
  House,
  LayoutGrid,
  ListChecks,
  NotebookPen,
  type LucideIcon,
} from "lucide-react";

export type Visao = "professor" | "funcionario" | "coordenacao" | "secretaria" | "admin";

export interface ItemNav {
  href: string;
  rotulo: string;
  icone: LucideIcon;
  curto?: string; // nome curto para a barra do celular
}

type Definicao = ItemNav & { para: Visao[]; rotuloPor?: Partial<Record<Visao, string>> };

const TODOS: Visao[] = ["professor", "funcionario", "coordenacao", "secretaria", "admin"];
const GESTAO: Visao[] = ["coordenacao", "secretaria", "admin"];

const DEFINICOES: Definicao[] = [
  { href: "/", rotulo: "Início", icone: House, para: TODOS },
  { href: "/pendencias", rotulo: "Minhas pendências", curto: "Pendências", icone: ListChecks, para: ["professor", "funcionario", "admin"] },
  { href: "/coordenacao", rotulo: "Demandas", icone: ClipboardList, para: GESTAO },
  { href: "/coordenacao/importar", rotulo: "Importar demandas", curto: "Importar", icone: FileUp, para: ["secretaria", "admin"] },
  {
    href: "/agenda",
    rotulo: "Minha semana",
    curto: "Semana",
    icone: CalendarClock,
    para: ["professor", "coordenacao", "admin"],
    rotuloPor: { coordenacao: "Semana dos professores" },
  },
  { href: "/scope", rotulo: "SCOPE", icone: NotebookPen, para: ["professor", "coordenacao", "secretaria", "admin"] },
  { href: "/calendario", rotulo: "Calendário", icone: CalendarDays, para: TODOS },
  { href: "/ponto", rotulo: "Ponto", icone: Fingerprint, para: TODOS },
  { href: "/curriculo", rotulo: "Currículo", icone: BookOpen, para: ["professor", "coordenacao", "admin"] },
  { href: "/plataformas", rotulo: "Plataformas", icone: LayoutGrid, para: TODOS },
  { href: "/colaboradores", rotulo: "Colaboradores", icone: Contact, para: TODOS },
  { href: "/avisos", rotulo: "Avisos", icone: Bell, para: TODOS },
];

/** Os quatro atalhos da barra de baixo no celular (o resto fica em "Mais"). */
const PRINCIPAIS: Record<Visao, string[]> = {
  professor: ["/", "/pendencias", "/agenda", "/scope"],
  funcionario: ["/", "/pendencias", "/ponto", "/calendario"],
  coordenacao: ["/", "/coordenacao", "/scope", "/calendario"],
  secretaria: ["/", "/coordenacao", "/coordenacao/importar", "/calendario"],
  admin: ["/", "/coordenacao", "/scope", "/calendario"],
};

export function itensDoMenu(visao: Visao): ItemNav[] {
  return DEFINICOES.filter((d) => d.para.includes(visao)).map((d) => ({ href: d.href, rotulo: d.rotuloPor?.[visao] ?? d.rotulo, icone: d.icone, curto: d.curto }));
}

export function itensPrincipais(visao: Visao): ItemNav[] {
  const todos = itensDoMenu(visao);
  return PRINCIPAIS[visao].map((h) => todos.find((i) => i.href === h)).filter((i): i is ItemNav => !!i);
}

export const NOME_VISAO: Record<Visao, string> = {
  professor: "Professor",
  funcionario: "Colaborador",
  coordenacao: "Coordenação",
  secretaria: "Secretaria",
  admin: "Administração",
};
