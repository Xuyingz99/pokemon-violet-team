import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEX_JSON = path.resolve(__dirname, '../src/data/pokedex_sv.json');
const NORMAL_DIR = path.resolve(__dirname, '../public/sprites/dex');
const SHINY_DIR = path.resolve(__dirname, '../public/sprites/dex-shiny');

fs.mkdirSync(NORMAL_DIR, { recursive: true });
fs.mkdirSync(SHINY_DIR, { recursive: true });

const MIRRORS = [
  'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon',
  'https://fastly.jsdelivr.net/gh/PokeAPI/sprites@master/sprites/pokemon',
];

async function fetchBufferWithFallback(relPaths) {
  for (const rel of relPaths) {
    for (const base of MIRRORS) {
      try {
        const res = await fetch(`${base}/${rel}`, { signal: AbortSignal.timeout(12000) });
        if (res.ok) {
          return Buffer.from(await res.arrayBuffer());
        }
      } catch {
        // try next mirror/path
      }
    }
  }
  return null;
}

async function processSprite(id, isShiny) {
  const outDir = isShiny ? SHINY_DIR : NORMAL_DIR;
  const outFile = path.join(outDir, `${id}.webp`);
  if (fs.existsSync(outFile) && fs.statSync(outFile).size > 200) {
    return true;
  }

  const relPaths = isShiny
    ? [
        `other/official-artwork/shiny/${id}.png`,
        `other/home/shiny/${id}.png`,
        `shiny/${id}.png`,
        `other/official-artwork/${id}.png`,
      ]
    : [
        `other/official-artwork/${id}.png`,
        `other/home/${id}.png`,
        `${id}.png`,
      ];

  const buf = await fetchBufferWithFallback(relPaths);
  if (!buf) return false;

  await sharp(buf)
    .resize(144, 144, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .webp({ quality: 82, alphaQuality: 85 })
    .toFile(outFile);
  return true;
}

async function main() {
  const pokedex = JSON.parse(fs.readFileSync(DEX_JSON, 'utf8'));
  const idSet = new Set(pokedex.map((p) => p.spriteId));
  // 补充特殊形态编号（三只一家鼠、四面具厄诡椪、太晶太乐巴戈斯、阿罗拉/伽勒尔形态）
  for (const extra of [10100, 10104, 10106, 10165, 10257, 10273, 10274, 10275, 10276]) {
    idSet.add(extra);
  }

  const allIds = Array.from(idSet).sort((a, b) => a - b);
  const tasks = [];
  for (const id of allIds) {
    tasks.push({ id, isShiny: false });
    tasks.push({ id, isShiny: true });
  }

  console.log(`Total artwork targets to build: ${tasks.length} (${allIds.length} normal + ${allIds.length} shiny)...`);

  let completed = 0;
  let failed = 0;
  const CONCURRENCY = 24;
  let cursor = 0;

  async function worker() {
    while (cursor < tasks.length) {
      const idx = cursor++;
      const t = tasks[idx];
      try {
        const ok = await processSprite(t.id, t.isShiny);
        if (ok) completed++;
        else {
          failed++;
          console.warn(`Missing sprite: id=${t.id} shiny=${t.isShiny}`);
        }
      } catch (err) {
        failed++;
        console.warn(`Error sprite id=${t.id} shiny=${t.isShiny}:`, err.message);
      }
      if ((completed + failed) % 200 === 0 || completed + failed === tasks.length) {
        console.log(`Progress: ${completed + failed}/${tasks.length} (ok=${completed}, failed=${failed})`);
      }
    }
  }

  await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));
  console.log(`Done! Generated ${completed}/${tasks.length} WebP artworks.`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
