import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.resolve(__dirname, '../public');
const TYPES_DIR = path.join(PUBLIC_DIR, 'types');
const ROSTER_SPRITES_DIR = path.join(PUBLIC_DIR, 'sprites/roster');

fs.mkdirSync(TYPES_DIR, { recursive: true });
fs.mkdirSync(ROSTER_SPRITES_DIR, { recursive: true });

const TYPE_SLUGS = [
  'normal',
  'fire',
  'water',
  'electric',
  'grass',
  'ice',
  'fighting',
  'poison',
  'ground',
  'flying',
  'psychic',
  'bug',
  'rock',
  'ghost',
  'dragon',
  'dark',
  'steel',
  'fairy',
];

// 23 只现役国家队对应的 PokeAPI 官方插画路径（闪光个体使用官方 shiny 立绘）
const ROSTER_ARTWORK_MAP = [
  { id: 'annihilape', paths: ['other/official-artwork/979.png'] },
  { id: 'scizor', paths: ['other/official-artwork/212.png'] },
  { id: 'kleavor', paths: ['other/official-artwork/900.png'] },
  { id: 'azumarill-fairy', paths: ['other/official-artwork/shiny/184.png', 'other/official-artwork/184.png'] },
  { id: 'azumarill-water', paths: ['other/official-artwork/184.png'] },
  { id: 'ceruledge', paths: ['other/official-artwork/937.png'] },
  { id: 'garchomp', paths: ['other/official-artwork/445.png'] },
  { id: 'iron-hands', paths: ['other/official-artwork/992.png'] },
  { id: 'ogerpon-teal', paths: ['other/official-artwork/1017.png'] },
  { id: 'urshifu-single', paths: ['other/official-artwork/892.png'] },
  { id: 'maushold-three', paths: ['other/official-artwork/10257.png', 'other/official-artwork/925.png'] },
  { id: 'corviknight', paths: ['other/official-artwork/shiny/823.png', 'other/official-artwork/823.png'] },
  { id: 'baxcalibur', paths: ['other/official-artwork/998.png'] },
  { id: 'gholdengo', paths: ['other/official-artwork/1000.png'] },
  { id: 'armarouge', paths: ['other/official-artwork/936.png'] },
  { id: 'miraidon', paths: ['other/official-artwork/1008.png'] },
  { id: 'iron-crown', paths: ['other/official-artwork/1023.png'] },
  { id: 'slowking-galar', paths: ['other/official-artwork/10172.png', 'other/official-artwork/199.png'] },
  { id: 'ursaluna-bloodmoon', paths: ['other/official-artwork/10272.png', 'other/official-artwork/901.png'] },
  { id: 'goodra-hisui', paths: ['other/official-artwork/10242.png', 'other/official-artwork/706.png'] },
  { id: 'terapagos', paths: ['other/official-artwork/10276.png', 'other/official-artwork/1024.png'] },
  { id: 'pecharunt', paths: ['other/official-artwork/1025.png'] },
  { id: 'flutter-mane', paths: ['other/official-artwork/987.png'] },
];

async function downloadWithFallback(urls, destPath) {
  for (const url of urls) {
    try {
      const res = await fetch(url);
      if (res.ok) {
        const buf = Buffer.from(await res.arrayBuffer());
        fs.writeFileSync(destPath, buf);
        return true;
      }
    } catch {
      // Try next fallback URL
    }
  }
  return false;
}

async function main() {
  console.log('Downloading 18 Pokemon Type SVG icons...');
  await Promise.all(
    TYPE_SLUGS.map(async (slug) => {
      const dest = path.join(TYPES_DIR, `${slug}.svg`);
      const ok = await downloadWithFallback(
        [
          `https://raw.githubusercontent.com/duiker101/pokemon-type-svg-icons/master/icons/${slug}.svg`,
        ],
        dest
      );
      if (!ok) console.warn(`Warning: failed to download type icon ${slug}`);
    })
  );

  // 生成星晶 (Stellar) 矢量图标
  const stellarSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" fill="currentColor">
  <polygon points="50,6 64,34 94,38 71,59 77,90 50,74 23,90 29,59 6,38 36,34" fill="none" stroke="white" stroke-width="7" stroke-linejoin="round"/>
  <polygon points="50,20 59,40 80,43 64,57 68,78 50,67 32,78 36,57 20,43 41,40" fill="white"/>
</svg>`;
  fs.writeFileSync(path.join(TYPES_DIR, 'stellar.svg'), stellarSvg, 'utf8');

  console.log('Downloading 23 National Team official artwork sprites...');
  const SPRITE_BASE = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon';

  // Run in batches of 6 to avoid connection resets
  for (let i = 0; i < ROSTER_ARTWORK_MAP.length; i += 6) {
    const chunk = ROSTER_ARTWORK_MAP.slice(i, i + 6);
    await Promise.all(
      chunk.map(async (item) => {
        const dest = path.join(ROSTER_SPRITES_DIR, `${item.id}.png`);
        const urls = item.paths.map((p) => `${SPRITE_BASE}/${p}`);
        const ok = await downloadWithFallback(urls, dest);
        console.log(`${ok ? '✓' : '✗'} ${item.id}.png`);
      })
    );
  }

  console.log('All visual assets downloaded!');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
