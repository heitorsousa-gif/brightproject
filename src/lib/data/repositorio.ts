import "server-only";
import { armazenamento } from "./index";
import { resolverDestinatarios } from "../demandas/importar";
import { ABAS, type Linha } from "./armazenamento";
import { lerBooleano, lerData, lerDiaSemana, lerHora } from "../tempo";
import { PERFIS_GESTAO } from "../types";
import type {
  ConfigApp,
  DiaSemana,
  Envio,
  EventoCalendario,
  Horario,
  InscricaoPush,
  ItemCurriculoEscola,
  JornadaPonto,
  Plataforma,
  Marcacao,
  Pendencia,
  Perfil,
  Pessoa,
  TipoEvento,
  TipoHorario,
} from "../types";

const db = () => armazenamento();
const semAcento = (v: string) => v.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

/** Encontra a opção que corresponde ao texto digitado na planilha (ignora acento e maiúsculas). */
function escolher<T extends string>(opcoes: T[], valor: string | undefined, padrao: T): T {
  const n = semAcento(valor ?? "");
  if (!n) return padrao;
  const normal = opcoes.map((o) => [o, semAcento(o)] as const);
  return (
    normal.find(([, o]) => o === n)?.[0] ??
    normal.find(([, o]) => n.startsWith(o.split(/[\s/]/)[0]))?.[0] ??
    normal.find(([, o]) => o.startsWith(n))?.[0] ??
    padrao
  );
}
const email = (v: string | undefined) => (v ?? "").trim().toLowerCase();
const lista = (v: string | undefined) =>
  (v ?? "")
    .split(/[;,]/)
    .map((s) => s.trim())
    .filter(Boolean);

// ---------------- Pessoas ----------------

const PERFIS: Perfil[] = ["professor", "funcionario", "coordenacao", "secretaria", "admin"];

function lerPerfil(v: string): Perfil {
  const n = v
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();
  if (n.startsWith("coord")) return "coordenacao";
  if (n.startsWith("secre")) return "secretaria";
  if (n.startsWith("admin") || n.startsWith("dire")) return "admin";
  if (n.startsWith("func")) return "funcionario";
  return PERFIS.includes(n as Perfil) ? (n as Perfil) : "professor";
}

export async function listarPessoas(): Promise<Pessoa[]> {
  const linhas = await db().ler(ABAS.pessoas);
  return linhas
    .map((l) => ({
      email: email(l.email),
      nome: l.nome?.trim() || email(l.email),
      perfil: lerPerfil(l.perfil ?? ""),
      segmento: l.segmento?.trim() ?? "",
      grupos: lista(l.grupos),
      ativo: l.ativo === undefined || l.ativo === "" ? true : lerBooleano(l.ativo),
      setor: l.setor?.trim() || l.segmento?.trim() || "Outros",
      cargo: l.cargo?.trim() ?? "",
      ramal: l.ramal?.trim() ?? "",
      // LGPD: o telefone só sai da planilha se a pessoa autorizou ("Mostrar telefone" marcado)
      telefone: lerBooleano(l.mostrartelefone) ? (l.telefone?.trim() ?? "") : "",
    }))
    .filter((p) => p.email && p.ativo);
}

export async function buscarPessoa(e: string): Promise<Pessoa | null> {
  return (await listarPessoas()).find((p) => p.email === email(e)) ?? null;
}

// ---------------- Pendências ----------------

function paraPendencia(l: Linha): Pendencia {
  return {
    id: l.id ?? "",
    email: email(l.email),
    titulo: l.titulo ?? l.pendencia ?? "",
    descricao: l.descricao ?? "",
    prazo: lerData(l.prazo),
    criadaPor: l.criadapor ?? "",
    criadaEm: l.criadaem ?? "",
    sinalizada: lerBooleano(l.sinalizada ?? l.professorsinalizou),
    sinalizadaEm: l.sinalizadaem ?? "",
    concluida: lerBooleano(l.concluida),
    concluidaEm: l.concluidaem ?? "",
  };
}

export async function listarPendencias(filtroEmail?: string): Promise<Pendencia[]> {
  const todas = (await db().ler(ABAS.pendencias)).map(paraPendencia).filter((p) => p.titulo);
  return filtroEmail ? todas.filter((p) => p.email === email(filtroEmail)) : todas;
}

function novoId() {
  return `P${Date.now().toString(36).toUpperCase()}${Math.random().toString(36).slice(2, 5).toUpperCase()}`;
}

function dataPlanilha(iso: string | null) {
  if (!iso) return "";
  const [a, m, d] = iso.split("-");
  return `${d}/${m}/${a}`;
}

function agoraPlanilha() {
  return new Date().toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" }).replace(",", "");
}

export async function criarPendencias(dados: {
  emails: string[];
  titulo: string;
  descricao: string;
  prazo: string | null;
  criadaPor: string;
}) {
  const criadaEm = agoraPlanilha();
  await db().adicionar(
    ABAS.pendencias,
    dados.emails.map((e) => ({
      id: novoId() + e.slice(0, 2).toUpperCase(),
      email: email(e),
      titulo: dados.titulo,
      descricao: dados.descricao,
      prazo: dataPlanilha(dados.prazo),
      criadapor: dados.criadaPor,
      criadaem: criadaEm,
      sinalizada: "FALSE",
      sinalizadaem: "",
      concluida: "FALSE",
      concluidaem: "",
    })),
  );
}

/**
 * Linhas digitadas direto na planilha (sem ID): completa ID, data e autor, e troca nome ou grupo
 * no campo de e-mail ("Professores MYP", "Ana Ribeiro") por uma linha para cada pessoa.
 * Roda a cada rodada do agendador, então a secretaria pode trabalhar só pela planilha.
 */
export async function completarPendenciasDaPlanilha(): Promise<number> {
  const linhas = await db().ler(ABAS.pendencias);
  const novas = linhas.filter((l) => !l.id?.trim() && (l.titulo ?? l.pendencia ?? "").trim());
  if (!novas.length) return 0;
  const pessoas = await listarPessoas();
  let total = 0;
  for (const l of novas) {
    const destino = (l.email ?? "").trim();
    const direto = pessoas.find((p) => p.email === destino.toLowerCase());
    const emails = direto ? [direto.email] : resolverDestinatarios(destino, pessoas).emails;
    const criadaem = l.criadaem?.trim() || agoraPlanilha();
    const criadapor = l.criadapor?.trim() || "planilha";
    const mesmaLinha = (x: Linha) => !x.id?.trim() && x.titulo === l.titulo && x.email === l.email && x.prazo === l.prazo;
    const [primeiro, ...resto] = emails;
    await db().atualizar(ABAS.pendencias, mesmaLinha, {
      id: novoId() + (primeiro ?? "XX").slice(0, 2).toUpperCase(),
      ...(primeiro ? { email: primeiro } : {}),
      criadaem,
      criadapor,
    });
    if (resto.length) {
      await db().adicionar(
        ABAS.pendencias,
        resto.map((e) => ({ ...l, id: novoId() + e.slice(0, 2).toUpperCase(), email: e, criadaem, criadapor, sinalizada: "FALSE", sinalizadaem: "", concluida: "FALSE", concluidaem: "" })),
      );
    }
    total += Math.max(1, emails.length);
  }
  return total;
}

export async function marcarSinalizada(id: string, dono: string, valor: boolean) {
  return db().atualizar(
    ABAS.pendencias,
    (l) => l.id === id && email(l.email) === email(dono),
    { sinalizada: valor ? "TRUE" : "FALSE", sinalizadaem: valor ? agoraPlanilha() : "" },
  );
}

export async function marcarConcluida(id: string, valor: boolean) {
  return db().atualizar(ABAS.pendencias, (l) => l.id === id, {
    concluida: valor ? "TRUE" : "FALSE",
    concluidaem: valor ? agoraPlanilha() : "",
  });
}

// ---------------- Horários e ponto ----------------

const TIPOS_HORARIO: TipoHorario[] = ["Aula", "Planejamento", "Reunião", "Plantão", "Intervalo", "Outro"];

function lerTipoHorario(v: string | undefined): TipoHorario {
  return escolher(TIPOS_HORARIO, v, "Outro");
}

export async function listarHorarios(filtroEmail?: string): Promise<Horario[]> {
  const linhas = await db().ler(ABAS.horarios);
  return linhas
    .map((l) => ({
      email: email(l.email),
      dia: lerDiaSemana(l.dia),
      inicio: lerHora(l.inicio),
      fim: lerHora(l.fim),
      tipo: lerTipoHorario(l.tipo),
      atividade: l.atividade ?? l.disciplina ?? "",
      turma: l.turma ?? "",
      sala: l.sala ?? "",
    }))
    .filter((h): h is Horario => h.dia !== null && !!h.inicio && (!filtroEmail || h.email === email(filtroEmail)))
    .sort((a, b) => a.dia - b.dia || a.inicio.localeCompare(b.inicio));
}

export async function listarJornadas(filtroEmail?: string): Promise<JornadaPonto[]> {
  const linhas = await db().ler(ABAS.ponto);
  return linhas
    .map((l) => ({
      email: email(l.email),
      dia: lerDiaSemana(l.dia),
      entrada: lerHora(l.entrada),
      saidaIntervalo: lerHora(l.saidaintervalo),
      voltaIntervalo: lerHora(l.voltaintervalo),
      saida: lerHora(l.saida),
    }))
    .filter((j): j is JornadaPonto => j.dia !== null && (!filtroEmail || j.email === email(filtroEmail)))
    .sort((a, b) => a.dia - b.dia);
}

// ---------------- Calendário ----------------

const TIPOS_EVENTO: TipoEvento[] = [
  "Feriado", "Recesso", "Férias", "Reunião", "Avaliação", "Conselho", "Evento", "Início/Fim de período", "Outro",
];

function lerTipoEvento(v: string | undefined): TipoEvento {
  return escolher(TIPOS_EVENTO, v, (v ?? "").trim() ? "Outro" : "Evento");
}

export async function listarCalendario(): Promise<EventoCalendario[]> {
  const linhas = await db().ler(ABAS.calendario);
  return linhas
    .map((l) => {
      const inicio = lerData(l.data ?? l.inicio);
      return {
        inicio: inicio ?? "",
        fim: lerData(l.datafim ?? l.fim) ?? inicio ?? "",
        titulo: l.evento ?? l.titulo ?? "",
        tipo: lerTipoEvento(l.tipo),
        segmento: l.segmento?.trim() || "Todos",
        observacao: l.observacao ?? "",
      };
    })
    .filter((e) => e.inicio && e.titulo)
    .sort((a, b) => a.inicio.localeCompare(b.inicio));
}

// ---------------- Currículo do colégio ----------------

export async function listarCurriculoEscola(): Promise<ItemCurriculoEscola[]> {
  const linhas = await db().ler(ABAS.curriculo);
  return linhas
    .map((l) => ({
      programa: (l.programa ?? "").trim().toUpperCase(),
      serie: (l.serie ?? "").trim().toUpperCase(),
      area: l.area ?? "",
      titulo: l.titulo ?? "",
      descricao: l.descricao ?? "",
      link: l.link ?? "",
    }))
    .filter((i) => i.titulo);
}

// ---------------- Plataformas ----------------

/** Só aceita links http(s), para um link estranho na planilha não virar código no navegador. */
function linkSeguro(v: string | undefined): string {
  const t = (v ?? "").trim();
  if (!t) return "";
  const comProtocolo = /^https?:\/\//i.test(t) ? t : `https://${t}`;
  try {
    const u = new URL(comProtocolo);
    return u.protocol === "https:" || u.protocol === "http:" ? u.href : "";
  } catch {
    return "";
  }
}

/** Plataformas ativas que a pessoa pode ver (por segmento, grupo ou perfil, conforme a coluna "Para quem"). */
export async function listarPlataformas(pessoa?: Pessoa | null): Promise<Plataforma[]> {
  const linhas = await db().ler(ABAS.plataformas);
  const alvos = pessoa
    ? [pessoa.segmento, pessoa.perfil, ...pessoa.grupos].map(semAcento)
    : [];
  return linhas
    .filter((l) => l.ativo === undefined || l.ativo === "" || lerBooleano(l.ativo))
    .map((l) => ({
      nome: l.nome?.trim() ?? "",
      descricao: l.descricao?.trim() ?? "",
      link: linkSeguro(l.link),
      categoria: l.categoria?.trim() || "Outras",
      paraQuem: lista(l.paraquem),
      destaque: lerBooleano(l.destaque),
    }))
    .filter((p) => p.nome && p.link)
    .filter((p) => {
      // coordenação, secretaria e admin veem todas, para poder conferir a lista
      if (pessoa && PERFIS_GESTAO.includes(pessoa.perfil)) return true;
      const quem = p.paraQuem.map(semAcento);
      return !quem.length || quem.includes("todos") || quem.some((q) => alvos.includes(q));
    });
}

// ---------------- Config ----------------

export const CONFIG_PADRAO: ConfigApp = {
  janelaInicio: "07:00",
  janelaFim: "18:00",
  diasEnvio: [1, 2, 3, 4, 5],
  horaResumo: "07:30",
  horaAlertaPrazo: "13:00",
  diasAlertaPrazo: [3, 1, 0],
  pontoAntecedenciaMin: 10,
  pontoMarcacoes: ["entrada"],
};

const MARCACOES: Record<string, Marcacao> = {
  entrada: "entrada",
  saidaintervalo: "saidaIntervalo",
  intervalo: "saidaIntervalo",
  voltaintervalo: "voltaIntervalo",
  volta: "voltaIntervalo",
  saida: "saida",
};

export async function lerConfig(): Promise<ConfigApp> {
  const linhas = await db().ler(ABAS.config);
  const mapa = new Map(linhas.map((l) => [(l.chave ?? "").trim().toLowerCase(), (l.valor ?? "").trim()]));
  const c = { ...CONFIG_PADRAO };
  const hora = (k: string, padrao: string) => lerHora(mapa.get(k)) || padrao;
  c.janelaInicio = hora("janela_inicio", c.janelaInicio);
  c.janelaFim = hora("janela_fim", c.janelaFim);
  c.horaResumo = hora("hora_resumo", c.horaResumo);
  c.horaAlertaPrazo = hora("hora_alerta_prazo", c.horaAlertaPrazo);
  const dias = lista(mapa.get("dias_envio")).map(lerDiaSemana).filter((d): d is DiaSemana => d !== null);
  if (dias.length) c.diasEnvio = dias;
  const alerta = lista(mapa.get("dias_alerta_prazo")).map(Number).filter((n) => Number.isInteger(n) && n >= 0);
  if (mapa.has("dias_alerta_prazo")) c.diasAlertaPrazo = alerta;
  const ant = Number(mapa.get("ponto_antecedencia_min"));
  if (Number.isFinite(ant) && ant >= 0 && mapa.get("ponto_antecedencia_min") !== "") c.pontoAntecedenciaMin = ant;
  const marc = lista(mapa.get("ponto_marcacoes"))
    .map((m) => MARCACOES[m.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z]/g, "")])
    .filter(Boolean);
  if (mapa.has("ponto_marcacoes")) c.pontoMarcacoes = marc;
  c.anoLetivoInicio = lerData(mapa.get("ano_letivo_inicio")) ?? undefined;
  c.anoLetivoFim = lerData(mapa.get("ano_letivo_fim")) ?? undefined;
  return c;
}

// ---------------- Inscrições de push ----------------

export async function listarInscricoes(): Promise<InscricaoPush[]> {
  return (await db().ler(ABAS.inscricoes))
    .map((l) => ({
      email: email(l.email),
      endpoint: l.endpoint ?? "",
      p256dh: l.p256dh ?? "",
      auth: l.auth ?? "",
      dispositivo: l.dispositivo ?? "",
      criadaEm: l.criadaem ?? "",
    }))
    .filter((i) => i.endpoint);
}

export async function salvarInscricao(i: Omit<InscricaoPush, "criadaEm">) {
  await db().remover(ABAS.inscricoes, (l) => l.endpoint === i.endpoint);
  await db().adicionar(ABAS.inscricoes, [
    {
      email: email(i.email),
      endpoint: i.endpoint,
      p256dh: i.p256dh,
      auth: i.auth,
      dispositivo: i.dispositivo,
      criadaem: agoraPlanilha(),
    },
  ]);
}

export async function removerInscricao(endpoint: string, dono?: string) {
  return db().remover(
    ABAS.inscricoes,
    (l) => l.endpoint === endpoint && (!dono || email(l.email) === email(dono)),
  );
}

// ---------------- Histórico de envios ----------------

export async function listarEnvios(filtroEmail?: string): Promise<Envio[]> {
  const envios = (await db().ler(ABAS.envios)).map((l) => ({
    chave: l.chave ?? "",
    email: email(l.email),
    tipo: l.tipo ?? "",
    titulo: l.titulo ?? "",
    corpo: l.corpo ?? "",
    url: l.url ?? "",
    enviadoEm: l.enviadoem ?? "",
  }));
  return filtroEmail ? envios.filter((e) => e.email === email(filtroEmail)) : envios;
}

export async function registrarEnvios(envios: Envio[]) {
  if (!envios.length) return;
  await db().adicionar(
    ABAS.envios,
    envios.map((e) => ({
      chave: e.chave,
      email: e.email,
      tipo: e.tipo,
      titulo: e.titulo,
      corpo: e.corpo,
      url: e.url,
      enviadoem: e.enviadoEm,
    })),
  );
}

/** Apaga do histórico o que for mais antigo que `dias`, para a aba não crescer sem limite. */
export async function limparEnviosAntigos(antesDe: string) {
  return db().remover(ABAS.envios, (l) => (l.enviadoem ?? "").slice(0, 10) < antesDe);
}
