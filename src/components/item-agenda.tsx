import { MapPin } from "lucide-react";
import type { Horario, TipoHorario } from "@/lib/types";
import { cx } from "./ui";

export const COR_TIPO: Record<TipoHorario, string> = {
  Aula: "border-l-accent bg-accent-soft/60",
  Planejamento: "border-l-info bg-info-soft/70",
  Reunião: "border-l-violet bg-violet-soft/70",
  Plantão: "border-l-success bg-success-soft/70",
  Intervalo: "border-l-line bg-surface-2/60",
  Outro: "border-l-muted bg-surface-2",
};

export function ItemAgenda({ h, agora }: { h: Horario; agora?: boolean }) {
  return (
    <li
      className={cx(
        "rounded-lg border-l-4 px-3 py-2",
        COR_TIPO[h.tipo],
        agora && "ring-2 ring-accent",
        h.tipo === "Intervalo" && "py-1",
      )}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-2">
        <p className={cx("font-medium", h.tipo === "Intervalo" && "text-sm text-muted")}>{h.atividade || h.tipo}</p>
        <p className="shrink-0 text-xs tabular-nums text-muted">
          {h.inicio}–{h.fim}
        </p>
      </div>
      {h.tipo !== "Intervalo" && (h.turma || h.sala || h.tipo !== "Aula") && (
        <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-muted">
          {h.tipo !== "Aula" && <span>{h.tipo}</span>}
          {h.turma && <span>{h.turma}</span>}
          {h.sala && (
            <span className="inline-flex items-center gap-0.5">
              <MapPin className="size-3" aria-hidden />
              {h.sala}
            </span>
          )}
          {agora && <span className="font-semibold text-accent-strong">agora</span>}
        </p>
      )}
    </li>
  );
}
