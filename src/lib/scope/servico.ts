import "server-only";
import { lerConfig, listarCalendario, listarHorarios, listarPessoas } from "../data/repositorio";
import { buscarPlano, listarAulasScope, listarUnidades } from "../data/scope";
import { buscarBNCC, type ItemBNCC } from "../curriculo/bncc";
import { serie as acharSerie } from "../curriculo/series";
import type { Usuario } from "../sessao";
import { diaDaSemana } from "../tempo";
import { agendaTurma, aulasPorDia, diasDoAno, encontros, sequencia } from "./cronograma";
import { serieDaTurma } from "./disciplinas";

/**
 * Carrega o planejamento da série e calcula as datas de cada turma (M1, M2, M3...)
 * a partir da grade do professor e do calendário. Devolve null se a pessoa não pode ver.
 */
export async function carregarScope(id: string, u: Usuario) {
  const plano = await buscarPlano(id);
  if (!plano || (plano.email !== u.email && !u.gestao)) return null;
  const [unidades, aulas, calendario, horarios, pessoas] = await Promise.all([
    listarUnidades(id),
    listarAulasScope(id),
    listarCalendario(),
    listarHorarios(plano.email),
    listarPessoas(),
  ]);
  const programa = (acharSerie(plano.serie)?.programa ?? "MYP") as "PYP" | "MYP" | "DP";
  const dias = diasDoAno(plano.ano, calendario, programa);
  const seq = sequencia(unidades, aulas);
  const nomesTurmas = [
    ...new Set(horarios.filter((h) => h.tipo === "Aula" && h.atividade === plano.componente && serieDaTurma(h.turma) === plano.serie).map((h) => h.turma)),
  ].sort();
  const turmas = (nomesTurmas.length ? nomesTurmas : [plano.turma]).map((t) => {
    const porDia = aulasPorDia(horarios, t, plano.componente);
    const agenda = agendaTurma(t, encontros(dias, porDia, plano.inicio, plano.fim), dias, seq);
    const perdidos = dias.filter((d) => d.semAula && d.data >= plano.inicio && d.data <= plano.fim && (porDia.get(diaDaSemana(d.data)) ?? 0) > 0);
    return { ...agenda, perdidos };
  });
  const professor = pessoas.find((p) => p.email === plano.email)?.nome ?? plano.email;
  return { plano, unidades, aulas, seq, dias, turmas, professor, programa, podeEditar: plano.email === u.email };
}

/** Habilidades da BNCC candidatas para o plano (série + componentes escolhidos). */
export function bnccDoPlano(serieCodigo: string, componentes: string[]): ItemBNCC[] {
  const s = acharSerie(serieCodigo);
  const filtro = { etapa: s?.bncc.etapa, ano: s?.bncc.ano, grupo: s?.bncc.grupo };
  const comps = componentes.length ? componentes : [undefined];
  return comps.flatMap((c) => buscarBNCC({ ...filtro, componente: c }, 800).itens);
}

export async function periodoLetivoPadrao(ano: number) {
  const c = await lerConfig();
  const ok = (d?: string) => (d && d.startsWith(String(ano)) ? d : undefined);
  return { inicio: ok(c.anoLetivoInicio) ?? `${ano}-02-01`, fim: ok(c.anoLetivoFim) ?? `${ano}-12-10` };
}
