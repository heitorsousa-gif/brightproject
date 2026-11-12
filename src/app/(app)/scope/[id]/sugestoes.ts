export interface Candidato {
  c: string;
  t: string;
  ut?: string;
}

const PARADAS = new Set(
  "para pelo pela como com sem sobre entre uma umas uns dos das nos nas que ser mais the and with from into this that aula aulas unidade alunos aluno".split(" "),
);
const palavras = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((p) => p.length > 3 && !PARADAS.has(p))
    .map((p) => p.slice(0, 6));

/** Habilidades da BNCC (já filtradas por série e componente) mais parecidas com o texto do professor. */
export function sugerirBNCC(texto: string, candidatos: Candidato[], ja: string[], n = 5): Candidato[] {
  const alvo = new Set(palavras(texto));
  if (!alvo.size) return [];
  return candidatos
    .filter((c) => !ja.includes(c.c))
    .map((c) => ({ c, pontos: palavras(`${c.t} ${c.ut ?? ""}`).filter((p) => alvo.has(p)).length }))
    .filter((x) => x.pontos > 0)
    .sort((a, b) => b.pontos - a.pontos)
    .slice(0, n)
    .map((x) => x.c);
}
