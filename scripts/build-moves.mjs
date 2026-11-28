import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pinyin } from 'pinyin-pro';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_FILE = path.resolve(__dirname, '../src/data/moves_sv.json');
const CSV_BASE = 'https://raw.githubusercontent.com/PokeAPI/pokeapi/master/data/v2/csv';

const TYPE_ID_MAP = {
  1: '一般', 2: '格斗', 3: '飞行', 4: '毒', 5: '地面', 6: '岩石',
  7: '虫', 8: '幽灵', 9: '钢', 10: '火', 11: '水', 12: '草',
  13: '电', 14: '超能', 15: '冰', 16: '龙', 17: '恶', 18: '妖精',
};

const DAMAGE_CLASS_MAP = {
  1: 'status',   // 变化
  2: 'physical', // 物理
  3: 'special',  // 特殊
};

function parseCsv(text) {
  const lines = text.replace(/\r\n/g, '\n').trim().split('\n');
  const headers = lines[0].split(',');
  const rows = [];
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i];
    if (!line) continue;
    const cols = [];
    let cur = '';
    let inQuotes = false;
    for (let j = 0; j < line.length; j++) {
      const ch = line[j];
      if (ch === '"') {
        if (inQuotes && line[j + 1] === '"') {
          cur += '"';
          j++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === ',' && !inQuotes) {
        cols.push(cur);
        cur = '';
      } else {
        cur += ch;
      }
    }
    cols.push(cur);
    const obj = {};
    for (let k = 0; k < headers.length; k++) {
      obj[headers[k]] = cols[k] ?? '';
    }
    rows.push(obj);
  }
  return rows;
}

async function fetchCsv(filename) {
  const res = await fetch(`${CSV_BASE}/${filename}`);
  if (!res.ok) throw new Error(`Failed ${filename}: ${res.status}`);
  return parseCsv(await res.text());
}

function getPy(zh) {
  const cleaned = zh.replace(/[·・\-\s（）()]/g, '');
  return pinyin(cleaned, { pattern: 'first', toneType: 'none', type: 'array' })
    .join('')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

async function main() {
  console.log('Fetching official moves.csv & move_names.csv...');
  const [movesRows, moveNamesRows] = await Promise.all([
    fetchCsv('moves.csv'),
    fetchCsv('move_names.csv'),
  ]);

  const zhNameByMoveId = new Map();
  for (const r of moveNamesRows) {
    const mid = Number(r.move_id);
    const lang = Number(r.local_language_id);
    if (lang === 12) zhNameByMoveId.set(mid, r.name);
    else if (lang === 4 && !zhNameByMoveId.has(mid)) zhNameByMoveId.set(mid, r.name);
  }

  const moves = [];
  const seenNames = new Set();

  for (const r of movesRows) {
    const mid = Number(r.id);
    // 排除 Z 招式 / 极巨招式 / 暗影招式 (id > 10000 或无常规属性)
    if (mid > 950) continue;
    const typeName = TYPE_ID_MAP[Number(r.type_id)];
    const dmgClass = DAMAGE_CLASS_MAP[Number(r.damage_class_id)];
    const nameZh = zhNameByMoveId.get(mid);
    if (!typeName || !dmgClass || !nameZh) continue;
    // 跳过极巨/Z专属招式名
    if (nameZh.startsWith('极巨') || nameZh.startsWith('超极巨') || nameZh.includes('Ｚ')) continue;
    if (seenNames.has(nameZh)) continue;
    seenNames.add(nameZh);

    const power = r.power ? Number(r.power) : 0;
    moves.push({
      name: nameZh,
      py: getPy(nameZh),
      type: typeName,
      cat: dmgClass, // 'physical' | 'special' | 'status'
      bp: power,
    });
  }

  // 追加太乐巴戈斯专属招式别称
  if (!seenNames.has('太晶星晶爆发')) {
    moves.push({
      name: '太晶星晶爆发',
      py: 'tjxjbf',
      type: '星晶',
      cat: 'special',
      bp: 100,
    });
  }

  fs.writeFileSync(OUT_FILE, JSON.stringify(moves), 'utf8');
  console.log(`Generated ${moves.length} moves -> ${OUT_FILE}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
