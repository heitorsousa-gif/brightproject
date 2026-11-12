import "server-only";
import { sendNotification, setVapidDetails } from "web-push";
import { listarInscricoes, removerInscricao } from "../data/repositorio";

export const pushConfigurado = !!(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY);

let configurado = false;
function configurar() {
  if (configurado || !pushConfigurado) return;
  setVapidDetails(
    process.env.VAPID_SUBJECT ?? "mailto:ti@brightbee.com.br",
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!,
    process.env.VAPID_PRIVATE_KEY!,
  );
  configurado = true;
}

export interface Mensagem {
  titulo: string;
  corpo: string;
  url: string;
  tag?: string;
}

/** Envia para todos os aparelhos da pessoa. Inscrições expiradas são apagadas da planilha. */
export async function enviarPush(email: string, msg: Mensagem): Promise<{ enviados: number; falhas: number }> {
  if (!pushConfigurado) return { enviados: 0, falhas: 0 };
  configurar();
  const inscricoes = (await listarInscricoes()).filter((i) => i.email === email.toLowerCase());
  let enviados = 0;
  let falhas = 0;
  await Promise.all(
    inscricoes.map(async (i) => {
      try {
        await sendNotification(
          { endpoint: i.endpoint, keys: { p256dh: i.p256dh, auth: i.auth } },
          JSON.stringify({ title: msg.titulo, body: msg.corpo, url: msg.url, tag: msg.tag }),
          { TTL: 60 * 60 * 4, urgency: "normal" },
        );
        enviados++;
      } catch (err) {
        falhas++;
        const status = (err as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) await removerInscricao(i.endpoint);
        else console.error("[push] falha ao enviar", status, (err as Error).message);
      }
    }),
  );
  return { enviados, falhas };
}
