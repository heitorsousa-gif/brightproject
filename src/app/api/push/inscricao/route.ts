import { NextResponse } from "next/server";
import { removerInscricao, salvarInscricao } from "@/lib/data/repositorio";
import { usuarioDaApi } from "@/lib/sessao";

export async function POST(req: Request) {
  const u = await usuarioDaApi();
  if (!u) return NextResponse.json({ erro: "Não autenticado" }, { status: 401 });
  const { inscricao, dispositivo } = await req.json();
  const endpoint = String(inscricao?.endpoint ?? "");
  const p256dh = String(inscricao?.keys?.p256dh ?? "");
  const auth = String(inscricao?.keys?.auth ?? "");
  if (!endpoint.startsWith("https://") || !p256dh || !auth) {
    return NextResponse.json({ erro: "Inscrição inválida" }, { status: 400 });
  }
  await salvarInscricao({ email: u.email, endpoint, p256dh, auth, dispositivo: String(dispositivo ?? "").slice(0, 60) });
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request) {
  const u = await usuarioDaApi();
  if (!u) return NextResponse.json({ erro: "Não autenticado" }, { status: 401 });
  const { endpoint } = await req.json();
  await removerInscricao(String(endpoint ?? ""), u.email);
  return NextResponse.json({ ok: true });
}
