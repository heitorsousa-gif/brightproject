"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { executarRodada } from "@/lib/notificacoes/executar";
import { criarPendencias, listarPessoas, marcarConcluida, marcarSinalizada } from "@/lib/data/repositorio";
import { lerData } from "@/lib/tempo";
import { exigirGestao, usuarioAtual } from "@/lib/sessao";

/** Depois de responder a tela, processa os avisos na hora (sem esperar a rodada de 5 minutos). */
const avisarAgora = () => after(() => executarRodada().catch((e) => console.error("[avisos]", e)));

/** Professor marca (ou desmarca) "já entreguei". Só mexe nas próprias pendências. */
export async function alternarEntregue(id: string, valor: boolean) {
  const u = await usuarioAtual();
  await marcarSinalizada(id, u.email, valor);
  revalidatePath("/", "layout");
  if (valor) avisarAgora();
}

/** Coordenação/secretaria confirma a conclusão. */
export async function alternarConcluida(id: string, valor: boolean) {
  await exigirGestao();
  await marcarConcluida(id, valor);
  revalidatePath("/", "layout");
  if (valor) avisarAgora();
}

export interface EstadoForm {
  ok?: string;
  erro?: string;
}

/**
 * Cria a mesma pendência para várias pessoas (uma linha por pessoa na planilha),
 * para que cada uma possa ser marcada como concluída separadamente.
 */
export async function novaPendencia(_: EstadoForm, form: FormData): Promise<EstadoForm> {
  const u = await exigirGestao();
  const titulo = String(form.get("titulo") ?? "").trim();
  const descricao = String(form.get("descricao") ?? "").trim();
  const prazo = lerData(String(form.get("prazo") ?? ""));
  const escolhidos = new Set(form.getAll("pessoas").map(String));
  const grupos = form.getAll("grupos").map(String);

  if (!titulo) return { erro: "Escreva o título da demanda." };

  const pessoas = await listarPessoas();
  for (const g of grupos) {
    for (const p of pessoas) {
      const professor = p.perfil === "professor";
      if (
        (g === "__professores" && professor) ||
        (g === "__todos") ||
        (g.startsWith("seg:") && professor && p.segmento === g.slice(4)) ||
        (g.startsWith("grupo:") && p.grupos.includes(g.slice(6)))
      )
        escolhidos.add(p.email);
    }
  }
  const validos = [...escolhidos].filter((e) => pessoas.some((p) => p.email === e));
  if (!validos.length) return { erro: "Escolha pelo menos uma pessoa ou grupo." };

  await criarPendencias({ emails: validos, titulo, descricao, prazo, criadaPor: u.email });
  revalidatePath("/", "layout");
  avisarAgora();
  return { ok: `Demanda criada para ${validos.length} ${validos.length === 1 ? "pessoa" : "pessoas"}. O aviso sai agora, se estiver no horário permitido.` };
}
