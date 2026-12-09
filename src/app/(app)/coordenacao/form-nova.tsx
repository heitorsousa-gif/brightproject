"use client";

import { useActionState, useState } from "react";
import { Plus } from "lucide-react";
import { novaPendencia, type EstadoForm } from "../acoes";
import { campo, classeBotao, cx } from "@/components/ui";

interface Props {
  pessoas: { email: string; nome: string; perfil: string; segmento: string }[];
  segmentos: string[];
  grupos: string[];
}

export function FormNovaPendencia({ pessoas, segmentos, grupos, abertoInicial = false }: Props & { abertoInicial?: boolean }) {
  const [estado, enviar, enviando] = useActionState<EstadoForm, FormData>(novaPendencia, {});
  const [aberto, setAberto] = useState(abertoInicial);
  const [chave, setChave] = useState(0);

  if (!aberto) {
    return (
      <button onClick={() => setAberto(true)} className={classeBotao("primario")}>
        <Plus className="size-4" aria-hidden /> Nova demanda
      </button>
    );
  }

  const chip = "inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-line px-3 py-1 text-sm has-[:checked]:border-accent has-[:checked]:bg-accent-soft";

  return (
    <form
      key={chave}
      action={async (fd) => {
        await enviar(fd);
      }}
      className="w-full rounded-2xl border border-line bg-surface p-4 sm:p-5"
    >
      <div className="grid gap-3 sm:grid-cols-[1fr_180px]">
        <label className="block">
          <span className="mb-1 block text-sm font-medium">Título</span>
          <input name="titulo" required className={campo} placeholder="Ex.: Entregar planejamento do 1º trimestre" />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-medium">Prazo</span>
          <input name="prazo" type="date" className={campo} />
        </label>
      </div>
      <label className="mt-3 block">
        <span className="mb-1 block text-sm font-medium">Descrição (opcional)</span>
        <textarea name="descricao" rows={2} className={campo} placeholder="Onde entregar, formato, observações..." />
      </label>

      <fieldset className="mt-4">
        <legend className="mb-2 text-sm font-medium">Para quem</legend>
        <div className="flex flex-wrap gap-2">
          <label className={chip}>
            <input type="checkbox" name="grupos" value="__professores" className="accent-[var(--accent)]" /> Todos os professores
          </label>
          {segmentos.map((s) => (
            <label key={s} className={chip}>
              <input type="checkbox" name="grupos" value={`seg:${s}`} className="accent-[var(--accent)]" /> Professores {s}
            </label>
          ))}
          {grupos.map((g) => (
            <label key={g} className={chip}>
              <input type="checkbox" name="grupos" value={`grupo:${g}`} className="accent-[var(--accent)]" /> {g}
            </label>
          ))}
        </div>
        <details className="mt-3">
          <summary className="cursor-pointer text-sm text-muted">Escolher pessoas específicas</summary>
          <div className="mt-2 grid max-h-56 gap-1 overflow-y-auto sm:grid-cols-2">
            {pessoas.map((p) => (
              <label key={p.email} className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-surface-2">
                <input type="checkbox" name="pessoas" value={p.email} className="accent-[var(--accent)]" />
                <span className="truncate">{p.nome}</span>
                <span className="ml-auto text-xs text-muted">{p.segmento}</span>
              </label>
            ))}
          </div>
        </details>
      </fieldset>

      {estado.erro && <p className="mt-3 text-sm text-danger">{estado.erro}</p>}
      {estado.ok && <p className="mt-3 text-sm text-success">{estado.ok}</p>}

      <div className="mt-4 flex flex-wrap gap-2">
        <button disabled={enviando} className={classeBotao("primario")}>
          {enviando ? "Salvando..." : "Criar demanda"}
        </button>
        {estado.ok && (
          <button type="button" onClick={() => setChave((k) => k + 1)} className={classeBotao("secundario")}>
            Criar outra
          </button>
        )}
        <button type="button" onClick={() => setAberto(false)} className={cx(classeBotao("fantasma"))}>
          Fechar
        </button>
      </div>
    </form>
  );
}
