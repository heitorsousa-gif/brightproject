"use client";

import { useActionState, useState } from "react";
import { Plus } from "lucide-react";
import { campo, classeBotao } from "@/components/ui";
import { criarScope, type EstadoScope } from "./acoes";

export function FormNovoScope({ aulas, anoPadrao }: { aulas: { componente: string; turma: string }[]; anoPadrao: number }) {
  const [aberto, setAberto] = useState(false);
  const [estado, enviar, enviando] = useActionState<EstadoScope, FormData>(criarScope, {});
  if (!aberto)
    return (
      <button onClick={() => setAberto(true)} className={classeBotao("primario")}>
        <Plus className="size-4" aria-hidden /> Novo SCOPE
      </button>
    );
  return (
    <form action={enviar} className="w-full rounded-2xl border border-line bg-surface p-4 sm:p-5">
      <p className="mb-3 text-sm text-muted">
        Escolha a aula e escreva os eixos temáticos. O app cria uma unidade por eixo e já distribui pelas datas reais da turma.
      </p>
      <div className="grid gap-3 sm:grid-cols-[1fr_120px]">
        <label className="block">
          <span className="mb-1 block text-sm font-medium">Disciplina e turma</span>
          <select id="novo-aula" name="aula" required className={campo} defaultValue="">
            <option value="" disabled>
              Escolha da sua grade
            </option>
            {aulas.map((a) => (
              <option key={`${a.componente}|${a.turma}`} value={`${a.componente}|${a.turma}`}>
                {a.componente} · {a.turma}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-medium">Ano</span>
          <input id="novo-ano" name="ano" type="number" min={2025} max={2035} defaultValue={anoPadrao} className={campo} />
        </label>
      </div>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        {[1, 2, 3, 4].map((n) => (
          <label key={n} className="block">
            <span className="mb-1 block text-sm font-medium">Eixo temático {n}</span>
            <input id={`novo-eixo${n}`} name={`eixo${n}`} className={campo} placeholder={n === 1 ? "Ex.: Mídia, Tecnologia & Identidade Digital" : "Opcional"} />
          </label>
        ))}
      </div>
      {aulas.length === 0 && (
        <p className="mt-3 text-sm text-warning">Não encontrei aulas na sua grade. Peça para a coordenação preencher a aba Horarios.</p>
      )}
      {estado.erro && <p className="mt-3 text-sm text-danger">{estado.erro}</p>}
      <div className="mt-4 flex gap-2">
        <button disabled={enviando} className={classeBotao("primario")}>
          {enviando ? "Criando..." : "Criar SCOPE"}
        </button>
        <button type="button" onClick={() => setAberto(false)} className={classeBotao("fantasma")}>
          Cancelar
        </button>
      </div>
    </form>
  );
}
