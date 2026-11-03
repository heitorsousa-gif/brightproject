// Rede da sala: todos conversam por um servidor público de mensagens (MQTT por WebSocket).
// Quem cria a sala é o anfitrião: junta as posições de todos e reenvia num pacote só, 10x por segundo,
// e guarda o mundo (publica um retrato das construções a cada 3 s). Se ele sair, o próximo da lista assume.

export const BROKERS = ["wss://broker.emqx.io:8084/mqtt", "wss://broker.hivemq.com:8884/mqtt"];
const PREFIXO = "cajucraft-turma/v1/";
const LETRAS = "ABCDEFGHJKLMNPQRSTUVWXYZ";

export function novoCodigo(broker = 0) {
  let c = "";
  for (let i = 0; i < 4; i++) c += LETRAS[Math.floor(Math.random() * LETRAS.length)];
  return c + (broker + 1);
}

/** "abcd1" -> {sala: "ABCD1", broker: 0}; null se o código não tem o formato. */
export function leCodigo(texto) {
  const c = String(texto || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (!/^[A-Z]{4}[1-9]$/.test(c)) return null;
  return { sala: c, broker: Number(c[4]) - 1 };
}

export function novoId() {
  return Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-3);
}

/** Primeiro nome sem acento e em minúsculas ("Ána Clara" -> "ana"): é o que a lista da turma compara. */
export function normNome(t) {
  return String(t || "").trim().split(/\s+/)[0].normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

export class Rede {
  /**
   * opts: {url, sala, id, nome, aparencia, criar, ganchos: {jogadores, edicao, mundo, chat, status, host, expulso, trava}}
   * mundo: função que devolve {exporta(), importa(b64)} do mundo local.
   */
  constructor(opts) {
    Object.assign(this, opts);
    this.base = PREFIXO + opts.sala + "/";
    this.ehHost = !!opts.criar;
    this.hostId = opts.criar ? opts.id : null;
    this.jogadores = new Map();       // id -> {n, ap, p, r, v, f, visto}
    this.ultimoEstado = 0;
    this.versaoMundo = 0;
    this.mundoMudou = false;
    this.pendentes = [];               // minhas edições recentes (reaplicadas por cima de um retrato)
    this.filaEdicoes = [];
    this.travado = false;
    this.modo = "sobrevivencia";
    this.combate = false;
    this.inicio = Date.now();
    this.g = opts.ganchos || {};
    this.lista = opts.lista || [];      // primeiros nomes que podem entrar (vazia = qualquer um)
  }

  t(nome) { return this.base + nome; }

  conecta() {
    return new Promise((resolve, reject) => {
      const mqtt = window.mqtt;
      if (!mqtt) return reject(new Error("biblioteca de rede não carregou"));
      this.cli = mqtt.connect(this.url, {
        clientId: "cc_" + this.id, keepalive: 20, reconnectPeriod: 2000, connectTimeout: 10000, clean: true,
        will: { topic: this.t("sai/" + this.id), payload: JSON.stringify({ i: this.id }), qos: 0, retain: false },
      });
      let primeira = true;
      const tempo = setTimeout(() => { if (primeira) { this.cli.end(true); reject(new Error("o servidor de mensagens não respondeu")); } }, 12000);
      this.cli.on("connect", () => {
        this.g.status?.("conectado");
        this.cli.subscribe([this.t("sala"), this.t("estado"), this.t("mundo"), this.t("edit"), this.t("chat"),
          this.t("sai/+"), this.t("expulso"), this.t("evento")], { qos: 1 });
        if (this.ehHost) this.viraHost(true);
        if (primeira) { primeira = false; clearTimeout(tempo); resolve(); }
      });
      this.cli.on("reconnect", () => this.g.status?.("reconectando…"));
      this.cli.on("offline", () => this.g.status?.("sem conexão, tentando de novo…"));
      this.cli.on("error", e => this.g.status?.("erro de rede: " + e.message));
      this.cli.on("message", (topico, dados) => this.recebe(topico, dados));
    });
  }

  /** Espera a sala existir (quem entra com código). */
  esperaSala(ms = 7000) {
    return new Promise(resolve => {
      if (this.sala_ok) return resolve(true);
      this._salaOk = resolve;
      setTimeout(() => resolve(!!this.sala_ok), ms);
    });
  }

  viraHost(criando = false) {
    this.ehHost = true;
    this.hostId = this.id;
    this.cli.subscribe(this.t("up/+"), { qos: 0 });
    if (criando) {
      this.cli.publish(this.t("sala"), JSON.stringify({ host: this.id, nome: this.nome, inicio: this.inicio, lista: this.lista, v: 1 }), { qos: 1, retain: true });
      this.publicaMundo(true);
    }
    clearInterval(this._tEstado); clearInterval(this._tMundo);
    this._tEstado = setInterval(() => this.publicaEstado(), 100);
    this._tMundo = setInterval(() => this.publicaMundo(false), 3000);
    this.g.host?.(true);
  }

  deixaDeSerHost() {
    if (!this.ehHost) return;
    this.ehHost = false;
    clearInterval(this._tEstado); clearInterval(this._tMundo);
    this.cli.unsubscribe(this.t("up/+"));
    this.g.host?.(false);
  }

  // ---------------------------------------------------------------- envio
  enviaEvento(m) {
    if (this.cli?.connected) this.cli.publish(this.t("evento"), JSON.stringify({ ...m, i: this.id }), { qos: 0 });
  }

  enviaEstado(p, r, v, f, b = false, a = false, z = false) {
    if (!this.cli?.connected) return;
    const agora = Date.now();
    const msg = { p: p.map(n => Math.round(n * 100) / 100), r: r.map(n => Math.round(n * 1000) / 1000), v: Math.round(v * 10) / 10, f: f ? 1 : 0, b: b ? 1 : 0, a: a ? 1 : 0, z: z ? 1 : 0 };
    if (!this._ultIdent || agora - this._ultIdent > 2000) { msg.n = this.nome; msg.ap = this.aparencia; if (this.professor) msg.pf = 1; this._ultIdent = agora; }
    if (this.ehHost) this.recebeUp(this.id, msg);
    else this.cli.publish(this.t("up/" + this.id), JSON.stringify(msg), { qos: 0 });
  }

  enviaEdicao(x, y, z, b) {
    this.pendentes.push({ x, y, z, b, quando: Date.now() });
    this.filaEdicoes.push([x, y, z, b]);
    if (!this._tFila) this._tFila = setTimeout(() => {
      this._tFila = null;
      const e = this.filaEdicoes.splice(0);
      if (e.length && this.cli?.connected) this.cli.publish(this.t("edit"), JSON.stringify({ i: this.id, e }), { qos: 1 });
    }, 60);
    if (this.ehHost) this.mundoMudou = true;
  }

  enviaChat(texto, aviso = false) {
    texto = String(texto).slice(0, 200);
    if (!texto.trim() || !this.cli?.connected) return;
    this.cli.publish(this.t("chat"), JSON.stringify({ i: this.id, n: this.nome, t: texto, a: aviso ? 1 : 0 }), { qos: 1 });
  }

  expulsa(id) {
    if (this.ehHost) this.cli.publish(this.t("expulso"), JSON.stringify({ i: id, por: this.id }), { qos: 1 });
  }

  /** Modo Voo: o anfitrião decide quem chegou primeiro (só um ganha). */
  pedeVoo() {
    if (this.ehHost) this.daVoo(this.id);
    else this.enviaEvento({ tipo: "pedevoo" });
  }
  daVoo(id) {
    if (this.voo) return;
    const nome = id === this.id ? this.nome : this.jogadores.get(id)?.n || "?";
    this.voo = [id, String(nome).slice(0, 16)];
    this.g.voo?.(this.voo);
  }

  trava(sim) { if (this.ehHost) { this.travado = sim; this.g.trava?.(sim); } }

  defineCombate(sim) { if (this.ehHost) { this.combate = sim; this.g.combate?.(sim); } }

  defineModo(m) { if (this.ehHost) { this.modo = m; this.g.modo?.(m); } }

  /** Apaga a sala do servidor (só o anfitrião, ao encerrar a aula). */
  encerra() {
    if (!this.cli) return;
    if (this.ehHost) {
      this.cli.publish(this.t("sala"), "", { qos: 1, retain: true });
      this.cli.publish(this.t("mundo"), "", { qos: 1, retain: true });
      this.enviaChat("A sala foi encerrada pelo anfitrião.", true);
    }
    setTimeout(() => this.cli.end(), 300);
  }

  // ---------------------------------------------------------------- anfitrião
  recebeUp(id, m) {
    const j = this.jogadores.get(id) || { n: "?", ap: null };
    if (typeof m.n === "string") {
      // nome fora da lista da turma: o anfitrião tira da sala (o professor entra com qualquer nome)
      if (id !== this.id && this.lista.length && !m.pf && !this.lista.includes(normNome(m.n))) {
        if (!j.barrado) { j.barrado = true; this.jogadores.set(id, j); this.expulsa(id); }
        return;
      }
      j.n = m.n.slice(0, 16);
    }
    if (j.barrado) return;
    if (m.ap) j.ap = m.ap;
    if (Array.isArray(m.p) && m.p.length === 3) j.p = m.p.map(Number);
    if (Array.isArray(m.r) && m.r.length === 2) j.r = m.r.map(Number);
    j.v = Number(m.v) || 0; j.f = m.f ? 1 : 0; j.b = m.b ? 1 : 0; j.a = m.a ? 1 : 0; j.z = m.z ? 1 : 0;
    j.visto = Date.now();
    this.jogadores.set(id, j);
  }

  publicaEstado() {
    const agora = Date.now();
    for (const [id, j] of this.jogadores) if (id !== this.id && agora - j.visto > 8000) this.jogadores.delete(id);
    const lista = [], info = {};
    const comInfo = !this._ultInfo || agora - this._ultInfo > 1500;
    for (const [id, j] of this.jogadores) {
      if (!j.p) continue;
      lista.push([id, ...j.p, ...(j.r || [0, 0]), j.v || 0, j.f || 0, j.b || 0, j.a || 0, j.z || 0]);
      if (comInfo) info[id] = { n: j.n, ap: j.ap };
    }
    const msg = { h: this.id, j: lista, lk: this.travado ? 1 : 0, md: this.modo, cb: this.combate ? 1 : 0, ini: this.inicio };
    if (this.voo) msg.vo = this.voo;
    if (comInfo) { msg.i = info; this._ultInfo = agora; }
    this.cli.publish(this.t("estado"), JSON.stringify(msg), { qos: 0 });
    this.aplicaEstado(msg);
  }

  publicaMundo(forcado) {
    if (!forcado && !this.mundoMudou) return;
    this.mundoMudou = false;
    this.versaoMundo++;
    const d = this.mundo().exporta();
    this.cli.publish(this.t("mundo"), JSON.stringify({ v: this.versaoMundo, h: this.id, d, ini: this.inicio }), { qos: 1, retain: true });
  }

  // ---------------------------------------------------------------- recebimento
  recebe(topico, dados) {
    const nome = topico.slice(this.base.length);
    let m = null;
    const txt = dados.toString();
    if (txt) { try { m = JSON.parse(txt); } catch { return; } }
    if (nome === "sala") {
      this.sala_ok = !!m;
      if (m && m.inicio) this.inicio = m.inicio;
      if (m && Array.isArray(m.lista)) this.lista = m.lista.slice(0, 300).map(n => normNome(n)).filter(Boolean);
      if (m) this._salaOk?.(true);
      return;
    }
    if (!m) return;
    if (nome.startsWith("up/")) { if (this.ehHost) this.recebeUp(nome.slice(3), m); return; }
    if (nome.startsWith("sai/")) { this.jogadores.delete(m.i); this.g.jogadores?.(this.jogadores); return; }
    switch (nome) {
      case "estado":
        if (m.h !== this.id) {
          if (this.ehHost && m.h < this.id) this.deixaDeSerHost();   // dois anfitriões: fica o de id menor
          if (!this.ehHost) this.aplicaEstado(m);
        }
        break;
      case "mundo":
        if (m.h === this.id) break;
        if (m.ini) this.inicio = m.ini;
        if (typeof m.d === "string" && (m.h !== this._hostMundo || m.v > this.versaoMundo)) {
          this._hostMundo = m.h;
          this.versaoMundo = m.v;
          this.mundo().importa(m.d);
          const agora = Date.now();
          this.pendentes = this.pendentes.filter(p => agora - p.quando < 2500);
          for (const p of this.pendentes) this.g.edicao?.(p.x, p.y, p.z, p.b, this.id, true);
          this.g.mundo?.();
        }
        break;
      case "edit":
        if (m.i === this.id || !Array.isArray(m.e)) break;
        for (const e of m.e.slice(0, 500)) if (Array.isArray(e) && e.length === 4) this.g.edicao?.(...e.map(Number), m.i, false);
        if (this.ehHost) this.mundoMudou = true;
        break;
      case "chat":
        if (typeof m.t === "string") this.g.chat?.({ id: m.i, nome: String(m.n || "?").slice(0, 16), texto: m.t.slice(0, 200), aviso: !!m.a && m.i === this.hostId });
        break;
      case "evento":
        if (m.tipo === "pedevoo") { if (this.ehHost) this.daVoo(m.i); break; }
        if (m.i !== this.id) this.g.evento?.(m);
        break;
      case "expulso":
        if (m.i === this.id && m.por === this.hostId) { this.g.expulso?.(); this.cli.end(true); }
        break;
    }
  }

  aplicaEstado(m) {
    this.ultimoEstado = Date.now();
    if (m.h !== this.hostId) { this.hostId = m.h; }
    if (m.ini) this.inicio = m.ini;
    if ((m.md === "criativo" || m.md === "sobrevivencia") && m.md !== this.modo) { this.modo = m.md; this.g.modo?.(m.md); }
    const comb = !!m.cb;
    if (comb !== this.combate) { this.combate = comb; this.g.combate?.(comb); }
    if (Array.isArray(m.vo) && m.vo.length === 2 && !this.voo) { this.voo = [String(m.vo[0]), String(m.vo[1]).slice(0, 16)]; this.g.voo?.(this.voo); }
    const travar = !!m.lk;
    if (travar !== this.travado) { this.travado = travar; this.g.trava?.(travar); }
    const vistos = new Set();
    for (const linha of m.j || []) {
      const [id, x, y, z, yaw, pitch, v, f, b, ag, paz] = linha;
      vistos.add(id);
      const j = this.jogadores.get(id) || { n: "?", ap: null };
      j.p = [x, y, z]; j.r = [yaw, pitch]; j.v = v; j.f = f; j.b = b ? 1 : 0; j.a = ag ? 1 : 0; j.z = paz ? 1 : 0; j.visto = Date.now();
      if (m.i && m.i[id]) { j.n = String(m.i[id].n || "?").slice(0, 16); j.ap = m.i[id].ap; }
      this.jogadores.set(id, j);
    }
    for (const id of [...this.jogadores.keys()]) if (!vistos.has(id) && id !== this.id) this.jogadores.delete(id);
    this.g.jogadores?.(this.jogadores);
  }

  /** Chamado a cada segundo: se o anfitrião sumiu, o de id menor entre os que restaram assume. */
  vigia() {
    if (this.ehHost || !this.cli?.connected || !this.ultimoEstado) return;
    if (Date.now() - this.ultimoEstado < 4500) return;
    const ids = [...this.jogadores.keys(), this.id].filter(i => i !== this.hostId).sort();
    if (ids[0] === this.id) {
      this.g.chat?.({ id: "", nome: "Sala", texto: "O anfitrião saiu. Você assumiu a sala.", aviso: true });
      this.viraHost(false);
      this.mundoMudou = true;
    }
  }
}
