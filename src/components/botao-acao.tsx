"use client";

import { useTransition } from "react";
import { cx } from "./ui";

/** Botão que chama uma Server Action e mostra estado de carregamento. */
export function BotaoAcao({
  acao,
  children,
  className,
  titulo,
}: {
  acao: () => Promise<void>;
  children: React.ReactNode;
  className?: string;
  titulo?: string;
}) {
  const [pendente, iniciar] = useTransition();
  return (
    <button
      type="button"
      title={titulo}
      aria-busy={pendente}
      disabled={pendente}
      onClick={() => iniciar(() => acao())}
      className={cx(className, pendente && "opacity-60")}
    >
      {children}
    </button>
  );
}
