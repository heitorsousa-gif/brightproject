import { NextResponse } from "next/server";
import { enviarPush, pushConfigurado } from "@/lib/notificacoes/push";
import { usuarioDaApi } from "@/lib/sessao";

export async function POST() {
  const u = await usuarioDaApi();
  if (!u) return NextResponse.json({ erro: "Não autenticado" }, { status: 401 });
  if (!pushConfigurado) return NextResponse.json({ erro: "Chaves VAPID não configuradas no servidor." });
  const r = await enviarPush(u.email, {
    titulo: "Tudo certo por aqui",
    corpo: "As notificações do Bright Bee estão funcionando neste aparelho.",
    url: "/avisos",
    tag: "teste",
  });
  return NextResponse.json(r);
}
