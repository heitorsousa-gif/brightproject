import { NextResponse } from "next/server";
import { itemBNCC, type ItemBNCC } from "@/lib/curriculo/bncc";
import { gerarPlanilhaScope, nomeDoArquivo } from "@/lib/scope/exportar";
import { carregarScope } from "@/lib/scope/servico";
import { usuarioOuNulo } from "@/lib/sessao";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const u = await usuarioOuNulo();
  if (!u) return NextResponse.json({ erro: "Não autenticado" }, { status: 401 });
  const { id } = await params;
  const s = await carregarScope(id, u);
  if (!s) return NextResponse.json({ erro: "SCOPE não encontrado" }, { status: 404 });

  const bncc = new Map<string, ItemBNCC>();
  const usados = [...s.unidades.flatMap((x) => x.bncc), ...s.aulas.flatMap((x) => x.bncc)];
  for (const c of new Set(usados)) {
    const item = itemBNCC(c);
    if (item) bncc.set(c, item);
  }
  const busca = new URL(req.url).searchParams;
  const incluirBNCC = busca.get("bncc") !== "nao";
  const agenda = s.turmas.find((t) => t.turma === busca.get("turma")) ?? s.turmas[0];
  const arquivo = await gerarPlanilhaScope({ ...s, agenda, bncc, incluirBNCC });
  return new NextResponse(new Uint8Array(arquivo), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(nomeDoArquivo(s.plano, agenda.turma))}`,
    },
  });
}
