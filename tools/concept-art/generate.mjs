#!/usr/bin/env node
// Gera artes conceituais a partir de prompts.json usando uma API de imagem.
//
// Provedores suportados (escolha por variável de ambiente):
//   OPENAI_API_KEY  -> OpenAI Images (gpt-image-1 ou dall-e-3, via OPENAI_IMAGE_MODEL)
//   GEMINI_API_KEY  -> Google Imagen (imagen-4.0-generate-001, via GEMINI_IMAGE_MODEL)
//
// Uso:
//   node tools/concept-art/generate.mjs                 # gera tudo que ainda não existe
//   node tools/concept-art/generate.mjs char_01_tiao    # gera ids específicos
//   node tools/concept-art/generate.mjs --force env_01_refugio
//
// Em ambientes com proxy HTTP, rode com NODE_USE_ENV_PROXY=1 (Node >= 22.21).
import { readFile, writeFile, mkdir, access } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.resolve(here, '../../docs/concept/generated');
const args = process.argv.slice(2);
const force = args.includes('--force');
const only = args.filter((a) => !a.startsWith('--'));

const spec = JSON.parse(await readFile(path.join(here, 'prompts.json'), 'utf8'));
await mkdir(outDir, { recursive: true });

const provider = process.env.OPENAI_API_KEY ? 'openai' : process.env.GEMINI_API_KEY ? 'gemini' : null;
if (!provider) {
  console.error('Defina OPENAI_API_KEY ou GEMINI_API_KEY no ambiente.');
  process.exit(1);
}

const OPENAI_SIZES = {
  'gpt-image-1': { '16:9': '1536x1024', '3:4': '1024x1536', '1:1': '1024x1024' },
  'dall-e-3': { '16:9': '1792x1024', '3:4': '1024x1792', '1:1': '1024x1024' },
};

async function genOpenAI(prompt, aspect) {
  const model = process.env.OPENAI_IMAGE_MODEL || 'gpt-image-1';
  const size = (OPENAI_SIZES[model] || OPENAI_SIZES['gpt-image-1'])[aspect] || '1024x1024';
  const body = { model, prompt, size, n: 1 };
  if (model === 'dall-e-3') { body.quality = 'hd'; body.response_format = 'b64_json'; }
  const res = await fetch('https://api.openai.com/v1/images/generations', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.OPENAI_API_KEY}` },
    body: JSON.stringify(body),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(`OpenAI ${res.status}: ${json.error?.message || JSON.stringify(json)}`);
  return Buffer.from(json.data[0].b64_json, 'base64');
}

async function genGemini(prompt, aspect) {
  const model = process.env.GEMINI_IMAGE_MODEL || 'imagen-4.0-generate-001';
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:predict`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
    body: JSON.stringify({ instances: [{ prompt }], parameters: { sampleCount: 1, aspectRatio: aspect } }),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(`Gemini ${res.status}: ${json.error?.message || JSON.stringify(json)}`);
  return Buffer.from(json.predictions[0].bytesBase64Encoded, 'base64');
}

const exists = (p) => access(p).then(() => true, () => false);

for (const img of spec.images) {
  if (only.length && !only.includes(img.id)) continue;
  const file = path.join(outDir, `${img.id}.png`);
  if (!force && (await exists(file))) { console.log(`= ${img.id} (já existe)`); continue; }
  const isChar = img.id.startsWith('char_') || img.id.startsWith('inf_');
  const prompt = isChar
    ? [img.prompt, spec.character_style].join(' ')
    : [img.prompt, spec.setting, spec.style].join(' ');
  process.stdout.write(`> ${img.id} [${provider}] ... `);
  try {
    const buf = provider === 'openai' ? await genOpenAI(prompt, img.aspect) : await genGemini(prompt, img.aspect);
    await writeFile(file, buf);
    console.log('ok');
  } catch (e) {
    console.log('ERRO');
    console.error(`  ${e.message}`);
  }
}
