import "server-only";
import type { Armazenamento } from "./armazenamento";
import { ArmazenamentoLocal } from "./local";
import { ArmazenamentoSheets } from "./sheets";

const g = globalThis as unknown as { __armazenamento?: Armazenamento };

/** Usa o Google Sheets quando GOOGLE_SHEETS_ID estiver configurado; senão, a planilha local de exemplo. */
export function armazenamento(): Armazenamento {
  if (!g.__armazenamento) {
    const id = process.env.GOOGLE_SHEETS_ID;
    g.__armazenamento = id ? new ArmazenamentoSheets(id) : new ArmazenamentoLocal();
  }
  return g.__armazenamento;
}
