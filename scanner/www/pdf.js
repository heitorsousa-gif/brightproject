// Gerador de PDF mínimo para páginas JPEG.
// Os JPEGs entram no PDF como estão (filtro DCTDecode), sem recomprimir,
// e o arquivo final é um Blob composto pelos próprios Blobs do armazenamento:
// livros de 300 páginas não precisam caber na memória de uma vez.

const enc = new TextEncoder();

// Lê largura, altura e número de componentes do cabeçalho JPEG (marcador SOF).
export async function jpegInfo(blob) {
  const head = new Uint8Array(await blob.slice(0, Math.min(blob.size, 256 * 1024)).arrayBuffer());
  let i = 2;
  while (i < head.length - 9) {
    if (head[i] !== 0xff) { i++; continue; }
    const m = head[i + 1];
    if (m === 0xd8 || (m >= 0xd0 && m <= 0xd7) || m === 0x01 || m === 0xff) { i += m === 0xff ? 1 : 2; continue; }
    const len = (head[i + 2] << 8) | head[i + 3];
    if ((m >= 0xc0 && m <= 0xc3) || (m >= 0xc5 && m <= 0xc7) || (m >= 0xc9 && m <= 0xcb) || (m >= 0xcd && m <= 0xcf)) {
      return { h: (head[i + 5] << 8) | head[i + 6], w: (head[i + 7] << 8) | head[i + 8], comps: head[i + 9] };
    }
    i += 2 + len;
  }
  throw new Error('JPEG inválido');
}

function pdfString(s) {
  // Texto em UTF-16BE com BOM, em hexadecimal: aceita acentos.
  let hex = 'FEFF';
  for (const ch of s) {
    const c = ch.codePointAt(0);
    if (c > 0xffff) {
      const v = c - 0x10000;
      hex += (0xd800 + (v >> 10)).toString(16).padStart(4, '0') + (0xdc00 + (v & 0x3ff)).toString(16).padStart(4, '0');
    } else hex += c.toString(16).padStart(4, '0');
  }
  return '<' + hex.toUpperCase() + '>';
}

/**
 * images: [{blob, w, h, comps}] na ordem das páginas.
 * Cada página tem o lado maior com 842 pt (A4) e a proporção da imagem.
 */
export function buildPdf(images, title) {
  const parts = [];
  const offsets = [];
  let pos = 0;
  const push = (x) => {
    if (typeof x === 'string') x = enc.encode(x);
    parts.push(x);
    pos += x instanceof Blob ? x.size : x.byteLength;
  };
  const obj = (n) => { offsets[n] = pos; };

  // Cabeçalho; a segunda linha tem bytes > 127 para marcar o arquivo como binário.
  push(new Uint8Array([...enc.encode('%PDF-1.4\n%'), 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]));

  const n = images.length;
  // Objetos: 1 catálogo, 2 páginas, 3 info, depois 3 por página (page, content, image)
  const pageObj = (i) => 4 + i * 3;
  const kids = images.map((_, i) => `${pageObj(i)} 0 R`).join(' ');

  obj(1); push('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');
  obj(2); push(`2 0 obj\n<< /Type /Pages /Count ${n} /Kids [${kids}] >>\nendobj\n`);
  const d = new Date();
  const pad = (v) => String(v).padStart(2, '0');
  const date = `D:${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
  obj(3); push(`3 0 obj\n<< /Title ${pdfString(title || 'Digitalização')} /Producer ${pdfString('Scanner de Livros')} /CreationDate (${date}) >>\nendobj\n`);

  images.forEach((img, i) => {
    const p = pageObj(i), c = p + 1, im = p + 2;
    const long = 842;
    const k = long / Math.max(img.w, img.h);
    const pw = +(img.w * k).toFixed(2), ph = +(img.h * k).toFixed(2);
    obj(p);
    push(`${p} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pw} ${ph}] /Resources << /XObject << /Im0 ${im} 0 R >> /ProcSet [/PDF /ImageC /ImageB] >> /Contents ${c} 0 R >>\nendobj\n`);
    const stream = `q ${pw} 0 0 ${ph} 0 0 cm /Im0 Do Q`;
    obj(c);
    push(`${c} 0 obj\n<< /Length ${stream.length} >>\nstream\n${stream}\nendstream\nendobj\n`);
    const cs = img.comps === 1 ? '/DeviceGray' : img.comps === 4 ? '/DeviceCMYK' : '/DeviceRGB';
    const decode = img.comps === 4 ? ' /Decode [1 0 1 0 1 0 1 0]' : '';
    obj(im);
    push(`${im} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${img.w} /Height ${img.h} /ColorSpace ${cs} /BitsPerComponent 8 /Filter /DCTDecode${decode} /Length ${img.blob.size} >>\nstream\n`);
    push(img.blob);
    push('\nendstream\nendobj\n');
  });

  const total = 4 + n * 3;
  const xref = pos;
  let x = `xref\n0 ${total}\n0000000000 65535 f \n`;
  for (let i = 1; i < total; i++) x += String(offsets[i]).padStart(10, '0') + ' 00000 n \n';
  push(x);
  push(`trailer\n<< /Size ${total} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return new Blob(parts, { type: 'application/pdf' });
}

// Divide a lista em grupos cujo tamanho somado não passe de maxBytes.
export function splitBySize(images, maxBytes) {
  const groups = [];
  let cur = [], size = 0;
  for (const img of images) {
    const s = img.blob.size + 600;
    if (cur.length && size + s > maxBytes) { groups.push(cur); cur = []; size = 0; }
    cur.push(img); size += s;
  }
  if (cur.length) groups.push(cur);
  return groups;
}
