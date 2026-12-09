import type { Metadata } from "next";
import { Check, CheckCheck, Inbox, Undo2 } from "lucide-react";
import { BotaoAcao } from "@/components/botao-acao";
import { Abas, Cabecalho, Selo, Vazio, classeBotao } from "@/components/ui";
import { listarPendencias } from "@/lib/data/repositorio";
import { ordenarPorPrazo, situacaoPrazo, statusPendencia } from "@/lib/pendencias";
import { usuarioAtual } from "@/lib/sessao";
import { formatarData, momentoLocal } from "@/lib/tempo";
import { alternarEntregue } from "../acoes";

export const metadata: Metadata = { title: "Minhas pendências" };

const ABAS = [
  { id: "aberta", rotulo: "Abertas" },
  { id: "entregue", rotulo: "Aguardando confirmação" },
  { id: "concluida", rotulo: "Concluídas" },
] as const;

export default async function Pendencias({ searchParams }: { searchParams: Promise<{ aba?: string }> }) {
  const u = await usuarioAtual();
  const { aba: abaParam } = await searchParams;
  const aba = ABAS.find((a) => a.id === abaParam)?.id ?? "aberta";
  const hoje = momentoLocal().data;
  const todas = (await listarPendencias(u.email)).sort(ordenarPorPrazo);
  const contagem = Object.fromEntries(ABAS.map((a) => [a.id, todas.filter((p) => statusPendencia(p) === a.id).length]));
  const lista = todas.filter((p) => statusPendencia(p) === aba);
  if (aba === "concluida") lista.reverse();

  return (
    <>
      <Cabecalho
        titulo="Minhas pendências"
        subtitulo="O que a coordenação e a secretaria precisam de você. Marque quando entregar, e a coordenação confirma."
      />
      <Abas
        ativo={aba}
        itens={ABAS.map((a) => ({
          id: a.id,
          href: a.id === "aberta" ? "/pendencias" : `/pendencias?aba=${a.id}`,
          rotulo: (
            <>
              {a.rotulo} <span className="ml-1 tabular-nums opacity-70">{contagem[a.id]}</span>
            </>
          ),
        }))}
      />

      {lista.length === 0 ? (
        <Vazio
          icone={<Inbox className="size-8" aria-hidden />}
          titulo={aba === "aberta" ? "Tudo em dia!" : "Nada por aqui"}
          texto={aba === "aberta" ? "Você não tem pendências abertas." : undefined}
        />
      ) : (
        <ul className="space-y-2">
          {lista.map((p) => {
            const s = situacaoPrazo(p.prazo, hoje);
            return (
              <li key={p.id} className="rounded-2xl border border-line bg-surface p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">{p.titulo}</p>
                    {p.descricao && <p className="mt-0.5 text-sm text-muted">{p.descricao}</p>}
                  </div>
                  {aba === "aberta" && <Selo tom={s.tom}>{s.rotulo}</Selo>}
                  {aba === "entregue" && <Selo tom="info">Entregue, aguardando</Selo>}
                  {aba === "concluida" && (
                    <Selo tom="sucesso">
                      <CheckCheck className="size-3.5" aria-hidden /> Concluída
                    </Selo>
                  )}
                </div>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs text-muted">
                    {p.prazo && <>Prazo {formatarData(p.prazo, true)} · </>}
                    Lançada por {p.criadaPor.split("@")[0] || "secretaria"}
                    {p.concluidaEm && <> · Concluída em {p.concluidaEm.slice(0, 10)}</>}
                  </p>
                  {aba === "aberta" && (
                    <BotaoAcao acao={alternarEntregue.bind(null, p.id, true)} className={classeBotao("primario")}>
                      <Check className="size-4" aria-hidden /> Já entreguei
                    </BotaoAcao>
                  )}
                  {aba === "entregue" && (
                    <BotaoAcao acao={alternarEntregue.bind(null, p.id, false)} className={classeBotao("fantasma")}>
                      <Undo2 className="size-4" aria-hidden /> Desfazer
                    </BotaoAcao>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
