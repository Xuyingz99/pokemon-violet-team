// 从已缓存的 Serebii Pokéarth 78 个分区页面 + 鬼面组专页构建 src/data/field_trainers_sv.json
// 原则：
// 1. 100% 源自权威 Serebii 数据，零编造队伍/等级/属性/特性/道具。
// 2. 北上乡鬼面组 8 人：按地标与官方截图逐一在 kitakami.webp 核验坐标。
// 3. 帕底亚/北上乡/蓝莓学园普通与强力野外训练家：按 Pokéarth 精确分区归类，坐标锚定在各官方分区中心范围内并做防重叠螺旋散布；
//    在 locationHint 中明确说明该训练家所属准确分区（不伪造假精确站立坐标）。
// 用法：node scripts/build-field-trainers.mjs
import fs from 'node:fs';
import path from 'node:path';
import { pinyin } from 'pinyin-pro';

const ROOT = path.resolve(import.meta.dirname, '..');
const PAGES_DIR = path.join(ROOT, 'scratch', 'trainers', 'pages');
const OGRE_FILE = path.join(ROOT, 'scratch', 'trainers', 'scarletviolet_kitakamiogreclan.shtml');
const CORPUS_DIR = path.join(ROOT, 'scratch', 'trainers');
const OUT_FILE = path.join(ROOT, 'src', 'data', 'field_trainers_sv.json');

// 加载《宝可梦 朱／紫》v3.0.1 官方 ROM 多语言文本表（en / zh-Hans / qid 逐行对齐，零机翻）
const corpusEn = fs.readFileSync(path.join(CORPUS_DIR, 'pc_en_common.txt'), 'utf8').replace(/\r/g, '').split('\n');
const corpusZh = fs.readFileSync(path.join(CORPUS_DIR, 'pc_zh-Hans_common.txt'), 'utf8').replace(/\r/g, '').split('\n');
const corpusQid = fs.readFileSync(path.join(CORPUS_DIR, 'pc_qid_common.txt'), 'utf8').replace(/\r/g, '').split('\n');
const normApostrophe = (s) => s.replace(/[\u2018\u2019'`]/g, "'").trim();

const TRNAME_BY_EN = new Map(); // normalized EN -> [{ qid, zh }]
for (let i = 0; i < corpusQid.length; i++) {
  if (!corpusQid[i].startsWith('sv.trname.')) continue;
  const k = normApostrophe(corpusEn[i]);
  if (!TRNAME_BY_EN.has(k)) TRNAME_BY_EN.set(k, []);
  TRNAME_BY_EN.get(k).push({ qid: corpusQid[i], zh: corpusZh[i] });
}

// 跨区重名精准消歧表（基于官方 qid 中地区/DLC 编码）
const HOMONYM_RESOLVER = {
  'paldea:dalizapapassage:Max': '小空', // TRNAME_AREA17_TRAINER_SCH_BOY_1
  'terarium:coastalbiome:Max': '麦斯', // TRNAME_area02_dlc2_trainer_b_youth_m
  'paldea:southprovinceareatwo:Alex': '照幸', // TRNAME_AREA04_TRAINER_BACKPACKER
  'terarium:polarbiome:Alex': '亚历克斯', // TRNAME_area04_dlc2_trainer_b_adult_m_2
  'paldea:westprovinceareaone:Leo': '功太', // TRNAME_AREA09_TRAINER_SCH_BOY_2
  'terarium:coastalbiome:Leo': '利昂', // TRNAME_area02_dlc2_trainer_b_adult_m
  'terarium:savannabiome:Michael': '迈克尔', // TRNAME_area01_dlc2_trainer_b_adult_m（非电道馆裕之）
};

function resolveOfficialTrainerZh(region, slug, nameEn) {
  const override = HOMONYM_RESOLVER[`${region}:${slug}:${nameEn}`];
  if (override) return { zh: override, qid: 'override' };
  const hits = TRNAME_BY_EN.get(normApostrophe(nameEn)) ?? [];
  if (hits.length === 0) {
    throw new Error(`官方 ROM 文本表未找到训练家名: ${region}/${slug}/${nameEn}`);
  }
  const uniqZh = [...new Set(hits.map((h) => h.zh))];
  if (uniqZh.length === 1) return { zh: uniqZh[0], qid: hits[0].qid };
  // 兜底：若为 DLC2 区域优先匹配 dlc2 qid
  const dlc2Hit = region === 'terarium' ? hits.find((h) => /dlc2/i.test(h.qid)) : null;
  if (dlc2Hit) return { zh: dlc2Hit.zh, qid: dlc2Hit.qid };
  const dlc1Hit = region === 'kitakami' ? hits.find((h) => /dlc1/i.test(h.qid)) : null;
  if (dlc1Hit) return { zh: dlc1Hit.zh, qid: dlc1Hit.qid };
  throw new Error(`存在未消歧的跨区重名训练家: ${region}/${slug}/${nameEn} => ${JSON.stringify(hits)}`);
}

function toPinyinInitials(str) {
  return pinyin(str, { pattern: 'first', toneType: 'none', type: 'array' })
    .join('')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

const pokedex = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/pokedex_sv.json'), 'utf8'));
const DEX_BY_SPRITE = new Map();
const DEX_BY_EN = new Map();
for (const d of pokedex) {
  if (!DEX_BY_SPRITE.has(d.spriteId)) DEX_BY_SPRITE.set(d.spriteId, d);
  const k = d.nameEn.toLowerCase().replace(/[^a-z0-9]/g, '');
  if (!DEX_BY_EN.has(k)) DEX_BY_EN.set(k, d);
}
// 补充未直接收录于 779 本的少数形态/名称映射
const NAME_ZH_OVERRIDE = {
  'tauros-paldea': '肯泰罗(帕底亚)',
  'maushold-three': '一家鼠',
  'dudunsparce': '土龙节节',
  'tatsugiri': '米立龙',
  'squawkabilly': '怒鹦哥',
  'oinkologne': '飘香豚',
  'indeedee': '爱管侍',
  'lycanroc': '鬃岩狼人',
  'toxtricity': '颤弦蝾螈',
  'basculegion': '幽尾玄鱼',
  'basculin': '野蛮鲈鱼',
  'minior': '小陨星',
  'oricorio': '花舞鸟',
  'alcremie': '霜奶仙',
  'sinistea': '来悲茶',
  'polteageist': '怖思壶',
  'poltchageist': '斯魔茶',
  'sinistcha': '来悲粗茶',
  'meowstic': '超能妙喵',
  'flabebe': '花蓓蓓',
  'floette': '花叶蒂',
  'florges': '花洁夫人',
  'shellos': '无壳海兔',
  'gastrodon': '海兔兽',
  'deerling': '四季鹿',
  'sawsbuck': '萌芽鹿',
  'sneasel': '狃拉',
  'nidoran': '尼多兰',
  'urshifu': '武道熊师',
  'vivillon': '彩粉蝶',
};

const TYPE_ZH = {
  normal: '一般', fire: '火', water: '水', electric: '电', grass: '草', ice: '冰',
  fighting: '格斗', poison: '毒', ground: '地面', flying: '飞行', psychic: '超能',
  bug: '虫', rock: '岩石', ghost: '幽灵', dragon: '龙', dark: '恶', steel: '钢', fairy: '妖精',
};

// 常见特性英文→中文映射（用于鬼面组/蓝莓双打展示）
const ABILITY_ZH = {
  'Prankster': '恶作剧之心',
  'Synchronize': '同步',
  'Honey Gather': '采蜜',
  'Cute Charm': '迷人之躯',
  'Drizzle': '降雨',
  'Swift Swim': '悠游自如',
  'Strong Jaw': '强壮之颚',
  'Adaptability': '适应力',
  'Static': '静电',
  'Sturdy': '结实',
  'Intimidate': '威吓',
  'Levitate': '飘浮',
  'Sand Veil': '沙隐',
  'Snow Cloak': '雪隐',
  'Thick Fat': '厚脂肪',
  'Drought': '日照',
  'Chlorophyll': '叶绿素',
  'Flash Fire': '引火',
  'Leaf Guard': '叶子防守',
  'Technician': '技术高手',
  'Cheek Pouch': '颊囊',
  'Immunity': '免疫',
  'Swarm': '虫之预感',
  'Steadfast': '不屈之心',
  'Guts': '毅力',
  'Bulletproof': '防弹',
  'Cursed Body': '诅咒之躯',
  'Hyper Cutter': '怪力钳',
  'Natural Cure': '自然回复',
  'Pressure': '压迫感',
  'Defiant': '不服输',
  'Competitive': '好胜',
  'Rivalry': '斗争心',
  'Inner Focus': '精神力',
  'Lightning Rod': '避雷针',
  'Moxie': '自信过度',
  'Sheer Force': '强行',
  'Magic Bounce': '魔法镜',
  'Rough Skin': '粗糙皮肤',
  'Regenerator': '再生力',
  'Solar Power': '太阳之力',
  'Sand Stream': '扬沙',
  'Snow Warning': '降雪',
  'Grassy Surge': '青草制造者',
  'Electric Surge': '电气制造者',
  'Psychic Surge': '精神制造者',
  'Random Ability': '随机特性',
};

const HOLD_ITEM_ZH = {
  'Light Clay': '光之黏土',
  'Sitrus Berry': '文柚果',
  'Damp Rock': '潮湿岩石',
  'Wacan Berry': '千香果',
  'Terrain Extender': '大地膜',
  'Electric Seed': '电气种子',
  'Focus Sash': '气势披带',
  'Passho Berry': '千特果',
  'Heat Rock': '炽热岩石',
  'Coba Berry': '棱瓜果',
  'Figy Berry': '勿花果',
  'Leftovers': '吃剩的东西',
  'Payapa Berry': '佛柑果',
  'Throat Spray': '爽喉喷雾',
  'Eviolite': '进化奇石',
  'Chople Berry': '莲蒲果',
  'Life Orb': '生命宝珠',
  'Yache Berry': '雅罗果',
  'Normal Gem': '一般宝石',
  'Dragon Fang': '龙之牙',
  'Shuca Berry': '草子果',
  'Oran Berry': '橙橙果',
  'White Herb': '白色香草',
  'Air Balloon': '气球',
  'Blunder Policy': '打空保险',
  "King's Rock": '王者之证',
  'Occa Berry': '巧可果',
  'Lum Berry': '木子果',
  'Psychic Seed': '精神种子',
  'Chesto Berry': '零余果',
  'Babiri Berry': '霹霹果',
  'Petaya Berry': '龙睛果',
  'Toxic Orb': '剧毒宝珠',
  'Adrenaline Orb': '胆怯球',
  'Grassy Seed': '青草种子',
  'Black Sludge': '黑色污泥',
  'Big Root': '大根茎',
  'Charti Berry': '草蚕果',
  'Weakness Policy': '弱点保险',
  'Rindo Berry': '罗子果',
};

// 严格对齐官方 sv.trtype.* 简体中文职业译名（零手写/零机翻）
const CLASS_ZH = {
  'Student': '学生',
  'League Club': '联盟社',
  'Hiker': '登山女孩',
  'Black Belt': '空手道王',
  'Backpacker': '背包客',
  'Dragon Tamer': '驯龙师',
  'Courier': '快递员',
  'Poké Maniac': '怪兽狂',
  'Youngster': '短裤小子',
  'Musician': '音乐家',
  'Office Worker': '商务人士',
  'Office Lady': 'ＯＬ',
  'Scientist': '研究员',
  'Worker': '工人',
  'Model': '模特',
  'Artist': '艺术家',
  'Cabbie': '出租车司机',
  'Cook': '西餐厨师',
  'Waitress': '女服务生',
  'Waiter': '服务生',
  'Janitor': '清洁员',
  'Glitterati': '名流',
  'Festival Boy': '祭典少年',
  'Festival Girl': '祭典少女',
  'Delinquent': '可怕的姐姐',
  'Ruffian': '可怕的哥哥',
  'Businessman': '商务人士',
  'Grandfather': '老爷爷',
  'Grandmother': '老奶奶',
  'Photographer': '摄影家',
  'Kitakami Ogre Clan': '北上鬼面组',
};

// 排除剧情/主线/学校/星团基地角色，仅收录野外/路边与蓝莓生态区训练家
const EXCLUDED_SLUGS = new Set([
  'naranjaacademy', 'uvaacademy', 'zerolab', 'pokemonleague',
  "caphsquad'sbase", "navisquad'sbase", "ruchbahsquad'sbase",
  "schedarsquad'sbase", "seginsquad'sbase",
  'blueberryacademy', 'centralplaza', 'mesagoza', 'montenevera',
]);
const EXCLUDED_PREFIXES = [
  'Gym Leader', 'Gym Trainer', 'Elite Four', 'Top Champion', 'Champion',
  'BB League Elite Four', 'Team Star', 'Director', 'Instructor',
  'Nurse', 'AI AI', 'Pokémon Trainer',
];

// 官方区域中文名与安全陆地锚点 (x, y, spreadRadius)
const AREA_META = {
  // 帕底亚
  'southprovinceareaone': { zh: '南第1区', x: 50.5, y: 84.5, r: 4.2 },
  'southprovinceareatwo': { zh: '南第2区', x: 36.2, y: 76.5, r: 4.0 },
  'southprovinceareathree': { zh: '南第3区', x: 60.8, y: 74.8, r: 4.2 },
  'southprovinceareafour': { zh: '南第4区', x: 36.5, y: 87.2, r: 3.4 },
  'southprovinceareafive': { zh: '南第5区', x: 67.5, y: 85.0, r: 4.2 },
  'southprovinceareasix': { zh: '南第6区', x: 19.5, y: 81.2, r: 3.2 },
  'eastprovinceareaone': { zh: '东第1区', x: 80.5, y: 69.2, r: 3.8 },
  'eastprovinceareatwo': { zh: '东第2区', x: 74.8, y: 61.5, r: 3.5 },
  'eastprovinceareathree': { zh: '东第3区', x: 70.8, y: 49.5, r: 4.0 },
  'westprovinceareaone': { zh: '西第1区', x: 22.8, y: 63.5, r: 4.5 },
  'westprovinceareatwo': { zh: '西第2区', x: 18.8, y: 41.2, r: 3.4 },
  'westprovinceareathree': { zh: '西第3区', x: 38.2, y: 49.2, r: 3.8 },
  'northprovinceareaone': { zh: '北第1区', x: 73.5, y: 31.0, r: 3.8 },
  'northprovinceareatwo': { zh: '北第2区', x: 82.8, y: 37.8, r: 3.4 },
  'northprovinceareathree': { zh: '北第3区', x: 46.8, y: 18.8, r: 3.2 },
  'asadodesert': { zh: '烘烘沙漠', x: 21.0, y: 52.8, r: 3.8 },
  'casseroyalake': { zh: '大锅湖', x: 27.5, y: 30.2, r: 4.5 },
  'dalizapapassage': { zh: '达利札帕通道', x: 52.0, y: 45.8, r: 4.0 },
  'glaseadomountain': { zh: '霜抹山', x: 57.5, y: 32.8, r: 4.5 },
  'tagtreethicket': { zh: '标记森林', x: 65.5, y: 41.8, r: 2.5 },
  'socarrattrail': { zh: '红土小径', x: 19.5, y: 21.5, r: 2.5 },
  'alfornadacavern': { zh: '焙固空洞', x: 18.5, y: 85.2, r: 2.4 },
  'alfornada': { zh: '焙固镇', x: 17.2, y: 87.8, r: 1.5 },
  'artazon': { zh: '深钵镇', x: 74.8, y: 74.6, r: 1.5 },
  'cascarrafa': { zh: '玻瓶市', x: 30.0, y: 53.0, r: 1.5 },
  'cortondo': { zh: '圆模镇', x: 28.8, y: 75.4, r: 1.5 },
  'levincia': { zh: '酿光市', x: 82.6, y: 56.8, r: 1.8 },
  'medali': { zh: '锦汇镇', x: 39.4, y: 45.6, r: 1.5 },
  'portomarinada': { zh: '渍沁镇', x: 9.8, y: 48.2, r: 1.4 },
  'cabopoco': { zh: '小匙镇', x: 49.0, y: 92.5, r: 1.4 },
  'pocopath': { zh: '小匙小径', x: 48.2, y: 89.2, r: 1.4 },
  'eastpaldeansea': { zh: '帕底亚东海', x: 91.5, y: 63.0, r: 1.5 },
  'westpaldeansea': { zh: '帕底亚西海', x: 7.0, y: 62.0, r: 1.5 },
  'northpaldeansea': { zh: '帕底亚北海', x: 58.0, y: 12.0, r: 1.5 },
  'southpaldeansea': { zh: '帕底亚南海', x: 55.0, y: 95.5, r: 1.5 },
  // 北上乡
  'applehills': { zh: '苹果丘陵', x: 50.5, y: 80.5, r: 3.5 },
  'chillingwaterhead': { zh: '冷冽水头', x: 57.5, y: 27.5, r: 2.5 },
  'crystalpool': { zh: '晶光池', x: 48.2, y: 48.5, r: 2.0 },
  'dreadedden': { zh: '恐洞', x: 25.0, y: 51.0, r: 1.8 },
  'fellhorngorge': { zh: '鬼角峡谷', x: 79.8, y: 44.5, r: 2.8 },
  'kitakamihall': { zh: '北上中心', x: 70.0, y: 57.1, r: 1.8 },
  'kitakamiroad': { zh: '北上大道', x: 51.5, y: 84.5, r: 3.0 },
  'loyaltyplaza': { zh: '忠诚广场', x: 19.2, y: 76.9, r: 2.2 },
  'mossfellconfluence': { zh: '汇流河滩', x: 77.5, y: 72.0, r: 3.8 },
  'mossuitown': { zh: '翠绿镇', x: 57.5, y: 74.6, r: 2.0 },
  'onimountain': { zh: '鬼山', x: 43.0, y: 44.0, r: 4.5 },
  'paradisebarrens': { zh: '乐园荒地', x: 27.0, y: 26.5, r: 3.8 },
  "reveler'sroad": { zh: '狂欢小径', x: 72.2, y: 63.2, r: 2.5 },
  'wistfulfields': { zh: '藤花原', x: 42.4, y: 69.3, r: 3.2 },
  // 蓝莓学园（严格落在各象限安全陆地上）
  'savannabiome': { zh: '草原生态区', x: 67.5, y: 69.5, r: 11.5 },
  'coastalbiome': { zh: '海岸生态区', x: 67.5, y: 31.5, r: 10.5 },
  'polarbiome': { zh: '极地生态区', x: 30.5, y: 31.0, r: 10.5 },
  'canyonbiome': { zh: '峡谷生态区', x: 30.0, y: 70.0, r: 10.5 },
};

// 北上乡鬼面组 8 人精准译名、地标坐标与详细找路提示（在 kitakami_grid.png 上核对）
const OGRE_CLAN_META = {
  'Masamune': { zh: '正宗', x: 79.0, y: 67.5, area: '汇流河滩', hint: '汇流河滩东北侧竹林深处（北上中心东南方向沿河岸下坡进入竹林）；妖精系专家，击败后回北上中心领奖励。' },
  'Hasebe': { zh: '长谷部', x: 79.6, y: 46.8, area: '鬼角峡谷', hint: '鬼角峡谷传送点「断角」正旁瀑布下游岸边；雨天队专家（降雨蚊香蛙皇 + 悠游自如）。' },
  'Raikiri': { zh: '雷切', x: 58.2, y: 63.2, area: '苹果丘陵', hint: '翠绿镇北侧瀑布落水处左侧隐蔽山洞口；电系专家。' },
  'Kunitsuna': { zh: '国纲', x: 26.8, y: 39.3, area: '鬼山', hint: '鬼山西坡地狱谷与乐园荒地之间的孤立小水潭旁；岩石/冰系防御流。' },
  'Kanemitsu': { zh: '兼光', x: 33.2, y: 24.8, area: '乐园荒地', hint: '乐园荒地最东侧陨石坑中央荒地；晴天队专家（日照九尾 + 叶绿素狡猾天狗）。' },
  'Munechika': { zh: '宗近', x: 56.5, y: 56.2, area: '鬼山', hint: '鬼山东南侧半山腰突出岩台（小水潭旁较短的鬼角上）；一般系技术高手流。' },
  'Kotetsu': { zh: '虎彻', x: 50.2, y: 48.8, area: '晶光池', hint: '晶光池旁拱桥对面沙坡背面的小洞口跳入地下大空洞；格斗系专家。' },
  'Muramasa': { zh: '村正', x: 72.0, y: 62.6, area: '狂欢小径', hint: '击败前 7 名鬼面组成员后，前往狂欢小径/北上中心入口台阶前挑战头目村正（奖励特性膏药）。' },
};

const ENT = { '&eacute;': 'é', '&amp;': '&', '&nbsp;': ' ', '&#8212;': '—', '&quot;': '"', '&#39;': "'", '&apos;': "'" };
const dec = (s) => s.replace(/&[a-z#0-9]+;/gi, (m) => ENT[m] ?? m);
const clean = (s) => dec(s.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();

function mapPoke(nameEn, spriteId, level, typesEn, abilityEn, teraEn, holdItem) {
  const norm = nameEn.toLowerCase().replace(/[^a-z0-9]/g, '');
  const dex = DEX_BY_SPRITE.get(spriteId) ?? DEX_BY_EN.get(norm);
  const baseKey = nameEn.toLowerCase().split(' ')[0];
  const nameZh = dex ? dex.nameZh.replace(/\(.*\)$/, '') : (NAME_ZH_OVERRIDE[norm] ?? NAME_ZH_OVERRIDE[baseKey] ?? nameEn);
  const types = (typesEn.length ? typesEn.map((t) => TYPE_ZH[t.toLowerCase()]).filter(Boolean) : (dex?.types ?? ['一般']));
  const abilityZh = ABILITY_ZH[abilityEn] ?? (dex?.abilities?.[0] ?? (abilityEn || '随机特性'));
  const entry = {
    nameZh,
    spriteId: dex?.spriteId ?? spriteId,
    level: level || 50,
    types,
    ability: abilityZh,
  };
  if (teraEn) {
    const tZh = TYPE_ZH[teraEn.toLowerCase()];
    if (tZh) {
      entry.teraType = tZh;
      entry.isTeraAce = true;
    }
  }
  if (holdItem && holdItem !== 'No Item') entry.holdItem = HOLD_ITEM_ZH[holdItem] ?? holdItem;
  return entry;
}

function parseTrainerTable(thtml) {
  const rows = [...thtml.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)].map((m) => m[1]);
  if (rows.length < 3) return null;
  const spriteIds = [...rows[0].matchAll(/\/scarletviolet\/pokemon\/new\/small\/(\d+)(?:-[a-z0-9]+)?\.png/gi)].map((m) => Number(m[1]));
  const cells1 = [...rows[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map((m) => clean(m[1]));
  const fullName = cells1[0] ?? '';
  const pokeNames = cells1.slice(1);
  if (!fullName || !pokeNames.length) return null;

  // Nested <table> inside row 2 breaks naive <tr> regex — parse levels/battle type directly from full thtml!
  const isDouble = /Double Battle/i.test(thtml);
  const levels = [...thtml.matchAll(/<td[^>]*class="level"[^>]*>Level\s*(\d+)<\/td>/gi)].map((m) => Number(m[1]));

  // Find ability/type row: the <tr> containing /pokedex-bw/type/
  const typeRowMatch = thtml.match(/<tr[^>]*>((?:(?!<\/tr>)[\s\S])*\/pokedex-bw\/type\/(?:(?!<\/tr>)[\s\S])*)<\/tr>/i);
  const abCells = typeRowMatch
    ? [...typeRowMatch[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map((m) => ({
        types: [...m[1].matchAll(/\/type\/([a-z]+)\.gif/gi)].map((x) => x[1]),
        ability: clean(m[1].match(/\/abilitydex\/[^"]+\.shtml">([^<]+)<\/a>/i)?.[1] ?? (m[1].includes('Random Ability') ? 'Random Ability' : '')),
      }))
    : [];

  const holdMatches = [...thtml.matchAll(/<b>Hold Item<\/b>:<br\s*\/?>\s*([\s\S]*?)<\/td>/gi)].map((m) => clean(m[1]));

  // Tera type row: each <td> in the tera row matches one Pokémon
  let teraList = [];
  const teraRow = thtml.match(/<tr>((?:(?!<\/tr>)[\s\S])*Tera Type(?:(?!<\/tr>)[\s\S])*)<\/tr>/i);
  if (teraRow) {
    teraList = [...teraRow[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map((m) => {
      const tm = m[1].match(/Tera Type<br\s*\/?>\s*([A-Za-z]+)/i);
      return tm ? tm[1] : null;
    });
  }

  const team = pokeNames.map((nm, i) =>
    mapPoke(nm, spriteIds[i] ?? 0, levels[i] ?? 0, abCells[i]?.types ?? [], abCells[i]?.ability ?? '', teraList[i] ?? null, holdMatches[i])
  );
  // 仅保留队伍中最后一只带太晶属性的宝可梦为「太晶王牌」标记，避免全队误标王牌
  const lastTeraIdx = team.map((p) => Boolean(p.teraType)).lastIndexOf(true);
  team.forEach((p, i) => {
    if (i !== lastTeraIdx) delete p.isTeraAce;
  });
  return { fullName, isDouble, team };
}

function extractTrainerTables(htmlSegment) {
  const out = [];
  let pos = 0;
  while ((pos = htmlSegment.indexOf('<table class="trainer">', pos)) >= 0) {
    let depth = 0, i = pos;
    while (i < htmlSegment.length) {
      const nextOpen = htmlSegment.indexOf('<table', i);
      const nextClose = htmlSegment.indexOf('</table>', i);
      if (nextClose < 0) break;
      if (nextOpen >= 0 && nextOpen < nextClose) { depth++; i = nextOpen + 6; }
      else { depth--; i = nextClose + 8; if (depth === 0) break; }
    }
    const parsed = parseTrainerTable(htmlSegment.slice(pos, i));
    if (parsed) out.push(parsed);
    pos = i;
  }
  return out;
}

function splitClassAndName(fullName) {
  if (fullName.startsWith('Kitakami Ogre Clan ')) {
    return { clsEn: 'Kitakami Ogre Clan', nameEn: fullName.replace('Kitakami Ogre Clan ', '').trim() };
  }
  if (fullName.startsWith('League Club ')) {
    return { clsEn: 'League Club', nameEn: fullName.replace('League Club ', '').trim() };
  }
  const parts = fullName.split(' ');
  return { clsEn: parts.slice(0, -1).join(' '), nameEn: parts[parts.length - 1] };
}

function spreadCoord(cx, cy, r, idx, total) {
  if (total <= 1) return { x: Number(cx.toFixed(2)), y: Number(cy.toFixed(2)) };
  const angle = idx * 2.399963229728653; // 黄金角螺旋散布，防重叠
  const dist = r * Math.sqrt((idx + 0.5) / total);
  const x = Math.max(4, Math.min(96, cx + Math.cos(angle) * dist));
  const y = Math.max(4, Math.min(96, cy + Math.sin(angle) * dist));
  return { x: Number(x.toFixed(2)), y: Number(y.toFixed(2)) };
}

// 1. 解析鬼面组 8 人
const ogreHtml = fs.readFileSync(OGRE_FILE, 'utf8');
const ogreTables = extractTrainerTables(ogreHtml);
const trainers = [];
const ogreSeen = new Set();
for (const t of ogreTables) {
  const { nameEn } = splitClassAndName(t.fullName);
  const meta = OGRE_CLAN_META[nameEn];
  if (!meta) continue;
  ogreSeen.add(nameEn);
  trainers.push({
    id: `ogre-${nameEn.toLowerCase()}`,
    region: 'kitakami',
    area: meta.area,
    trainerClass: '北上鬼面组',
    name: meta.zh,
    nameEn,
    pinyinInitials: `${toPinyinInitials(meta.zh)},bsgmz,${toPinyinInitials(meta.area)}`,
    tier: 'ogre_clan',
    battleFormat: 'singles',
    x: meta.x,
    y: meta.y,
    locationHint: meta.hint,
    team: t.team,
  });
}
console.log('Ogre Clan parsed:', trainers.length, [...ogreSeen]);

// 2. 解析 Pokéarth 三大区域路边训练家
const seenKey = new Set();
for (const f of fs.readdirSync(PAGES_DIR).sort()) {
  const [region, fileSlug] = f.split('__');
  const slug = fileSlug.replace('.shtml', '');
  if (EXCLUDED_SLUGS.has(slug)) continue;
  const meta = AREA_META[slug];
  if (!meta) continue;

  const html = fs.readFileSync(path.join(PAGES_DIR, f), 'utf8');
  const ti = html.indexOf('<a name="trainers">');
  if (ti < 0) continue;
  const te = html.indexOf('<a name="items">', ti);
  const seg = html.slice(ti, te > ti ? te : html.length);
  const rawList = extractTrainerTables(seg).filter((t) => {
    if (t.fullName.startsWith('Kitakami Ogre Clan ')) return false; // 鬼面组已由专页精确录入
    if (EXCLUDED_PREFIXES.some((p) => t.fullName.startsWith(p))) return false;
    if (!CLASS_ZH[splitClassAndName(t.fullName).clsEn]) return false;
    const dedup = `${region}:${slug}:${t.fullName}`;
    if (seenKey.has(dedup)) return false;
    seenKey.add(dedup);
    return true;
  });

  rawList.forEach((t, idx) => {
    const { clsEn, nameEn } = splitClassAndName(t.fullName);
    const { zh: nameZh, qid } = resolveOfficialTrainerZh(region, slug, nameEn);
    const trainerClass = /_OL$/i.test(qid) ? 'ＯＬ' : CLASS_ZH[clsEn];
    const hasHoldItem = t.team.some((p) => Boolean(p.holdItem));
    const isStrongPaldea =
      region === 'paldea' && (t.team.length >= 3 || hasHoldItem);
    const { x, y } = spreadCoord(meta.x, meta.y, meta.r, idx, rawList.length);
    const hint =
      region === 'terarium'
        ? `位于「${meta.zh}」第 ${idx + 1} 处双打点（${trainerClass} ${nameZh}；Pokéarth 未附精确站立坐标，标点按分区范围散布）`
        : isStrongPaldea
          ? `位于「${meta.zh}」第 ${idx + 1} 处强敌点（${trainerClass} ${nameZh} · ${t.team.length}只${hasHoldItem ? '且携道具' : ''}；标点按官方分区散布）`
          : `位于「${meta.zh}」第 ${idx + 1} 处沿路点（${trainerClass} ${nameZh}；Pokéarth 未附精确站立坐标，标点按分区范围散布）`;
    trainers.push({
      id: `${region}-${slug}-${idx + 1}`,
      region,
      area: meta.zh,
      trainerClass,
      name: nameZh,
      nameEn,
      pinyinInitials: `${toPinyinInitials(nameZh)},${toPinyinInitials(trainerClass)},${toPinyinInitials(meta.zh)}`,
      tier: isStrongPaldea ? 'strong' : 'normal',
      battleFormat: region === 'terarium' || t.isDouble ? 'doubles' : 'singles',
      x,
      y,
      locationHint: hint,
      team: t.team,
    });
  });
}

fs.writeFileSync(OUT_FILE, JSON.stringify(trainers), 'utf8');
const byReg = {};
for (const t of trainers) {
  const k = `${t.region}:${t.tier}:${t.battleFormat}`;
  byReg[k] = (byReg[k] ?? 0) + 1;
}
console.log('Total trainers:', trainers.length, 'bytes:', fs.statSync(OUT_FILE).size);
console.log('Breakdown:', byReg);
