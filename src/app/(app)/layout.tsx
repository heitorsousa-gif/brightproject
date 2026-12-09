import Link from "next/link";
import { LogOut } from "lucide-react";
import { signOut } from "@/auth";
import { Logo } from "@/components/logo";
import { NOME_VISAO, type Visao } from "@/components/itens-nav";
import { NavInferior, NavLateral } from "@/components/navegacao";
import { listarPendencias } from "@/lib/data/repositorio";
import { usuarioAtual } from "@/lib/sessao";

export default async function LayoutApp({ children }: { children: React.ReactNode }) {
  const usuario = await usuarioAtual();
  const visao: Visao = usuario.pessoa?.perfil ?? "professor";
  // contador vermelho: para quem faz, o que está aberto; para quem gere, as entregas esperando confirmação
  const contador = usuario.gestao
    ? (await listarPendencias()).filter((p) => p.sinalizada && !p.concluida).length
    : (await listarPendencias(usuario.email)).filter((p) => !p.concluida && !p.sinalizada).length;

  async function sair() {
    "use server";
    await signOut({ redirectTo: "/login" });
  }

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[248px_1fr]">
      <aside className="sticky top-0 hidden h-dvh flex-col border-r border-line bg-surface px-3 py-4 lg:flex">
        <Link href="/" className="mb-6 flex items-center gap-2.5 px-2">
          <Logo />
          <span className="leading-tight">
            <span className="block text-sm font-semibold">Bright Bee</span>
            <span className="block text-xs text-muted">{NOME_VISAO[visao]}</span>
          </span>
        </Link>
        <NavLateral visao={visao} contador={contador} />
        <div className="mt-auto border-t border-line px-2 pt-3">
          <p className="truncate text-sm font-medium">{usuario.nome}</p>
          <p className="truncate text-xs text-muted">{usuario.email}</p>
          <form action={sair}>
            <button className="mt-2 inline-flex items-center gap-1.5 text-xs text-muted hover:text-text">
              <LogOut className="size-3.5" aria-hidden /> Sair
            </button>
          </form>
        </div>
      </aside>

      <div className="min-w-0">
        <header className="sticky top-0 z-20 flex items-center justify-between border-b border-line bg-bg/90 px-4 py-2.5 backdrop-blur lg:hidden">
          <Link href="/" className="flex items-center gap-2">
            <Logo className="size-8" />
            <span className="text-sm font-semibold">Bright Bee</span>
          </Link>
          <span className="max-w-[50%] truncate text-xs text-muted">{usuario.primeiroNome}</span>
        </header>
        <main className="mx-auto w-full max-w-5xl px-4 pt-5 pb-28 sm:px-6 lg:px-10 lg:pt-8 lg:pb-12">
          {!usuario.pessoa && (
            <div className="mb-5 rounded-xl border border-warning/30 bg-warning-soft px-4 py-3 text-sm text-warning">
              Seu e-mail ainda não está na aba <b>Pessoas</b> da planilha. Peça para a secretaria incluir seu cadastro
              para ver horários, ponto e pendências.
            </div>
          )}
          {children}
        </main>
      </div>
      <NavInferior visao={visao} contador={contador} />
    </div>
  );
}
