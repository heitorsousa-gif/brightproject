import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { emailPermitido } from "./config";
import { buscarPessoa } from "./data/repositorio";
import { PERFIS_GESTAO, type Pessoa } from "./types";

export interface Usuario {
  email: string;
  nome: string;
  primeiroNome: string;
  pessoa: Pessoa | null; // null quando ainda não está na aba Pessoas
  gestao: boolean; // coordenação, secretaria ou admin
}

/**
 * Camada de acesso: toda página, ação e rota que lê dados passa por aqui.
 * O perfil vem da planilha a cada requisição, então mudanças da secretaria valem na hora.
 */
export const usuarioAtual = cache(async (): Promise<Usuario> => {
  const u = await usuarioOuNulo();
  if (!u) redirect("/login");
  return u;
});

/** Igual a usuarioAtual, mas devolve null em vez de redirecionar (para rotas de API). */
export const usuarioOuNulo = cache(async (): Promise<Usuario | null> => {
  const sessao = await auth();
  const email = sessao?.user?.email?.toLowerCase();
  if (!email || !emailPermitido(email)) return null;
  const pessoa = await buscarPessoa(email);
  const nome = pessoa?.nome ?? sessao?.user?.name ?? email;
  return {
    email,
    nome,
    primeiroNome: nome.split(" ")[0],
    pessoa,
    gestao: !!pessoa && PERFIS_GESTAO.includes(pessoa.perfil),
  };
});

export async function exigirGestao(): Promise<Usuario> {
  const u = await usuarioAtual();
  if (!u.gestao) redirect("/");
  return u;
}

/** Para rotas de API: devolve null em vez de redirecionar. */
export async function usuarioDaApi(): Promise<{ email: string } | null> {
  const sessao = await auth();
  const email = sessao?.user?.email?.toLowerCase();
  return email && emailPermitido(email) ? { email } : null;
}
