"use client";

import { useMemo, useState } from "react";
import { ExternalLink, Search } from "lucide-react";
import type { Plataforma } from "@/lib/types";
import { campo, cx } from "./ui";

const CORES = [
  "bg-accent-soft text-accent-strong",
  "bg-info-soft text-info",
  "bg-violet-soft text-violet",
  "bg-success-soft text-success",
  "bg-danger-soft text-danger",
  "bg-warning-soft text-warning",
];

function cor(nome: string) {
  let h = 0;
  for (const c of nome) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return CORES[h % CORES.length];
}

function iniciais(nome: string) {
  const partes = nome.replace(/^(Google|Reserva de)\s+/i, "").split(/\s+/);
  return (partes.length > 1 ? partes[0][0] + partes[1][0] : partes[0].slice(0, 2)).toUpperCase();
}

const dominio = (link: string) => new URL(link).hostname.replace(/^www\./, "");

export function CartaoPlataforma({ p, compacto = false }: { p: Plataforma; compacto?: boolean }) {
  return (
    <a
      href={p.link}
      target="_blank"
      rel="noreferrer"
      className={cx(
        "group flex h-full items-center gap-3 rounded-2xl border border-line bg-surface transition hover:border-accent",
        compacto ? "p-2.5" : "p-3.5",
      )}
    >
      <span
        className={cx(
          "flex shrink-0 items-center justify-center rounded-xl font-semibold",
          compacto ? "size-9 text-xs" : "size-11 text-sm",
          cor(p.nome),
        )}
        aria-hidden
      >
        {iniciais(p.nome)}
      </span>
      <span className="min-w-0 flex-1">
        {compacto ? (
          <span className="line-clamp-2 text-sm leading-snug font-medium">{p.nome}</span>
        ) : (
          <>
            <span className="flex items-center gap-1.5 font-medium">
              <span className="truncate">{p.nome}</span>
              <ExternalLink className="size-3.5 shrink-0 text-muted opacity-0 transition group-hover:opacity-100" aria-hidden />
            </span>
            {p.descricao && <span className="block text-sm text-muted">{p.descricao}</span>}
            <span className="block truncate text-xs text-muted">{dominio(p.link)}</span>
          </>
        )}
      </span>
    </a>
  );
}

export function ListaPlataformas({ plataformas }: { plataformas: Plataforma[] }) {
  const [busca, setBusca] = useState("");
  const grupos = useMemo(() => {
    const termo = busca.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
    const filtradas = plataformas.filter(
      (p) =>
        !termo ||
        `${p.nome} ${p.descricao} ${p.categoria}`
          .normalize("NFD")
          .replace(/[̀-ͯ]/g, "")
          .toLowerCase()
          .includes(termo),
    );
    const mapa = new Map<string, Plataforma[]>();
    for (const p of filtradas) mapa.set(p.categoria, [...(mapa.get(p.categoria) ?? []), p]);
    return [...mapa.entries()];
  }, [busca, plataformas]);

  return (
    <>
      <div className="relative mb-5 max-w-md">
        <Search className="pointer-events-none absolute top-2.5 left-3 size-4 text-muted" aria-hidden />
        <input
          id="busca-plataformas"
          type="search"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          placeholder="Buscar plataforma"
          className={cx(campo, "pl-9")}
        />
      </div>
      {grupos.length === 0 ? (
        <p className="text-sm text-muted">Nenhuma plataforma encontrada para &quot;{busca}&quot;.</p>
      ) : (
        <div className="space-y-6">
          {grupos.map(([categoria, itens]) => (
            <section key={categoria}>
              <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-muted">{categoria}</h2>
              <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {itens.map((p) => (
                  <li key={p.nome} className="min-w-0">
                    <CartaoPlataforma p={p} />
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </>
  );
}
