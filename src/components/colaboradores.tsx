"use client";

import { useMemo, useState } from "react";
import { Check, Copy, Mail, MessageCircle, Phone, Search } from "lucide-react";
import { campo, cx } from "./ui";

export interface Contato {
  nome: string;
  email: string;
  setor: string;
  cargo: string;
  ramal: string;
  telefone: string;
  grupos: string[];
}

const normalizar = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

function iniciais(nome: string) {
  const p = nome.trim().split(/\s+/);
  return ((p[0]?.[0] ?? "") + (p.length > 1 ? p[p.length - 1][0] : "")).toUpperCase();
}

/** Número para o link do WhatsApp: só dígitos, com 55 na frente quando vier sem o código do país. */
function whatsapp(telefone: string) {
  const d = telefone.replace(/\D/g, "");
  return d.length === 10 || d.length === 11 ? `55${d}` : d;
}

function BotaoCopiar({ texto }: { texto: string }) {
  const [ok, setOk] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(texto);
          setOk(true);
          setTimeout(() => setOk(false), 1500);
        } catch {
          /* sem permissão de área de transferência: o e-mail continua visível para copiar à mão */
        }
      }}
      className="inline-flex size-8 items-center justify-center rounded-lg text-muted hover:bg-surface-2 hover:text-text"
      title="Copiar e-mail"
    >
      {ok ? <Check className="size-4 text-success" aria-hidden /> : <Copy className="size-4" aria-hidden />}
      <span className="sr-only">Copiar e-mail</span>
    </button>
  );
}

const acao =
  "inline-flex items-center gap-1.5 rounded-lg border border-line px-2.5 py-1.5 text-xs font-medium text-text hover:bg-surface-2";

export function Diretorio({ contatos, meuEmail }: { contatos: Contato[]; meuEmail: string }) {
  const [busca, setBusca] = useState("");
  const [setor, setSetor] = useState("");
  const setores = useMemo(() => [...new Set(contatos.map((c) => c.setor))], [contatos]);

  const grupos = useMemo(() => {
    const termos = normalizar(busca).split(/\s+/).filter(Boolean);
    const filtrados = contatos.filter((c) => {
      if (setor && c.setor !== setor) return false;
      const texto = normalizar(`${c.nome} ${c.cargo} ${c.setor} ${c.email} ${c.ramal} ${c.grupos.join(" ")}`);
      return termos.every((t) => texto.includes(t));
    });
    return setores
      .map((s) => [s, filtrados.filter((c) => c.setor === s)] as const)
      .filter(([, lista]) => lista.length > 0);
  }, [busca, setor, contatos, setores]);

  const chip = (ativo: boolean) =>
    cx(
      "whitespace-nowrap rounded-full px-3 py-1.5 text-sm font-medium transition",
      ativo ? "bg-ink text-white dark:bg-accent dark:text-on-accent" : "border border-line bg-surface text-muted hover:text-text",
    );

  return (
    <>
      <div className="relative mb-3 max-w-md">
        <Search className="pointer-events-none absolute top-2.5 left-3 size-4 text-muted" aria-hidden />
        <input
          id="busca-colaboradores"
          type="search"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          placeholder="Buscar por nome, cargo, setor ou disciplina"
          className={cx(campo, "pl-9")}
        />
      </div>
      <div className="-mx-1 mb-5 flex gap-1 overflow-x-auto px-1 pb-1">
        <button type="button" onClick={() => setSetor("")} className={chip(!setor)}>
          Todos
        </button>
        {setores.map((s) => (
          <button key={s} type="button" onClick={() => setSetor(s === setor ? "" : s)} className={chip(s === setor)}>
            {s}
          </button>
        ))}
      </div>

      {grupos.length === 0 ? (
        <p className="text-sm text-muted">Ninguém encontrado. Tente outro nome ou tire o filtro de setor.</p>
      ) : (
        <div className="space-y-6">
          {grupos.map(([nomeSetor, lista]) => (
            <section key={nomeSetor}>
              <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-muted">
                {nomeSetor} <span className="font-normal tabular-nums">· {lista.length}</span>
              </h2>
              <ul className="grid grid-cols-1 gap-2 md:grid-cols-2">
                {lista.map((c) => (
                  <li key={c.email} className="min-w-0 rounded-2xl border border-line bg-surface p-3.5">
                    <div className="flex items-start gap-3">
                      <span
                        className="flex size-11 shrink-0 items-center justify-center rounded-full bg-accent-soft text-sm font-semibold text-accent-strong"
                        aria-hidden
                      >
                        {iniciais(c.nome)}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="font-medium">
                          {c.nome}
                          {c.email === meuEmail && <span className="ml-1.5 text-xs font-normal text-muted">(você)</span>}
                        </p>
                        {c.cargo && <p className="text-sm text-muted">{c.cargo}</p>}
                        <div className="mt-1 flex items-center gap-1">
                          <span className="min-w-0 truncate text-sm select-all">{c.email}</span>
                          <BotaoCopiar texto={c.email} />
                        </div>
                        {(c.ramal || c.telefone) && (
                          <p className="text-sm text-muted">
                            {c.ramal && <>Ramal {c.ramal}</>}
                            {c.ramal && c.telefone && " · "}
                            {c.telefone && <span className="select-all">{c.telefone}</span>}
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      <a href={`mailto:${c.email}`} className={acao}>
                        <Mail className="size-3.5" aria-hidden /> E-mail
                      </a>
                      {c.telefone && (
                        <>
                          <a href={`tel:${c.telefone.replace(/[^\d+]/g, "")}`} className={acao}>
                            <Phone className="size-3.5" aria-hidden /> Ligar
                          </a>
                          <a href={`https://wa.me/${whatsapp(c.telefone)}`} target="_blank" rel="noreferrer" className={acao}>
                            <MessageCircle className="size-3.5" aria-hidden /> WhatsApp
                          </a>
                        </>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </>
  );
}
