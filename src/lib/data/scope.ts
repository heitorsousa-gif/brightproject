import "server-only";
import { armazenamento } from "./index";
import { ABAS, type Linha } from "./armazenamento";
import { lerData } from "../tempo";
import type { AjusteScope, PlanoScope, UnidadeScope } from "../types";

const db = () => armazenamento();
const lista = (v: string | undefined) => (v ?? "").split(/[;,]/).map((s) => s.trim()).filter(Boolean);
const linhas = (v: string | undefined) => (v ?? "").split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
const paraPlanilha = (iso: string) => (iso ? iso.split("-").reverse().join("/") : "");
const agora = () => new Date().toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" }).replace(",", "");
export const novoIdScope = (prefixo: string) => `${prefixo}${Date.now().toString(36).toUpperCase()}${Math.random().toString(36).slice(2, 5).toUpperCase()}`;

// ---------- planos ----------

function paraPlano(l: Linha): PlanoScope {
  return {
    id: l.id,
    email: (l.email ?? "").toLowerCase().trim(),
    componente: l.componente ?? "",
    serie: l.serie ?? "",
    turma: l.turma ?? "",
    ano: Number(l.ano) || new Date().getFullYear(),
    eixos: [l.eixo1, l.eixo2, l.eixo3, l.eixo4].map((e) => (e ?? "").trim()),
    grupoMYP: l.grupomyp ?? "",
    componentesBNCC: lista(l.componentesbncc),
    inicio: lerData(l.inicio) ?? "",
    fim: lerData(l.fim) ?? "",
    status: l.status === "entregue" ? "entregue" : "rascunho",
    atualizadoEm: l.atualizadoem ?? "",
  };
}

function linhaPlano(p: PlanoScope): Linha {
  return {
    id: p.id,
    email: p.email,
    componente: p.componente,
    serie: p.serie,
    turma: p.turma,
    ano: String(p.ano),
    eixo1: p.eixos[0] ?? "",
    eixo2: p.eixos[1] ?? "",
    eixo3: p.eixos[2] ?? "",
    eixo4: p.eixos[3] ?? "",
    grupomyp: p.grupoMYP,
    componentesbncc: p.componentesBNCC.join("; "),
    inicio: paraPlanilha(p.inicio),
    fim: paraPlanilha(p.fim),
    status: p.status,
    atualizadoem: agora(),
  };
}

export async function listarPlanos(email?: string): Promise<PlanoScope[]> {
  const todos = (await db().ler(ABAS.scopePlanos)).map(paraPlano).filter((p) => p.id);
  return email ? todos.filter((p) => p.email === email.toLowerCase()) : todos;
}

export async function buscarPlano(id: string) {
  return (await listarPlanos()).find((p) => p.id === id) ?? null;
}

export async function salvarPlano(p: PlanoScope) {
  const n = await db().atualizar(ABAS.scopePlanos, (l) => l.id === p.id, linhaPlano(p));
  if (!n) await db().adicionar(ABAS.scopePlanos, [linhaPlano(p)]);
}

export async function tocarPlano(id: string) {
  await db().atualizar(ABAS.scopePlanos, (l) => l.id === id, { atualizadoem: agora() });
}

// ---------- unidades ----------

function paraUnidade(l: Linha): UnidadeScope {
  return {
    id: l.id,
    planoId: l.plano,
    ordem: Number(l.ordem) || 0,
    eixo: Number(l.eixo) || 0,
    titulo: l.titulo ?? "",
    aulas: Number(l.aulas) || 0,
    conceitoChave: l.conceitochave ?? "",
    conceitosRelacionados: l.conceitosrelacionados ?? "",
    contextoGlobal: l.contextoglobal ?? "",
    enunciado: l.enunciadodeinvestigacao ?? "",
    criterios: lista(l.criterios),
    atl: lista(l.atl),
    bncc: lista(l.bncc),
    conteudos: linhas(l.conteudos),
    somativa: l.avaliacaosomativa ?? "",
    recursos: l.recursos ?? "",
    interdisciplinar: l.interdisciplinar ?? "",
  };
}

function linhaUnidade(u: UnidadeScope): Linha {
  return {
    id: u.id,
    plano: u.planoId,
    ordem: String(u.ordem),
    eixo: String(u.eixo),
    titulo: u.titulo,
    aulas: u.aulas ? String(u.aulas) : "",
    conceitochave: u.conceitoChave,
    conceitosrelacionados: u.conceitosRelacionados,
    contextoglobal: u.contextoGlobal,
    enunciadodeinvestigacao: u.enunciado,
    criterios: u.criterios.join("; "),
    atl: u.atl.join("; "),
    bncc: u.bncc.join("; "),
    conteudos: u.conteudos.join("\n"),
    avaliacaosomativa: u.somativa,
    recursos: u.recursos,
    interdisciplinar: u.interdisciplinar,
  };
}

export async function listarUnidades(planoId: string): Promise<UnidadeScope[]> {
  return (await db().ler(ABAS.scopeUnidades))
    .map(paraUnidade)
    .filter((u) => u.planoId === planoId && u.id)
    .sort((a, b) => a.ordem - b.ordem);
}

export async function salvarUnidade(u: UnidadeScope) {
  const n = await db().atualizar(ABAS.scopeUnidades, (l) => l.id === u.id && l.plano === u.planoId, linhaUnidade(u));
  if (!n) await db().adicionar(ABAS.scopeUnidades, [linhaUnidade(u)]);
  await tocarPlano(u.planoId);
}

export async function removerUnidade(planoId: string, id: string) {
  await db().remover(ABAS.scopeUnidades, (l) => l.id === id && l.plano === planoId);
  await tocarPlano(planoId);
}

// ---------- ajustes por dia ----------

export async function listarAjustes(planoId: string): Promise<AjusteScope[]> {
  return (await db().ler(ABAS.scopeAjustes))
    .filter((l) => l.plano === planoId)
    .map((l) => ({
      planoId,
      data: lerData(l.data) ?? "",
      conteudo: l.conteudo ?? "",
      avaliacao: l.avaliacao ?? "",
      recursos: l.recursos ?? "",
      bncc: lista(l.bncc),
    }))
    .filter((a) => a.data);
}

export async function salvarAjuste(a: Required<AjusteScope>) {
  const linha = {
    plano: a.planoId,
    data: paraPlanilha(a.data),
    conteudo: a.conteudo,
    avaliacao: a.avaliacao,
    recursos: a.recursos,
    bncc: a.bncc.join("; "),
  };
  const mesmo = (l: Linha) => l.plano === a.planoId && lerData(l.data) === a.data;
  const n = await db().atualizar(ABAS.scopeAjustes, mesmo, linha);
  if (!n) await db().adicionar(ABAS.scopeAjustes, [linha]);
  await tocarPlano(a.planoId);
}

export async function removerAjuste(planoId: string, data: string) {
  await db().remover(ABAS.scopeAjustes, (l) => l.plano === planoId && lerData(l.data) === data);
}
