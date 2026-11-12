import "server-only";
import { armazenamento } from "./index";
import { ABAS, type Linha } from "./armazenamento";
import { lerData } from "../tempo";
import type { AulaScope, PlanoScope, TipoAvaliacao, UnidadeScope } from "../types";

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
    linhasInvestigacao: l.linhasdeinvestigacao ?? "",
    perfilAprendiz: lista(l.perfildoaprendiz),
    tok: l.tok ?? "",
    cas: l.cas ?? "",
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
    linhasdeinvestigacao: u.linhasInvestigacao,
    perfildoaprendiz: u.perfilAprendiz.join("; "),
    tok: u.tok,
    cas: u.cas,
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

// ---------- aulas (sequência dentro de cada unidade) ----------

const TIPOS: TipoAvaliacao[] = ["", "Formative", "Summative"];

export async function listarAulasScope(planoId: string): Promise<AulaScope[]> {
  return (await db().ler(ABAS.scopeAulas))
    .filter((l) => l.plano === planoId && l.id)
    .map((l) => ({
      id: l.id,
      planoId,
      unidadeId: l.unidade ?? "",
      ordem: Number(l.ordem) || 0,
      aulas: l.aulas ? Number(l.aulas) || null : null,
      conteudo: l.conteudo ?? "",
      tipoAvaliacao: TIPOS.find((t) => t && t.toLowerCase() === (l.tipodeavaliacao ?? "").toLowerCase()) ?? "",
      avaliacao: l.avaliacao ?? "",
      recursos: l.recursos ?? "",
      interdisciplinar: l.interdisciplinar ?? "",
      bncc: lista(l.bncc),
      criterios: lista(l.criterios),
      atl: lista(l.atl),
    }));
}

export async function salvarAulaScope(a: AulaScope) {
  const linha = {
    id: a.id,
    plano: a.planoId,
    unidade: a.unidadeId,
    ordem: String(a.ordem),
    aulas: a.aulas ? String(a.aulas) : "",
    conteudo: a.conteudo,
    tipodeavaliacao: a.tipoAvaliacao,
    avaliacao: a.avaliacao,
    recursos: a.recursos,
    interdisciplinar: a.interdisciplinar,
    bncc: a.bncc.join("; "),
    criterios: a.criterios.join("; "),
    atl: a.atl.join("; "),
  };
  const n = await db().atualizar(ABAS.scopeAulas, (l) => l.plano === a.planoId && l.id === a.id, linha);
  if (!n) await db().adicionar(ABAS.scopeAulas, [linha]);
  await tocarPlano(a.planoId);
}

export async function removerAulaScope(planoId: string, id: string) {
  await db().remover(ABAS.scopeAulas, (l) => l.plano === planoId && l.id === id);
  await tocarPlano(planoId);
}

export async function removerAulasDaUnidade(planoId: string, unidadeId: string) {
  await db().remover(ABAS.scopeAulas, (l) => l.plano === planoId && l.unidade === unidadeId);
}
