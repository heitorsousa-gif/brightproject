import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, NotebookPen } from "lucide-react";
import { Cabecalho, Selo, Vazio } from "@/components/ui";
import { listarHorarios, listarPessoas } from "@/lib/data/repositorio";
import { listarPlanos } from "@/lib/data/scope";
import { usuarioAtual } from "@/lib/sessao";
import { FormNovoScope } from "./form-novo";

export const metadata: Metadata = { title: "SCOPE" };

export default async function Scopes() {
  const u = await usuarioAtual();
  const [meus, todos, horarios, pessoas] = await Promise.all([
    listarPlanos(u.email),
    u.gestao ? listarPlanos() : Promise.resolve([]),
    listarHorarios(u.email),
    u.gestao ? listarPessoas() : Promise.resolve([]),
  ]);
  const aulas = [...new Map(horarios.filter((h) => h.tipo === "Aula").map((h) => [`${h.atividade}|${h.turma}`, { componente: h.atividade, turma: h.turma }])).values()];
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
        <FormNovoScope aulas={aulas} anoPadrao={new Date().getFullYear() + 1} />
      </div>
      <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-muted">Meus SCOPEs</h2>
      {meus.length ? (
        <ul className="grid grid-cols-1 gap-2 md:grid-cols-2">{meus.map((p) => cartao(p))}</ul>
      ) : (
        <Vazio icone={<NotebookPen className="size-8" aria-hidden />} titulo="Nenhum SCOPE ainda" texto="Crie o primeiro escolhendo uma aula da sua grade." />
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
