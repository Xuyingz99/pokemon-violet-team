// 构建《朱/紫》三本区域全图鉴（帕底亚 400 / 北上乡 200 / 蓝莓 243）
// 数据源：PokéAPI（区域图鉴编号、物种、进化链、道具/招式官方简中译名）
//        + Serebii（朱紫栖息地、版本限定、剧情/赠送/交换规则）
// 前置：node scripts/fetch-regional-dex.mjs  （把原始数据缓存到 scratch/regional-cache）
// 用法：node scripts/build-regional-dex.mjs   → 写入 src/data/regional/{paldea,kitakami,blueberry}.json
import fs from 'node:fs';
import path from 'node:path';
import { parseLocationTable } from './lib/serebii-parse.mjs';
import { AREA_ZH, BIOME_ZH, TYPE_ZH } from './lib/regional-dict.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const CACHE = path.join(ROOT, 'scratch', 'regional-cache');
const OUT = path.join(ROOT, 'src', 'data', 'regional');
fs.mkdirSync(OUT, { recursive: true });

const REGIONS = [
  { id: 'paldea', sec: 'base', zh: '帕底亚', total: 400, biome: 'paldea' },
  { id: 'kitakami', sec: 'ttm', zh: '北上乡', total: 200, biome: 'kitakami' },
  { id: 'blueberry', sec: 'tid', zh: '蓝莓学园', total: 243, biome: 'terarium' },
];
const readJson = (...p) => JSON.parse(fs.readFileSync(path.join(CACHE, ...p), 'utf8'));
const uniq = (a) => [...new Set(a)];

// ---------- 加载 ----------
const local = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/pokedex_sv.json'), 'utf8'));
const localByNum = new Map();
for (const d of local) {
  if (!localByNum.has(d.dexNum)) localByNum.set(d.dexNum, []);
  localByNum.get(d.dexNum).push(d);
}
const dexRaw = {};
for (const r of REGIONS) dexRaw[r.id] = readJson(`pokedex-${r.id}.json`);

const SPECIES = {};
for (const f of fs.readdirSync(path.join(CACHE, 'species'))) {
  const s = readJson('species', f);
  SPECIES[s.name] = {
    name: s.name,
    id: s.id,
    en: s.names.find((n) => n.language.name === 'en')?.name ?? s.name,
    zhApi: s.names.find((n) => n.language.name === 'zh-hans')?.name,
    baby: s.is_baby,
    legendary: s.is_legendary,
    mythical: s.is_mythical,
    from: s.evolves_from_species?.name ?? null,
    chain: s.evolution_chain.url.split('/').filter(Boolean).pop(),
  };
}
const EDGE = {};
for (const f of fs.readdirSync(path.join(CACHE, 'chain'))) {
  const c = readJson('chain', f);
  const walk = (node, parent) => {
    if (parent) EDGE[node.species.name] = { from: parent.species.name, details: node.evolution_details };
    node.evolves_to.forEach((n) => walk(n, node));
  };
  walk(c.chain, null);
}
const itemZh = (slug) => {
  const j = readJson('item', `${slug}.json`);
  return j.names.find((n) => n.language.name === 'zh-hans')?.name ?? slug;
};
const moveZh = (slug) => {
  const j = readJson('move', `${slug}.json`);
  return j.names.find((n) => n.language.name === 'zh-hans')?.name ?? slug;
};
const SB = {};
for (const name of Object.keys(SPECIES)) {
  SB[name] = parseLocationTable(fs.readFileSync(path.join(CACHE, 'serebii', `${name}.html`), 'utf8'));
}

// ---------- 物种展示名 / 立绘 ----------
const PALDEAN_DEFAULT = new Set(['wooper', 'tauros']); // 帕底亚图鉴中的该物种为帕底亚形态（Serebii: Johtonian/Kantonian Form 另行获取）
function localEntry(name) {
  const sp = SPECIES[name];
  const cands = localByNum.get(sp.id);
  let pick = cands.find((c) => c.spriteId === c.dexNum) ?? cands[0];
  let formNote = '';
  if (PALDEAN_DEFAULT.has(name)) {
    const p = cands.find((c) => /帕底亚/.test(c.nameZh));
    if (p) {
      pick = p;
      formNote = '帕底亚形态';
    }
  }
  return { entry: pick, formNote };
}
const zhName = (name) => {
  const { entry } = localEntry(name);
  return entry.nameZh.replace(/\(.*\)$/, '') || SPECIES[name].zhApi;
};

// ---------- 进化方式（PokéAPI 结构化字段 → 中文） ----------
const TOD = { day: '白天', night: '夜晚', dusk: '黄昏' };
function pickDetails(details) {
  const sv = details.filter((d) => d.version_group?.name === 'scarlet-violet');
  if (sv.length) return sv;
  const noLegends = details.filter((d) => !/^legends-/.test(d.version_group?.name ?? ''));
  const def = noLegends.filter((d) => d.is_default);
  return def.length ? def : noLegends.length ? noLegends : details;
}
const planCache = {};
function detailPhrase(d, prevoZh) {
  const t = d.trigger.name;
  const conds = [];
  if (d.held_item && t !== 'trade' && t !== 'three-defeated-bisharp') conds.push(`携带「${itemZh(d.held_item.name)}」`);
  if (d.time_of_day) conds.push(TOD[d.time_of_day] ?? d.time_of_day);
  if (d.known_move) conds.push(`已学会招式「${moveZh(d.known_move.name)}」`);
  if (d.known_move_type) conds.push(`已学会${TYPE_ZH[d.known_move_type.name]}属性招式`);
  if (d.gender === 1) conds.push('限雌性（♀）');
  if (d.gender === 2) conds.push('限雄性（♂）');
  if (d.needs_overworld_rain) conds.push('下雨天');
  if (d.turn_upside_down) conds.push('将主机倒置');
  if (d.party_species) conds.push(`队伍中有「${d.party_species.name}」`);
  if (d.party_type) conds.push(`队伍中有${TYPE_ZH[d.party_type.name]}属性宝可梦`);
  if (d.relative_physical_stats === 1) conds.push('攻击 > 防御');
  if (d.relative_physical_stats === -1) conds.push('攻击 < 防御');
  if (d.relative_physical_stats === 0) conds.push('攻击 = 防御');
  if (d.near_special_rock) conds.push('在特殊岩石附近');
  if (d.min_beauty) conds.push('美丽度达标');
  if (d.min_affection) conds.push(`好感度达到 ${d.min_affection}`);
  if (d.needs_multiplayer) conds.push('需在联机（集友圈）状态下');
  if (d.min_steps) conds.push(`累计步行 ${d.min_steps} 步`);
  if (d.allowed_natures?.length) conds.push('限特定性格');
  const cs = conds.length ? `（${conds.join('，')}）` : '';
  switch (t) {
    case 'level-up': {
      if (d.min_level) return `升到 Lv.${d.min_level}${cs}`;
      if (d.min_happiness) return `亲密度达到 ${d.min_happiness} 以上后升级${cs}`;
      return `升级${cs}`;
    }
    case 'use-item':
      return `对其使用「${itemZh(d.item.name)}」${cs}`;
    case 'trade':
      if (d.held_item) return `携带「${itemZh(d.held_item.name)}」通信交换`;
      if (d.trade_species) return `与「${d.trade_species.name}」通信交换`;
      return '通信交换';
    case 'use-move':
    case 'strong-style-move':
      return `累计使用招式「${moveZh(d.used_move.name)}」${d.min_move_count} 次后升级${cs}`;
    case 'recoil-damage':
      return `累计承受 ${d.min_damage_taken} 点自身反作用伤害后进化`;
    case 'three-defeated-bisharp':
      return `击败 3 只携带「${itemZh('leaders-crest')}」的${prevoZh}（领队）后升级`;
    case 'gimmighoul-coins':
      return `持有 999 枚「${itemZh('gimmighoul-coin')}」后升级`;
    case 'spin':
      return '携带「甜点」并原地旋转（方向、时长与时间段决定奶油款式）';
    case 'in-battle-level-up':
      return `在对战中升到 Lv.${d.min_level ?? ''}${cs}`;
    default:
      throw new Error(`未处理的进化触发器 ${t}: ${JSON.stringify(d)}`);
  }
}
function evoMethod(name) {
  const e = EDGE[name];
  if (!e) return null;
  if (planCache[name]) return planCache[name];
  const chosen = pickDetails(e.details);
  const prevoZh = zhName(e.from);
  const phrases = uniq(chosen.map((d) => detailPhrase(d, prevoZh)));
  const special = chosen.some((d) => {
    const t = d.trigger.name;
    if (t !== 'level-up') return true;
    const extra = ['item', 'held_item', 'known_move', 'known_move_type', 'time_of_day', 'min_happiness', 'min_affection', 'gender', 'needs_overworld_rain', 'turn_upside_down', 'party_species', 'party_type', 'relative_physical_stats', 'near_special_rock', 'min_beauty', 'needs_multiplayer', 'min_steps', 'allowed_natures', 'location'];
    return extra.some((k) => d[k]);
  });
  const text = phrases.length > 1 && phrases.every((p) => p.startsWith('携带「') === false) ? phrases.join(' 或 ') : phrases.join(' 或 ');
  planCache[name] = { text, special, from: e.from };
  return planCache[name];
}

// ---------- Serebii 单元分类 ----------
const FORM_TEXT = new Map([
  ['Galarian Form', '另有伽勒尔形态'],
  ['Kantonian Form', '另有关都形态'],
  ['Alolan Form', '另有阿罗拉形态'],
  ['Johtonian Form: Trade in Cascarrafa', '城都形态：在玻瓶市与 NPC 交换获得'],
  ['Breed Paldean Tauros (Kantonian Form)', '关都形态：由帕底亚形态肯泰罗孵蛋获得'],
  ['League Club Trade with Salvatore (Alolan Form)', '阿罗拉形态：联盟社与萨瓦罗交换获得'],
]);
function classify(cell) {
  const c = {
    state: 'none', areas: [], fixed: [], raids: [], all: false, tradeFrom: null,
    prevoEn: null, home: null, notes: [], gift: null, starter: false, breed: false,
  };
  if (!cell) return c;
  c.areas = uniq(cell.areas);
  c.fixed = uniq(cell.fixed);
  c.raids = uniq(cell.raids);
  for (const t of cell.texts) {
    let m;
    if (t === 'All over Paldea') c.all = true;
    else if (/^Starter Pok.mon in Cabo Poco$/.test(t)) c.starter = true;
    else if ((m = t.match(/^Gift from Salvador?e in (Naranja|Uva) Academy$/))) {
      c.gift = m[1] === 'Naranja' ? '《朱》在橙子学院由萨瓦罗赠送' : '《紫》在葡萄学院由萨瓦罗赠送';
      c.notes.push(`${c.gift}（伽勒尔形态）`);
    } else if ((m = t.match(/^Trade from (Scarlet|Violet)$/))) c.tradeFrom = m[1];
    else if (/^Transfer from Pok.mon HOME or Trade with players with The Hidden Treasure of Area Zero$/.test(t)) c.home = 'dlc';
    else if (/^Transfer from Pok.mon HOME or obtain from event$/.test(t)) c.home = 'event';
    else if ((m = t.match(/^Ev(?:o|ol)ve (.+?)(?: \(.+\))?$/)) || (m = t.match(/^Evovle (.+)$/))) c.prevoEn = m[1];
    else if (FORM_TEXT.has(t)) {
      c.notes.push(FORM_TEXT.get(t));
      if (/^Breed/.test(t)) c.breed = true;
    } else throw new Error(`未识别的 Serebii 文本: "${t}"`);
  }
  if (c.areas.length || c.fixed.length) c.state = 'wild';
  else if (c.all) c.state = 'wild_all';
  else if (c.starter) c.state = 'starter';
  else if (c.tradeFrom) c.state = 'trade';
  else if (c.prevoEn) c.state = 'evolve';
  else if (c.raids.length) c.state = 'raid';
  else if (c.gift) c.state = 'gift';
  else if (c.home) c.state = 'home';
  return c;
}
const CELL = {};
for (const [name, p] of Object.entries(SB)) {
  CELL[name] = {};
  for (const r of REGIONS) {
    CELL[name][r.id] = { S: classify(p[r.sec].S), V: classify(p[r.sec].V) };
    // 若本区段无单元但基础区段声明“HOME/活动”，沿用其说明
    if (!p[r.sec].S && !p[r.sec].V) {
      const baseHome = classify(p.base.S);
      if (baseHome.state === 'home') {
        CELL[name][r.id] = { S: baseHome, V: classify(p.base.V) };
      }
    }
  }
}
const cellOf = (r, name, v) => CELL[name][r][v];

// ---------- 可达性 ----------
const reachMemo = new Map();
function reach(r, name, v) {
  const key = `${r}|${name}|${v}`;
  if (reachMemo.has(key)) return reachMemo.get(key);
  reachMemo.set(key, { ok: false }); // 防环
  const c = cellOf(r, name, v);
  let res;
  if (['wild', 'wild_all', 'starter', 'raid', 'gift'].includes(c.state)) res = { ok: true, via: c.state };
  else if (c.state === 'evolve') {
    const prevo = SPECIES[name].from;
    res = prevo ? { ...reach(r, prevo, v), via: 'evolve', prevo } : { ok: false };
  } else res = { ok: false, via: c.state };
  reachMemo.set(key, res);
  return res;
}

// ---------- 文本构造 ----------
const areaZh = (en) => AREA_ZH[en] ?? en;
const areasText = (list) => uniq(list.map(areaZh)).join('、');
const raidText = (raids) =>
  uniq(raids.map((x) => x.match(/^(\d) Star/)?.[1]).filter(Boolean)).map((n) => `${n}★`).join('、');
function terrainText(name, r) {
  const b = SB[name].biomes?.[r.biome];
  if (!b?.length) return '';
  return uniq(b.map((x) => BIOME_ZH[x] ?? x)).join('、');
}
function wildSentence(name, r, c) {
  const parts = [];
  if (c.all) parts.push('帕底亚全境（遍布各区域）');
  if (c.areas.length) parts.push(`野外分布：${areasText(c.areas)}`);
  if (c.fixed.length) parts.push(`固定定点：${areasText(c.fixed)}`);
  if (c.raids.length) parts.push(`太晶团体战 ${raidText(c.raids)} 出现`);
  const terr = c.areas.length || c.fixed.length || c.all ? terrainText(name, r) : '';
  if (terr) parts.push(`地形：${terr}`);
  return parts.join('；');
}
function shortWhere(name, r, v, isForeign = false) {
  const c = cellOf(r.id, name, v);
  const dexNo = DEXNO[r.id].get(name);
  const label = isForeign ? r.zh : '本图鉴';
  const tag = dexNo ? `${label} #${String(dexNo).padStart(3, '0')}` : `不在${label}`;
  if (c.state === 'wild') return `${tag}，${wildSentence(name, r, c).split('；').slice(0, 2).join('；')}`;
  if (c.state === 'wild_all') return `${tag}，帕底亚全境`;
  if (c.state === 'evolve') return `${tag}，需先由「${zhName(SPECIES[name].from)}」进化`;
  if (c.state === 'starter') return `${tag}，开局御三家`;
  return tag;
}
const DEXNO = {};
for (const r of REGIONS) {
  DEXNO[r.id] = new Map();
  for (const e of dexRaw[r.id].pokemon_entries) DEXNO[r.id].set(e.pokemon_species.name, e.entry_number);
}

// 蓝莓学园 3000 BP 环境改善计划：24 只历代御三家基础形态 -> 对应扩建生态区
const BP_STARTER_BIOME = {
  charmander: '草原生态区', totodile: '草原生态区', snivy: '草原生态区', fennekin: '草原生态区', rowlet: '草原生态区', sobble: '草原生态区',
  bulbasaur: '海岸生态区', chikorita: '海岸生态区', mudkip: '海岸生态区', froakie: '海岸生态区', popplio: '海岸生态区', grookey: '海岸生态区',
  squirtle: '峡谷生态区', treecko: '峡谷生态区', turtwig: '峡谷生态区', tepig: '峡谷生态区', chespin: '峡谷生态区', litten: '峡谷生态区',
  cyndaquil: '极地生态区', torchic: '极地生态区', chimchar: '极地生态区', piplup: '极地生态区', oshawott: '极地生态区', scorbunny: '极地生态区',
};
function rootSpecies(name) {
  let cur = name;
  while (SPECIES[cur]?.from) cur = SPECIES[cur].from;
  return cur;
}

// 官方核实的特殊进化道具获取点 / 剧情定点补充提示（仅补充具体地点，不编造）
const SPECIAL_TIPS = {
  dipplin: '（「蜜汁苹果」在北上乡汇流河滩东南角无人摊位 500 金币购买）',
  archaludon: '（「复合金属」在蓝莓学园商店 300 BP 购买，或在电石洞窟/蓝莓图鉴 190 奖励获取）',
  hydrapple: '（「龙声鼓舞」招式学习器 TM226 由蓝莓四天王杜若战后赠送）',
  ogerpon: '（《碧之假面》主线剧情于恐洞定点捕捉）',
  terapagos: '（《蓝之圆盘》主线通关剧情于第零区最深处结晶大空洞定点捕捉）',
  pecharunt: '（领取神秘礼物「幻之桃桃果」后前往北上乡翠绿镇/忠诚广场触发番外篇剧情定点捕捉）',
  'walking-wake': '（仅限官方 5★ 限时太晶团体战活动捕捉，或通过 Pokémon HOME 传入）',
  'iron-leaves': '（仅限官方 5★ 限时太晶团体战活动捕捉，或通过 Pokémon HOME 传入）',
};

function describe(name, r, v) {
  const c = cellOf(r.id, name, v);
  const out = { how: '', tags: [], cross: null, state: c.state };
  const sp = SPECIES[name];
  const extra = c.notes.length ? `；${c.notes.join('；')}` : '';
  const tip = SPECIAL_TIPS[name] ?? '';
  switch (c.state) {
    case 'wild':
    case 'wild_all':
      out.how = wildSentence(name, r, c) + extra + tip;
      out.tags.push(sp.legendary || sp.mythical ? '剧情定点' : '野生捕捉');
      if (c.breed) out.tags.push('孵蛋');
      break;
    case 'raid':
      out.how = `仅在${wildSentence(name, r, c)}` + extra + tip;
      out.tags.push('太晶团体战');
      break;
    case 'starter':
      out.how = '开局三选一御三家（小匙镇剧情赠送，也可通过孵蛋获得）';
      out.tags.push('剧情定点', '孵蛋');
      break;
    case 'gift':
      out.how = `剧情赠送：${c.gift}`;
      out.tags.push('剧情定点');
      break;
    case 'evolve': {
      const m = evoMethod(name);
      const prevo = sp.from;
      if (!prevo) throw new Error(`${name} 有进化文本但无前置`);
      const prevoZh = zhName(prevo);
      const prevoReach = reach(r.id, prevo, v);
      const sep = /[A-Za-z0-9]$/.test(m.text) ? ' ' : '';
      let line = `由「${prevoZh}」${m.text}${sep}进化${tip}`;
      line += `。前置「${prevoZh}」：${shortWhere(prevo, r, v)}`;
      if (c.raids.length) line += `；亦可在太晶团体战 ${raidText(c.raids)} 遇到`;
      out.how = line + extra;
      out.tags.push(m.special ? '特殊进化' : '升级进化');
      if (!prevoReach.ok) {
        // 前置在本图无法获得 → 看别的图鉴能否获得
        const alt = REGIONS.filter((x) => x.id !== r.id && reach(x.id, prevo, v).ok);
        if (alt.length) {
          const a = alt[0];
          const ac = cellOf(a.id, prevo, v);
          out.cross = `前置「${prevoZh}」在本图无法直接获得，需到${a.zh}获取：${ac.state === 'evolve' ? shortWhere(prevo, a, v, true) : wildSentence(prevo, a, ac)}，再带来进化`;
        } else out.cross = `前置「${prevoZh}」在三张地图均无法直接捕捉`;
      }
      break;
    }
    case 'trade':
      out.how = `本版无法直接获得：需与《${c.tradeFrom === 'Scarlet' ? '朱' : '紫'}》玩家通信交换`;
      out.tags.push('通信交换');
      break;
    case 'home':
      out.how =
        c.home === 'dlc'
          ? '本图无野生：需从 Pokémon HOME 传入，或与已拥有《零之秘宝》的玩家交换'
          : `无法在常规野外遇到：${tip ? tip.replace(/^（|）$/g, '') : '仅限 Pokémon HOME 传入或官方活动配信'}`;
      out.tags.push(c.home === 'dlc' ? '通信交换' : '活动/HOME');
      break;
    default:
      out.how = '本图鉴无直接获取方式';
  }
  // 蓝莓学园 3000 BP 生态区扩建标记（历代 24 御三家及其进化链）
  if (r.id === 'blueberry') {
    const root = rootSpecies(name);
    const bpBiome = BP_STARTER_BIOME[root];
    if (bpBiome) {
      out.tags.push('蓝莓生态区扩建');
      if (!out.cross) {
        out.cross =
          root === name
            ? `需在蓝莓联盟社电脑花费 3000 BP 扩建「${bpBiome}」后，才会在该生态区野生刷新`
            : `需在蓝莓联盟社电脑花费 3000 BP 扩建「${bpBiome}」后，前置「${zhName(root)}」才会在该生态区野生刷新`;
      }
    }
    // 蓝莓图鉴中位于帕底亚第零区或北上乡忠诚广场的跨图定点
    if (!out.cross && c.areas.includes('Area Zero')) {
      out.cross = '跨图捕获：需前往帕底亚「第零区」内捕捉（不在生态巨蛋内）';
    } else if (!out.cross && c.areas.includes('Loyalty Plaza')) {
      out.cross = '跨图捕获：需前往北上乡「忠诚广场」触发番外篇剧情捕捉';
    }
  }
  // 跨图：本图无法获得，但其它图鉴可获得
  if (!reach(r.id, name, v).ok && !out.cross) {
    const alt = REGIONS.filter((x) => x.id !== r.id && reach(x.id, name, v).ok);
    if (alt.length) {
      const a = alt[0];
      const ac = cellOf(a.id, name, v);
      out.cross = `本图无法直接获得：可在${a.zh}${ac.state === 'evolve' ? '进化获得（' + shortWhere(name, a, v, true) + '）' : '捕捉（' + wildSentence(name, a, ac) + '）'}`;
    }
  }
  return out;
}

// ---------- 生成 ----------
const result = {};
const report = { unknownArea: new Set(), unknownBiome: new Set(), prevoMismatch: [] };
for (const r of REGIONS) {
  const list = [];
  const sorted = [...dexRaw[r.id].pokemon_entries].sort((a, b) => a.entry_number - b.entry_number);
  for (const e of sorted) {
    const name = e.pokemon_species.name;
    const sp = SPECIES[name];
    const { entry, formNote } = localEntry(name);
    for (const v of ['S', 'V']) {
      const c = cellOf(r.id, name, v);
      for (const a of [...c.areas, ...c.fixed]) if (!AREA_ZH[a]) report.unknownArea.add(a);
      if (c.prevoEn && sp.from) {
        const norm = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
        if (norm(c.prevoEn) !== norm(SPECIES[sp.from].en)) report.prevoMismatch.push(`${name}: serebii=${c.prevoEn} api=${sp.from}`);
      }
    }
    for (const b of SB[name].biomes?.[r.biome] ?? []) if (!BIOME_ZH[b]) report.unknownBiome.add(b);
    const dS = describe(name, r, 'S');
    const dV = describe(name, r, 'V');
    const tags = uniq([...dS.tags, ...dV.tags]);
    const sTrade = dS.state === 'trade';
    const vTrade = dV.state === 'trade';
    const ver = sTrade ? 'V' : vTrade ? 'S' : 'both';
    const swap = sTrade ? 'S' : vTrade ? 'V' : null;
    if (ver === 'S') tags.unshift('朱版限定');
    if (ver === 'V') tags.unshift('紫版限定');
    const home = [dS.state, dV.state].includes('home') ? (cellOf(r.id, name, 'S').home ?? cellOf(r.id, name, 'V').home) : null;
    const item = {
      n: e.entry_number,
      id: sp.id,
      sp: entry.spriteId,
      zh: zhName(name) + (formNote ? `（${formNote}）` : ''),
      en: sp.en,
      py: entry.pinyinInitials,
      ty: entry.types,
      tags,
      ver,
    };
    if (dS.how === dV.how) item.how = dS.how;
    else {
      item.howS = dS.how;
      item.howV = dV.how;
    }
    if (swap) item.swap = swap;
    if (home) item.home = home;
    if (dS.cross === dV.cross) {
      if (dS.cross) item.cross = dS.cross;
    } else {
      if (dS.cross) item.crossS = dS.cross;
      if (dV.cross) item.crossV = dV.cross;
    }
    const em = sp.from ? evoMethod(name) : null;
    if (em && (dS.state === 'evolve' || dV.state === 'evolve')) {
      item.evFrom = zhName(sp.from);
      item.evFromSp = localEntry(sp.from).entry.spriteId;
      item.evMethod = em.text;
    }
    list.push(item);
  }
  result[r.id] = list;
  fs.writeFileSync(path.join(OUT, `${r.id}.json`), JSON.stringify(list));
  console.log(r.id, list.length, 'bytes', fs.statSync(path.join(OUT, `${r.id}.json`)).size);
}
console.log('unknown areas:', [...report.unknownArea]);
console.log('unknown biomes:', [...report.unknownBiome]);
console.log('prevo mismatch:', report.prevoMismatch);
fs.writeFileSync(path.join(ROOT, 'scratch', 'regional-build-report.json'), JSON.stringify({ unknownArea: [...report.unknownArea], unknownBiome: [...report.unknownBiome], prevoMismatch: report.prevoMismatch }, null, 1));
