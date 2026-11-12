"use client";

import { useState, useTransition } from "react";
import { Pencil, RotateCcw } from "lucide-react";
import { campo, classeBotao, cx } from "@/components/ui";
import { desfazerDiaScope, salvarDiaScope } from "../acoes";

export interface DadosLinha {
  data: string;
  diaSemana: string;
  aulas: number;
  unidade: string;
  numeroUnidade: number;
  numero: number;
  total: number;
  conteudo: string;
  avaliacao: string;
  recursos: string;
  bncc: string[];
  ajustado: boolean;
  evento: string;
}

export function LinhaDia({ planoId, l, podeEditar }: { planoId: string; l: DadosLinha; podeEditar: boolean }) {
  const [editando, setEditando] = useState(false);
  const [pendente, iniciar] = useTransition();
  const [f, setF] = useState({ conteudo: l.conteudo, avaliacao: l.avaliacao, recursos: l.recursos, bncc: l.bncc.join(", ") });
  const dia = `${l.data.slice(8)}/${l.data.slice(5, 7)}`;

  return (
    <li className={cx("rounded-xl border bg-surface px-3 py-2.5", l.ajustado ? "border-info/40" : "border-line")}>
      <div className="flex gap-3">
        <div className="w-14 shrink-0">
          <p className="font-semibold tabular-nums">{dia}</p>
          <p className="text-xs text-muted">
            {l.diaSemana} · {l.aulas} {l.aulas === 1 ? "aula" : "aulas"}
          </p>
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xs text-muted">
            {l.unidade ? `U${l.numeroUnidade} ${l.unidade} · ${l.numero}/${l.total}` : "Sem unidade (aula sobrando)"}
            {l.evento && <span className="ml-1.5 rounded bg-violet-soft px-1.5 py-0.5 text-violet">{l.evento}</span>}
            {l.ajustado && <span className="ml-1.5 text-info">ajustado à mão</span>}
          </p>
          {!editando ? (
            <>
              <p className={cx("text-sm", !l.conteudo && "text-muted italic")}>{l.conteudo || "Conteúdo a definir"}</p>
              {l.avaliacao && <p className="mt-0.5 text-sm font-medium text-accent-strong">{l.avaliacao}</p>}
              {l.bncc.length > 0 && <p className="mt-0.5 font-mono text-xs text-muted">{l.bncc.join(" · ")}</p>}
            </>
          ) : (
            <div className="mt-1 grid gap-2">
              <textarea id={`d-${l.data}-c`} rows={2} value={f.conteudo} onChange={(e) => setF({ ...f, conteudo: e.target.value })} className={campo} placeholder="Conteúdo" />
              <div className="grid gap-2 sm:grid-cols-3">
                <input id={`d-${l.data}-a`} value={f.avaliacao} onChange={(e) => setF({ ...f, avaliacao: e.target.value })} className={campo} placeholder="Avaliação (formative/summative)" />
                <input id={`d-${l.data}-r`} value={f.recursos} onChange={(e) => setF({ ...f, recursos: e.target.value })} className={campo} placeholder="Recursos" />
                <input id={`d-${l.data}-b`} value={f.bncc} onChange={(e) => setF({ ...f, bncc: e.target.value })} className={campo} placeholder="BNCC (códigos)" />
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  disabled={pendente}
                  onClick={() => iniciar(async () => (await salvarDiaScope(planoId, l.data, f), setEditando(false)))}
                  className={classeBotao("primario")}
                >
                  {pendente ? "Salvando..." : "Salvar dia"}
                </button>
                <button onClick={() => setEditando(false)} className={classeBotao("fantasma")}>
                  Cancelar
                </button>
              </div>
            </div>
          )}
        </div>
        {podeEditar && !editando && (
          <div className="flex shrink-0 flex-col gap-1">
            <button onClick={() => setEditando(true)} className={classeBotao("fantasma", "px-2")} title="Editar este dia">
              <Pencil className="size-4" aria-hidden />
              <span className="sr-only">Editar este dia</span>
            </button>
            {l.ajustado && (
              <button disabled={pendente} onClick={() => iniciar(() => desfazerDiaScope(planoId, l.data))} className={classeBotao("fantasma", "px-2")} title="Voltar ao automático">
                <RotateCcw className="size-4" aria-hidden />
                <span className="sr-only">Voltar ao automático</span>
              </button>
            )}
          </div>
        )}
      </div>
    </li>
  );
}
