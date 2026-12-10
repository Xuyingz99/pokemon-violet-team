// 抓取《朱/紫》三本区域图鉴所需的权威原始数据并缓存到 scratch/regional-cache
// 数据源：PokéAPI（区域图鉴 / 物种 / 进化链 / 道具中文名）+ Serebii（朱紫栖息地、版本差异与进化方式）
// 用法：node scripts/fetch-regional-dex.mjs
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const CACHE = path.join(ROOT, 'scratch', 'regional-cache');
for (const d of ['', 'species', 'chain', 'item', 'serebii']) {
  fs.mkdirSync(path.join(CACHE, d), { recursive: true });
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getJson(url, file) {
  if (fs.existsSync(file)) return JSON.parse(fs.readFileSync(file, 'utf8'));
  for (let i = 0; i < 4; i++) {
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const j = await res.json();
      fs.writeFileSync(file, JSON.stringify(j));
      return j;
    } catch (e) {
      if (i === 3) throw new Error(`${url}: ${e.message}`);
      await sleep(500 * (i + 1));
    }
  }
}

async function pool(items, n, fn) {
  let idx = 0;
  const out = new Array(items.length);
  await Promise.all(
    Array.from({ length: n }, async () => {
      while (idx < items.length) {
        const i = idx++;
        out[i] = await fn(items[i], i);
      }
    })
  );
  return out;
}

const DEXES = ['paldea', 'kitakami', 'blueberry'];
const dex = {};
for (const d of DEXES) {
  dex[d] = await getJson(
    `https://pokeapi.co/api/v2/pokedex/${d}`,
    path.join(CACHE, `pokedex-${d}.json`)
  );
  console.log(d, dex[d].pokemon_entries.length);
}

const speciesNames = new Set();
for (const d of DEXES) {
  for (const e of dex[d].pokemon_entries) speciesNames.add(e.pokemon_species.name);
}
console.log('unique species', speciesNames.size);

const speciesList = [...speciesNames];
const speciesData = {};
await pool(speciesList, 8, async (name) => {
  speciesData[name] = await getJson(
    `https://pokeapi.co/api/v2/pokemon-species/${name}`,
    path.join(CACHE, 'species', `${name}.json`)
  );
});

const chainUrls = new Set();
for (const s of Object.values(speciesData)) chainUrls.add(s.evolution_chain.url);
console.log('chains', chainUrls.size);
const chainIds = [...chainUrls].map((u) => u.split('/').filter(Boolean).pop());
const chains = {};
await pool(chainIds, 8, async (id) => {
  chains[id] = await getJson(
    `https://pokeapi.co/api/v2/evolution-chain/${id}`,
    path.join(CACHE, 'chain', `${id}.json`)
  );
});

// 进化涉及的道具中文名
const itemNames = new Set();
function walk(node) {
  for (const det of node.evolution_details ?? []) {
    if (det.item) itemNames.add(det.item.name);
    if (det.held_item) itemNames.add(det.held_item.name);
  }
  for (const c of node.evolves_to) walk(c);
}
for (const c of Object.values(chains)) walk(c.chain);
itemNames.add('gimmighoul-coin'); // gimmighoul-coins 触发器没有 item 字段，单独补充
itemNames.add('leaders-crest'); // three-defeated-bisharp 触发器没有 item 字段，单独补充
console.log('items', itemNames.size);
await pool([...itemNames], 8, async (name) => {
  await getJson(
    `https://pokeapi.co/api/v2/item/${name}`,
    path.join(CACHE, 'item', `${name}.json`)
  );
});

// 进化条件涉及的招式 / 地点 / 物种中文名
fs.mkdirSync(path.join(CACHE, 'move'), { recursive: true });
fs.mkdirSync(path.join(CACHE, 'location'), { recursive: true });
const moveNames = new Set();
const locNames = new Set();
function walk2(node) {
  for (const det of node.evolution_details ?? []) {
    for (const k of ['known_move', 'used_move']) if (det[k]) moveNames.add(det[k].name);
    if (det.location) locNames.add(det.location.name);
  }
  for (const c of node.evolves_to) walk2(c);
}
for (const c of Object.values(chains)) walk2(c.chain);
await pool([...moveNames], 8, async (name) => {
  await getJson(`https://pokeapi.co/api/v2/move/${name}`, path.join(CACHE, 'move', `${name}.json`));
});
await pool([...locNames], 8, async (name) => {
  await getJson(`https://pokeapi.co/api/v2/location/${name}`, path.join(CACHE, 'location', `${name}.json`));
});
console.log('moves', moveNames.size, 'locations', locNames.size);

// Serebii 页面（robots.txt 仅禁止 /hidden/ranch/ 与 /crossword/；限速 3 并发）
function slugCandidates(apiName) {
  const base = apiName.replace(/-/g, '');
  // Serebii 对 Wo-Chien / Jangmo-o / Porygon-Z 等保留连字符，其余多数去连字符
  const c = [base, apiName];
  const special = {
    'mr-mime': ['mr.mime'],
    'mr-rime': ['mr.rime'],
    'mime-jr': ['mimejr.'],
    'nidoran-f': ['nidoranf'],
    'nidoran-m': ['nidoranm'],
    farfetchd: ["farfetch'd"],
    sirfetchd: ["sirfetch'd"],
    'type-null': ['typenull'],
  };
  if (special[apiName]) c.unshift(...special[apiName]);
  return c;
}
const failed = [];
await pool(speciesList, 3, async (name) => {
  const file = path.join(CACHE, 'serebii', `${name}.html`);
  if (fs.existsSync(file)) return;
  for (const slug of slugCandidates(name)) {
    try {
      const res = await fetch(
        `https://www.serebii.net/pokedex-sv/${encodeURIComponent(slug)}/`
      );
      if (res.ok) {
        fs.writeFileSync(file, await res.text());
        await sleep(120);
        return;
      }
    } catch {
      /* try next */
    }
  }
  failed.push(name);
});
console.log('serebii failed:', failed);
fs.writeFileSync(path.join(CACHE, 'serebii-failed.json'), JSON.stringify(failed));
console.log('done');
