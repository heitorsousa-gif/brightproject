import { NextResponse } from "next/server";
import { executarRodada } from "@/lib/notificacoes/executar";

/**
 * Chamado pelo agendador (Netlify Scheduled Functions, Cloud Scheduler, cron do servidor...)
 * a cada 5 minutos. Protegido por CRON_SECRET: envie "Authorization: Bearer <CRON_SECRET>".
 */
export async function GET(req: Request) {
  const segredo = process.env.CRON_SECRET;
  if (!segredo || req.headers.get("authorization") !== `Bearer ${segredo}`) {
    return NextResponse.json({ erro: "Não autorizado" }, { status: 401 });
  }
  const resultado = await executarRodada();
  return NextResponse.json(resultado);
}

export const POST = GET;
