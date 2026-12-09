import { PokedexEntry, NpcTrainer } from '../types/pokemon';

export interface WeightedSearchField {
  text: string;
  weight: number;
  pinyin?: string;
}

const STRIP_PUNCT_RE = /[\s：:·•\-_/\\()（）【】「」\[\]×*+,、。]/g;

const CHAR_TYPO_FIXES: [RegExp, string][] = [
  [/紫芋/g, '紫竽'],
  [/辛丽/g, '辛俐'],
  [/[呐娜]莉/g, '纳莉'],
  [/八硕/g, '八朔'],
  [/丹愚/g, '丹瑜'],
  [/席兰/g, '席蓝'],
  [/泰木/g, '泰姆'],
  [/吉尼娅/g, '吉尼亚'],
  [/萨娃?罗/g, '萨瓦罗'],
  [/藤原原野/g, '藤花原'],
  [/密汁苹果/g, '蜜汁苹果'],
  [/奶酪/g, '奶油起司'],
];

const SYNONYM_GROUP_TABLE: string[][] = [
  ['甜秘传', '秘传甜', '甜味料', '秘传：甜味料', '甜味秘传'],
  ['咸秘传', '秘传咸', '咸味料', '秘传：咸味料', '咸味秘传'],
  ['辣秘传', '秘传辣', '辣味料', '秘传：辣味料', '辣味秘传'],
  ['苦秘传', '秘传苦', '苦味料', '秘传：苦味料', '苦味秘传'],
  ['酸秘传', '秘传酸', '酸味料', '秘传：酸味料', '酸味秘传'],
  ['特性膏药', '特性胶囊', '梦特膏药', '梦特药', '膏药'],
  ['改太晶', '换太晶', '洗太晶', '太晶碎块', '宝食堂'],
  ['极限特训', '王冠', '皇冠', '银色王冠', '金色王冠', '6v'],
  ['营养饮料', '增强剂', '买药', '薄荷', '努力值药'],
  ['蜜汁苹果', '甜苹果', '啃果虫进化', '裹蜜虫', '无人摊位'],
  ['闪光', '异色', '闪光斑斑马'],
  ['牛油果', '酪梨'],
  ['豆腐', '炸豆腐'],
  ['迷你番茄', '小番茄'],
  ['毛崖蟹棒', '毛崖蟹肉', '蟹棒'],
  ['一般', '一般系', '普系'],
  ['格斗', '格斗系'],
  ['超能', '超能力'],
  ['飞行', '飞行系'],
  ['宝可梦中心', 'pc', 'pc屋', '精灵中心'],
  ['瞭望塔', '哨塔', '了望塔'],
  ['集友圈', '联机', '多人联机', '组队'],
  ['点心大叔', '神兽', '传说宝可梦'],
];

const TOKEN_SYNONYMS = new Map<string, string[]>();
for (const group of SYNONYM_GROUP_TABLE) {
  const normGroup = group.map((g) => g.toLowerCase().replace(STRIP_PUNCT_RE, ''));
  for (const key of normGroup) {
    TOKEN_SYNONYMS.set(key, normGroup);
  }
}

const KNOWN_COMPOUND_WORDS = [
  '秘传',
  '甜味料',
  '咸味料',
  '辣味料',
  '苦味料',
  '酸味料',
  '调味料',
  '特性膏药',
  '极限特训',
  '宝可梦中心',
  '点心大叔',
  '集友圈',
  '四天王',
  '馆主',
  '老师',
  '蓝莓学园',
  '联盟社',
  '搭档奖章',
  '瞭望塔',
  '第零区',
  '北上乡',
  '闪光',
  '单人',
  '联机',
  '王冠',
  '薄荷',
  '苹果',
  '太晶',
  '甜',
  '咸',
  '辣',
  '苦',
  '酸',
];

function applyTypoAndNormalize(text: string): string {
  let out = text.toLowerCase().trim();
  for (const [re, rep] of CHAR_TYPO_FIXES) {
    out = out.replace(re, rep);
  }
  return out;
}

function stripPunct(text: string): string {
  return applyTypoAndNormalize(text).replace(STRIP_PUNCT_RE, '');
}

function isOrderedSubsequence(needle: string, haystack: string): boolean {
  if (needle.length === 0) return true;
  let ni = 0;
  for (let hi = 0; hi < haystack.length && ni < needle.length; hi++) {
    if (haystack[hi] === needle[ni]) ni++;
  }
  return ni === needle.length;
}

function splitChineseCompound(strippedToken: string): string[] | null {
  const parts: string[] = [];
  let rest = strippedToken;
  while (rest.length > 0) {
    const matched = KNOWN_COMPOUND_WORDS.find(
      (w) => rest.startsWith(w) && w.length <= rest.length
    );
    if (!matched) return null;
    parts.push(matched);
    rest = rest.slice(matched.length);
  }
  return parts.length >= 2 ? parts : null;
}

function scoreSingleTokenAgainstFields(
  fields: { raw: string; stripped: string; weight: number; pyList: string[] }[],
  token: string,
  allMergedStripped: string
): number {
  const cleanToken = stripPunct(token);
  if (!cleanToken) return 0;

  let best = 0;
  const aliases = TOKEN_SYNONYMS.get(cleanToken) ?? [cleanToken];

  for (const f of fields) {
    if (!f.stripped && f.pyList.length === 0) continue;

    if (f.stripped === cleanToken) {
      best = Math.max(best, f.weight * 3);
      continue;
    }
    if (f.stripped.startsWith(cleanToken)) {
      best = Math.max(best, f.weight * 2.2);
      continue;
    }
    if (f.stripped.includes(cleanToken)) {
      best = Math.max(best, f.weight * 1.6);
      continue;
    }
    // 同义词/俗称扩展匹配
    let hitAlias = false;
    for (const al of aliases) {
      if (al !== cleanToken && f.stripped.includes(al)) {
        best = Math.max(best, f.weight * 1.35);
        hitAlias = true;
        break;
      }
    }
    if (hitAlias) continue;

    // 拼音简拼匹配（仅在字母查询且有预计算拼音字段时）
    if (/^[a-z0-9]+$/.test(cleanToken) && f.pyList.length > 0) {
      if (f.pyList.some((py) => py === cleanToken)) {
        best = Math.max(best, f.weight * 1.8);
      } else if (f.pyList.some((py) => py.startsWith(cleanToken))) {
        best = Math.max(best, f.weight * 1.35);
      } else if (f.pyList.some((py) => py.includes(cleanToken))) {
        best = Math.max(best, f.weight * 1.0);
      }
      continue;
    }

    // 复合关键词自动拆词容错（例如 "青木咸" -> ["青木","咸"], "甜秘传" -> ["甜","秘传"]）
    const splitParts = splitChineseCompound(cleanToken);
    if (splitParts && splitParts.every((p) => allMergedStripped.includes(p))) {
      best = Math.max(best, f.weight * 1.1);
      continue;
    }

    // 中文顺序子序列模糊容错（至少 3 个中文字符且全落在同一高权重字段内，如 "萨罗交换" 命中 "萨瓦罗...交换"）
    if (
      /[\u4e00-\u9fff]{3,}/.test(cleanToken) &&
      f.stripped.length >= cleanToken.length &&
      isOrderedSubsequence(cleanToken, f.stripped)
    ) {
      best = Math.max(best, f.weight * 0.75);
    }
  }

  return best;
}

/**
 * 通用多字段加权语义搜索引擎（支持简体中文、常见别称俗称如 甜秘传/紫芋/酪梨、空格多词 AND、拼音简拼与复合拆词）
 * 返回 >0 表示命中（分值越高越精准），返回 0 表示未命中
 */
export function scoreSmartMatch(
  fields: WeightedSearchField[],
  rawQuery: string
): number {
  const fixedQuery = applyTypoAndNormalize(rawQuery);
  if (!fixedQuery) return 1;

  const tokens = fixedQuery.split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return 1;

  const preparedFields = fields.map((f) => ({
    raw: f.text.toLowerCase(),
    stripped: stripPunct(f.text),
    weight: f.weight,
    pyList: (f.pinyin ?? '')
      .toLowerCase()
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
  }));

  const allMergedStripped = preparedFields.map((f) => f.stripped).join(' ');

  let totalScore = 0;
  for (const tok of tokens) {
    const tokenScore = scoreSingleTokenAgainstFields(
      preparedFields,
      tok,
      allMergedStripped
    );
    if (tokenScore <= 0) return 0;
    totalScore += tokenScore;
  }
  return totalScore;
}

/**
 * 支持简体中文模糊匹配 + 拼音首字母简拼匹配（含多别名简拼）+ 英文名/图鉴号检索
 * 例如输入 "txw" 或 "天蝎" 秒出 "天蝎王"，输入 "lyls" 秒出 "烈咬陆鲨"，输入 "xcnml" 秒出 "黏美龙(洗翠的样子)"
 */
export function searchPokedex(
  entries: PokedexEntry[],
  rawQuery: string,
  limit = 12
): PokedexEntry[] {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return [];

  const scored: { entry: PokedexEntry; score: number }[] = [];

  for (const entry of entries) {
    const zh = entry.nameZh.toLowerCase();
    const pyList = entry.pinyinInitials.toLowerCase().split(',');
    const en = entry.nameEn.toLowerCase();
    const dexStr = String(entry.dexNum);

    let score = 0;

    if (zh === q || pyList.some((py) => py === q)) {
      score = 100;
    } else if (zh.startsWith(q)) {
      score = 92 - Math.min(zh.length, 10);
    } else if (pyList.some((py) => py.startsWith(q))) {
      const bestLen = Math.min(...pyList.filter((py) => py.startsWith(q)).map((p) => p.length));
      score = 84 - Math.min(bestLen, 10);
    } else if (zh.includes(q)) {
      score = 72 - zh.indexOf(q);
    } else if (pyList.some((py) => py.includes(q))) {
      score = 62;
    } else if (en.startsWith(q)) {
      score = 50;
    } else if (dexStr === q) {
      score = 48;
    } else if (en.includes(q)) {
      score = 35;
    }

    if (score > 0) {
      scored.push({ entry, score });
    }
  }

  scored.sort((a, b) => b.score - a.score || a.entry.dexNum - b.entry.dexNum);
  return scored.slice(0, limit).map((s) => s.entry);
}

/**
 * NPC 列表搜索（支持中文姓名、常见同音别名如“紫芋”->“紫竽”、头衔、章节、简拼、使用宝可梦名及多关键词检索）
 */
export function filterNpcs(
  trainers: NpcTrainer[],
  category: string,
  rawQuery: string
): NpcTrainer[] {
  const q = rawQuery.trim();
  const inCat = trainers.filter((t) => {
    if (category === 'blueberry') {
      return t.category === 'bb_elite4' || t.category === 'bb_core';
    }
    return category === 'all' || t.category === category;
  });

  if (!q) return inCat;

  const scored: { trainer: NpcTrainer; score: number }[] = [];
  for (const t of inCat) {
    const score = scoreSmartMatch(
      [
        { text: t.nameZh, weight: 100, pinyin: t.pinyinInitials },
        { text: (t.aliases ?? []).join(' '), weight: 90 },
        { text: t.title, weight: 70 },
        { text: t.subGroup ?? '', weight: 65 },
        { text: t.team.map((p) => p.nameZh).join(' '), weight: 60 },
        { text: t.summary, weight: 40 },
      ],
      q
    );
    if (score > 0) scored.push({ trainer: t, score });
  }
  scored.sort((a, b) => b.score - a.score);
  return scored.map((x) => x.trainer);
}
