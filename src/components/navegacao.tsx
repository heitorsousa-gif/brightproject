"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Ellipsis } from "lucide-react";
import { ITENS_NAV } from "./itens-nav";
import { cx } from "./ui";

const ativo = (atual: string, href: string) => (href === "/" ? atual === "/" : atual.startsWith(href));

export function NavLateral({ gestao }: { gestao: boolean }) {
  const atual = usePathname();
  return (
    <nav className="flex flex-col gap-0.5" aria-label="Principal">
      {ITENS_NAV.filter((i) => !i.gestao || gestao).map((i) => (
        <Link
          key={i.href}
          href={i.href}
          aria-current={ativo(atual, i.href) ? "page" : undefined}
          className={cx(
            "flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition",
            ativo(atual, i.href) ? "bg-accent-soft text-text" : "text-muted hover:bg-surface-2 hover:text-text",
          )}
        >
          <i.icone className={cx("size-[18px]", ativo(atual, i.href) && "text-accent-strong")} aria-hidden />
          {i.rotulo}
          {i.gestao && <span className="ml-auto text-[10px] uppercase tracking-wide text-muted">gestão</span>}
        </Link>
      ))}
    </nav>
  );
}

const INFERIOR = ["/", "/pendencias", "/agenda", "/calendario"];

export function NavInferior({ abertas }: { abertas: number }) {
  const atual = usePathname();
  const principais = ITENS_NAV.filter((i) => INFERIOR.includes(i.href));
  const noMais = !principais.some((i) => ativo(atual, i.href));
  return (
    <nav
      className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 backdrop-blur lg:hidden"
      aria-label="Principal"
    >
      <div className="mx-auto grid max-w-lg grid-cols-5">
        {principais.map((i) => (
          <Link
            key={i.href}
            href={i.href}
            aria-current={ativo(atual, i.href) ? "page" : undefined}
            className={cx(
              "relative flex flex-col items-center gap-0.5 pt-2 pb-1 text-[11px] font-medium",
              ativo(atual, i.href) ? "text-text" : "text-muted",
            )}
          >
            <span className={cx("rounded-full px-4 py-1 transition", ativo(atual, i.href) && "bg-accent-soft")}>
              <i.icone className={cx("size-5", ativo(atual, i.href) && "text-accent-strong")} aria-hidden />
            </span>
            {i.href === "/agenda" ? "Semana" : i.rotulo}
            {i.href === "/pendencias" && abertas > 0 && (
              <span className="absolute top-1 left-1/2 ml-2 min-w-4 rounded-full bg-danger px-1 text-center text-[10px] leading-4 font-semibold text-white">
                {abertas}
              </span>
            )}
          </Link>
        ))}
        <Link
          href="/mais"
          aria-current={noMais ? "page" : undefined}
          className={cx("flex flex-col items-center gap-0.5 pt-2 pb-1 text-[11px] font-medium", noMais ? "text-text" : "text-muted")}
        >
          <span className={cx("rounded-full px-4 py-1", noMais && "bg-accent-soft")}>
            <Ellipsis className={cx("size-5", noMais && "text-accent-strong")} aria-hidden />
          </span>
          Mais
        </Link>
      </div>
    </nav>
  );
}
