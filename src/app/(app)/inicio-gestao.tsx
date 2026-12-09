import Link from "next/link";
import { BellRing, Check, ClipboardList, FileUp, NotebookPen, Plus, TriangleAlert } from "lucide-react";
import { BotaoAcao } from "@/components/botao-acao";
import { FaixaNotificacoes } from "@/components/notificacoes";
import { Cartao, Selo, TituloCartao, Vazio, classeBotao } from "@/components/ui";
import { listarPendencias, listarPessoas } from "@/lib/data/repositorio";
import { listarPlanos } from "@/lib/data/scope";
import { situacaoPrazo } from "@/lib/pendencias";
import type { Usuario } from "@/lib/sessao";
import { formatarData, formatarDataLonga, momentoLocal } from "@/lib/tempo";
import { alternarConcluida } from "./acoes";
import { chavePublicaVapid } from "@/lib/notificacoes/push";

/** Início da coordenação e da secretaria: o que precisa de atenção agora nas demandas da equipe. */
export async function InicioGestao({ u }: { u: Usuario }) {
  const hoje = momentoLocal();
  const [pendencias, pessoas, planos] = await Promise.all([listarPendencias(), listarPessoas(), listarPlanos()]);
  const nome = new Map(pessoas.map((p) => [p.email, p.nome]));
  const aguardando = pendencias.filter((p) => p.sinalizada && !p.concluida).sort((a, b) => b.sinalizadaEm.localeCompare(a.sinalizadaEm));
  const abertas = pendencias.filter((p) => !p.sinalizada && !p.concluida);
  const atrasadas = abertas.filter((p) => p.prazo && p.prazo < hoje.data).sort((a, b) => (a.prazo ?? "").localeCompare(b.prazo ?? ""));
  const semana = abertas.filter((p) => p.prazo && p.prazo >= hoje.data && p.prazo <= new Date(Date.parse(hoje.data) + 7 * 864e5).toISOString().slice(0, 10));
  const minhas = pendencias.filter((p) => p.criadaPor === u.email && !p.concluida).length;
  const entregues = planos.filter((p) => p.status === "entregue").length;
  const titulo = u.pessoa?.perfil === "secretaria" ? "Painel da secretaria" : u.pessoa?.perfil === "coordenacao" ? "Painel da coordenação" : "Painel";

  return (
    <>
      <div className="mb-5">
        <p className="text-sm text-muted">{formatarDataLonga(hoje.data)}</p>
        <h1 className="text-2xl font-semibold tracking-tight">{titulo}</h1>
      </div>
      <FaixaNotificacoes chavePublica={chavePublicaVapid()} titulo="Receba no celular as entregas para confirmar" />

      <div className="mb-4 flex flex-wrap gap-2">
        <Link href="/coordenacao?nova=1" className={classeBotao("primario")}>
          <Plus className="size-4" aria-hidden /> Nova demanda
        </Link>
        <Link href="/coordenacao/importar" className={classeBotao("secundario")}>
          <FileUp className="size-4" aria-hidden /> Importar de planilha ou documento
        </Link>
      </div>

      <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {[
          { n: aguardando.length, r: "Para confirmar", href: "/coordenacao?status=aguardando", tom: "text-info" },
          { n: atrasadas.length, r: "Atrasadas", href: "/coordenacao?status=atrasadas", tom: "text-danger" },
          { n: semana.length, r: "Vencem em 7 dias", href: "/coordenacao", tom: "" },
          { n: minhas, r: "Lançadas por você", href: "/coordenacao", tom: "" },
        ].map((c) => (
          <Link key={c.r} href={c.href} className="rounded-2xl border border-line bg-surface px-4 py-3 hover:border-accent">
            <p className={`text-2xl font-semibold tabular-nums ${c.tom}`}>{c.n}</p>
            <p className="text-xs text-muted">{c.r}</p>
          </Link>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Cartao>
          <TituloCartao icone={<Check className="size-4" aria-hidden />} acao={<Link href="/coordenacao?status=aguardando" className="text-sm text-muted hover:text-text">Ver todas</Link>}>
            Entregas para confirmar
          </TituloCartao>
          {aguardando.length === 0 ? (
            <Vazio titulo="Nada para confirmar" texto="Quando um professor marcar &quot;Já entreguei&quot;, aparece aqui e você recebe um aviso." />
          ) : (
            <ul className="divide-y divide-line">
              {aguardando.slice(0, 6).map((p) => (
                <li key={p.id} className="flex items-center gap-3 py-2.5">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{p.titulo}</p>
                    <p className="truncate text-xs text-muted">
                      {nome.get(p.email) ?? p.email}
                      {p.sinalizadaEm && ` · entregue em ${p.sinalizadaEm.slice(0, 5)}`}
                    </p>
                  </div>
                  <BotaoAcao acao={alternarConcluida.bind(null, p.id, true)} className={classeBotao("primario", "px-2.5")}>
                    <Check className="size-4" aria-hidden /> Confirmar
                  </BotaoAcao>
                </li>
              ))}
            </ul>
          )}
        </Cartao>

        <Cartao>
          <TituloCartao icone={<TriangleAlert className="size-4" aria-hidden />} acao={<Link href="/coordenacao?status=atrasadas" className="text-sm text-muted hover:text-text">Ver todas</Link>}>
            Atrasadas
          </TituloCartao>
          {atrasadas.length === 0 ? (
            <Vazio titulo="Nenhuma demanda atrasada" />
          ) : (
            <ul className="divide-y divide-line">
              {atrasadas.slice(0, 6).map((p) => {
                const s = situacaoPrazo(p.prazo, hoje.data);
                return (
                  <li key={p.id} className="flex items-center gap-3 py-2.5">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{p.titulo}</p>
                      <p className="truncate text-xs text-muted">
                        {nome.get(p.email) ?? p.email} · prazo {formatarData(p.prazo)}
                      </p>
                    </div>
                    <Selo tom={s.tom}>{s.rotulo}</Selo>
                  </li>
                );
              })}
            </ul>
          )}
        </Cartao>

        <Cartao>
          <TituloCartao icone={<NotebookPen className="size-4" aria-hidden />} acao={<Link href="/scope" className="text-sm text-muted hover:text-text">Abrir</Link>}>
            SCOPE
          </TituloCartao>
          <p>
            <span className="text-2xl font-semibold tabular-nums">{entregues}</span>
            <span className="text-muted"> de {planos.length} planejamentos entregues</span>
          </p>
        </Cartao>

        <Cartao>
          <TituloCartao icone={<BellRing className="size-4" aria-hidden />}>Como a demanda chega ao professor</TituloCartao>
          <ol className="list-decimal space-y-1 pl-5 text-sm">
            <li>Você lança aqui no app (ou importa, ou escreve direto na planilha).</li>
            <li>A demanda aparece na hora em &quot;Minhas pendências&quot; do professor.</li>
            <li>O celular dele recebe o aviso dentro do horário permitido, e o lembrete se repete até o prazo.</li>
            <li>Ele marca &quot;Já entreguei&quot; e você recebe o aviso para confirmar.</li>
            <li>Você confirma e ele recebe &quot;Entrega confirmada&quot;.</li>
          </ol>
          <Link href="/avisos" className="mt-3 inline-flex items-center gap-1 text-sm text-accent-strong underline">
            <ClipboardList className="size-4" aria-hidden /> Horários dos avisos
          </Link>
        </Cartao>
      </div>
    </>
  );
}
