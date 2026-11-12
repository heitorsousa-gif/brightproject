"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { listarHorarios } from "@/lib/data/repositorio";
import {
  buscarPlano,
  listarPlanos,
  listarUnidades,
  novoIdScope,
  removerAjuste,
  removerUnidade,
  salvarAjuste,
  salvarPlano,
  salvarUnidade,
} from "@/lib/data/scope";
import { classificarDisciplina, GRUPOS_MYP, serieDaTurma } from "@/lib/scope/disciplinas";
import { periodoLetivoPadrao } from "@/lib/scope/servico";
import { usuarioAtual } from "@/lib/sessao";
import { lerData } from "@/lib/tempo";
import type { UnidadeScope } from "@/lib/types";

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
  ok?: string;
}

/** Cria um SCOPE com uma unidade por eixo preenchido. Devolve o id. */
async function criarUmScope(email: string, componente: string, turma: string, ano: number, eixos: string[]) {
  const { bncc, grupo } = classificarDisciplina(componente);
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
 * Cria de uma vez os SCOPEs das séries marcadas (ex.: G6, G7, G8 e G9 da mesma disciplina).
 * O formulário manda, para cada linha i: sel_i, componente_i, turma_i e eixo_i_1..4.
 */
export async function criarScopes(_: EstadoScope, form: FormData): Promise<EstadoScope> {
  const u = await usuarioAtual();
  const ano = Number(form.get("ano")) || new Date().getFullYear() + 1;
  const grade = await listarHorarios(u.email);
  const existentes = (await listarPlanos(u.email)).filter((p) => p.ano === ano);
  const indices = [...form.keys()].filter((k) => k.startsWith("sel_")).map((k) => k.slice(4));
  if (!indices.length) return { erro: "Marque pelo menos uma série." };

  const criados: string[] = [];
  const pulados: string[] = [];
  for (const i of indices) {
    const componente = texto(form.get(`componente_${i}`), 120);
    const turma = texto(form.get(`turma_${i}`), 60);
    if (!grade.some((h) => h.atividade === componente && h.turma === turma)) return { erro: `${componente} ${turma} não está na sua grade.` };
    const serie = serieDaTurma(turma);
    if (existentes.some((p) => p.componente === componente && p.serie === serie)) {
      pulados.push(`${componente} ${serie}`);
      continue;
    }
    const eixos = [1, 2, 3, 4].map((n) => texto(form.get(`eixo_${i}_${n}`), 200));
    criados.push(await criarUmScope(u.email, componente, turma, ano, eixos));
  }
  revalidatePath("/scope");
  if (criados.length === 1 && !pulados.length) redirect(`/scope/${criados[0]}`);
  const partes = [
    criados.length && `${criados.length} ${criados.length === 1 ? "SCOPE criado" : "SCOPEs criados"}`,
    pulados.length && `já existiam: ${pulados.join(", ")}`,
  ].filter(Boolean);
  return criados.length ? { ok: `${partes.join(" · ")}.` } : { erro: `Nada criado, ${partes.join("")}.` };
}

function unidadeVazia(planoId: string, ordem: number, eixo: number, titulo: string): UnidadeScope {
  return {
    id: novoIdScope("U"),
    planoId,
    ordem,
    eixo,
    titulo,
    aulas: 0,
    conceitoChave: "",
    conceitosRelacionados: "",
    contextoGlobal: "",
    enunciado: "",
    criterios: [],
    atl: [],
    bncc: [],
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
    aulas: Math.max(0, Math.min(400, Math.round(Number(dados.aulas) || 0))),
    eixo: Math.max(0, Math.min(4, Number(dados.eixo) || 0)),
    criterios: limpa(dados.criterios).filter((c) => "ABCD".includes(c)),
    atl: limpa(dados.atl),
    bncc: limpa(dados.bncc).map((c) => c.toUpperCase()),
    conteudos: limpa(dados.conteudos, 300),
  });
  atualizar(planoId);
}

export async function novaUnidadeScope(planoId: string) {
  await planoDoDono(planoId);
  const unidades = await listarUnidades(planoId);
  const ordem = Math.max(0, ...unidades.map((u) => u.ordem)) + 1;
  await salvarUnidade(unidadeVazia(planoId, ordem, 0, `Unidade ${unidades.length + 1}`));
  atualizar(planoId);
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

export async function salvarDiaScope(
  planoId: string,
  data: string,
  campos: { conteudo: string; avaliacao: string; recursos: string; bncc: string },
) {
  await planoDoDono(planoId);
  await salvarAjuste({
    planoId,
    data,
    conteudo: campos.conteudo.trim().slice(0, 2000),
    avaliacao: campos.avaliacao.trim().slice(0, 1000),
    recursos: campos.recursos.trim().slice(0, 1000),
    bncc: campos.bncc.split(/[;,\s]+/).map((c) => c.trim().toUpperCase()).filter(Boolean),
  });
  atualizar(planoId);
}

export async function desfazerDiaScope(planoId: string, data: string) {
  await planoDoDono(planoId);
  await removerAjuste(planoId, data);
  atualizar(planoId);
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
  atualizar(planoId);
  return {};
}

export async function alternarEntregaScope(planoId: string) {
  const plano = await planoDoDono(planoId);
  await salvarPlano({ ...plano, status: plano.status === "entregue" ? "rascunho" : "entregue" });
  atualizar(planoId);
  revalidatePath("/scope");
}
