/**
 * Netlify Scheduled Function: chama a rodada de notificações a cada 5 minutos.
 * Precisa das variáveis CRON_SECRET (a mesma do site) e URL (o Netlify define sozinho).
 */
export default async function agendador() {
  const r = await fetch(`${process.env.URL}/api/cron/notificacoes`, {
    headers: { Authorization: `Bearer ${process.env.CRON_SECRET}` },
  });
  console.log("agendador", r.status, await r.text());
  return new Response(null, { status: 204 });
}

export const config = { schedule: "*/5 * * * *" };
