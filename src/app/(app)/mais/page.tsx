import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, LogOut } from "lucide-react";
import { signOut } from "@/auth";
import { itensDoMenu, NOME_VISAO } from "@/components/itens-nav";
import { usuarioAtual } from "@/lib/sessao";

export const metadata: Metadata = { title: "Mais" };

export default async function Mais() {
  const u = await usuarioAtual();
  return (
    <>
      <div className="mb-5 rounded-2xl border border-line bg-surface p-4">
        <p className="font-semibold">{u.nome}</p>
        <p className="text-sm text-muted">{u.email}</p>
        <p className="mt-1 text-xs text-muted">Visão: {NOME_VISAO[u.pessoa?.perfil ?? "professor"]}</p>
      </div>
      <ul className="overflow-hidden rounded-2xl border border-line bg-surface">
        {itensDoMenu(u.pessoa?.perfil ?? "professor").filter((i) => i.href !== "/").map((i) => (
          <li key={i.href} className="border-b border-line last:border-0">
            <Link href={i.href} className="flex items-center gap-3 px-4 py-3.5 hover:bg-surface-2">
              <i.icone className="size-5 text-muted" aria-hidden />
              <span className="flex-1 font-medium">{i.rotulo}</span>
              <ChevronRight className="size-4 text-muted" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
      <form
        className="mt-4"
        action={async () => {
          "use server";
          await signOut({ redirectTo: "/login" });
        }}
      >
        <button className="flex w-full items-center justify-center gap-2 rounded-2xl border border-line bg-surface px-4 py-3 text-sm font-medium text-danger">
          <LogOut className="size-4" aria-hidden /> Sair
        </button>
      </form>
    </>
  );
}
