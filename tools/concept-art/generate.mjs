#!/usr/bin/env node
// Gera artes conceituais a partir de prompts.json usando uma API de imagem.
//
// Provedores (escolhidos pela variável de ambiente presente):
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

const provider = process.env.GEMINI_API_KEY ? 'gemini' : process.env.OPENAI_API_KEY ? 'openai' : null;
if (!provider) {
  console.error('Defina GEMINI_API_KEY ou OPENAI_API_KEY no ambiente.');
  process.exit(1);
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

async function generate(img, prompt) {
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
    const file = path.join(outDir, variants > 1 ? `${img.id}_v${v}.png` : `${img.id}.png`);
    if (!force && (await exists(file))) { console.log(`= ${path.basename(file)} (já existe)`); continue; }
    process.stdout.write(`> ${path.basename(file)} [${provider}] ... `);
    try {
      await writeFile(file, await generate(img, prompt));
      console.log('ok');
    } catch (e) {
      console.log('ERRO');
      console.error(`  ${e.message}`);
    }
  }
}
