/**
 * Lê demandas coladas de uma planilha (Excel, Google Planilhas) ou de um documento (Word, Google Docs).
 * Funções puras: não acessam rede nem planilha. Cobertas por tests/importar.test.ts.
 *
 * Formatos aceitos:
 *  - Tabela com cabeçalho (Para | Demanda | Descrição | Prazo), em qualquer ordem e com nomes parecidos.
 *  - Tabela sem cabeçalho: o app descobre qual coluna é data, qual é pessoa e qual é o texto.
 *  - Lista de um documento: uma demanda por linha, ex.: "Lançar notas - até 15/03 - Professores MYP".
 */

export interface PessoaAlvo {
  email: string;
  nome: string;
  perfil: string;
  segmento: string;
  grupos: string[];
}

export interface DemandaLida {
  linha: number; // número da linha no texto original (1 = primeira)
  para: string; // como veio escrito
  emails: string[];
  titulo: string;
  descricao: string;
  prazo: string | null; // AAAA-MM-DD
  avisos: string[]; // não impedem a importação
  erros: string[]; // impedem a importação desta linha
}

export interface OpcoesLeitura {
  pessoas: PessoaAlvo[];
  paraPadrao: string; // usado quando a linha não diz para quem é
  prazoPadrao: string | null;
  hoje: string; // AAAA-MM-DD
  abertas?: { email: string; titulo: string }[]; // demandas abertas, para não duplicar
}

const normalizar = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();

// ---------- texto colado -> linhas e colunas ----------

/** Separa o texto em linhas e colunas. Tabulação (cópia de planilha) vem antes de ";" e "," (CSV). */
export function lerTextoColado(texto: string): string[][] {
  const limpo = texto.replace(/\r\n?/g, "\n").replace(/ /g, " ");
  const linhas = limpo.split("\n");
  const amostra = linhas.filter((l) => l.trim()).slice(0, 10);
  const separador = amostra.some((l) => l.includes("\t"))
    ? "\t"
    : amostra.length > 1 && amostra.every((l) => l.includes(";"))
      ? ";"
      : amostra.length > 1 && amostra.every((l) => l.includes(",")) && cabecalhoProvavel(amostra[0].split(","))
        ? ","
        : null;
  if (!separador) return linhas.map((l) => [l]);
  return linhas.map((l) => dividirCSV(l, separador));
}

function dividirCSV(linha: string, sep: string): string[] {
  const out: string[] = [];
  let atual = "";
  let aspas = false;
  for (let i = 0; i < linha.length; i++) {
    const c = linha[i];
    if (c === '"') {
      if (aspas && linha[i + 1] === '"') {
        atual += '"';
        i++;
      } else aspas = !aspas;
    } else if (c === sep && !aspas) {
      out.push(atual);
      atual = "";
    } else atual += c;
  }
  out.push(atual);
  return out.map((x) => x.trim());
}

// ---------- cabeçalho ----------

type Campo = "para" | "titulo" | "descricao" | "prazo";

const NOMES_COLUNA: Record<Campo, RegExp> = {
  para: /^(para|professor|professora|professores|responsavel|responsaveis|destinatario|destinatarios|quem|e-?mail|email|nome)$/,
  titulo: /^(titulo|demanda|demandas|pendencia|pendencias|tarefa|tarefas|o que|atividade|assunto|item)$/,
  descricao: /^(descricao|detalhes?|obs|observacao|observacoes|orientacao|orientacoes|como|instrucoes)$/,
  prazo: /^(prazo|data|entrega|data de entrega|vencimento|ate quando|data limite|limite)$/,
};

function campoDoCabecalho(celula: string): Campo | null {
  const n = normalizar(celula).replace(/[:.]/g, "");
  for (const campo of Object.keys(NOMES_COLUNA) as Campo[]) if (NOMES_COLUNA[campo].test(n)) return campo;
  return null;
}

function cabecalhoProvavel(celulas: string[]) {
  return celulas.filter((c) => campoDoCabecalho(c)).length >= 2 || celulas.some((c) => campoDoCabecalho(c) === "titulo");
}

// ---------- datas ----------

const MESES: Record<string, number> = {
  jan: 1, fev: 2, mar: 3, abr: 4, mai: 5, jun: 6, jul: 7, ago: 8, set: 9, out: 10, nov: 11, dez: 12,
};

function montarData(dia: number, mes: number, ano: number | null, hoje: string): string | null {
  if (mes < 1 || mes > 12 || dia < 1 || dia > 31) return null;
  let a = ano ?? Number(hoje.slice(0, 4));
  if (a < 100) a += 2000;
  const iso = `${a}-${String(mes).padStart(2, "0")}-${String(dia).padStart(2, "0")}`;
  // sem ano e já passou há mais de 2 meses: é do ano que vem (ex.: lista de fevereiro feita em dezembro)
  if (ano === null && Date.parse(iso) < Date.parse(hoje) - 60 * 86_400_000) return `${a + 1}${iso.slice(4)}`;
  return iso;
}

/** Encontra uma data no texto: 15/03, 15/03/2027, 2027-03-15, "15 de março", "15/mar". */
export function encontrarData(texto: string, hoje: string): { data: string; trecho: string } | null {
  const t = texto;
  let m = /(\d{4})-(\d{1,2})-(\d{1,2})/.exec(t);
  if (m) return { data: montarData(+m[3], +m[2], +m[1], hoje)!, trecho: m[0] };
  m = /\b(\d{1,2})[/.-](\d{1,2})(?:[/.-](\d{2,4}))?\b/.exec(t);
  if (m) {
    const d = montarData(+m[1], +m[2], m[3] ? +m[3] : null, hoje);
    if (d) return { data: d, trecho: m[0] };
  }
  m = /\b(\d{1,2})\s*(?:de\s+|\/\s*)?(jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)[a-zç]*\.?(?:\s*(?:de\s+)?(\d{4}))?/i.exec(normalizar(t));
  if (m) {
    const d = montarData(+m[1], MESES[m[2]], m[3] ? +m[3] : null, hoje);
    if (d) return { data: d, trecho: m[0] };
  }
  return null;
}

/** Converte uma célula de data (incluindo o número de série do Excel) em AAAA-MM-DD. */
export function lerCelulaData(valor: string, hoje: string): string | null {
  const v = valor.trim();
  if (!v) return null;
  if (/^\d{5}(\.\d+)?$/.test(v)) {
    const d = new Date(Date.UTC(1899, 11, 30) + Math.floor(Number(v)) * 86_400_000);
    return d.toISOString().slice(0, 10);
  }
  return encontrarData(v, hoje)?.data ?? null;
}

// ---------- destinatários ----------

const TODOS_PROFESSORES = /^(todos|todas|todos os professores|todas as professoras|professores|professoras|corpo docente|docentes|equipe)$/;
const TODO_MUNDO = /^(todo mundo|todos os colaboradores|colaboradores|toda a equipe|todos os funcionarios)$/;
const PERFIS: Record<string, string> = {
  coordenacao: "coordenacao", coordenadores: "coordenacao", coordenadora: "coordenacao", coordenador: "coordenacao",
  secretaria: "secretaria", direcao: "admin",
};

/** "Ana; Professores MYP; matemática" -> e-mails. O que não encontrar volta em naoEncontrados. */
export function resolverDestinatarios(texto: string, pessoas: PessoaAlvo[]): { emails: string[]; naoEncontrados: string[] } {
  const emails = new Set<string>();
  const naoEncontrados: string[] = [];
  const professores = pessoas.filter((p) => p.perfil === "professor");
  const partes = texto.split(/[;,\n/|]+|\s+e\s+/).map((x) => x.trim()).filter(Boolean);
  for (const parte of partes) {
    const n = normalizar(parte).replace(/^(prof\.?|profa\.?|professora?|teacher|mr\.?|ms\.?|mrs\.?)\s+/, "");
    const achar = (lista: PessoaAlvo[]) => lista.forEach((p) => emails.add(p.email));
    if (/@/.test(n)) {
      const p = pessoas.find((x) => x.email === n);
      if (p) emails.add(p.email);
      else naoEncontrados.push(parte);
      continue;
    }
    if (TODOS_PROFESSORES.test(n)) { achar(professores); continue; }
    if (TODO_MUNDO.test(n)) { achar(pessoas); continue; }
    if (PERFIS[n]) { achar(pessoas.filter((p) => p.perfil === PERFIS[n])); continue; }
    const seg = /^(?:(?:todos os )?professores(?: do| da| de)? )?(pyp|myp|dp)$/.exec(n);
    if (seg) { achar(professores.filter((p) => normalizar(p.segmento) === seg[1])); continue; }
    const grupo = n.replace(/^(?:(?:todos os )?professores(?: de| do| da)? )/, "");
    const doGrupo = pessoas.filter((p) => p.grupos.some((g) => normalizar(g) === grupo));
    if (doGrupo.length) { achar(doGrupo); continue; }
    const porNome =
      pessoas.filter((p) => normalizar(p.nome) === n).length
        ? pessoas.filter((p) => normalizar(p.nome) === n)
        : pessoas.filter((p) => normalizar(p.nome).startsWith(n + " ") || normalizar(p.nome).split(" ").includes(n));
    if (porNome.length === 1) { emails.add(porNome[0].email); continue; }
    naoEncontrados.push(porNome.length > 1 ? `${parte} (mais de uma pessoa com esse nome)` : parte);
  }
  return { emails: [...emails], naoEncontrados };
}

// ---------- leitura das demandas ----------

const MARCADOR = /^\s*(?:[-*•▪◦·]|\d{1,3}[.)]|[a-z][.)]|\[\s?[x ]?\])\s+/i;

/** Interpreta as linhas lidas (de texto colado ou de arquivo) como demandas. */
export function interpretarDemandas(linhas: string[][], o: OpcoesLeitura): DemandaLida[] {
  const preenchidas = linhas.map((cels, i) => ({ cels: cels.map((c) => (c ?? "").toString().trim()), n: i + 1 })).filter((l) => l.cels.some(Boolean));
  if (!preenchidas.length) return [];
  const largura = Math.max(...preenchidas.map((l) => l.cels.length));
  let corpo = preenchidas;
  let mapa: Partial<Record<Campo, number>> = {};

  if (largura > 1 && cabecalhoProvavel(preenchidas[0].cels)) {
    preenchidas[0].cels.forEach((c, i) => {
      const campo = campoDoCabecalho(c);
      if (campo && mapa[campo] === undefined) mapa[campo] = i;
    });
    corpo = preenchidas.slice(1);
  } else if (largura > 1) {
    mapa = adivinharColunas(preenchidas.map((l) => l.cels), o);
  }

  const abertas = new Set((o.abertas ?? []).map((a) => `${a.email}|${normalizar(a.titulo)}`));
  return corpo.map(({ cels, n }) => {
    const avisos: string[] = [];
    const erros: string[] = [];
    let titulo = "";
    let descricao = "";
    let para = "";
    let prazo: string | null = null;

    if (largura > 1) {
      titulo = mapa.titulo !== undefined ? cels[mapa.titulo] ?? "" : "";
      descricao = mapa.descricao !== undefined ? cels[mapa.descricao] ?? "" : "";
      para = mapa.para !== undefined ? cels[mapa.para] ?? "" : "";
      const celPrazo = mapa.prazo !== undefined ? cels[mapa.prazo] ?? "" : "";
      prazo = lerCelulaData(celPrazo, o.hoje);
      if (celPrazo && !prazo) avisos.push(`Não entendi a data "${celPrazo}"`);
    } else {
      // linha de documento: "Lançar notas - até 15/03 - Professores MYP"
      let texto = cels[0].replace(MARCADOR, "");
      const paraExplicito = /\b(?:para|responsavel|responsaveis|quem)\s*:\s*([^|;\n]+?)(?=\s+[-–|]\s+|$)/i.exec(normalizar(texto));
      const partes = texto.split(/\s+[-–|]\s+|\s*;\s*/).map((x) => x.trim()).filter(Boolean);
      const sobra: string[] = [];
      for (const parte of partes) {
        const semRotulo = parte.replace(/^(?:para|responsavel|responsáveis|responsável|quem)\s*:\s*/i, "");
        const data = encontrarData(parte, o.hoje);
        const ehData = data && normalizar(parte.replace(data.trecho, "")).replace(/^(ate|prazo|entrega|entregar ate|data|dia)\s*:?\s*$/, "") === "";
        if (!prazo && ehData) { prazo = data!.data; continue; }
        if (!para && (semRotulo !== parte || (partes.length > 1 && resolverDestinatarios(semRotulo, o.pessoas).naoEncontrados.length === 0))) {
          para = semRotulo;
          continue;
        }
        sobra.push(parte);
      }
      texto = sobra.join(" - ");
      if (!para && paraExplicito) {
        para = paraExplicito[1];
        // tira o "para: Fulano" do texto da demanda
        texto = texto.replace(/\s*[,(]?\s*\b(?:para|respons[aá]veis|respons[aá]vel|quem)\s*:\s*[^|;\n]*$/i, "").trim();
      }
      if (!prazo) {
        const d = encontrarData(texto, o.hoje);
        if (d && /\b(ate|prazo|entrega|entregar)\b/.test(normalizar(texto))) {
          prazo = d.data;
          texto = texto.replace(new RegExp(`\\s*\\(?\\b(?:até|ate|prazo:?|entrega:?|entregar até)\\s*${d.trecho.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&")}\\)?`, "i"), "").trim();
        }
      }
      const doisPontos = /^([^:]{3,80}):\s+(.+)$/.exec(texto);
      if (doisPontos && !/^https?$/i.test(doisPontos[1])) {
        titulo = doisPontos[1];
        descricao = doisPontos[2];
      } else titulo = texto;
    }

    titulo = titulo.replace(/\s+/g, " ").trim().slice(0, 200);
    if (!titulo) erros.push("Sem o texto da demanda");
    if (!prazo && o.prazoPadrao) prazo = o.prazoPadrao;
    if (!prazo) avisos.push("Sem prazo");
    else if (prazo < o.hoje) avisos.push("Prazo já passou");

    const alvo = para || o.paraPadrao;
    const { emails, naoEncontrados } = alvo ? resolverDestinatarios(alvo, o.pessoas) : { emails: [], naoEncontrados: [] };
    if (!alvo) erros.push("Não diz para quem é");
    else if (!emails.length) erros.push(`Não encontrei: ${naoEncontrados.join(", ")}`);
    else if (naoEncontrados.length) avisos.push(`Não encontrei: ${naoEncontrados.join(", ")}`);

    const repetidos = emails.filter((e) => abertas.has(`${e}|${normalizar(titulo)}`));
    if (repetidos.length) avisos.push(`${repetidos.length === emails.length ? "Já existe" : `${repetidos.length} já têm`} uma demanda aberta igual (não será repetida)`);

    return {
      linha: n,
      para: alvo,
      emails: emails.filter((e) => !repetidos.includes(e)),
      titulo,
      descricao: descricao.trim().slice(0, 1000),
      prazo,
      avisos,
      erros: erros.length ? erros : emails.length && repetidos.length === emails.length ? ["Já existe para todos"] : [],
    };
  });
}

/** Tabela sem cabeçalho: a coluna com datas é o prazo, a que vira pessoas é o "para", a de texto mais longo é a demanda. */
function adivinharColunas(linhas: string[][], o: OpcoesLeitura): Partial<Record<Campo, number>> {
  const largura = Math.max(...linhas.map((l) => l.length));
  const notas = Array.from({ length: largura }, (_, i) => {
    const cels = linhas.map((l) => l[i] ?? "").filter(Boolean);
    const total = Math.max(1, cels.length);
    return {
      i,
      data: cels.filter((c) => lerCelulaData(c, o.hoje) && c.length <= 25).length / total,
      pessoa: cels.filter((c) => resolverDestinatarios(c, o.pessoas).emails.length && !resolverDestinatarios(c, o.pessoas).naoEncontrados.length).length / total,
      tamanho: cels.reduce((s, c) => s + c.length, 0) / total,
    };
  });
  const mapa: Partial<Record<Campo, number>> = {};
  const usar = (campo: Campo, cand?: { i: number }) => cand && (mapa[campo] = cand.i);
  usar("prazo", notas.filter((x) => x.data >= 0.6).sort((a, b) => b.data - a.data)[0]);
  usar("para", notas.filter((x) => x.i !== mapa.prazo && x.pessoa >= 0.6).sort((a, b) => b.pessoa - a.pessoa)[0]);
  const texto = notas.filter((x) => x.i !== mapa.prazo && x.i !== mapa.para).sort((a, b) => b.tamanho - a.tamanho);
  // a demanda costuma vir antes da descrição; entre as duas colunas de texto, a primeira vira o título
  const [a, b] = texto.slice(0, 2).sort((x, y) => x.i - y.i);
  usar("titulo", a);
  usar("descricao", b);
  return mapa;
}
