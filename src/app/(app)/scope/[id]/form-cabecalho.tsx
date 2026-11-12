"use client";

import { useActionState } from "react";
import { campo, classeBotao } from "@/components/ui";
import { salvarCabecalhoScope, type EstadoScope } from "../acoes";

export function FormCabecalho({
  planoId,
  eixos,
  inicio,
  fim,
  grupo,
  grupos,
  componentes,
  componentesBNCC,
}: {
  planoId: string;
  eixos: string[];
  inicio: string;
  fim: string;
  grupo: string;
  grupos: string[];
  componentes: string[];
  componentesBNCC: string[];
}) {
  const [estado, enviar, enviando] = useActionState<EstadoScope, FormData>(salvarCabecalhoScope.bind(null, planoId), {});
  return (
    <form action={enviar} className="rounded-2xl border border-line bg-surface p-4 sm:p-5">
      <div className="grid gap-2 sm:grid-cols-2">
        {[0, 1, 2, 3].map((i) => (
          <label key={i} className="block">
            <span className="mb-1 block text-sm font-medium">Eixo temático {i + 1}</span>
            <input id={`cab-eixo${i + 1}`} name={`eixo${i + 1}`} defaultValue={eixos[i] ?? ""} className={campo} />
          </label>
        ))}
      </div>
      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        <label className="block">
          <span className="mb-1 block text-sm font-medium">Primeira aula</span>
          <input id="cab-inicio" name="inicio" type="date" defaultValue={inicio} className={campo} />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-medium">Última aula</span>
          <input id="cab-fim" name="fim" type="date" defaultValue={fim} className={campo} />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-medium">Grupo do MYP</span>
          <select id="cab-grupo" name="grupo" defaultValue={grupo} className={campo}>
            {grupos.map((g) => (
              <option key={g}>{g}</option>
            ))}
          </select>
        </label>
      </div>
      <fieldset className="mt-3">
        <legend className="mb-1 text-sm font-medium">Componentes da BNCC usados nas sugestões</legend>
        <div className="flex flex-wrap gap-2">
          {componentes.map((c) => (
            <label key={c} className="chip-sel inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-line px-3 py-1 text-sm has-[:checked]:border-accent has-[:checked]:bg-accent-soft">
              <input type="checkbox" name="bncc" value={c} defaultChecked={componentesBNCC.includes(c)} className="accent-[var(--accent)]" /> {c}
            </label>
          ))}
        </div>
      </fieldset>
      {estado.erro && <p className="mt-3 text-sm text-danger">{estado.erro}</p>}
      <button disabled={enviando} className={classeBotao("primario", "mt-4")}>
        {enviando ? "Salvando..." : "Salvar cabeçalho"}
      </button>
    </form>
  );
}
