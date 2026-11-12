import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, NotebookPen } from "lucide-react";
import { Cabecalho, Selo, Vazio } from "@/components/ui";
import { listarHorarios, listarPessoas } from "@/lib/data/repositorio";
import { listarPlanos } from "@/lib/data/scope";
import { usuarioAtual } from "@/lib/sessao";
import { serieDaTurma } from "@/lib/scope/disciplinas";
import { SeletorScope, type OpcaoScope } from "./seletor";

interface GrupoAula {
  componente: string;
  serie: string;
  turmas: string[];
  existe: boolean;
}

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
  const turmasPorSerie = new Map(grupos.map((g) => [`${g.componente}|${g.serie}`, g.turmas]));
  const variasDisciplinas = new Set(grupos.map((g) => g.componente)).size > 1;
  // "G6 - M1 - M2 - M3" (com a disciplina na frente só quando o professor tem mais de uma)
  const opcoes: OpcaoScope[] = grupos.map((g) => {
    const turmas = g.turmas.map((t) => t.replace(new RegExp(`^${g.serie}\\s*`, "i"), "").trim()).filter(Boolean);
    const rotulo = [g.serie, ...turmas].join(" - ");
    return {
      valor: `${g.componente}|${g.serie}`,
      rotulo: variasDisciplinas ? `${g.componente} · ${rotulo}` : rotulo,
      planoId: meus.find((p) => p.ano === anoPadrao && p.componente === g.componente && p.serie === g.serie)?.id ?? null,
    };
  });
  meus.sort((a, b) => b.ano - a.ano || numeroSerie(a.serie) - numeroSerie(b.serie));
  const nome = new Map(pessoas.map((p) => [p.email, p.nome]));
  const outros = todos.filter((p) => p.email !== u.email).sort((a, b) => a.serie.localeCompare(b.serie) || a.componente.localeCompare(b.componente));

  const cartao = (p: (typeof meus)[number], dono?: string) => (
    <li key={p.id}>
      <Link href={`/scope/${p.id}`} className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-4 hover:border-accent">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-sm font-semibold text-accent-strong">{p.serie}</span>
        <span className="min-w-0 flex-1">
          <span className="block font-medium">
            Planejamento {p.serie} · {p.componente} · {p.ano}
          </span>
          <span className="block truncate text-sm text-muted">
            {dono ? `${dono} · ` : ""}
            {turmasPorSerie.get(`${p.componente}|${p.serie}`)?.join(", ") || p.turma}</span>
        </span>
        {p.status === "entregue" ? <Selo tom="sucesso">Entregue</Selo> : <Selo tom="info">Em preenchimento</Selo>}
        <ChevronRight className="size-4 text-muted" aria-hidden />
      </Link>
    </li>
  );

  return (
    <>
      <Cabecalho
        titulo="SCOPE"
        subtitulo="Planejamento anual aula a aula. As datas já vêm da sua grade e do calendário; você preenche e o app sugere BNCC e IB."
      />
      <SeletorScope opcoes={opcoes} ano={anoPadrao} />
      <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-muted">Meus SCOPEs</h2>
      {meus.length ? (
        <ul className="grid grid-cols-1 gap-2 md:grid-cols-2">{meus.map((p) => cartao(p))}</ul>
      ) : (
        <Vazio icone={<NotebookPen className="size-8" aria-hidden />} titulo="Nenhum SCOPE ainda" texto="Escolha uma turma na caixinha acima e clique em Criar SCOPE." />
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
