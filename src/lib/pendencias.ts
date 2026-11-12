import type { Tom } from "@/components/ui";
import { diasEntre, formatarData } from "./tempo";
import type { Pendencia } from "./types";

export function situacaoPrazo(prazo: string | null, hoje: string): { rotulo: string; tom: Tom; dias: number | null } {
  if (!prazo) return { rotulo: "Sem prazo", tom: "neutro", dias: null };
  const dias = diasEntre(hoje, prazo);
  if (dias < 0) return { rotulo: dias === -1 ? "Atrasada (ontem)" : `Atrasada ${-dias} dias`, tom: "perigo", dias };
  if (dias === 0) return { rotulo: "Vence hoje", tom: "perigo", dias };
  if (dias === 1) return { rotulo: "Vence amanhã", tom: "alerta", dias };
  if (dias <= 3) return { rotulo: `Em ${dias} dias`, tom: "alerta", dias };
  return { rotulo: `Até ${formatarData(prazo)}`, tom: "neutro", dias };
}

export function ordenarPorPrazo(a: Pendencia, b: Pendencia) {
  return (a.prazo ?? "9999").localeCompare(b.prazo ?? "9999");
}

export function statusPendencia(p: Pendencia): "aberta" | "entregue" | "concluida" {
  if (p.concluida) return "concluida";
  if (p.sinalizada) return "entregue";
  return "aberta";
}
