#!/usr/bin/env node
/** Dispara uma rodada do agendador no servidor local. Uso: npm run notificacoes:agora [url] */
const url = process.argv[2] ?? "http://localhost:3000";
const r = await fetch(`${url}/api/cron/notificacoes`, {
  headers: { Authorization: `Bearer ${process.env.CRON_SECRET ?? ""}` },
});
console.log(r.status, JSON.stringify(await r.json(), null, 2));
