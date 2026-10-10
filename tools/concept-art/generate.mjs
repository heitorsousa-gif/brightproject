#!/usr/bin/env node
// Gera artes conceituais a partir de prompts.json usando uma API de imagem.
//
// Provedores (escolhidos pela variável de ambiente presente):
//   POLLINATIONS_API_KEY -> Pollinations (gen.pollinations.ai). Modelo em POLLINATIONS_MODEL
//                      (padrão "flux"; liste os disponíveis com --list-models)
//   GEMINI_API_KEY  -> Google. Modelo em GEMINI_IMAGE_MODEL:
//                      "gemini-3-pro-image" (padrão; aceita imagens de referência de estilo)
//                      "gemini-2.5-flash-image" / "gemini-3.1-flash-image" (mais rápidos)
//                      "imagen-4.0-generate-001" / "imagen-4.0-ultra-generate-001"
//   OPENAI_API_KEY  -> OpenAI Images (gpt-image-1 ou dall-e-3, via OPENAI_IMAGE_MODEL)
//
// Referências de estilo: coloque imagens em tools/concept-art/refs/ com o nome
// do campo "ref" do prompt (ex.: refs/ref_swamp_forest.jpg). Com o modelo
// Gemini Flash Image elas são enviadas junto como guia de composição e luz.
//
// Uso:
//   npm run concept:gen                          # gera tudo que ainda não existe
//   npm run concept:gen -- hero_01_mirante_centro # ids específicos
//   npm run concept:gen -- --force --variants=3 hero_02_parque_alagado
import { readFile, writeFile, mkdir, access, readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.resolve(here, '../../docs/concept/generated');
const refsDir = path.join(here, 'refs');
const args = process.argv.slice(2);
const force = args.includes('--force');
const variants = Number((args.find((a) => a.startsWith('--variants=')) || '--variants=1').split('=')[1]);
const only = args.filter((a) => !a.startsWith('--'));

const spec = JSON.parse(await readFile(path.join(here, 'prompts.json'), 'utf8'));
await mkdir(outDir, { recursive: true });

const POLL_KEY = process.env.POLLINATIONS_API_KEY || process.env.POLLINATIONS_TOKEN;
const POLL_BASE = 'https://gen.pollinations.ai';
const provider = POLL_KEY ? 'pollinations' : process.env.GEMINI_API_KEY ? 'gemini' : process.env.OPENAI_API_KEY ? 'openai' : null;
if (!provider) {
  console.error('Defina POLLINATIONS_API_KEY, GEMINI_API_KEY ou OPENAI_API_KEY no ambiente.');
  process.exit(1);
}

if (args.includes('--list-models')) {
  if (provider !== 'pollinations') { console.error('--list-models só para Pollinations.'); process.exit(1); }
  const res = await fetch(`${POLL_BASE}/image/models`, { headers: { Authorization: `Bearer ${POLL_KEY}` } });
  console.log(JSON.stringify(await res.json(), null, 2));
  process.exit(0);
}

const POLL_SIZES = { '16:9': [1920, 1080], '3:4': [1152, 1536], '1:1': [1280, 1280] };

async function genPollinations(prompt, aspect, seed) {
  const model = process.env.POLLINATIONS_MODEL || 'flux';
  const [width, height] = POLL_SIZES[aspect] || POLL_SIZES['1:1'];
  const qs = new URLSearchParams({ model, width, height, seed: String(seed), nologo: 'true', enhance: 'false', safe: 'false' });
  const url = `${POLL_BASE}/image/${encodeURIComponent(prompt)}?${qs}`;
  const res = await fetch(url, { headers: { Authorization: `Bearer ${POLL_KEY}` } });
  if (!res.ok) throw new Error(`Pollinations ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const type = res.headers.get('content-type') || '';
  if (!type.startsWith('image/')) throw new Error(`Pollinations devolveu ${type}: ${(await res.text()).slice(0, 200)}`);
  return Buffer.from(await res.arrayBuffer());
}

const OPENAI_SIZES = {
  'gpt-image-1': { '16:9': '1536x1024', '3:4': '1024x1536', '1:1': '1024x1024' },
  'dall-e-3': { '16:9': '1792x1024', '3:4': '1024x1792', '1:1': '1024x1024' },
};

async function findRef(name) {
  if (!name) return null;
  try {
    const files = await readdir(refsDir);
    const f = files.find((x) => x.startsWith(name + '.'));
    if (!f) return null;
    const ext = path.extname(f).slice(1).toLowerCase();
    const mime = ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg';
    return { mime, data: (await readFile(path.join(refsDir, f))).toString('base64') };
  } catch {
    return null;
  }
}

async function genOpenAI(prompt, aspect) {
  const model = process.env.OPENAI_IMAGE_MODEL || 'gpt-image-1';
  const size = (OPENAI_SIZES[model] || OPENAI_SIZES['gpt-image-1'])[aspect] || '1024x1024';
  const body = { model, prompt, size, n: 1 };
  if (model === 'dall-e-3') { body.quality = 'hd'; body.response_format = 'b64_json'; }
  if (model === 'gpt-image-1') body.quality = 'high';
  const res = await fetch('https://api.openai.com/v1/images/generations', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.OPENAI_API_KEY}` },
    body: JSON.stringify(body),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(`OpenAI ${res.status}: ${json.error?.message || JSON.stringify(json)}`);
  return Buffer.from(json.data[0].b64_json, 'base64');
}

async function genImagen(model, prompt, aspect) {
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:predict`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
    body: JSON.stringify({ instances: [{ prompt }], parameters: { sampleCount: 1, aspectRatio: aspect } }),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(`Imagen ${res.status}: ${json.error?.message || JSON.stringify(json)}`);
  return Buffer.from(json.predictions[0].bytesBase64Encoded, 'base64');
}

async function genGeminiFlash(model, prompt, aspect, ref) {
  const parts = [];
  if (ref) {
    parts.push({ text: 'Use the attached image ONLY as a reference for art style, rendering quality, lighting, color grading and composition. Do not copy its location, characters or logos. Create a completely new scene:' });
    parts.push({ inline_data: { mime_type: ref.mime, data: ref.data } });
  }
  parts.push({ text: prompt });
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
    body: JSON.stringify({
      contents: [{ parts }],
      generationConfig: {
        responseModalities: ['IMAGE'],
        imageConfig: { aspectRatio: aspect, ...(model.includes('pro') || model.includes('3.1') ? { imageSize: process.env.GEMINI_IMAGE_SIZE || '2K' } : {}) },
      },
    }),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(`Gemini ${res.status}: ${json.error?.message || JSON.stringify(json)}`);
  const img = json.candidates?.[0]?.content?.parts?.find((p) => p.inlineData || p.inline_data);
  if (!img) throw new Error(`Gemini não devolveu imagem: ${JSON.stringify(json).slice(0, 300)}`);
  return Buffer.from((img.inlineData || img.inline_data).data, 'base64');
}

async function generate(img, prompt, variant = 1) {
  if (provider === 'pollinations') return genPollinations(prompt, img.aspect, 1852 + variant * 97);
  if (provider === 'openai') return genOpenAI(prompt, img.aspect);
  const model = process.env.GEMINI_IMAGE_MODEL || 'gemini-3-pro-image';
  if (model.startsWith('imagen')) return genImagen(model, prompt, img.aspect);
  return genGeminiFlash(model, prompt, img.aspect, await findRef(img.ref || (img.id.startsWith('char_') ? 'ref_joel_costume' : null)));
}

const exists = (p) => access(p).then(() => true, () => false);

for (const img of spec.images) {
  if (only.length && !only.includes(img.id)) continue;
  const isChar = img.id.startsWith('char_') || img.id.startsWith('inf_');
  const prompt = isChar
    ? [img.prompt, spec.character_style].join(' ')
    : [img.prompt, spec.setting, spec.style].join(' ');
  for (let v = 1; v <= variants; v++) {
    const base = path.join(outDir, variants > 1 ? `${img.id}_v${v}` : img.id);
    const found = (await Promise.all(['.jpg', '.png', '.webp'].map(async (e) => ((await exists(base + e)) ? base + e : null)))).find(Boolean);
    const file = found || base + '.png';
    if (!force && found) { console.log(`= ${path.basename(file)} (já existe)`); continue; }
    process.stdout.write(`> ${path.basename(file)} [${provider}] ... `);
    try {
      const buf = await generate(img, prompt, v);
      const ext = buf[0] === 0xff && buf[1] === 0xd8 ? '.jpg' : buf[0] === 0x89 ? '.png' : buf.slice(8, 12).toString() === 'WEBP' ? '.webp' : '.png';
      await writeFile(base + ext, buf);
      console.log('ok', path.basename(base + ext));
    } catch (e) {
      console.log('ERRO');
      console.error(`  ${e.message}`);
    }
  }
}
