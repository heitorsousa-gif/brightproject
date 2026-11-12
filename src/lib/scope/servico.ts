import "server-only";
import { lerConfig, listarCalendario, listarHorarios, listarPessoas } from "../data/repositorio";
import { buscarPlano, listarAjustes, listarUnidades } from "../data/scope";
import { buscarBNCC, type ItemBNCC } from "../curriculo/bncc";
import { serie as acharSerie } from "../curriculo/series";
import type { Usuario } from "../sessao";
import { diaDaSemana } from "../tempo";
import { aulasPorDia, diasDoAno, distribuir, encontros } from "./cronograma";

/** Carrega tudo o que a tela e a exportação do SCOPE precisam. Devolve null se a pessoa não pode ver. */
export async function carregarScope(id: string, u: Usuario) {
  const plano = await buscarPlano(id);
  if (!plano || (plano.email !== u.email && !u.gestao)) return null;
  const [unidades, ajustes, calendario, horarios, pessoas] = await Promise.all([
    listarUnidades(id),
    listarAjustes(id),
    listarCalendario(),
    listarHorarios(plano.email),
    listarPessoas(),
  ]);
  const s = acharSerie(plano.serie);
  const segmento = s?.programa ?? "MYP";
  const dias = diasDoAno(plano.ano, calendario, segmento);
  const porDia = aulasPorDia(horarios, plano.turma, plano.componente);
  const lista = encontros(dias, porDia, plano.inicio, plano.fim);
  const cronograma = distribuir(lista, unidades, ajustes);
  const professor = pessoas.find((p) => p.email === plano.email)?.nome ?? plano.email;
  // dias de aula perdidos (feriado, recesso, férias) dentro do período: ajuda a conciliar com o calendário
  const perdidos = dias.filter(
    (d) => d.semAula && d.data >= plano.inicio && d.data <= plano.fim && (porDia.get(diaDaSemana(d.data)) ?? 0) > 0,
  );
  return { plano, unidades, ajustes, dias, cronograma, professor, segmento, porDia, perdidos, podeEditar: plano.email === u.email };
}

/** Habilidades da BNCC candidatas para o plano (série + componentes escolhidos). */
export function bnccDoPlano(serieCodigo: string, componentes: string[]): ItemBNCC[] {
  const s = acharSerie(serieCodigo);
  const filtro = { etapa: s?.bncc.etapa, ano: s?.bncc.ano, grupo: s?.bncc.grupo };
  const comps = componentes.length ? componentes : [undefined];
  return comps.flatMap((c) => buscarBNCC({ ...filtro, componente: c }, 500).itens);
}

export async function periodoLetivoPadrao(ano: number) {
  const c = await lerConfig();
  const ok = (d?: string) => (d && d.startsWith(String(ano)) ? d : undefined);
  return { inicio: ok(c.anoLetivoInicio) ?? `${ano}-02-01`, fim: ok(c.anoLetivoFim) ?? `${ano}-12-10` };
}
