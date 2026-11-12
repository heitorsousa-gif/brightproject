import type { TipoEvento } from "@/lib/types";
import { Selo, type Tom } from "@/components/ui";

export const TOM_EVENTO: Record<TipoEvento, Tom> = {
  Feriado: "perigo",
  Recesso: "alerta",
  Férias: "alerta",
  Reunião: "violeta",
  Avaliação: "info",
  Conselho: "violeta",
  Evento: "sucesso",
  "Início/Fim de período": "destaque",
  Outro: "neutro",
};

export const PONTO_EVENTO: Record<TipoEvento, string> = {
  Feriado: "bg-danger",
  Recesso: "bg-warning",
  Férias: "bg-warning",
  Reunião: "bg-violet",
  Avaliação: "bg-info",
  Conselho: "bg-violet",
  Evento: "bg-success",
  "Início/Fim de período": "bg-accent",
  Outro: "bg-muted",
};

export function CorEvento({ tipo, children }: { tipo: TipoEvento; children?: React.ReactNode }) {
  return <Selo tom={TOM_EVENTO[tipo]}>{children ?? tipo}</Selo>;
}
