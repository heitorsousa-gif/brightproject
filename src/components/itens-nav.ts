/** Itens do menu. Fica fora do componente "use client" para poder ser usado também no servidor. */
import {
  BookOpen,
  Bell,
  CalendarClock,
  CalendarDays,
  ClipboardList,
  Contact,
  Fingerprint,
  House,
  LayoutGrid,
  ListChecks,
  NotebookPen,
  type LucideIcon,
} from "lucide-react";

export interface ItemNav {
  href: string;
  rotulo: string;
  icone: LucideIcon;
  gestao?: boolean;
}

export const ITENS_NAV: ItemNav[] = [
  { href: "/", rotulo: "Início", icone: House },
  { href: "/pendencias", rotulo: "Pendências", icone: ListChecks },
  { href: "/agenda", rotulo: "Minha semana", icone: CalendarClock },
  { href: "/scope", rotulo: "SCOPE", icone: NotebookPen },
  { href: "/calendario", rotulo: "Calendário", icone: CalendarDays },
  { href: "/ponto", rotulo: "Ponto", icone: Fingerprint },
  { href: "/curriculo", rotulo: "Currículo", icone: BookOpen },
  { href: "/plataformas", rotulo: "Plataformas", icone: LayoutGrid },
  { href: "/colaboradores", rotulo: "Colaboradores", icone: Contact },
  { href: "/avisos", rotulo: "Avisos", icone: Bell },
  { href: "/coordenacao", rotulo: "Coordenação", icone: ClipboardList, gestao: true },
];
