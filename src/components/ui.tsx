import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

export function cx(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(" ");
}

export function Cabecalho({ titulo, subtitulo, acao }: { titulo: string; subtitulo?: ReactNode; acao?: ReactNode }) {
  return (
    <header className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-2xl font-semibold tracking-tight text-text">{titulo}</h1>
        {subtitulo && <p className="mt-1 text-sm text-muted">{subtitulo}</p>}
      </div>
      {acao}
    </header>
  );
}

export function Cartao({ className, children, ...rest }: ComponentProps<"section">) {
  return (
    <section className={cx("min-w-0 rounded-2xl border border-line bg-surface p-4 sm:p-5", className)} {...rest}>
      {children}
    </section>
  );
}

export function TituloCartao({ children, acao, icone }: { children: ReactNode; acao?: ReactNode; icone?: ReactNode }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-2">
      <h2 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-muted">
        {icone}
        {children}
      </h2>
      {acao}
    </div>
  );
}

export type Tom = "neutro" | "perigo" | "alerta" | "sucesso" | "info" | "destaque" | "violeta";

const TONS: Record<Tom, string> = {
  neutro: "bg-surface-2 text-muted",
  perigo: "bg-danger-soft text-danger",
  alerta: "bg-warning-soft text-warning",
  sucesso: "bg-success-soft text-success",
  info: "bg-info-soft text-info",
  destaque: "bg-accent-soft text-accent-strong",
  violeta: "bg-violet-soft text-violet",
};

export function Selo({ tom = "neutro", children, className }: { tom?: Tom; children: ReactNode; className?: string }) {
  return (
    <span className={cx("inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium", TONS[tom], className)}>
      {children}
    </span>
  );
}

export function Vazio({ icone, titulo, texto }: { icone?: ReactNode; titulo: string; texto?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-line px-4 py-8 text-center">
      {icone && <div className="text-muted">{icone}</div>}
      <p className="font-medium text-text">{titulo}</p>
      {texto && <p className="max-w-sm text-sm text-muted">{texto}</p>}
    </div>
  );
}

const BOTAO = {
  primario: "bg-accent text-on-accent hover:brightness-95",
  secundario: "border border-line bg-surface text-text hover:bg-surface-2",
  fantasma: "text-text hover:bg-surface-2",
};

export function classeBotao(variante: keyof typeof BOTAO = "secundario", extra?: string) {
  return cx(
    "inline-flex items-center justify-center gap-2 rounded-xl px-3.5 py-2 text-sm font-medium transition disabled:opacity-50",
    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
    BOTAO[variante],
    extra,
  );
}

export function LinkBotao({
  variante,
  className,
  ...rest
}: ComponentProps<typeof Link> & { variante?: keyof typeof BOTAO }) {
  return <Link className={classeBotao(variante, className)} {...rest} />;
}

export function Abas({ itens, ativo }: { itens: { href: string; rotulo: ReactNode; id: string }[]; ativo: string }) {
  return (
    <nav className="-mx-1 mb-4 flex gap-1 overflow-x-auto px-1 pb-1" aria-label="Abas">
      {itens.map((i) => (
        <Link
          key={i.id}
          href={i.href}
          aria-current={i.id === ativo ? "page" : undefined}
          className={cx(
            "whitespace-nowrap rounded-full px-3.5 py-1.5 text-sm font-medium transition",
            i.id === ativo ? "bg-ink text-white dark:bg-accent dark:text-on-accent" : "bg-surface text-muted hover:text-text border border-line",
          )}
        >
          {i.rotulo}
        </Link>
      ))}
    </nav>
  );
}

export const campo =
  "w-full rounded-xl border border-line bg-surface px-3 py-2 text-sm text-text placeholder:text-muted focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/30";

/** Mesmo estilo do campo, com largura automática (para selects ao lado de outros controles). */
export const campoAuto = campo.replace("w-full", "w-auto");
