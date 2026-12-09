import type { Metadata } from "next";
import Link from "next/link";
import { Cabecalho } from "@/components/ui";
import { listarPessoas } from "@/lib/data/repositorio";
import { exigirGestao } from "@/lib/sessao";
import { FormImportar } from "./form-importar";

export const metadata: Metadata = { title: "Importar demandas" };

export default async function ImportarDemandas() {
  await exigirGestao();
  const pessoas = await listarPessoas();
  const segmentos = [...new Set(pessoas.filter((p) => p.perfil === "professor").map((p) => p.segmento).filter(Boolean))].sort();
  const grupos = [
    "Todos os professores",
    ...segmentos.map((s) => `Professores ${s}`),
    ...[...new Set(pessoas.flatMap((p) => p.grupos))].filter((g) => !segmentos.includes(g)).sort(),
    ...pessoas.map((p) => p.nome),
  ];
  return (
    <>
      <p className="mb-2 text-sm">
        <Link href="/coordenacao" className="text-muted hover:text-text">
          ← Demandas
        </Link>
      </p>
      <Cabecalho
        titulo="Importar demandas"
        subtitulo="Traga várias demandas de uma vez, de uma planilha ou de um documento. Nada é gravado antes de você conferir."
      />
      <FormImportar grupos={grupos} />
    </>
  );
}
