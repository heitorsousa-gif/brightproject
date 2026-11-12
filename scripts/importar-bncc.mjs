#!/usr/bin/env node
/**
 * Gera data/bncc.json a partir do dataset aberto bncc.dev (CC BY 4.0).
 *
 * Uso:
 *   git clone --depth 1 https://github.com/bncc-dev/bncc-dados.git /tmp/bncc-dados
 *   node scripts/importar-bncc.mjs /tmp/bncc-dados
 */
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import Papa from "papaparse";

const origem = process.argv[2];
if (!origem) {
  console.error("Informe a pasta do repositório bncc-dados.");
  process.exit(1);
}
const csv = (nome) =>
  Papa.parse(readFileSync(path.join(origem, "derivados", "csv", nome), "utf8"), {
    header: true,
    skipEmptyLines: true,
  }).data;
const separar = (v) => (v ?? "").split("|").map((s) => s.trim()).filter(Boolean);

const nomes = new Map();
for (const r of csv("componentes-curriculares.csv")) nomes.set(r.id, r.nome);
for (const r of csv("areas-conhecimento.csv")) nomes.set(r.id, r.nome);
for (const r of csv("contextos-organizacao.csv")) nomes.set(r.id, r.nome);
const estrutura = JSON.parse(readFileSync(path.join(origem, "dados", "bncc-2018", "estrutura.json"), "utf8"));
for (const r of [...estrutura.campos_experiencias, ...estrutura.recortes_temporais]) nomes.set(r.id, r.nome);
const areaDoComponente = new Map(csv("componentes-curriculares.csv").map((r) => [r.id, r.area]));
const nome = (id) => nomes.get(id) ?? "";

const itens = [];

for (const r of csv("objetivos-ei.csv")) {
  if (r.vigencia_status !== "vigente") continue;
  itens.push({
    c: r.codigo,
    e: "EI",
    g: nome(r.grupo_etario),
    comp: nome(r.campo_experiencias),
    area: "Campos de experiência",
    t: r.texto,
  });
}

for (const r of csv("habilidades-ef.csv")) {
  if (r.vigencia_status !== "vigente") continue;
  const contexto = r.unidade_tematica || r.pratica_linguagem || r.eixo;
  itens.push({
    c: r.codigo,
    e: "EF",
    a: separar(r.anos).map(Number),
    comp: nome(r.componente),
    area: nome(areaDoComponente.get(r.componente)),
    ut: nome(contexto),
    oc: separar(r.objetos_conhecimento).map(nome).filter(Boolean).join("; "),
    t: r.texto,
  });
}

for (const r of csv("habilidades-em.csv")) {
  if (r.vigencia_status !== "vigente") continue;
  itens.push({
    c: r.codigo,
    e: "EM",
    comp: nome(r.componente) || nome(r.area),
    area: nome(r.area),
    t: r.texto,
  });
}

// Complemento de Computação (Parecer CNE/CEB 2/2022): base para Cidadania Digital, Design e tecnologia
const computacao = JSON.parse(readFileSync(path.join(origem, "dados", "computacao-2022", "computacao.json"), "utf8"));
for (const e of computacao.eixos) nomes.set(e.id, e.nome);
for (const r of csv("objetos-computacao.csv")) nomes.set(r.id, r.nome);
for (const r of csv("computacao.csv")) {
  if (r.vigencia_status !== "vigente") continue;
  const base = { c: r.codigo, comp: "Computação", area: "Computação", ut: nome(r.eixo), t: r.texto };
  const oc = separar(r.objetos_conhecimento).map(nome).filter(Boolean).join("; ");
  if (r.etapa === "EI") itens.push({ ...base, e: "EI", g: nome(r.grupo_etario) });
  else if (r.etapa === "EF") itens.push({ ...base, e: "EF", a: separar(r.anos).map(Number), ...(oc && { oc }) });
  else itens.push({ ...base, e: "EM", ...(oc && { oc }) });
}

// Competências gerais (valem para todas as etapas): úteis para disciplinas como Socioemocional e Mentoria
for (const r of csv("competencias-gerais.csv")) {
  itens.push({ c: `CG${String(r.numero).padStart(2, "0")}`, e: "GERAL", comp: "Competências gerais", area: "Competências gerais", t: r.texto });
}

const saida = {
  fonte: "bncc.dev (mantido pela Profy), https://github.com/bncc-dev/bncc-dados",
  licenca: "CC BY 4.0",
  geradoEm: new Date().toISOString().slice(0, 10),
  total: itens.length,
  itens,
};
writeFileSync(path.join(process.cwd(), "data", "bncc.json"), JSON.stringify(saida));
console.log(`data/bncc.json: ${itens.length} aprendizagens`);
