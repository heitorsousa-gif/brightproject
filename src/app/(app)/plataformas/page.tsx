import type { Metadata } from "next";
import { ExternalLink, LayoutGrid } from "lucide-react";
import { ListaPlataformas } from "@/components/plataformas";
import { Cabecalho, Vazio, classeBotao } from "@/components/ui";
import { listarPlataformas } from "@/lib/data/repositorio";
import { usuarioAtual } from "@/lib/sessao";

export const metadata: Metadata = { title: "Plataformas" };

export default async function Plataformas() {
  const u = await usuarioAtual();
  const plataformas = await listarPlataformas(u.pessoa);
  const planilha = process.env.GOOGLE_SHEETS_ID;

  return (
    <>
      <Cabecalho
        titulo="Plataformas"
        subtitulo="Todas as ferramentas que o colégio usa, num lugar só. A lista é mantida pela secretaria na aba Plataformas da planilha."
        acao={
          u.gestao &&
          planilha && (
            <a
              href={`https://docs.google.com/spreadsheets/d/${planilha}/edit`}
              target="_blank"
              rel="noreferrer"
              className={classeBotao("secundario")}
            >
              Editar lista <ExternalLink className="size-4" aria-hidden />
            </a>
          )
        }
      />
      {plataformas.length === 0 ? (
        <Vazio
          icone={<LayoutGrid className="size-8" aria-hidden />}
          titulo="Nenhuma plataforma cadastrada"
          texto="A secretaria pode adicionar nome, link e categoria na aba Plataformas da planilha."
        />
      ) : (
        <ListaPlataformas plataformas={plataformas} />
      )}
    </>
  );
}
