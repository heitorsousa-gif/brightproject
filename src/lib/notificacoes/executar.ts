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
  completarPendenciasDaPlanilha,
} from "../data/repositorio";
import { planejarAvisos } from "./planejador";
import { enviarPush } from "./push";

/** Uma rodada do agendador: planeja, envia e registra no histórico (aba _Envios). */
export async function executarRodada(agora = new Date()) {
  // linhas digitadas direto na planilha entram no sistema antes de planejar os avisos
  const completadas = await completarPendenciasDaPlanilha();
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
  // cada demanda do aviso fica registrada, para não ser avisada de novo num aviso futuro
  await registrarEnvios(
    avisos.flatMap((a) => [
      { chave: a.chave, email: a.email, tipo: a.tipo, titulo: a.titulo, corpo: a.corpo, url: a.url, enviadoEm },
      ...(a.marcar ?? []).filter((k) => k !== a.chave).map((k) => ({ chave: k, email: a.email, tipo: `${a.tipo}-item`, titulo: "", corpo: "", url: "", enviadoEm })),
    ]),
  );
  await limparEnviosAntigos(somarDias(local.data, -60));
  return { momento: enviadoEm, linhasCompletadas: completadas, avisos: avisos.length, resultados };
}
