"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { lerArquivoDemandas } from "@/lib/demandas/arquivos";
import { interpretarDemandas, lerTextoColado, type DemandaLida } from "@/lib/demandas/importar";
import { criarPendencias, listarPendencias, listarPessoas } from "@/lib/data/repositorio";
import { executarRodada } from "@/lib/notificacoes/executar";
import { exigirGestao } from "@/lib/sessao";
import { lerData, momentoLocal } from "@/lib/tempo";

export interface ResultadoAnalise {
  linhas?: DemandaLida[];
  nomes?: Record<string, string>;
  erro?: string;
}

/** Lê o que a secretaria colou ou enviou e devolve a prévia, sem gravar nada. */
export async function analisarImportacao(_: ResultadoAnalise, form: FormData): Promise<ResultadoAnalise> {
  await exigirGestao();
  try {
    const arquivo = form.get("arquivo");
    const texto = String(form.get("texto") ?? "");
    let linhas: string[][] = [];
    if (arquivo instanceof File && arquivo.size > 0) linhas = await lerArquivoDemandas(arquivo);
    else if (texto.trim()) linhas = lerTextoColado(texto);
    else return { erro: "Cole as demandas ou escolha um arquivo." };

    const [pessoas, pendencias] = await Promise.all([listarPessoas(), listarPendencias()]);
    const lidas = interpretarDemandas(linhas, {
      pessoas,
      paraPadrao: String(form.get("paraPadrao") ?? "").trim(),
      prazoPadrao: lerData(String(form.get("prazoPadrao") ?? "")),
      hoje: momentoLocal().data,
      abertas: pendencias.filter((p) => !p.concluida).map((p) => ({ email: p.email, titulo: p.titulo })),
    });
    if (!lidas.length) return { erro: "Não encontrei nenhuma demanda no que foi enviado." };
    return { linhas: lidas.slice(0, 300), nomes: Object.fromEntries(pessoas.map((p) => [p.email, p.nome])) };
  } catch (e) {
    return { erro: (e as Error).message || "Não consegui ler o arquivo." };
  }
}

/** Grava as demandas conferidas. Cada pessoa recebe a sua linha, e o aviso sai na próxima janela permitida. */
export async function confirmarImportacao(linhas: { emails: string[]; titulo: string; descricao: string; prazo: string | null }[]) {
  const u = await exigirGestao();
  const validos = new Set((await listarPessoas()).map((p) => p.email));
  let total = 0;
  for (const l of linhas.slice(0, 300)) {
    const emails = l.emails.filter((e) => validos.has(e));
    if (!emails.length || !l.titulo.trim()) continue;
    await criarPendencias({ emails, titulo: l.titulo.trim().slice(0, 200), descricao: l.descricao.trim().slice(0, 1000), prazo: l.prazo, criadaPor: u.email });
    total += emails.length;
  }
  revalidatePath("/", "layout");
  after(() => executarRodada().catch((e) => console.error("[avisos]", e)));
  return total;
}
