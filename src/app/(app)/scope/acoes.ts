"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { listarHorarios } from "@/lib/data/repositorio";
import {
  buscarPlano,
  listarPlanos,
  listarUnidades,
  novoIdScope,
  removerAulaScope,
  removerUnidade,
  salvarAulaScope,
  salvarPlano,
  salvarUnidade,
} from "@/lib/data/scope";
import { classificarDisciplina, GRUPOS_MYP, serieDaTurma } from "@/lib/scope/disciplinas";
import { serie } from "@/lib/curriculo/series";
import { lancarConteudos } from "@/lib/scope/cronograma";
import { carregarScope, periodoLetivoPadrao } from "@/lib/scope/servico";
import { usuarioAtual } from "@/lib/sessao";
import { lerData } from "@/lib/tempo";
import type { AulaScope, UnidadeScope } from "@/lib/types";

const texto = (v: FormDataEntryValue | null, max = 2000) => String(v ?? "").trim().slice(0, max);

/** Só o dono edita o próprio SCOPE. */
async function planoDoDono(planoId: string) {
  const u = await usuarioAtual();
  const plano = await buscarPlano(planoId);
  if (!plano || plano.email !== u.email) throw new Error("Você só pode editar o seu próprio SCOPE.");
  return plano;
}

const atualizar = (planoId: string) => revalidatePath(`/scope/${planoId}`);

export interface EstadoScope {
  erro?: string;
}

/** Cria um SCOPE com uma unidade por eixo preenchido. Devolve o id. */
async function criarUmScope(email: string, componente: string, turma: string, ano: number, eixos: string[]) {
  const etapa = serie(serieDaTurma(turma))?.bncc.etapa ?? "EF";
  const { bncc, grupo } = classificarDisciplina(componente, etapa);
  const { inicio, fim } = await periodoLetivoPadrao(ano);
  const id = novoIdScope("PS");
  await salvarPlano({
    id,
    email,
    componente,
    serie: serieDaTurma(turma),
    turma,
    ano,
    eixos,
    grupoMYP: grupo,
    componentesBNCC: bncc,
    inicio,
    fim,
    status: "rascunho",
    atualizadoEm: "",
  });
  // Já cria uma unidade por eixo preenchido: o cronograma do ano aparece na hora.
  let ordem = 1;
  for (const [i, eixo] of eixos.entries()) {
    if (eixo) await salvarUnidade(unidadeVazia(id, ordem++, i + 1, eixo));
  }
  return id;
}

/**
 * Cria o SCOPE da série escolhida, vazio: só cabeçalho e as datas das aulas (vindas da grade e do calendário).
 * Valor do select: "disciplina|série" (ex.: "Cidadania Digital|G7").
 */
export async function criarScope(form: FormData) {
  const u = await usuarioAtual();
  const [componente, serieCodigo] = texto(form.get("aula")).split("|");
  const ano = Number(form.get("ano")) || new Date().getFullYear() + 1;
  if (!componente || !serieCodigo) redirect("/scope");
  const existente = (await listarPlanos(u.email)).find((p) => p.ano === ano && p.componente === componente && p.serie === serieCodigo);
  if (existente) redirect(`/scope/${existente.id}`);
  const turmas = (await listarHorarios(u.email))
    .filter((h) => h.tipo === "Aula" && h.atividade === componente && serieDaTurma(h.turma) === serieCodigo)
    .map((h) => h.turma)
    .sort();
  if (!turmas.length) redirect("/scope");
  const id = await criarUmScope(u.email, componente, turmas[0], ano, ["", "", "", ""]);
  revalidatePath("/scope");
  redirect(`/scope/${id}`);
}

function unidadeVazia(planoId: string, ordem: number, eixo: number, titulo: string): UnidadeScope {
  return {
    id: novoIdScope("U"),
    planoId,
    ordem,
    eixo,
    titulo,
    conceitoChave: "",
    conceitosRelacionados: "",
    contextoGlobal: "",
    enunciado: "",
    criterios: [],
    atl: [],
    bncc: [],
    linhasInvestigacao: "",
    perfilAprendiz: [],
    tok: "",
    cas: "",
    conteudos: [],
    somativa: "",
    recursos: "",
    interdisciplinar: "",
  };
}

export async function salvarUnidadeScope(planoId: string, dados: Omit<UnidadeScope, "planoId">) {
  await planoDoDono(planoId);
  const limpa = (l: string[], max = 60) => l.map((s) => s.trim()).filter(Boolean).slice(0, max);
  await salvarUnidade({
    ...dados,
    planoId,
    titulo: dados.titulo.trim().slice(0, 200) || "Unidade sem título",
    perfilAprendiz: limpa(dados.perfilAprendiz),
    eixo: Math.max(0, Math.min(4, Number(dados.eixo) || 0)),
    criterios: limpa(dados.criterios).filter((c) => "ABCD".includes(c)),
    atl: limpa(dados.atl),
    bncc: limpa(dados.bncc).map((c) => c.toUpperCase()),
    conteudos: limpa(dados.conteudos, 300),
  });
  atualizar(planoId);
}

export async function novaUnidadeScope(planoId: string, titulo?: string, eixo = 0): Promise<string> {
  await planoDoDono(planoId);
  const unidades = await listarUnidades(planoId);
  const ordem = Math.max(0, ...unidades.map((u) => u.ordem)) + 1;
  const u = unidadeVazia(planoId, ordem, eixo, titulo?.trim().slice(0, 200) || `Unidade ${unidades.length + 1}`);
  await salvarUnidade(u);
  atualizar(planoId);
  return u.id;
}

export async function excluirUnidadeScope(planoId: string, id: string) {
  await planoDoDono(planoId);
  await removerUnidade(planoId, id);
  atualizar(planoId);
}

export async function moverUnidadeScope(planoId: string, id: string, direcao: -1 | 1) {
  await planoDoDono(planoId);
  const unidades = await listarUnidades(planoId);
  const i = unidades.findIndex((u) => u.id === id);
  const j = i + direcao;
  if (i < 0 || j < 0 || j >= unidades.length) return;
  const [a, b] = [unidades[i], unidades[j]];
  await salvarUnidade({ ...a, ordem: b.ordem });
  await salvarUnidade({ ...b, ordem: a.ordem === b.ordem ? a.ordem + direcao : a.ordem });
  atualizar(planoId);
}

/** Salva uma aula com os campos da planilha. Se a unidade vier como "nova:Título", cria a unidade antes. */
export async function salvarAulaScopeAcao(planoId: string, a: Omit<AulaScope, "planoId">) {
  await planoDoDono(planoId);
  let unidadeId = a.unidadeId;
  if (unidadeId.startsWith("nova:")) unidadeId = await novaUnidadeScope(planoId, unidadeId.slice(5));
  const lista = (v: string[], max = 30) => v.map((x) => x.trim()).filter(Boolean).slice(0, max);
  await salvarAulaScope({
    planoId,
    data: a.data,
    unidadeId,
    aulas: a.aulas && a.aulas > 0 ? Math.min(12, Math.round(a.aulas)) : null,
    conteudo: a.conteudo.trim().slice(0, 3000),
    tipoAvaliacao: ["Formative", "Summative"].includes(a.tipoAvaliacao) ? a.tipoAvaliacao : "",
    avaliacao: a.avaliacao.trim().slice(0, 1500),
    recursos: a.recursos.trim().slice(0, 1500),
    interdisciplinar: a.interdisciplinar.trim().slice(0, 1500),
    bncc: lista(a.bncc).map((c) => c.toUpperCase()),
    criterios: lista(a.criterios).filter((c) => "ABCD".includes(c)),
    atl: lista(a.atl),
  });
  atualizar(planoId);
  return unidadeId;
}

export async function limparAulaScope(planoId: string, data: string) {
  await planoDoDono(planoId);
  await removerAulaScope(planoId, data);
  atualizar(planoId);
}

/** Automação opcional: lança a lista de conteúdos da unidade nas próximas aulas vazias. */
export async function lancarConteudosScope(planoId: string, unidadeId: string, aPartirDe: string): Promise<number> {
  const u = await usuarioAtual();
  await planoDoDono(planoId);
  const s = await carregarScope(planoId, u);
  const unidade = s?.unidades.find((x) => x.id === unidadeId);
  if (!s || !unidade) return 0;
  const novos = lancarConteudos(s.cronograma.linhas, unidade, aPartirDe);
  for (const n of novos) await salvarAulaScope(n);
  atualizar(planoId);
  return novos.length;
}

export async function salvarCabecalhoScope(planoId: string, _: EstadoScope, form: FormData): Promise<EstadoScope> {
  const plano = await planoDoDono(planoId);
  const inicio = lerData(texto(form.get("inicio")));
  const fim = lerData(texto(form.get("fim")));
  if (!inicio || !fim || inicio > fim) return { erro: "Confira as datas de início e fim." };
  const grupo = texto(form.get("grupo"));
  await salvarPlano({
    ...plano,
    eixos: [1, 2, 3, 4].map((n) => texto(form.get(`eixo${n}`), 200)),
    inicio,
    fim,
    grupoMYP: GRUPOS_MYP.includes(grupo as never) ? grupo : plano.grupoMYP,
    componentesBNCC: form.getAll("bncc").map(String).filter(Boolean),
  });
  const eixos = [1, 2, 3, 4].map((n) => texto(form.get(`eixo${n}`), 200));
  for (const un of await listarUnidades(planoId)) {
    const eixo = eixos[un.eixo - 1];
    if (eixo && /^Unidade \d+$/.test(un.titulo)) await salvarUnidade({ ...un, titulo: eixo });
  }
  atualizar(planoId);
  return {};
}

export async function alternarEntregaScope(planoId: string) {
  const plano = await planoDoDono(planoId);
  await salvarPlano({ ...plano, status: plano.status === "entregue" ? "rascunho" : "entregue" });
  atualizar(planoId);
  revalidatePath("/scope");
}
