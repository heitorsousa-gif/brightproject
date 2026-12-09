"use client";

import { useEffect, useState } from "react";
import { BellOff, BellRing, Send, Share, SquarePlus } from "lucide-react";
import { classeBotao, cx } from "./ui";

type Estado = "carregando" | "sem-suporte" | "ios-instalar" | "negado" | "desligado" | "ligado";

function chaveParaBytes(base64: string) {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const bruto = atob((base64 + padding).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(bruto, (c) => c.charCodeAt(0));
}

function nomeDispositivo() {
  const ua = navigator.userAgent;
  const so = /iPhone|iPad/.test(ua) ? "iPhone/iPad" : /Android/.test(ua) ? "Android" : /Mac/.test(ua) ? "Mac" : /Windows/.test(ua) ? "Windows" : /CrOS/.test(ua) ? "Chromebook" : "Navegador";
  const nav = /Edg\//.test(ua) ? "Edge" : /Chrome\//.test(ua) ? "Chrome" : /Firefox\//.test(ua) ? "Firefox" : /Safari\//.test(ua) ? "Safari" : "";
  return [so, nav].filter(Boolean).join(" · ");
}

export function useNotificacoes(chavePublica: string) {
  const [estado, setEstado] = useState<Estado>("carregando");
  const [mensagem, setMensagem] = useState("");

  useEffect(() => {
    (async () => {
      const ios = /iPhone|iPad|iPod/.test(navigator.userAgent);
      const instalado = window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone;
      if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
        setEstado(ios && !instalado ? "ios-instalar" : "sem-suporte");
        return;
      }
      if (Notification.permission === "denied") return setEstado("negado");
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      setEstado(sub && Notification.permission === "granted" ? "ligado" : "desligado");
    })().catch(() => setEstado("sem-suporte"));
  }, []);

  async function ligar() {
    try {
      await ligarInterno();
    } catch (e) {
      console.error(e);
      setMensagem("Este navegador não conseguiu ativar as notificações. Tente pelo Chrome ou pelo app instalado.");
    }
  }

  async function ligarInterno() {
    setMensagem("");
    if (!chavePublica) return setMensagem("As notificações ainda não foram configuradas no servidor (chaves VAPID).");
    const permissao = await Notification.requestPermission();
    if (permissao !== "granted") return setEstado(permissao === "denied" ? "negado" : "desligado");
    const reg = await navigator.serviceWorker.ready;
    const sub =
      (await reg.pushManager.getSubscription()) ??
      (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: chaveParaBytes(chavePublica) }));
    const r = await fetch("/api/push/inscricao", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ inscricao: sub.toJSON(), dispositivo: nomeDispositivo() }),
    });
    if (!r.ok) return setMensagem("Não foi possível salvar. Tente de novo.");
    setEstado("ligado");
    setMensagem("Notificações ligadas neste aparelho.");
  }

  async function desligar() {
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription();
    if (sub) {
      await fetch("/api/push/inscricao", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ endpoint: sub.endpoint }),
      });
      await sub.unsubscribe();
    }
    setEstado("desligado");
    setMensagem("Notificações desligadas neste aparelho.");
  }

  async function testar() {
    const r = await fetch("/api/push/teste", { method: "POST" });
    const j = await r.json().catch(() => ({}));
    setMensagem(j.enviados ? "Notificação de teste enviada." : j.erro ?? "Nada foi enviado. Ligue as notificações primeiro.");
  }

  return { estado, mensagem, ligar, desligar, testar };
}

function InstrucoesIOS() {
  return (
    <ol className="mt-2 space-y-1.5 text-sm text-muted">
      <li className="flex items-center gap-2">
        1. No Safari, toque em <Share className="size-4 text-info" aria-label="Compartilhar" />
      </li>
      <li className="flex items-center gap-2">
        2. Escolha <b className="text-text">Adicionar à Tela de Início</b> <SquarePlus className="size-4" aria-hidden />
      </li>
      <li>3. Abra o app pelo ícone novo e ligue as notificações.</li>
    </ol>
  );
}

/** Faixa compacta para a tela inicial. Some quando as notificações já estão ligadas. */
export function FaixaNotificacoes({ chavePublica, titulo = "Receba suas pendências e o lembrete do ponto no celular" }: { chavePublica: string; titulo?: string }) {
  const { estado, mensagem, ligar } = useNotificacoes(chavePublica);
  if (estado === "ligado" || estado === "carregando" || estado === "sem-suporte") return null;
  return (
    <div className="mb-5 rounded-2xl border border-accent/40 bg-accent-soft p-4">
      <div className="flex items-start gap-3">
        <BellRing className="mt-0.5 size-5 shrink-0 text-accent-strong" aria-hidden />
        <div className="min-w-0 flex-1">
          <p className="font-medium">{titulo}</p>
          {estado === "ios-instalar" ? (
            <InstrucoesIOS />
          ) : estado === "negado" ? (
            <p className="mt-1 text-sm text-muted">As notificações estão bloqueadas. Libere nas configurações do navegador.</p>
          ) : (
            <p className="mt-1 text-sm text-muted">Só chegam em dias úteis, dentro do horário de trabalho.</p>
          )}
          {mensagem && <p className="mt-2 text-sm text-danger">{mensagem}</p>}
        </div>
        {estado === "desligado" && (
          <button onClick={ligar} className={classeBotao("primario", "shrink-0")}>
            Ativar
          </button>
        )}
      </div>
    </div>
  );
}

/** Painel completo para a tela de Avisos. */
export function PainelNotificacoes({ chavePublica }: { chavePublica: string }) {
  const { estado, mensagem, ligar, desligar, testar } = useNotificacoes(chavePublica);
  const ligado = estado === "ligado";
  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        <span
          className={cx(
            "inline-flex items-center gap-2 rounded-full px-3 py-1 text-sm font-medium",
            ligado ? "bg-success-soft text-success" : "bg-surface-2 text-muted",
          )}
        >
          {ligado ? <BellRing className="size-4" aria-hidden /> : <BellOff className="size-4" aria-hidden />}
          {estado === "carregando" ? "Verificando..." : ligado ? "Ligadas neste aparelho" : "Desligadas neste aparelho"}
        </span>
        {estado === "desligado" && (
          <button onClick={ligar} className={classeBotao("primario")}>
            Ligar notificações
          </button>
        )}
        {ligado && (
          <>
            <button onClick={testar} className={classeBotao("secundario")}>
              <Send className="size-4" aria-hidden /> Enviar teste
            </button>
            <button onClick={desligar} className={classeBotao("fantasma")}>
              Desligar
            </button>
          </>
        )}
      </div>
      {estado === "ios-instalar" && <InstrucoesIOS />}
      {estado === "negado" && (
        <p className="mt-2 text-sm text-muted">
          O navegador bloqueou as notificações deste site. Libere em Configurações do navegador, Notificações.
        </p>
      )}
      {estado === "sem-suporte" && (
        <p className="mt-2 text-sm text-muted">Este navegador não aceita notificações. Use Chrome, Edge, Firefox ou o Safari com o app instalado.</p>
      )}
      {mensagem && <p className="mt-2 text-sm text-muted">{mensagem}</p>}
    </div>
  );
}
