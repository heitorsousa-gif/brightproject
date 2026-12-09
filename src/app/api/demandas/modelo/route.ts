import { usuarioOuNulo } from "@/lib/sessao";

/** Modelo de planilha para lançar demandas em lote (abre no Excel e no Google Planilhas). */
export async function GET() {
  const u = await usuarioOuNulo();
  if (!u?.gestao) return new Response("Não autorizado", { status: 401 });
  const linhas = [
    ["Para", "Demanda", "Descrição", "Prazo"],
    ["Professores MYP", "Entregar unit planner do 1º trimestre", "No Drive da coordenação", "15/03/2027"],
    ["Todos os professores", "Atualizar diário de classe", "Frequência de fevereiro", "05/03/2027"],
    ["Ana Ribeiro; Diego Alves", "Corrigir avaliação diagnóstica", "", "26/02/2027"],
    ["Matemática", "Enviar proposta da olimpíada", "Formulário da coordenação", "10/04/2027"],
  ];
  const csv = "﻿" + linhas.map((l) => l.map((c) => (/[;"\n]/.test(c) ? `"${c.replace(/"/g, '""')}"` : c)).join(";")).join("\r\n");
  return new Response(csv, {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="modelo-demandas.csv"' },
  });
}
