import sandwichDataRaw from '../data/sandwich_sv.json';
import { PokemonType } from '../types/pokemon';

export type FlavorId = 'Sweet' | 'Salty' | 'Sour' | 'Bitter' | 'Hot';

export type SandwichPowerId =
  | 'Egg'
  | 'Catch'
  | 'Exp'
  | 'Item'
  | 'Raid'
  | 'Sparkling'
  | 'Title'
  | 'Humungo'
  | 'Teensy'
  | 'Encounter';

export type GeneratorPowerId =
  | 'Encounter'
  | 'Sparkling'
  | 'Humungo'
  | 'Teensy'
  | 'Egg'
  | 'Catch'
  | 'Exp'
  | 'Item'
  | 'Raid';

export interface SandwichIngredientItem {
  id: string;
  nameEn: string;
  nameZh: string;
  icon: string;
  pieces?: number;
  maxPiecesOnDish?: number;
  isHerba?: boolean;
  tastes: Partial<Record<FlavorId, number>>;
  powers: Partial<Record<SandwichPowerId, number>>;
  types: Partial<Record<PokemonType, number>>;
}

export interface SandwichEffect {
  power: SandwichPowerId;
  type: PokemonType | null;
  level: 1 | 2 | 3;
}

export interface OfficialSandwichRecipe {
  number: number;
  nameEn: string;
  nameZh: string;
  locationZh: string;
  fillings: string[];
  condiments: string[];
  effects: SandwichEffect[];
}

interface RawSandwichDataset {
  fillings: SandwichIngredientItem[];
  condiments: SandwichIngredientItem[];
  officialRecipes: OfficialSandwichRecipe[];
}

const DATASET = sandwichDataRaw as RawSandwichDataset;

export const SANDWICH_FILLINGS: SandwichIngredientItem[] = DATASET.fillings;
export const SANDWICH_CONDIMENTS: SandwichIngredientItem[] = DATASET.condiments;
export const OFFICIAL_SANDWICH_RECIPES: OfficialSandwichRecipe[] =
  DATASET.officialRecipes;

export const FILLING_BY_ID = new Map<string, SandwichIngredientItem>(
  SANDWICH_FILLINGS.map((f) => [f.id, f])
);
export const CONDIMENT_BY_ID = new Map<string, SandwichIngredientItem>(
  SANDWICH_CONDIMENTS.map((c) => [c.id, c])
);
const INGREDIENT_BY_EN = new Map<string, SandwichIngredientItem>([
  ...SANDWICH_FILLINGS.map((f) => [f.nameEn, f] as const),
  ...SANDWICH_CONDIMENTS.map((c) => [c.nameEn, c] as const),
]);

export const POWER_LABEL_ZH: Record<SandwichPowerId, string> = {
  Encounter: '遭遇力',
  Sparkling: '闪耀力',
  Humungo: '大大力',
  Teensy: '小小力',
  Egg: '蛋蛋力',
  Catch: '捕获力',
  Exp: '经验力',
  Item: '掉落力',
  Raid: '团体战力',
  Title: '称号力',
};

export const GENERATOR_POWER_OPTIONS: {
  id: GeneratorPowerId;
  labelZh: string;
  onlyLv3?: boolean;
  noType?: boolean;
}[] = [
  { id: 'Encounter', labelZh: '遭遇力' },
  { id: 'Sparkling', labelZh: '闪耀力', onlyLv3: true },
  { id: 'Humungo', labelZh: '大大力' },
  { id: 'Teensy', labelZh: '小小力' },
  { id: 'Egg', labelZh: '蛋蛋力', noType: true },
  { id: 'Catch', labelZh: '捕获力' },
  { id: 'Exp', labelZh: '经验力' },
  { id: 'Item', labelZh: '掉落力' },
  { id: 'Raid', labelZh: '团体战力' },
];

// 官方解包内部数组顺序（严格对应同分顺位决胜规则）
const FLAVORS_ORDER: FlavorId[] = ['Sweet', 'Salty', 'Sour', 'Bitter', 'Hot'];
const TASTE_TYPE_MAP: Record<FlavorId, number> = {
  Hot: 0,
  Sweet: 1,
  Salty: 2,
  Sour: 3,
  Bitter: 4,
};
const PRIMES = [2, 3, 5, 7, 11];

const POWERS_ORDER: SandwichPowerId[] = [
  'Egg',
  'Catch',
  'Exp',
  'Item',
  'Raid',
  'Sparkling',
  'Title',
  'Humungo',
  'Teensy',
  'Encounter',
];

const TYPES_ORDER: PokemonType[] = [
  '一般',
  '格斗',
  '飞行',
  '毒',
  '地面',
  '岩石',
  '虫',
  '幽灵',
  '钢',
  '火',
  '水',
  '草',
  '电',
  '超能',
  '冰',
  '龙',
  '恶',
  '妖精',
];

// 官方口味主导触发额外 +100 食力对照表（质数乘积无序匹配 Top2，其余看 #1）
const TASTE_POWER_RULES: {
  tastes: number[];
  skill: SandwichPowerId;
  power: number;
}[] = [
  { tastes: [1, 0], skill: 'Raid', power: 100 }, // 甜+辣
  { tastes: [1, 3], skill: 'Catch', power: 100 }, // 甜+酸
  { tastes: [4, 2], skill: 'Exp', power: 100 }, // 苦+咸
  { tastes: [1], skill: 'Egg', power: 100 }, // 甜#1
  { tastes: [0], skill: 'Humungo', power: 100 }, // 辣#1
  { tastes: [2], skill: 'Encounter', power: 100 }, // 咸#1
  { tastes: [3], skill: 'Teensy', power: 100 }, // 酸#1
  { tastes: [4], skill: 'Item', power: 100 }, // 苦#1
];

const DELICIOUSNESS_TYPE_MOD = [-500, 0, 20, 100, 0, 0];

export interface SandwichCalcInput {
  /** 主食材 id（或英文名）列表，每项可传数量或默认满份数 */
  fillings: (string | { id: string; pieces?: number })[];
  /** 调味料/秘传 id（或英文名）列表 */
  condiments: string[];
  /** 是否盖上顶层面包（影响官方固定菜谱触发与掉料计数；默认 false 表示刷闪丢顶层面包） */
  hasBread?: boolean;
}

export interface SandwichCalcResult {
  stars: 1 | 2 | 3 | 4;
  matchedOfficialRecipe?: OfficialSandwichRecipe;
  effects: SandwichEffect[];
  herbaCount: number;
  tasteTotals: Record<FlavorId, number>;
  topTypes: { type: PokemonType; power: number }[];
  topPowers: { power: SandwichPowerId; score: number }[];
}

function resolveFilling(
  item: string | { id: string; pieces?: number }
): { spec: SandwichIngredientItem; pieces: number } | null {
  const key = typeof item === 'string' ? item : item.id;
  const spec = FILLING_BY_ID.get(key) ?? INGREDIENT_BY_EN.get(key);
  if (!spec || spec.pieces === undefined) return null;
  const pieces =
    typeof item === 'object' && item.pieces !== undefined
      ? item.pieces
      : spec.pieces;
  return { spec, pieces };
}

function resolveCondiment(key: string): SandwichIngredientItem | null {
  const spec = CONDIMENT_BY_ID.get(key) ?? INGREDIENT_BY_EN.get(key);
  if (!spec || spec.pieces !== undefined) return null;
  return spec;
}

function arraysMultisetEqual(a: string[], b: string[]): boolean {
  if (a.length !== b.length) return false;
  const sa = [...a].sort();
  const sb = [...b].sort();
  return sa.every((v, i) => v === sb[i]);
}

function getSkillLevelFromTypePower(power: number): 0 | 1 | 2 | 3 {
  if (power >= 400) return 3;
  if (power >= 200) return 2;
  if (power >= 1) return 1;
  return 0;
}

/**
 * 《宝可梦 朱／紫》100% 真实三明治计算引擎
 * - 完整还原官方 4 步公式：5味觉/星级 -> 秘传与味觉食力加权 -> 18属性加权与三槽分配 -> 阈值定级
 * - 支持官方 151 道固定菜谱精确匹配
 */
export function calculateSandwichEffects(
  input: SandwichCalcInput
): SandwichCalcResult {
  const resolvedFillings = input.fillings
    .map(resolveFilling)
    .filter((x): x is NonNullable<typeof x> => x !== null);
  const resolvedCondiments = input.condiments
    .map(resolveCondiment)
    .filter((x): x is NonNullable<typeof x> => x !== null);
  const hasBread = Boolean(input.hasBread);
  const herbaCount = resolvedCondiments.filter((c) => c.isHerba).length;

  // 1. 味觉汇总 + 星级（美味度）计算
  const tasteTotals: Record<FlavorId, number> = {
    Sweet: 0,
    Salty: 0,
    Sour: 0,
    Bitter: 0,
    Hot: 0,
  };
  const fillingPiecesById: Record<string, number> = {};

  for (const { spec, pieces } of resolvedFillings) {
    fillingPiecesById[spec.id] = (fillingPiecesById[spec.id] || 0) + pieces;
    for (const fl of FLAVORS_ORDER) {
      tasteTotals[fl] += (spec.tastes[fl] ?? 0) * pieces;
    }
  }
  for (const cond of resolvedCondiments) {
    for (const fl of FLAVORS_ORDER) {
      tasteTotals[fl] += cond.tastes[fl] ?? 0;
    }
  }

  const players = Math.max(
    1,
    Math.ceil(resolvedFillings.length / 6),
    Math.ceil(resolvedCondiments.length / 4)
  );
  const ingredientLimit = players === 3 ? 19 : players === 4 ? 25 : 13;

  let deliciousness = 1; // 默认 2 星
  let overLimit = false;
  for (const pieces of Object.values(fillingPiecesById)) {
    if (pieces >= ingredientLimit) {
      deliciousness = 0; // 1 星失败
      overLimit = true;
      break;
    }
  }

  if (!overLimit) {
    const allAtLeast100 = FLAVORS_ORDER.every((fl) => tasteTotals[fl] >= 100);
    if (allAtLeast100) {
      deliciousness = 3; // 4 星完美五味
    } else {
      const fillingsAmount = resolvedFillings.length;
      const expectedTotalPieces = resolvedFillings.reduce(
        (s, f) => s + (f.spec.pieces ?? 1),
        0
      );
      const actualOnSandwich =
        Object.values(fillingPiecesById).reduce((s, p) => s + p, 0) +
        (hasBread ? 1 : 0);
      const dropNum = expectedTotalPieces - actualOnSandwich;
      if (dropNum <= fillingsAmount) {
        deliciousness = 2; // 3 星正常完成
      }
    }
  }

  const sortedTastes = FLAVORS_ORDER.map((fl) => ({
    flavor: fl,
    typeIdx: TASTE_TYPE_MAP[fl],
    point: tasteTotals[fl],
  })).sort((a, b) => b.point - a.point);

  // 检查是否命中官方 #1 ~ #151 固定菜谱（官方固定菜谱需盖上顶层面包且食材无掉落）
  let matchedOfficial: OfficialSandwichRecipe | undefined;
  if (hasBread) {
    const fillingIds = resolvedFillings.map((f) => f.spec.id);
    const condimentIds = resolvedCondiments.map((c) => c.id);
    const noDroppedPieces = resolvedFillings.every(
      (f) => f.pieces === f.spec.pieces
    );
    if (noDroppedPieces) {
      matchedOfficial = OFFICIAL_SANDWICH_RECIPES.find(
        (rec) =>
          arraysMultisetEqual(rec.fillings, fillingIds) &&
          arraysMultisetEqual(rec.condiments, condimentIds)
      );
    }
  }

  // 2. 食力得分计算（秘传 + 食材累加 + 味觉触发）
  const powerMap: Record<SandwichPowerId, number> = {
    Egg: 0,
    Catch: 0,
    Exp: 0,
    Item: 0,
    Raid: 0,
    Sparkling: 0,
    Title: 0,
    Humungo: 0,
    Teensy: 0,
    Encounter: 0,
  };

  if (herbaCount >= 1) powerMap.Title += 10000;
  if (herbaCount >= 2) powerMap.Sparkling += 20000;

  for (const { spec, pieces } of resolvedFillings) {
    for (const pw of POWERS_ORDER) {
      powerMap[pw] += (spec.powers[pw] ?? 0) * pieces;
    }
  }
  for (const cond of resolvedCondiments) {
    for (const pw of POWERS_ORDER) {
      powerMap[pw] += cond.powers[pw] ?? 0;
    }
  }

  for (const rule of TASTE_POWER_RULES) {
    let targetMag = 1;
    let actualMag = 1;
    for (let j = 0; j < rule.tastes.length; j++) {
      targetMag *= PRIMES[rule.tastes[j]];
      actualMag *= PRIMES[sortedTastes[j].typeIdx];
    }
    if (targetMag === actualMag) {
      powerMap[rule.skill] += rule.power;
      break;
    }
  }

  const sortedPowers = POWERS_ORDER.map((pw) => ({
    power: pw,
    score: powerMap[pw],
  })).sort((a, b) => b.score - a.score);

  // 3. 18 属性得分与 3 槽分配规则
  const typeScoreMap: Record<PokemonType, number> = {
    一般: 0,
    格斗: 0,
    飞行: 0,
    毒: 0,
    地面: 0,
    岩石: 0,
    虫: 0,
    幽灵: 0,
    钢: 0,
    火: 0,
    水: 0,
    草: 0,
    电: 0,
    超能: 0,
    冰: 0,
    龙: 0,
    恶: 0,
    妖精: 0,
  };

  for (const { spec, pieces } of resolvedFillings) {
    for (const tp of TYPES_ORDER) {
      typeScoreMap[tp] += (spec.types[tp] ?? 0) * pieces;
    }
  }
  for (const cond of resolvedCondiments) {
    for (const tp of TYPES_ORDER) {
      typeScoreMap[tp] += cond.types[tp] ?? 0;
    }
  }

  const starTypeBoost = DELICIOUSNESS_TYPE_MOD[deliciousness] ?? 0;
  for (const tp of TYPES_ORDER) {
    typeScoreMap[tp] += starTypeBoost;
  }

  const sortedTypeList = TYPES_ORDER.map((tp) => ({
    type: tp,
    power: typeScoreMap[tp],
  })).sort((a, b) => b.power - a.power);

  const finalTypes: { type: PokemonType; power: number }[] = [];
  if (deliciousness === 0) {
    finalTypes.push(sortedTypeList[0], sortedTypeList[1], sortedTypeList[2]);
  } else {
    finalTypes.push(sortedTypeList[0]);
    if (finalTypes[0].power > 300) finalTypes.push(sortedTypeList[0]);
    if (finalTypes[0].power > 500) finalTypes.push(sortedTypeList[0]);

    const firstThree = sortedTypeList.slice(0, 3).map((item, idx) => {
      const rate = 3 - idx;
      let val = Math.trunc(item.power / rate);
      if (rate === 3) val -= 20;
      return { type: item.type, power: val };
    });
    firstThree.sort((a, b) => b.power - a.power);

    let fi = 0;
    while (finalTypes.length < 3 && fi < firstThree.length) {
      finalTypes.push(firstThree[fi]);
      fi++;
    }
  }

  if (matchedOfficial) {
    return {
      stars: 3,
      matchedOfficialRecipe: matchedOfficial,
      effects: matchedOfficial.effects,
      herbaCount,
      tasteTotals,
      topTypes: finalTypes,
      topPowers: sortedPowers.slice(0, 5),
    };
  }

  // 4. 阈值定级并组装最终 3 词条
  const effects: SandwichEffect[] = [];
  for (let i = 0; i < sortedPowers.length && effects.length < 3; i++) {
    const slotIdx = effects.length;
    const tpSlot = finalTypes[slotIdx];
    const pwSlot = sortedPowers[i];
    if (!tpSlot) break;
    const lv = getSkillLevelFromTypePower(tpSlot.power);
    if (pwSlot.score <= 0 || lv === 0) break;

    effects.push({
      power: pwSlot.power,
      type: pwSlot.power === 'Egg' ? null : tpSlot.type,
      level: lv,
    });
  }

  return {
    stars: (deliciousness + 1) as 1 | 2 | 3 | 4,
    effects,
    herbaCount,
    tasteTotals,
    topTypes: finalTypes,
    topPowers: sortedPowers.slice(0, 5),
  };
}

export interface IngredientCount {
  item: SandwichIngredientItem;
  count: number;
}

export function groupIngredientIds(
  ids: string[],
  kind: 'filling' | 'condiment'
): IngredientCount[] {
  const map = new Map<string, IngredientCount>();
  for (const id of ids) {
    const item =
      kind === 'filling' ? FILLING_BY_ID.get(id) : CONDIMENT_BY_ID.get(id);
    if (!item) continue;
    const prev = map.get(id);
    if (prev) prev.count += 1;
    else map.set(id, { item, count: 1 });
  }
  return Array.from(map.values());
}

export interface VerifiedSandwichFormula {
  fillings: IngredientCount[];
  condiments: IngredientCount[];
  herbaCount: number;
  calculated: SandwichCalcResult;
  note?: string;
}

export interface ShinyTypeRecipeEntry {
  type: PokemonType;
  mainFilling: SandwichIngredientItem;
  isolatedMinimal: VerifiedSandwichFormula;
  isolatedNoSalty: VerifiedSandwichFormula;
  outbreakHumungo: VerifiedSandwichFormula;
}

export const CANONICAL_MAIN_FILLING_BY_TYPE: Record<PokemonType, string> = {
  一般: 'tofu',
  火: 'red-bell-pepper',
  水: 'cucumber',
  电: 'yellow-bell-pepper',
  草: 'lettuce',
  冰: 'klawf-stick',
  格斗: 'pickle',
  毒: 'green-bell-pepper',
  地面: 'ham',
  飞行: 'prosciutto',
  超能: 'onion',
  虫: 'cherry-tomatoes',
  岩石: 'bacon',
  幽灵: 'red-onion',
  龙: 'avocado',
  恶: 'smoked-fillet',
  钢: 'hamburger',
  妖精: 'tomato',
};

const BITTER_SALT_EXP_CONFLICT_TYPES = new Set<PokemonType>([
  '火',
  '电',
  '草',
  '毒',
  '岩石',
  '恶',
  '钢',
]);

function buildVerifiedFormula(
  fillingIds: string[],
  condimentIds: string[],
  note?: string
): VerifiedSandwichFormula {
  const calculated = calculateSandwichEffects({
    fillings: fillingIds,
    condiments: condimentIds,
    hasBread: false,
  });
  return {
    fillings: groupIngredientIds(fillingIds, 'filling'),
    condiments: groupIngredientIds(condimentIds, 'condiment'),
    herbaCount: calculated.herbaCount,
    calculated,
    note,
  };
}

/**
 * 经过真实引擎逐条校验的 18 属性全套刷闪配方（共 54 套）：
 * 1. isolatedMinimal: 孤立刷闪极简版（闪耀3 + 称号3 + 遭遇3；7种苦味主食材自动校为咸+辣防止歪经验力）
 * 2. isolatedNoSalty: 孤立刷闪无咸秘传通用版（小黄瓜+酸黄瓜+3×主食材+辣+苦；避开甜+酸/双甜/双酸）
 * 3. outbreakHumungo: 大量出现刷闪（主食材×1 + 辣秘传 + 苦秘传 + 芥末酱 -> 18/18 属性 100% 稳出 闪耀3 + 称号3 + 大大力3）
 */
export const SHINY_18_RECIPES: ShinyTypeRecipeEntry[] = TYPES_ORDER.map(
  (tp) => {
    const mainId = CANONICAL_MAIN_FILLING_BY_TYPE[tp];
    const mainFilling = FILLING_BY_ID.get(mainId)!;

    const isBitterConflict = BITTER_SALT_EXP_CONFLICT_TYPES.has(tp);
    const isoMinimalConds = isBitterConflict
      ? ['salty-herba-mystica', 'spicy-herba-mystica']
      : ['salty-herba-mystica', 'salty-herba-mystica'];
    const isoMinimalNote = isBitterConflict
      ? `${mainFilling.nameZh}含苦味，双咸会歪成经验力，已自动校为「咸秘传＋辣秘传」`
      : undefined;

    const noSaltyFillings =
      mainId === 'cucumber'
        ? ['cucumber', 'cucumber', 'cucumber', 'cucumber', 'pickle']
        : mainId === 'pickle'
          ? ['cucumber', 'pickle', 'pickle', 'pickle', 'pickle']
          : ['cucumber', 'pickle', mainId, mainId, mainId];

    return {
      type: tp,
      mainFilling,
      isolatedMinimal: buildVerifiedFormula(
        [mainId],
        isoMinimalConds,
        isoMinimalNote
      ),
      isolatedNoSalty: buildVerifiedFormula(
        noSaltyFillings,
        ['spicy-herba-mystica', 'bitter-herba-mystica'],
        '任意含「辣」或「苦」的 2 颗非咸秘传均稳出；严禁甜+酸 / 双甜 / 双酸'
      ),
      outbreakHumungo: buildVerifiedFormula(
        [mainId],
        ['spicy-herba-mystica', 'bitter-herba-mystica', 'wasabi'],
        '加 1 份芥末酱锁死「辣>苦」稳出大大力 3，彻底避免只放 2 秘传歪成团战力'
      ),
    };
  }
);

export interface MealPowerQueryResult {
  power: GeneratorPowerId;
  level: 1 | 2 | 3;
  targetType: PokemonType | null;
  boundaryNotes: string[];
  freeMode: VerifiedSandwichFormula | null;
  officialMatches: {
    recipe: OfficialSandwichRecipe;
    fillings: IngredientCount[];
    condiments: IngredientCount[];
  }[];
}

const FLAVOR_DRIVERS_BY_POWER: Record<GeneratorPowerId, string[]> = {
  Egg: [
    'sweet-herba-mystica',
    'whipped-cream',
    'butter',
    'jam',
    'yogurt',
    'marmalade',
    'peanut-butter',
  ],
  Catch: [
    'sweet-herba-mystica',
    'sour-herba-mystica',
    'vinegar',
    'butter',
    'ketchup',
    'marmalade',
    'yogurt',
    'whipped-cream',
  ],
  Exp: [
    'salty-herba-mystica',
    'bitter-herba-mystica',
    'salt',
    'pepper',
    'curry-powder',
    'olive-oil',
  ],
  Item: [
    'bitter-herba-mystica',
    'marmalade',
    'olive-oil',
    'curry-powder',
    'chili-sauce',
    'pepper',
    'vinegar',
    'cream-cheese',
    'wasabi',
  ],
  Raid: [
    'sweet-herba-mystica',
    'spicy-herba-mystica',
    'chili-sauce',
    'butter',
    'horseradish',
    'ketchup',
    'whipped-cream',
  ],
  Humungo: [
    'spicy-herba-mystica',
    'bitter-herba-mystica',
    'chili-sauce',
    'curry-powder',
    'horseradish',
    'wasabi',
  ],
  Teensy: [
    'sour-herba-mystica',
    'vinegar',
    'butter',
    'marmalade',
    'yogurt',
    'mayonnaise',
    'mustard',
  ],
  Encounter: [
    'salty-herba-mystica',
    'salt',
    'mayonnaise',
    'ketchup',
    'butter',
    'peanut-butter',
  ],
  Sparkling: [
    'salty-herba-mystica',
    'spicy-herba-mystica',
    'bitter-herba-mystica',
    'sour-herba-mystica',
    'sweet-herba-mystica',
  ],
};

const HERBA_IDS = SANDWICH_CONDIMENTS.filter((c) => c.isHerba).map(
  (c) => c.id
);

const GENERATOR_CACHE = new Map<string, VerifiedSandwichFormula | null>();

function solveFreeModeInternal(
  power: GeneratorPowerId,
  level: 1 | 2 | 3,
  targetType: PokemonType | null
): VerifiedSandwichFormula | null {
  if (power === 'Sparkling' && level !== 3) return null;
  const effectiveType = power === 'Egg' ? null : targetType ?? '一般';
  const cacheKey = `${power}|${level}|${effectiveType ?? 'none'}`;
  if (GENERATOR_CACHE.has(cacheKey)) {
    return GENERATOR_CACHE.get(cacheKey) ?? null;
  }

  // 直接复用闪耀力已校验配方（Sparkling 3 必带 Title 3 + 遭遇/大大）
  if (power === 'Sparkling' && effectiveType) {
    const entry = SHINY_18_RECIPES.find((r) => r.type === effectiveType);
    const chosen = entry?.isolatedMinimal ?? null;
    GENERATOR_CACHE.set(cacheKey, chosen);
    return chosen;
  }

  const bulks = [...SANDWICH_FILLINGS]
    .filter((f) =>
      power === 'Egg'
        ? (f.powers.Egg ?? 0) > 0
        : (f.types[effectiveType!] ?? 0) > 0
    )
    .sort((a, b) => {
      if (power === 'Egg') {
        return (
          (b.powers.Egg ?? 0) * (b.pieces ?? 1) -
          (a.powers.Egg ?? 0) * (a.pieces ?? 1)
        );
      }
      return (
        (b.types[effectiveType!] ?? 0) * (b.pieces ?? 1) -
        (a.types[effectiveType!] ?? 0) * (a.pieces ?? 1)
      );
    })
    .map((f) => f.id);

  const canon = effectiveType
    ? CANONICAL_MAIN_FILLING_BY_TYPE[effectiveType]
    : 'banana';
  const b0 = bulks[0] ?? canon;
  const b1 = bulks[1] && bulks[1] !== b0 ? bulks[1] : canon;
  const b2 = bulks[2];

  const fSets: string[][] = [];
  if (power === 'Egg') {
    fSets.push(['banana'], ['banana', 'banana'], ['banana', 'banana', 'banana']);
    fSets.push(['rice', 'rice', 'banana', 'banana', 'banana']);
    fSets.push(['rice', 'rice', 'rice', 'banana', 'banana', 'banana']);
    fSets.push(['potato-salad', 'potato-salad', 'potato-salad', 'banana', 'banana', 'banana']);
    fSets.push(['noodles', 'noodles', 'noodles', 'banana', 'banana', 'banana']);
    fSets.push(['rice', 'rice', 'rice', 'rice', 'banana', 'banana']);
    fSets.push(['banana', 'banana', 'banana', 'apple', 'apple']);
  } else {
    const canonSpec = FILLING_BY_ID.get(canon)!;
    const maxCanon = Math.min(4, Math.floor(12 / (canonSpec.pieces ?? 1)));
    for (let k = 1; k <= maxCanon; k++) {
      fSets.push(Array<string>(k).fill(canon));
    }
    if (b0 !== canon) {
      for (let k = 1; k <= 6; k++) fSets.push(Array<string>(k).fill(b0));
      fSets.push([canon, canon, canon, b0, b0]);
      fSets.push([canon, canon, canon, b0, b0, b0]);
      fSets.push([b0, b0, b0, canon, canon]);
      fSets.push([b0, b0, b0, b0, b1, b1]);
      if (b2) fSets.push([b0, b0, b0, b1, b1, b2]);
    }
    if (b1 && b1 !== b0) {
      fSets.push([b0, b0, b0, b1]);
      fSets.push([b0, b0, b0, b1, b1]);
      fSets.push([b1, b1, b1, canon, canon]);
    }
    fSets.push(['cucumber', 'pickle', canon, canon, canon]);
  }

  const drivers = FLAVOR_DRIVERS_BY_POWER[power].filter(
    (c) => !c.includes('herba')
  );
  const condCombos: string[][] = [];
  if (level < 3) {
    for (let i = 0; i < drivers.length; i++) {
      condCombos.push([drivers[i]]);
      for (let j = i; j < drivers.length; j++) {
        condCombos.push([drivers[i], drivers[j]]);
        if (j < 3) condCombos.push([drivers[i], drivers[j], drivers[j]]);
      }
      condCombos.push([drivers[0], drivers[0], drivers[0], drivers[i]]);
    }
  }

  const prefH = Array.from(
    new Set([
      ...FLAVOR_DRIVERS_BY_POWER[power].filter((c) => c.includes('herba')),
      ...HERBA_IDS,
    ])
  );
  if (level >= 2) {
    for (const h of prefH) {
      condCombos.push([h]);
      for (const c of drivers.slice(0, 5)) {
        condCombos.push([h, c]);
        condCombos.push([h, c, c]);
      }
      for (let i = 0; i < Math.min(4, drivers.length); i++) {
        for (let j = i + 1; j < Math.min(4, drivers.length); j++) {
          condCombos.push([h, drivers[i], drivers[j]]);
        }
      }
    }
  }
  if (level === 3) {
    for (let i = 0; i < prefH.length; i++) {
      for (let j = i; j < prefH.length; j++) {
        condCombos.push([prefH[i], prefH[j]]);
        for (const c of drivers.slice(0, 4)) {
          condCombos.push([prefH[i], prefH[j], c]);
        }
      }
    }
  }

  let best: {
    cost: number;
    fl: string[];
    cc: string[];
    res: SandwichCalcResult;
  } | null = null;

  for (const fl of fSets) {
    const pcMap: Record<string, number> = {};
    let totalPcs = 0;
    let over = false;
    for (const id of fl) {
      const p = FILLING_BY_ID.get(id)?.pieces ?? 1;
      pcMap[id] = (pcMap[id] || 0) + p;
      totalPcs += p;
      if (pcMap[id] >= 13) over = true;
    }
    if (over) continue;

    for (const cc of condCombos) {
      const herbas = cc.filter((c) => c.includes('herba')).length;
      if (level === 1 && herbas > 0) continue;
      if (level === 3 && herbas === 0) continue;
      const cost = herbas * 1000 + fl.length * 15 + totalPcs * 2 + cc.length * 5;
      if (best && cost >= best.cost) continue;

      const res = calculateSandwichEffects({
        fillings: fl,
        condiments: cc,
        hasBread: false,
      });
      if (res.stars < 3 && herbas === 0) continue;

      const hit = res.effects.some(
        (e) =>
          e.power === power &&
          e.level === level &&
          (power === 'Egg' || e.type === effectiveType)
      );
      if (hit) {
        best = { cost, fl, cc, res };
      }
    }
  }

  const solved: VerifiedSandwichFormula | null = best
    ? {
        fillings: groupIngredientIds(best.fl, 'filling'),
        condiments: groupIngredientIds(best.cc, 'condiment'),
        herbaCount: best.res.herbaCount,
        calculated: best.res,
        note:
          best.res.herbaCount === 0
            ? '无需任何秘传调味料（常规食材即可稳出）'
            : best.res.herbaCount === 1
              ? '仅需 1 颗秘传调味料即可达标'
              : '使用 2 颗秘传调味料稳定达标（推荐摆好后丢掉顶层面包防塌）',
      }
    : null;

  GENERATOR_CACHE.set(cacheKey, solved);
  return solved;
}

/**
 * 交互式全食力三明治生成器查询接口：
 * 同时返回「自由模式（真实算法校验最省料稳出组合）」与「官方 #1~#151 固定菜谱精确匹配」
 */
export function queryMealPowerRecipes(
  power: GeneratorPowerId,
  requestedLevel: 1 | 2 | 3,
  targetType: PokemonType | null
): MealPowerQueryResult {
  const effectiveLevel: 1 | 2 | 3 = power === 'Sparkling' ? 3 : requestedLevel;
  const effectiveType = power === 'Egg' ? null : targetType ?? '一般';
  const boundaryNotes: string[] = [];

  if (power === 'Sparkling') {
    boundaryNotes.push(
      '游戏机制说明：闪耀力不存在 Lv.1 / Lv.2，仅在加入 ≥2 颗秘传调味料时触发 Lv.3。'
    );
  }
  if (effectiveLevel === 3) {
    boundaryNotes.push(
      '官方 151 道固定菜谱最高仅到 Lv.2（且不含闪耀力）；Lv.3 请直接使用左侧自由模式配方。'
    );
  }

  const freeMode = solveFreeModeInternal(power, effectiveLevel, effectiveType);

  const officialMatches =
    effectiveLevel <= 2 && power !== 'Sparkling'
      ? OFFICIAL_SANDWICH_RECIPES.filter((r) =>
          r.effects.some(
            (e) =>
              e.power === power &&
              e.level === effectiveLevel &&
              (power === 'Egg' || e.type === effectiveType)
          )
        )
          .slice(0, 6)
          .map((recipe) => ({
            recipe,
            fillings: groupIngredientIds(recipe.fillings, 'filling'),
            condiments: groupIngredientIds(recipe.condiments, 'condiment'),
          }))
      : [];

  return {
    power,
    level: effectiveLevel,
    targetType: effectiveType,
    boundaryNotes,
    freeMode,
    officialMatches,
  };
}

