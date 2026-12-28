// 从 Serebii Pokéarth z=3 (16×16 瓦片，每块 256×256) 下载并拼接为本地 4096×4096 高清 WebP 底图
// 依赖：Python 3 + Pillow (用于高质量拼接与 WebP 编码)
// 用法：node scripts/build-hd-maps.mjs
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const ROOT = path.resolve(import.meta.dirname, '..');
const TILES_ROOT = path.join(ROOT, 'scratch', 'map-tiles');
const OUT_DIR = path.join(ROOT, 'public', 'maps');
fs.mkdirSync(OUT_DIR, { recursive: true });

const REGIONS = ['paldea', 'kitakami', 'terarium'];
const GRID = 16; // z=3 => 0..15

async function downloadTiles(region) {
  const dir = path.join(TILES_ROOT, region);
  fs.mkdirSync(dir, { recursive: true });
  const tasks = [];
  for (let x = 0; x < GRID; x++) {
    for (let y = 0; y < GRID; y++) {
      tasks.push({ x, y, file: path.join(dir, `tile_3-${x}-${y}.png`) });
    }
  }
  let idx = 0;
  let downloaded = 0;
  const failed = [];
  await Promise.all(
    Array.from({ length: 12 }, async () => {
      while (idx < tasks.length) {
        const t = tasks[idx++];
        if (fs.existsSync(t.file) && fs.statSync(t.file).size > 200) continue;
        const url = `https://www.serebii.net/pokearth/${region}/map/tile_3-${t.x}-${t.y}.png`;
        let ok = false;
        for (let attempt = 0; attempt < 4; attempt++) {
          try {
            const res = await fetch(url, {
              headers: { 'User-Agent': 'pokemon-sv-assistant/1.0' },
            });
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const buf = Buffer.from(await res.arrayBuffer());
            fs.writeFileSync(t.file, buf);
            downloaded++;
            ok = true;
            break;
          } catch {
            await new Promise((r) => setTimeout(r, 300 * (attempt + 1)));
          }
        }
        if (!ok) failed.push(url);
      }
    })
  );
  console.log(`[${region}] tiles ready (${GRID * GRID} total, ${downloaded} new, ${failed.length} failed)`);
  if (failed.length) {
    throw new Error(`[${region}] failed tiles: ${failed.slice(0, 5).join(', ')}`);
  }
}

for (const region of REGIONS) {
  await downloadTiles(region);
  const tileDir = path.join(TILES_ROOT, region);
  const outWebp = path.join(OUT_DIR, `${region}.webp`);
  const py = `
from PIL import Image
import os
grid = ${GRID}
tile_size = 256
canvas = Image.new("RGB", (grid * tile_size, grid * tile_size))
for x in range(grid):
    for y in range(grid):
        p = os.path.join(r"${tileDir}", f"tile_3-{x}-{y}.png")
        with Image.open(p) as im:
            canvas.paste(im.convert("RGB"), (x * tile_size, y * tile_size))
out_path = r"${outWebp}"
canvas.save(out_path, "WEBP", quality=84, method=4)
print(f"Saved {out_path} {canvas.size} {os.path.getsize(out_path)} bytes")
`;
  const out = execFileSync('python', ['-c', py], { encoding: 'utf8' });
  console.log(out.trim());
}
