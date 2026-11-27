import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pinyin } from 'pinyin-pro';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_FILE = path.resolve(__dirname, '../src/data/pokedex_sv.json');

const CSV_BASE = 'https://raw.githubusercontent.com/PokeAPI/pokeapi/master/data/v2/csv';

// PokeAPI type_id -> 简体中文属性名
const TYPE_ID_MAP = {
  1: '一般',
  2: '格斗',
  3: '飞行',
  4: '毒',
  5: '地面',
  6: '岩石',
  7: '虫',
  8: '幽灵',
  9: '钢',
  10: '火',
  11: '水',
  12: '草',
  13: '电',
  14: '超能',
  15: '冰',
  16: '龙',
  17: '恶',
  18: '妖精',
};

// Simple CSV parser supporting quoted fields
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
  const url = `${CSV_BASE}/${filename}`;
  console.log(`Fetching ${filename}...`);
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to fetch ${url}: ${res.status}`);
  const text = await res.text();
  return parseCsv(text);
}

// 朱紫 5★/6★ 太晶团体战攻略资料库：内置高危干扰技能池映射（无需用户手动勾选，自动参与选人计算）
const SLEEP_RAID_DEX = new Set([
  40, 45, 47, 49, 80, 94, 131, 134, 143, 189, 195, 199, 232, 282, 286, 289, 324,
  334, 350, 407, 426, 437, 450, 470, 471, 549, 591, 700, 730, 756, 765, 775, 858,
  879, 911, 930, 949, 977, 980, 986,
]);
const WOW_RAID_DEX = new Set([
  38, 59, 94, 229, 244, 302, 324, 354, 356, 426, 429, 442, 467, 477, 478, 479,
  609, 637, 815, 851, 887, 911, 936, 937, 972, 1013,
]);
const BREAKING_SWIPE_DEX = new Set([
  59, 128, 130, 149, 197, 199, 234, 262, 282, 373, 398, 405, 445, 553, 612, 635,
  700, 706, 727, 748, 784, 887, 984, 998, 1005, 1011, 1018,
]);
const FOUL_PLAY_DEX = new Set([
  197, 198, 229, 302, 430, 442, 510, 553, 560, 571, 591, 625, 630, 707, 861,
  904, 981, 983,
]);
const CLEAR_SMOG_HAZE_DEX = new Set([
  73, 89, 110, 134, 194, 195, 324, 334, 423, 430, 471, 591, 609, 615, 748, 823,
  936, 937, 966,
]);
const WEATHER_SETTER_DEX = new Set([
  38, 130, 134, 136, 149, 186, 229, 230, 248, 279, 324, 450, 460, 467, 470, 471,
  706, 844, 952, 975,
]);

// 重点 6★ 恶名太晶坑专属攻略提示库
const RAID_BOSS_NOTES = {
  197: '6★坑自带「欺诈 + 挠痒 + 冥想」，严禁腹鼓/剑舞物攻手',
  286: '坑内高频释放「蘑菇孢子」100%催眠，需草系或防睡场地',
  324: '6★坑自带「哈欠 + 清除之烟 + 日照」，防睡且勿贪强化',
  430: '坑内自带「欺诈 + 黑雾 + 挑衅」，避免物攻强化手',
  450: '6★坑自带「哈欠 + 扬沙」，注意防睡与沙暴磨血',
  479: '唯一特性「飘浮」，无论变何种太晶属性均免疫地面招式',
  591: '6★头号毒瘤：同时带「蘑菇孢子 + 欺诈 + 清除之烟」',
  609: '6★坑自带「鬼火 + 清除之烟」，可能为引火特性',
  630: '6★坑自带「欺诈 + 铁壁 + 剧毒」，严禁物攻强化',
  700: '6★坑自带「哈欠 + 撒娇 + 冥想」，妖精皮肤巨声高伤',
  707: '6★坑自带「欺诈 + 电磁波」，严禁高物攻手',
  748: '6★坑自带「冷水 + 黑雾 + 碉堡」，物理接触易中毒',
  823: '自带「镜甲 + 铁壁 + 挑衅 + 扑击」，严禁对其使用降能力招',
  858: '隐藏特性「魔法镜」反弹一切变化招式，仅可用酸液炸弹破防',
  911: '6★坑可能为「纯朴」无视我方强化，且带哈欠/唱歌与闪焰高歌越打越痛',
  936: '自带「鬼火 + 清除之烟」，引火特性免疫火招',
  937: '自带「鬼火 + 清除之烟 + 悔念剑」，引火特性免疫火招',
  949: '菌丝之力「蘑菇孢子」可无视黄金之躯强行催眠！优先上草系或电场地',
  977: '6★坑自带「哈欠 + 诅咒」，纯朴特性无视我方一切强化',
  979: '6★坑隐藏特性「不服输」+ 愤怒之拳，严禁降其能力且勿用多段刮痧',
  980: '6★坑自带「哈欠」，且可能为「储水」免水或「纯朴」无视强化',
  981: '6★坑自带「欺诈 + 诡计」，反刍特性双果续航',
  983: '隐藏特性「不服输」且可能带欺诈，严禁对其使用降防招式',
  1018: '特性「持久力」每受击物防+1且带扑击，严禁多段物理攻击',
};

function getPinyinInitials(zhName) {
  const cleaned = zhName.replace(/[·・\-\s（）()]/g, '');
  const arr = pinyin(cleaned, { pattern: 'first', toneType: 'none', type: 'array' });
  return arr.join('').toLowerCase().replace(/[^a-z0-9]/g, '');
}

function buildHazardTags(abilities, dexNum) {
  const tags = new Set();
  for (const ab of abilities) {
    if (ab === '飘浮') tags.add('飘浮');
    if (ab === '食土') tags.add('食土');
    if (ab === '引火' || ab === '焦香之躯') tags.add('引火/焦香');
    if (ab === '储水' || ab === '引水' || ab === '干燥皮肤') tags.add('储水/引水/干皮');
    if (ab === '避雷针' || ab === '蓄电' || ab === '电气引擎') tags.add('避雷针/蓄电/电引擎');
    if (ab === '食草') tags.add('食草');
    if (ab === '厚脂肪' || ab === '耐热') tags.add('厚脂肪/耐热');
    if (ab === '黄金之躯') tags.add('黄金之躯');
    if (ab === '清净之盐') tags.add('清净之盐');
    if (ab === '不服输' || ab === '好胜' || ab === '镜甲') tags.add('不服输/好胜/镜甲');
    if (ab === '唱反调') tags.add('唱反调');
    if (ab === '纯朴') tags.add('纯朴');
    if (ab === '魔法镜') tags.add('魔法镜');
    if (ab === '粗糙皮肤' || ab === '铁刺') tags.add('粗糙皮肤/铁刺');
    if (ab === '火焰之躯') tags.add('火焰之躯');
    if (ab === '静电' || ab === '毒刺' || ab === '孢子') tags.add('静电/毒刺/孢子');
    if (ab === '持久力') tags.add('持久力');
    if (ab === '威吓') tags.add('降攻/威吓');
    if (ab === '日照' || ab === '降雨' || ab === '扬沙' || ab === '降雪') tags.add('改天气常见');
  }
  if (SLEEP_RAID_DEX.has(dexNum)) tags.add('催眠高危');
  if (WOW_RAID_DEX.has(dexNum)) tags.add('鬼火高危');
  if (BREAKING_SWIPE_DEX.has(dexNum)) tags.add('降攻/威吓');
  if (FOUL_PLAY_DEX.has(dexNum)) tags.add('欺诈高危');
  if (CLEAR_SMOG_HAZE_DEX.has(dexNum)) tags.add('清强化高危');
  if (WEATHER_SETTER_DEX.has(dexNum)) tags.add('改天气常见');
  return Array.from(tags);
}

// 朱紫重要地区形态/特殊形态映射（确保洗翠/阿罗拉/伽勒尔/帕底亚/赫月/面具等独立形态齐全）
const SPECIAL_FORMS = [
  { pokemonIdentifier: 'tauros-paldea-combat-breed', suffixZh: '帕底亚斗战种', suffixEn: 'Paldea-Combat' },
  { pokemonIdentifier: 'tauros-paldea-blaze-breed', suffixZh: '帕底亚火炽种', suffixEn: 'Paldea-Blaze' },
  { pokemonIdentifier: 'tauros-paldea-aqua-breed', suffixZh: '帕底亚水澜种', suffixEn: 'Paldea-Aqua' },
  { pokemonIdentifier: 'wooper-paldea', suffixZh: '帕底亚的样子', suffixEn: 'Paldea' },
  { pokemonIdentifier: 'raichu-alola', suffixZh: '阿罗拉的样子', suffixEn: 'Alola' },
  { pokemonIdentifier: 'sandslash-alola', suffixZh: '阿罗拉的样子', suffixEn: 'Alola' },
  { pokemonIdentifier: 'ninetales-alola', suffixZh: '阿罗拉的样子', suffixEn: 'Alola' },
  { pokemonIdentifier: 'dugtrio-alola', suffixZh: '阿罗拉的样子', suffixEn: 'Alola' },
  { pokemonIdentifier: 'persian-alola', suffixZh: '阿罗拉的样子', suffixEn: 'Alola' },
  { pokemonIdentifier: 'golem-alola', suffixZh: '阿罗拉的样子', suffixEn: 'Alola' },
  { pokemonIdentifier: 'muk-alola', suffixZh: '阿罗拉的样子', suffixEn: 'Alola' },
  { pokemonIdentifier: 'exeggutor-alola', suffixZh: '阿罗拉的样子', suffixEn: 'Alola' },
  { pokemonIdentifier: 'slowbro-galar', suffixZh: '伽勒尔的样子', suffixEn: 'Galar' },
  { pokemonIdentifier: 'slowking-galar', suffixZh: '伽勒尔的样子', suffixEn: 'Galar' },
  { pokemonIdentifier: 'weezing-galar', suffixZh: '伽勒尔的样子', suffixEn: 'Galar' },
  { pokemonIdentifier: 'articuno-galar', suffixZh: '伽勒尔的样子', suffixEn: 'Galar' },
  { pokemonIdentifier: 'zapdos-galar', suffixZh: '伽勒尔的样子', suffixEn: 'Galar' },
  { pokemonIdentifier: 'moltres-galar', suffixZh: '伽勒尔的样子', suffixEn: 'Galar' },
  { pokemonIdentifier: 'arcanine-hisui', suffixZh: '洗翠的样子', suffixEn: 'Hisui' },
  { pokemonIdentifier: 'electrode-hisui', suffixZh: '洗翠的样子', suffixEn: 'Hisui' },
  { pokemonIdentifier: 'typhlosion-hisui', suffixZh: '洗翠的样子', suffixEn: 'Hisui' },
  { pokemonIdentifier: 'qwilfish-hisui', suffixZh: '洗翠的样子', suffixEn: 'Hisui' },
  { pokemonIdentifier: 'sneasel-hisui', suffixZh: '洗翠的样子', suffixEn: 'Hisui' },
  { pokemonIdentifier: 'samurott-hisui', suffixZh: '洗翠的样子', suffixEn: 'Hisui' },
  { pokemonIdentifier: 'lilligant-hisui', suffixZh: '洗翠的样子', suffixEn: 'Hisui' },
  { pokemonIdentifier: 'zoroark-hisui', suffixZh: '洗翠的样子', suffixEn: 'Hisui' },
  { pokemonIdentifier: 'braviary-hisui', suffixZh: '洗翠的样子', suffixEn: 'Hisui' },
  { pokemonIdentifier: 'sliggoo-hisui', suffixZh: '洗翠的样子', suffixEn: 'Hisui' },
  { pokemonIdentifier: 'goodra-hisui', suffixZh: '洗翠的样子', suffixEn: 'Hisui' },
  { pokemonIdentifier: 'avalugg-hisui', suffixZh: '洗翠的样子', suffixEn: 'Hisui' },
  { pokemonIdentifier: 'decidueye-hisui', suffixZh: '洗翠的样子', suffixEn: 'Hisui' },
  { pokemonIdentifier: 'ursaluna-bloodmoon', customNameZh: '赫月月月熊', suffixEn: 'Bloodmoon' },
  { pokemonIdentifier: 'rotom-heat', customNameZh: '加热洛托姆', suffixEn: 'Heat' },
  { pokemonIdentifier: 'rotom-wash', customNameZh: '清洗洛托姆', suffixEn: 'Wash' },
  { pokemonIdentifier: 'rotom-frost', customNameZh: '结冰洛托姆', suffixEn: 'Frost' },
  { pokemonIdentifier: 'rotom-fan', customNameZh: '旋转洛托姆', suffixEn: 'Fan' },
  { pokemonIdentifier: 'rotom-mow', customNameZh: '切割洛托姆', suffixEn: 'Mow' },
  { pokemonIdentifier: 'oricorio-pom-pom', customNameZh: '花舞鸟(啪滋啪滋)', suffixEn: 'Pom-Pom' },
  { pokemonIdentifier: 'oricorio-pau', customNameZh: '花舞鸟(呼啦呼啦)', suffixEn: 'Pa-u' },
  { pokemonIdentifier: 'oricorio-sensu', customNameZh: '花舞鸟(轻盈轻盈)', suffixEn: 'Sensu' },
  { pokemonIdentifier: 'lycanroc-midnight', customNameZh: '鬃岩狼人(黑夜)', suffixEn: 'Midnight' },
  { pokemonIdentifier: 'lycanroc-dusk', customNameZh: '鬃岩狼人(黄昏)', suffixEn: 'Dusk' },
  { pokemonIdentifier: 'toxtricity-low-key', customNameZh: '颤弦蝾螈(低调)', suffixEn: 'Low-Key' },
  { pokemonIdentifier: 'urshifu-rapid-strike', customNameZh: '连击流武道熊师', suffixEn: 'Rapid-Strike' },
  { pokemonIdentifier: 'calyrex-ice', customNameZh: '骑白马蕾冠王', suffixEn: 'Ice-Rider' },
  { pokemonIdentifier: 'calyrex-shadow', customNameZh: '骑黑马蕾冠王', suffixEn: 'Shadow-Rider' },
  { pokemonIdentifier: 'ogerpon-wellspring-mask', customNameZh: '水井厄诡椪', suffixEn: 'Wellspring' },
  { pokemonIdentifier: 'ogerpon-hearthflame-mask', customNameZh: '火灶厄诡椪', suffixEn: 'Hearthflame' },
  { pokemonIdentifier: 'ogerpon-cornerstone-mask', customNameZh: '础石厄诡椪', suffixEn: 'Cornerstone' },
  { pokemonIdentifier: 'palafin-hero', customNameZh: '海豚侠(全能形态)', suffixEn: 'Hero' },
  { pokemonIdentifier: 'terapagos-terastal', customNameZh: '太乐巴戈斯(太晶形态)', suffixEn: 'Terastal' },
];

// HOME 可传入朱紫的重要神兽/幻兽/最强7星坑常见种（不在31/32/33分图鉴中但朱紫完全可用）
const EXTRA_SV_SPECIES = new Set([
  // 关都/丰缘/神奥/合众/卡洛斯/阿罗拉/伽勒尔/洗翠可签证进朱紫的御三家与传说宝可梦
  4, 5, 6, // 小火龙线(最强喷火龙)
  144, 145, 146, 150, 151, // 三圣鸟、超梦(作为Boss图鉴查询!)、梦幻
  243, 244, 245, 249, 250, // 三圣兽、洛奇亚、凤王
  377, 378, 379, 380, 381, 382, 383, 384, 385, // 丰缘传说
  480, 481, 482, 483, 484, 485, 486, 487, 488, 491, 493, // 神奥传说
  638, 639, 640, 641, 642, 643, 644, 645, 646, 647, 648, // 合众传说
  650, 651, 652, 653, 654, 655, 656, 657, 658, // 卡洛斯御三家(7星坑)
  719, 720, 721, // 蒂安希/胡帕/波尔凯尼恩
  789, 790, 791, 792, 800, 801, // 阿罗拉传说
  810, 811, 812, 813, 814, 815, 816, 817, 818, // 伽勒尔御三家
  888, 889, 890, 891, 892, 893, 894, 895, 896, 897, 898, // 伽勒尔传说
  899, 900, 901, 902, 903, 904, 905, // 洗翠新进化与眷恋云
]);

async function main() {
  const [
    dexNumbers,
    pokemonRows,
    speciesNames,
    pokemonTypes,
    pokemonStats,
    pokemonAbilities,
    abilityNames,
  ] = await Promise.all([
    fetchCsv('pokemon_dex_numbers.csv'),
    fetchCsv('pokemon.csv'),
    fetchCsv('pokemon_species_names.csv'),
    fetchCsv('pokemon_types.csv'),
    fetchCsv('pokemon_stats.csv'),
    fetchCsv('pokemon_abilities.csv'),
    fetchCsv('ability_names.csv'),
  ]);

  // 1. 收集帕底亚(31)、北上乡(32)、蓝莓(33)所有物种 ID + 全第九世代(906-1025) + 额外朱紫合法物种
  const svSpeciesSet = new Set(EXTRA_SV_SPECIES);
  for (const row of dexNumbers) {
    const dexId = Number(row.pokedex_id);
    const spId = Number(row.species_id);
    if (dexId === 31 || dexId === 32 || dexId === 33) {
      svSpeciesSet.add(spId);
    }
  }
  for (let spId = 906; spId <= 1025; spId++) {
    svSpeciesSet.add(spId);
  }

  // 2. 物种中英文名映射
  const zhSpeciesMap = new Map();
  const enSpeciesMap = new Map();
  for (const row of speciesNames) {
    const spId = Number(row.pokemon_species_id);
    const lang = Number(row.local_language_id);
    if (lang === 12) zhSpeciesMap.set(spId, row.name);
    else if (lang === 9) enSpeciesMap.set(spId, row.name);
    else if (lang === 4 && !zhSpeciesMap.has(spId)) zhSpeciesMap.set(spId, row.name); // 繁中兜底
  }

  // 3. 特性中文名映射
  const zhAbilityMap = new Map();
  for (const row of abilityNames) {
    const abId = Number(row.ability_id);
    const lang = Number(row.local_language_id);
    if (lang === 12) zhAbilityMap.set(abId, row.name);
    else if (lang === 4 && !zhAbilityMap.has(abId)) zhAbilityMap.set(abId, row.name);
  }

  // 4. 属性、种族值、特性按 pokemon_id 聚合
  const typesByPokeId = new Map();
  for (const row of pokemonTypes) {
    const pid = Number(row.pokemon_id);
    const tid = Number(row.type_id);
    const tName = TYPE_ID_MAP[tid];
    if (!tName) continue;
    if (!typesByPokeId.has(pid)) typesByPokeId.set(pid, []);
    typesByPokeId.get(pid).push({ slot: Number(row.slot), name: tName });
  }

  const statsByPokeId = new Map();
  for (const row of pokemonStats) {
    const pid = Number(row.pokemon_id);
    const sid = Number(row.stat_id);
    const val = Number(row.base_stat);
    if (!statsByPokeId.has(pid)) {
      statsByPokeId.set(pid, { hp: 50, atk: 50, def: 50, spa: 50, spd: 50, spe: 50 });
    }
    const st = statsByPokeId.get(pid);
    if (sid === 1) st.hp = val;
    else if (sid === 2) st.atk = val;
    else if (sid === 3) st.def = val;
    else if (sid === 4) st.spa = val;
    else if (sid === 5) st.spd = val;
    else if (sid === 6) st.spe = val;
  }

  const abilitiesByPokeId = new Map();
  for (const row of pokemonAbilities) {
    const pid = Number(row.pokemon_id);
    const abId = Number(row.ability_id);
    const abName = zhAbilityMap.get(abId);
    if (!abName) continue;
    if (!abilitiesByPokeId.has(pid)) abilitiesByPokeId.set(pid, []);
    const list = abilitiesByPokeId.get(pid);
    if (!list.includes(abName)) list.push(abName);
  }

  // 5. 生成默认形态条目 + 特殊地区形态条目
  const pokemonByIdentifier = new Map();
  const defaultPokemonBySpecies = new Map();
  for (const row of pokemonRows) {
    const pid = Number(row.id);
    const spId = Number(row.species_id);
    pokemonByIdentifier.set(row.identifier, { pid, spId, identifier: row.identifier });
    if (row.is_default === '1') {
      defaultPokemonBySpecies.set(spId, { pid, spId, identifier: row.identifier });
    }
  }

  const entries = [];
  const sortedSpecies = Array.from(svSpeciesSet).sort((a, b) => a - b);

  for (const spId of sortedSpecies) {
    const defPoke = defaultPokemonBySpecies.get(spId);
    if (!defPoke) continue;
    const nameZh = zhSpeciesMap.get(spId);
    const nameEn = enSpeciesMap.get(spId) || defPoke.identifier;
    if (!nameZh) continue;

    const rawTypes = (typesByPokeId.get(defPoke.pid) || [])
      .sort((a, b) => a.slot - b.slot)
      .map((t) => t.name);
    const baseStats = statsByPokeId.get(defPoke.pid);
    const abilities = abilitiesByPokeId.get(defPoke.pid) || [];
    const hazardTags = buildHazardTags(abilities, spId);

    const entry = {
      id: String(spId),
      dexNum: spId,
      spriteId: defPoke.pid,
      nameZh,
      pinyinInitials: getPinyinInitials(nameZh),
      nameEn,
      types: rawTypes,
      baseStats,
      abilities,
    };
    if (hazardTags.length > 0) entry.raidHazardTags = hazardTags;
    if (RAID_BOSS_NOTES[spId]) entry.raidNote = RAID_BOSS_NOTES[spId];
    entries.push(entry);
  }

  // 追加地区形态与重要战斗形态
  for (const form of SPECIAL_FORMS) {
    const poke = pokemonByIdentifier.get(form.pokemonIdentifier);
    if (!poke) continue;
    const spZh = zhSpeciesMap.get(poke.spId);
    const spEn = enSpeciesMap.get(poke.spId) || poke.identifier;
    if (!spZh) continue;

    const nameZh = form.customNameZh || `${spZh}(${form.suffixZh})`;
    const nameEn = `${spEn}-${form.suffixEn}`;
    const rawTypes = (typesByPokeId.get(poke.pid) || [])
      .sort((a, b) => a.slot - b.slot)
      .map((t) => t.name);
    const baseStats = statsByPokeId.get(poke.pid);
    const abilities = abilitiesByPokeId.get(poke.pid) || [];
    const hazardTags = buildHazardTags(abilities, poke.spId);

    // 针对洗翠/伽勒尔常用简称追加简拼支持（例如 "洗翠黏美龙" -> xcnml & nmlxc）
    let py = getPinyinInitials(nameZh);
    if (form.suffixZh === '洗翠的样子') {
      const altPy = getPinyinInitials(`洗翠${spZh}`);
      if (!py.includes(altPy)) py = `${py},${altPy}`;
    } else if (form.suffixZh === '伽勒尔的样子') {
      const altPy = getPinyinInitials(`伽勒尔${spZh}`);
      if (!py.includes(altPy)) py = `${py},${altPy}`;
    } else if (form.suffixZh === '阿罗拉的样子') {
      const altPy = getPinyinInitials(`阿罗拉${spZh}`);
      if (!py.includes(altPy)) py = `${py},${altPy}`;
    }

    const entry = {
      id: form.pokemonIdentifier,
      dexNum: poke.spId,
      spriteId: poke.pid,
      nameZh,
      pinyinInitials: py,
      nameEn,
      types: rawTypes,
      baseStats,
      abilities,
    };
    if (hazardTags.length > 0) entry.raidHazardTags = hazardTags;
    if (RAID_BOSS_NOTES[poke.spId]) entry.raidNote = RAID_BOSS_NOTES[poke.spId];
    entries.push(entry);
  }

  entries.sort((a, b) => a.dexNum - b.dexNum || a.id.localeCompare(b.id));

  fs.mkdirSync(path.dirname(OUT_FILE), { recursive: true });
  fs.writeFileSync(OUT_FILE, JSON.stringify(entries, null, 2), 'utf8');
  console.log(`Successfully generated ${entries.length} SV Pokedex entries -> ${OUT_FILE}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
