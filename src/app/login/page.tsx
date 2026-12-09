import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth, googleConfigurado, loginDemoAtivo, signIn } from "@/auth";
import { Logo } from "@/components/logo";
import { DOMINIO } from "@/lib/config";
import { listarPessoas } from "@/lib/data/repositorio";

export const metadata: Metadata = { title: "Entrar" };

const ERROS: Record<string, string> = {
  AccessDenied: `Use sua conta institucional @${DOMINIO}.`,
  CredentialsSignin: "Pessoa não encontrada na planilha.",
};

const VISOES = [
  { perfil: "professor", titulo: "Professor", texto: "minhas pendências, semana, SCOPE" },
  { perfil: "coordenacao", titulo: "Coordenação", texto: "acompanha e confirma as entregas, SCOPEs" },
  { perfil: "secretaria", titulo: "Secretaria", texto: "lança e importa demandas" },
];

const PERFIL: Record<string, string> = {
  professor: "Professor(a)",
  funcionario: "Funcionário(a)",
  coordenacao: "Coordenação",
  secretaria: "Secretaria",
  admin: "Administração",
};

export default async function Login({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const sessao = await auth();
  if (sessao?.user?.email) redirect("/");
  const { error } = await searchParams;
  const pessoas = loginDemoAtivo ? await listarPessoas() : [];

  return (
    <main className="flex min-h-dvh items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center text-center">
          <Logo className="mb-4 size-16" />
          <h1 className="text-2xl font-semibold tracking-tight">Bright Bee Escola</h1>
          <p className="mt-1 text-sm text-muted">Pendências, agenda, ponto e calendário em um só lugar.</p>
        </div>

        <div className="rounded-2xl border border-line bg-surface p-5">
          {error && (
            <p className="mb-4 rounded-lg bg-danger-soft px-3 py-2 text-sm text-danger">
              {ERROS[error] ?? "Não foi possível entrar. Tente de novo."}
            </p>
          )}

          {googleConfigurado ? (
            <form
              action={async () => {
                "use server";
                await signIn("google", { redirectTo: "/" });
              }}
            >
              <button className="flex w-full items-center justify-center gap-3 rounded-xl border border-line bg-surface px-4 py-2.5 text-sm font-medium hover:bg-surface-2">
                <svg viewBox="0 0 48 48" className="size-5" aria-hidden>
                  <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
                  <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
                  <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
                  <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
                </svg>
                Entrar com Google
              </button>
              <p className="mt-3 text-center text-xs text-muted">Somente contas @{DOMINIO}</p>
            </form>
          ) : (
            <p className="rounded-lg bg-surface-2 px-3 py-2 text-xs text-muted">
              O login com Google ainda não foi configurado. Veja o README para ligar quando o acesso ao Workspace estiver
              pronto.
            </p>
          )}

          {loginDemoAtivo && (
            <div className="mt-5 border-t border-line pt-4">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">Modo demonstração: escolha uma visão</p>
              <ul className="space-y-2">
                {VISOES.map((v) => {
                  const p = pessoas.find((x) => x.perfil === v.perfil);
                  if (!p) return null;
                  return (
                    <li key={v.perfil}>
                      <form
                        action={async () => {
                          "use server";
                          await signIn("demo", { email: p.email, redirectTo: "/" });
                        }}
                      >
                        <button className="w-full rounded-xl border border-line px-3 py-2.5 text-left hover:border-accent hover:bg-surface-2">
                          <span className="block font-semibold">{v.titulo}</span>
                          <span className="block text-xs text-muted">
                            {p.nome} · {v.texto}
                          </span>
                        </button>
                      </form>
                    </li>
                  );
                })}
              </ul>
              <details className="mt-3">
                <summary className="cursor-pointer text-xs text-muted">Outras pessoas</summary>
                <ul className="mt-2 max-h-72 space-y-1 overflow-y-auto">
                  {pessoas.map((p) => (
                    <li key={p.email}>
                      <form
                        action={async () => {
                          "use server";
                          await signIn("demo", { email: p.email, redirectTo: "/" });
                        }}
                      >
                        <button className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-sm hover:bg-surface-2">
                          <span className="truncate font-medium">{p.nome}</span>
                          <span className="shrink-0 text-xs text-muted">{PERFIL[p.perfil]}</span>
                        </button>
                      </form>
                    </li>
                  ))}
                </ul>
              </details>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
