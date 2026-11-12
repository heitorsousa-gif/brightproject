import "server-only";
import { momentoLocal, somarDias } from "../tempo";
import {
  limparEnviosAntigos,
  lerConfig,
  listarCalendario,
  listarEnvios,
  listarJornadas,
  listarPendencias,
  listarPessoas,
  registrarEnvios,
} from "../data/repositorio";
import { planejarAvisos } from "./planejador";
import { enviarPush } from "./push";

/** Uma rodada do agendador: planeja, envia e registra no histórico (aba _Envios). */
export async function executarRodada(agora = new Date()) {
  const [config, pessoas, pendencias, jornadas, calendario, envios] = await Promise.all([
    lerConfig(),
    listarPessoas(),
    listarPendencias(),
    listarJornadas(),
    listarCalendario(),
    listarEnvios(),
  ]);
  const avisos = planejarAvisos({
    agora,
    config,
    pessoas,
    pendencias,
    jornadas,
    calendario,
    jaEnviadas: new Set(envios.map((e) => e.chave)),
  });

  const local = momentoLocal(agora);
  const enviadoEm = `${local.data} ${local.hora}`;
  const resultados = [];
  for (const a of avisos) {
    const r = await enviarPush(a.email, { titulo: a.titulo, corpo: a.corpo, url: a.url, tag: a.tipo });
    resultados.push({ chave: a.chave, ...r });
  }
  await registrarEnvios(avisos.map((a) => ({ ...a, enviadoEm })));
  await limparEnviosAntigos(somarDias(local.data, -60));
  return { momento: enviadoEm, avisos: avisos.length, resultados };
}
