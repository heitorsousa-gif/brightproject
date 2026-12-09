"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Ellipsis } from "lucide-react";
import { itensDoMenu, itensPrincipais, type Visao } from "./itens-nav";
import { cx } from "./ui";

/** O item mais específico que casa com o endereço ("/coordenacao/importar" não acende "/coordenacao"). */
function ativoEm(atual: string, hrefs: string[]) {
  return hrefs.filter((h) => (h === "/" ? atual === "/" : atual === h || atual.startsWith(h + "/"))).sort((a, b) => b.length - a.length)[0];
}

export function NavLateral({ visao, contador }: { visao: Visao; contador: number }) {
  const atual = usePathname();
  const itens = itensDoMenu(visao);
  const ativo = ativoEm(atual, itens.map((i) => i.href));
  return (
    <nav className="flex flex-col gap-0.5" aria-label="Principal">
      {itens.map((i) => (
        <Link
          key={i.href}
          href={i.href}
          aria-current={ativo === i.href ? "page" : undefined}
          className={cx(
            "flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition",
            ativo === i.href ? "bg-accent-soft text-text" : "text-muted hover:bg-surface-2 hover:text-text",
          )}
        >
          <i.icone className={cx("size-[18px]", ativo === i.href && "text-accent-strong")} aria-hidden />
          {i.rotulo}
          {contador > 0 && (i.href === "/pendencias" || i.href === "/coordenacao") && (
            <span className="ml-auto min-w-5 rounded-full bg-danger px-1.5 text-center text-[11px] leading-5 font-semibold text-white">{contador}</span>
          )}
        </Link>
      ))}
    </nav>
  );
}

export function NavInferior({ visao, contador }: { visao: Visao; contador: number }) {
  const atual = usePathname();
  const principais = itensPrincipais(visao);
  const ativo = ativoEm(atual, principais.map((i) => i.href));
  const noMais = !ativo;
  return (
    <nav className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 backdrop-blur lg:hidden" aria-label="Principal">
      <div className="mx-auto grid max-w-lg grid-cols-5">
        {principais.map((i) => (
          <Link
            key={i.href}
            href={i.href}
            aria-current={ativo === i.href ? "page" : undefined}
            className={cx("relative flex flex-col items-center gap-0.5 pt-2 pb-1 text-[11px] font-medium", ativo === i.href ? "text-text" : "text-muted")}
          >
            <span className={cx("rounded-full px-4 py-1 transition", ativo === i.href && "bg-accent-soft")}>
              <i.icone className={cx("size-5", ativo === i.href && "text-accent-strong")} aria-hidden />
            </span>
            {i.curto ?? i.rotulo}
            {contador > 0 && (i.href === "/pendencias" || i.href === "/coordenacao") && (
              <span className="absolute top-1 left-1/2 ml-2 min-w-4 rounded-full bg-danger px-1 text-center text-[10px] leading-4 font-semibold text-white">
                {contador}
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
