import type { Metadata } from "next";
import { CalendarCheck, ExternalLink, Laptop, Search, Undo2 } from "lucide-react";
import { Cabecalho, Cartao } from "@/components/ui";
import { URL_CHROMEBOOKS } from "@/lib/config";
import { usuarioAtual } from "@/lib/sessao";

export const metadata: Metadata = { title: "Chromebooks" };

const PASSOS = [
  { icone: Search, titulo: "Consulte a disponibilidade", texto: "Veja quantos Chromebooks estão livres no dia e horário da sua aula." },
  { icone: CalendarCheck, titulo: "Reserve com antecedência", texto: "Planeje junto com a sua semana: as aulas aparecem em Minha semana." },
  { icone: Undo2, titulo: "Cancele se não for usar", texto: "Assim outro professor pode aproveitar os equipamentos." },
];

export default async function Chromebooks() {
  await usuarioAtual();
  return (
    <>
      <Cabecalho titulo="Reserva de Chromebooks" subtitulo="As reservas são feitas no sistema do TI, com a mesma conta institucional." />
      <Cartao className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
        <div className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-accent-soft">
          <Laptop className="size-7 text-accent-strong" aria-hidden />
        </div>
        <div className="min-w-0 flex-1">
          <p className="font-semibold">Bright Bee Chromebooks</p>
          <p className="text-sm text-muted">{URL_CHROMEBOOKS.replace("https://", "").replace(/\/$/, "")}</p>
        </div>
        <a
          href={URL_CHROMEBOOKS}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-2 rounded-xl bg-accent px-4 py-2.5 text-sm font-medium text-on-accent hover:brightness-95"
        >
          Abrir reservas <ExternalLink className="size-4" aria-hidden />
        </a>
      </Cartao>
      <ul className="mt-4 grid gap-3 sm:grid-cols-3">
        {PASSOS.map((p) => (
          <li key={p.titulo} className="rounded-2xl border border-line bg-surface p-4">
            <p.icone className="mb-2 size-5 text-muted" aria-hidden />
            <p className="font-medium">{p.titulo}</p>
            <p className="mt-1 text-sm text-muted">{p.texto}</p>
          </li>
        ))}
      </ul>
      <p className="mt-6 text-xs text-muted">
        Próximo passo: mostrar aqui as suas reservas e a disponibilidade do dia, lendo direto do sistema de Chromebooks.
      </p>
    </>
  );
}
