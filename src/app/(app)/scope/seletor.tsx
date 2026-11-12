"use client";

import Link from "next/link";
import { useState } from "react";
import { campo, classeBotao, cx } from "@/components/ui";
import { criarScope } from "./acoes";

export interface OpcaoScope {
  valor: string; // "disciplina|série"
  rotulo: string; // "G6 - M1 - M2 - M3"
  planoId: string | null; // já existe?
}

/** Uma caixinha só: se a série já tem SCOPE, o botão abre; se não, cria. */
export function SeletorScope({ opcoes, ano }: { opcoes: OpcaoScope[]; ano: number }) {
  const [valor, setValor] = useState("");
  const escolhida = opcoes.find((o) => o.valor === valor);
  return (
    <form action={criarScope} className="mb-8 flex max-w-xl flex-wrap items-end gap-2">
      <input type="hidden" name="ano" value={ano} />
      <label className="block min-w-0 flex-1">
        <span className="mb-1 block text-sm font-medium">Turma</span>
        <select id="scope-aula" name="aula" required value={valor} onChange={(e) => setValor(e.target.value)} className={cx(campo, "min-w-56")}>
          <option value="" disabled>
            Escolha da sua grade
          </option>
          {opcoes.map((o) => (
            <option key={o.valor} value={o.valor}>
              {o.rotulo}
            </option>
          ))}
        </select>
      </label>
      {escolhida?.planoId ? (
        <Link href={`/scope/${escolhida.planoId}`} className={classeBotao("primario")}>
          Abrir SCOPE
        </Link>
      ) : (
        <button disabled={!escolhida} className={classeBotao("primario")}>
          Criar SCOPE
        </button>
      )}
      {opcoes.length === 0 && <p className="w-full text-sm text-warning">Não encontrei aulas na sua grade. Peça para a coordenação preencher a aba Horarios.</p>}
    </form>
  );
}
