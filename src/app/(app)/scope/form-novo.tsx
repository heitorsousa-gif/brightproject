"use client";

import { useActionState, useState } from "react";
import { Layers, Plus } from "lucide-react";
import { campo, classeBotao, cx, Selo } from "@/components/ui";
import { criarScopes, type EstadoScope } from "./acoes";

export interface GrupoAula {
  componente: string;
  serie: string;
  turmas: string[];
  existe: boolean; // já tem SCOPE desta disciplina e série no ano
}

/**
 * Lista todas as disciplinas e séries da grade do professor (ex.: Cidadania Digital G6 a G9)
 * para criar os SCOPEs de uma vez. Cada linha tem a turma de referência e os eixos daquela série.
 */
export function FormNovosScopes({ grupos, anoPadrao }: { grupos: GrupoAula[]; anoPadrao: number }) {
  const [aberto, setAberto] = useState(false);
  const [estado, enviar, enviando] = useActionState<EstadoScope, FormData>(criarScopes, {});
  const [marcados, setMarcados] = useState<Set<number>>(() => new Set(grupos.map((g, i) => (g.existe ? -1 : i)).filter((i) => i >= 0)));
  const faltando = grupos.filter((g) => !g.existe).length;
  // depois de criar, a série passa a "Já tem SCOPE" e sai da contagem
  const selecionados = [...marcados].filter((i) => grupos[i] && !grupos[i].existe).length;

  if (!aberto && faltando === 0 && grupos.length > 0)
    return (
      <p className="text-sm text-muted">
        {estado.ok ? <span className="text-success">{estado.ok} </span> : null}Todas as séries da sua grade já têm SCOPE de {anoPadrao}.
      </p>
    );

  if (!aberto)
    return (
      <div className="flex flex-wrap items-center gap-3">
        <button onClick={() => setAberto(true)} className={classeBotao("primario")}>
          {faltando > 1 ? <Layers className="size-4" aria-hidden /> : <Plus className="size-4" aria-hidden />}
          {faltando > 1 ? `Criar SCOPEs de todas as minhas séries (${faltando})` : "Novo SCOPE"}
        </button>
        {estado.ok && <span className="text-sm text-success">{estado.ok}</span>}
      </div>
    );

  const alternar = (i: number) =>
    setMarcados((m) => {
      const n = new Set(m);
      if (n.has(i)) n.delete(i);
      else n.add(i);
      return n;
    });

  return (
    <form action={enviar} className="w-full rounded-2xl border border-line bg-surface p-4 sm:p-5">
      <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
        <p className="max-w-xl text-sm text-muted">
          Estas são as disciplinas e séries da sua grade. Marque as que quer criar. Os eixos podem ficar para depois, em
          &quot;Cabeçalho e período&quot;.
        </p>
        <label className="block w-28">
          <span className="mb-1 block text-sm font-medium">Ano</span>
          <input id="novo-ano" name="ano" type="number" min={2025} max={2035} defaultValue={anoPadrao} className={campo} />
        </label>
      </div>
      <div className="mb-2 flex gap-3 text-sm">
        <button type="button" onClick={() => setMarcados(new Set(grupos.map((g, i) => (g.existe ? -1 : i)).filter((i) => i >= 0)))} className="text-muted underline hover:text-text">
          Marcar todas
        </button>
        <button type="button" onClick={() => setMarcados(new Set())} className="text-muted underline hover:text-text">
          Desmarcar
        </button>
      </div>

      {grupos.length === 0 ? (
        <p className="text-sm text-warning">Não encontrei aulas na sua grade. Peça para a coordenação preencher a aba Horarios.</p>
      ) : (
        <ul className="space-y-2">
          {grupos.map((g, i) => {
            const on = marcados.has(i) && !g.existe;
            return (
              <li key={`${g.componente}-${g.serie}`} className={cx("rounded-xl border p-3", on ? "border-accent bg-accent-soft/40" : "border-line")}>
                <div className="flex flex-wrap items-center gap-3">
                  <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3">
                    <input
                      type="checkbox"
                      name={`sel_${i}`}
                      checked={on}
                      disabled={g.existe}
                      onChange={() => alternar(i)}
                      className="size-4 accent-[var(--accent)]"
                    />
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-surface-2 text-sm font-semibold">{g.serie}</span>
                    <span className="min-w-0">
                      <span className="block font-medium">{g.componente}</span>
                      <span className="block text-xs text-muted">Turmas: {g.turmas.join(", ")}</span>
                    </span>
                  </label>
                  {g.existe ? (
                    <Selo tom="sucesso">Já tem SCOPE</Selo>
                  ) : (
                    <>
                      <input type="hidden" name={`componente_${i}`} value={g.componente} />
                      {g.turmas.length > 1 ? (
                        <label className="flex items-center gap-2 text-sm">
                          <span className="text-muted">Datas da turma</span>
                          <select name={`turma_${i}`} defaultValue={g.turmas[0]} className={cx(campo, "w-auto py-1")}>
                            {g.turmas.map((t) => (
                              <option key={t}>{t}</option>
                            ))}
                          </select>
                        </label>
                      ) : (
                        <input type="hidden" name={`turma_${i}`} value={g.turmas[0]} />
                      )}
                    </>
                  )}
                </div>
                {!g.existe && on && (
                  <details className="mt-2">
                    <summary className="cursor-pointer text-sm text-muted">Eixos temáticos do {g.serie} (opcional)</summary>
                    <div className="mt-2 grid gap-2 sm:grid-cols-2">
                      {[1, 2, 3, 4].map((n) => (
                        <input key={n} name={`eixo_${i}_${n}`} aria-label={`Eixo ${n} do ${g.serie}`} placeholder={`Eixo temático ${n}`} className={campo} />
                      ))}
                    </div>
                  </details>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {estado.erro && <p className="mt-3 text-sm text-danger">{estado.erro}</p>}
      {estado.ok && <p className="mt-3 text-sm text-success">{estado.ok}</p>}
      <div className="mt-4 flex flex-wrap gap-2">
        <button disabled={enviando || selecionados === 0} className={classeBotao("primario")}>
          {enviando ? "Criando..." : selecionados === 1 ? "Criar 1 SCOPE" : `Criar ${selecionados} SCOPEs`}
        </button>
        <button type="button" onClick={() => setAberto(false)} className={classeBotao("fantasma")}>
          Cancelar
        </button>
      </div>
      <p className="mt-2 text-xs text-muted">
        Cada série vira um SCOPE, como no modelo do colégio. As datas seguem a turma escolhida; as outras turmas da mesma série usam o
        mesmo planejamento.
      </p>
    </form>
  );
}
