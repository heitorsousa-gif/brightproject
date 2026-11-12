import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import type { Provider } from "next-auth/providers";
import { DOMINIO, emailPermitido } from "@/lib/config";

/** Login de demonstração: escolhe uma pessoa da planilha sem senha. Nunca ligar em produção. */
export const loginDemoAtivo = process.env.AUTH_LOGIN_DEMO === "true";
export const googleConfigurado = !!(process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET);

const providers: Provider[] = [];

if (googleConfigurado) {
  providers.push(
    Google({
      authorization: { params: { hd: DOMINIO, prompt: "select_account" } },
    }),
  );
}

if (loginDemoAtivo) {
  providers.push(
    Credentials({
      id: "demo",
      name: "Demonstração",
      credentials: { email: { label: "E-mail", type: "email" } },
      async authorize(credentials) {
        const email = String(credentials?.email ?? "").toLowerCase().trim();
        if (!emailPermitido(email)) return null;
        const { buscarPessoa } = await import("@/lib/data/repositorio");
        const pessoa = await buscarPessoa(email);
        return pessoa ? { id: pessoa.email, email: pessoa.email, name: pessoa.nome } : null;
      },
    }),
  );
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers,
  trustHost: true,
  session: { strategy: "jwt", maxAge: 60 * 60 * 24 * 30 },
  pages: { signIn: "/login", error: "/login" },
  callbacks: {
    async signIn({ account, profile, user }) {
      if (account?.provider === "google") {
        // Confere no servidor: conta verificada e do domínio do colégio (o "hd" vem assinado pelo Google).
        return !!profile?.email_verified && profile?.hd === DOMINIO && emailPermitido(profile?.email);
      }
      return emailPermitido(user?.email);
    },
  },
});
