import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, NotebookPen } from "lucide-react";
import { Cabecalho, Selo, Vazio } from "@/components/ui";
import { listarHorarios, listarPessoas } from "@/lib/data/repositorio";
import { listarPlanos } from "@/lib/data/scope";
import { usuarioAtual } from "@/lib/sessao";
import { serieDaTurma } from "@/lib/scope/disciplinas";
import { FormNovosScopes, type GrupoAula } from "./form-novo";

export const metadata: Metadata = { title: "SCOPE" };

export default async function Scopes() {
  const u = await usuarioAtual();
  const [meus, todos, horarios, pessoas] = await Promise.all([
    listarPlanos(u.email),
    u.gestao ? listarPlanos() : Promise.resolve([]),
    listarHorarios(u.email),
    u.gestao ? listarPessoas() : Promise.resolve([]),
  ]);
  const anoPadrao = new Date().getFullYear() + 1;
  // disciplina + série da grade do professor, com as turmas de cada uma (G6 M1, G6 M2...)
  const porSerie = new Map<string, GrupoAula>();
  for (const h of horarios.filter((x) => x.tipo === "Aula" && x.turma)) {
    const serie = serieDaTurma(h.turma);
    const chave = `${h.atividade}|${serie}`;
    const g = porSerie.get(chave) ?? { componente: h.atividade, serie, turmas: [], existe: false };
    if (!g.turmas.includes(h.turma)) g.turmas.push(h.turma);
    porSerie.set(chave, g);
  }
  const numeroSerie = (s: string) => (s.startsWith("K") ? -10 : 0) + Number(s.replace(/\D/g, ""));
  const grupos = [...porSerie.values()]
    .map((g) => ({ ...g, turmas: g.turmas.sort(), existe: meus.some((p) => p.ano === anoPadrao && p.componente === g.componente && p.serie === g.serie) }))
    .sort((a, b) => a.componente.localeCompare(b.componente) || numeroSerie(a.serie) - numeroSerie(b.serie));
  meus.sort((a, b) => b.ano - a.ano || numeroSerie(a.serie) - numeroSerie(b.serie));
  const nome = new Map(pessoas.map((p) => [p.email, p.nome]));
  const outros = todos.filter((p) => p.email !== u.email).sort((a, b) => a.serie.localeCompare(b.serie) || a.componente.localeCompare(b.componente));

  const cartao = (p: (typeof meus)[number], dono?: string) => (
    <li key={p.id}>
      <Link href={`/scope/${p.id}`} className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-4 hover:border-accent">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-sm font-semibold text-accent-strong">{p.serie}</span>
        <span className="min-w-0 flex-1">
          <span className="block font-medium">
            {p.componente} · {p.ano}
          </span>
          <span className="block truncate text-sm text-muted">
            {dono ? `${dono} · ` : ""}Turma de referência {p.turma}
            {p.eixos.filter(Boolean).length ? ` · ${p.eixos.filter(Boolean).length} eixos` : ""}
          </span>
        </span>
        {p.status === "entregue" ? <Selo tom="sucesso">Entregue</Selo> : <Selo tom="alerta">Rascunho</Selo>}
        <ChevronRight className="size-4 text-muted" aria-hidden />
      </Link>
    </li>
  );

  return (
    <>
      <Cabecalho
        titulo="SCOPE"
        subtitulo="Planejamento anual por unidades. O app distribui as aulas no calendário real, puxa BNCC e MYP e gera a planilha no padrão do colégio."
      />
      <div className="mb-6">
        <FormNovosScopes grupos={grupos} anoPadrao={anoPadrao} />
      </div>
      <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-muted">Meus SCOPEs</h2>
      {meus.length ? (
        <ul className="grid grid-cols-1 gap-2 md:grid-cols-2">{meus.map((p) => cartao(p))}</ul>
      ) : (
        <Vazio icone={<NotebookPen className="size-8" aria-hidden />} titulo="Nenhum SCOPE ainda" texto="Use o botão acima para criar os SCOPEs de todas as suas séries de uma vez." />
      )}
      {u.gestao && (
        <>
          <h2 className="mt-8 mb-2 text-sm font-semibold uppercase tracking-wide text-muted">
            Todos os SCOPEs ({outros.filter((p) => p.status === "entregue").length} de {outros.length} entregues)
          </h2>
          {outros.length ? (
            <ul className="grid grid-cols-1 gap-2 md:grid-cols-2">{outros.map((p) => cartao(p, nome.get(p.email) ?? p.email))}</ul>
          ) : (
            <Vazio titulo="Nenhum professor criou SCOPE ainda" />
          )}
        </>
      )}
    </>
  );
}
