import movesData from '../data/moves_sv.json';
import {
  CapabilityTag,
  PokedexEntry,
  PokemonType,
  RosterPokemon,
  RosterRole,
  TeraType,
} from '../types/pokemon';
import { getDefensiveProfile } from './typeChart';

export interface MoveEntry {
  name: string;
  py: string;
  type: TeraType;
  cat: 'physical' | 'special' | 'status';
  bp: number;
}

const ALL_MOVES: MoveEntry[] = movesData as MoveEntry[];
const MOVE_BY_EXACT_NAME = new Map<string, MoveEntry>();
for (const m of ALL_MOVES) {
  MOVE_BY_EXACT_NAME.set(m.name, m);
}

/** 玩家常用招式简称 / 俗称 -> 官方标准译名映射表（支持模糊输入容错） */
const MOVE_SYNONYM_MAP: Record<string, string> = {
  酸液: '酸液炸弹',
  酸弹: '酸液炸弹',
  酸液弹: '酸液炸弹',
  电场: '电气场地',
  电场地: '电气场地',
  薄雾: '薄雾场地',
  雾场: '薄雾场地',
  草场: '青草场地',
  青草: '青草场地',
  超场: '精神场地',
  冷水: '泼冷水',
  广域: '广域破坏',
  大声: '大声咆哮',
  咆哮: '大声咆哮',
  虫抗: '虫之抵抗',
  鼠数: '鼠数儿',
  数鼠: '鼠数儿',
  一家鼠: '鼠数儿',
  星晶爆发: '太晶星晶爆发',
  太晶爆发星晶: '太晶星晶爆发',
  吸吻: '吸取之吻',
  月爆: '月亮之力',
  影球: '暗影球',
  影爪: '暗影爪',
  闪猛: '闪电猛冲',
  抛物面: '抛物面充电',
  冰光: '冰冻光束',
  十万: '十万伏特',
  喷火: '喷射火焰',
  大字爆: '大字爆炎',
  近战: '近身战',
  水裂: '水流裂破',
  暗冥: '暗冥强击',
  水流连: '水流连打',
  愤怒拳: '愤怒之拳',
  清烟: '清除之烟',
  精冲: '精神冲击',
  精强: '精神强念',
  精念: '精神强念',
  大地: '大地之力',
  龙波: '龙之波动',
  加农: '加农光炮',
  水滴: '生命水滴',
  流光冲激: '琉光冲激',
  流光: '琉光冲激',
  琉光: '琉光冲激',
  刷茶炮: '刷刷茶炮',
  抹茶炮: '刷刷茶炮',
  豁命电击: '闪电强袭',
  疾风迅雷: '迅雷',
  反复无常光束: '随性光束',
  电击双冲: '电光双击',
  磷火: '鬼火',
  吸取拳: '吸收拳',
};

/**
 * 招式模糊搜索（支持简体中文模糊匹配 + 拼音首字母简拼 + 常用俗称）
 */
export function searchMoves(rawQuery: string, limit = 8): MoveEntry[] {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return [];

  const aliasTarget = MOVE_SYNONYM_MAP[q];
  const scored: { move: MoveEntry; score: number }[] = [];

  for (const m of ALL_MOVES) {
    const zh = m.name.toLowerCase();
    const py = m.py.toLowerCase();
    let score = 0;

    if (zh === q || py === q || (aliasTarget && m.name === aliasTarget)) {
      score = 100;
    } else if (zh.startsWith(q)) {
      score = 90 - Math.min(zh.length, 8);
    } else if (py.startsWith(q)) {
      score = 82 - Math.min(py.length, 8);
    } else if (zh.includes(q)) {
      score = 70 - zh.indexOf(q);
    } else if (py.includes(q)) {
      score = 55;
    }

    if (score > 0) {
      scored.push({ move: m, score });
    }
  }

  scored.sort((a, b) => b.score - a.score || b.move.bp - a.move.bp);
  return scored.slice(0, limit).map((x) => x.move);
}

/**
 * 将单个招式框文本（支持 "铠农炮 / 喷射火焰" 或模糊简称）解析为官方招式对象数组
 */
export function resolveMoveTokens(rawMoveField: string): MoveEntry[] {
  if (!rawMoveField || !rawMoveField.trim()) return [];
  const parts = rawMoveField
    .split(/[/、·,，或]/)
    .map((s) => s.replace(/\(.*?\)|（.*?）/g, '').trim())
    .filter(Boolean);

  const resolved: MoveEntry[] = [];
  for (const part of parts) {
    const exact = MOVE_BY_EXACT_NAME.get(part);
    if (exact) {
      resolved.push(exact);
      continue;
    }
    const syn = MOVE_SYNONYM_MAP[part];
    if (syn && MOVE_BY_EXACT_NAME.has(syn)) {
      resolved.push(MOVE_BY_EXACT_NAME.get(syn)!);
      continue;
    }
    // 模糊前缀/包含容错匹配（如输入“冰冻光”自动识别为“冰冻光束”）
    if (part.length >= 2) {
      const fuzzy = searchMoves(part, 1)[0];
      if (fuzzy) {
        resolved.push(fuzzy);
      }
    }
  }
  return resolved;
}

/**
 * 规范化招式名称：若能模糊匹配到标准译名则自动修正，否则保留原文本
 */
export function normalizeMoveFieldText(rawMoveField: string): string {
  const trimmed = rawMoveField.trim();
  if (!trimmed) return '';
  if (trimmed.includes('/')) return trimmed;
  const exact = MOVE_BY_EXACT_NAME.get(trimmed);
  if (exact) return exact.name;
  const syn = MOVE_SYNONYM_MAP[trimmed];
  if (syn) return syn;
  if (trimmed.length >= 2) {
    const best = searchMoves(trimmed, 1)[0];
    if (best && (best.name.includes(trimmed) || best.py === trimmed.toLowerCase())) {
      return best.name;
    }
  }
  return trimmed;
}

const PURE_SUPPORT_MOVES = new Set([
  '反射壁',
  '光墙',
  '极光幕',
  '帮助',
  '生命水滴',
  '花粉团',
  '治愈波动',
  '挑衅',
  '假哭',
  '刺耳声',
  '金属音',
  '鬼面',
  '撒娇',
  '薄雾场地',
  '电气场地',
  '青草场地',
  '精神场地',
  '看我嘛',
  '愤怒粉',
  '广域防守',
  '顺风',
  '戏法空间',
  '大晴天',
  '求雨',
  '下雪',
  '沙暴',
  '鬼火',
  '电磁波',
  '哈欠',
  '蘑菇孢子',
  '胃液',
  '烦恼种子',
  '单纯光束',
  '再来一次',
  '定身法',
  '黑雾',
]);

const PIERCE_DEF_MOVES = new Set(['酸液炸弹', '琉光冲激', '流光冲激', '苹果酸', '火焰鞭']);
const PIERCE_ATK_MOVES = new Set([
  '泼冷水',
  '广域破坏',
  '大声咆哮',
  '虫之抵抗',
  '灵魂冲击',
  '猛扑',
  '魔法火焰',
]);
const SHIELD_BLOCKED_STATUS_MOVES = new Set([
  '金属音',
  '刺耳声',
  '假哭',
  '挑衅',
  '鬼面',
  '撒娇',
  '胃液',
  '鬼火',
  '电磁波',
  '催眠术',
  '哈欠',
  '蘑菇孢子',
]);
const MULTI_HIT_OR_CRIT_MOVES = new Set([
  '鼠数儿',
  '迅子利刃',
  '水流连打',
  '暗冥强击',
  '千变万花',
  '冰锥',
  '岩石爆击',
  '种子机关枪',
  '鳞射',
  '三连钻',
  '水手里剑',
]);

/**
 * 根据属性与特性自动生成防御端弱点提示（取代无意义的“注意规避克制属性”）
 */
export function buildAutoWeaknessSummary(
  types: PokemonType[],
  ability: string
): string {
  const cleanAb = ability.split(/[（(→]/)[0].trim();
  const profile = getDefensiveProfile(types, [cleanAb]);
  const weak4x: PokemonType[] = [];
  const weak2x: PokemonType[] = [];
  const immunes: PokemonType[] = [];

  for (const [t, mult] of Object.entries(profile) as [PokemonType, number][]) {
    if (mult >= 4) weak4x.push(t);
    else if (mult >= 2) weak2x.push(t);
    else if (mult === 0) immunes.push(t);
  }

  const parts: string[] = [];
  if (immunes.length > 0) parts.push(`免疫${immunes.join('/')}`);
  if (weak4x.length > 0) parts.push(`4×弱${weak4x.join('/')}`);
  if (weak2x.length > 0) parts.push(`2×弱${weak2x.join('/')}`);
  if (weak4x.length === 0 && weak2x.length === 0) parts.push('无属性弱点');

  return parts.join(' · ');
}

/**
 * 全自动推导宝可梦的角色定位、能力标签、进攻打点属性、穿盾招与变化招！
 * 无需用户手动选择角色定位或勾选任何技能标签
 */
export function autoInferRosterBuild(
  draft: RosterPokemon,
  dexRef?: PokedexEntry | null
): RosterPokemon {
  const normalizedMoves = draft.moves.map(normalizeMoveFieldText);
  const resolvedMoves = normalizedMoves.flatMap(resolveMoveTokens);
  const moveNameSet = new Set(resolvedMoves.map((m) => m.name));
  const rawMovesJoined = normalizedMoves.join(' ');
  const cleanAb = draft.ability.split(/[（(→]/)[0].trim();
  const evs = draft.evs || '';

  // 1. 自动计算角色定位 (role)
  let role: RosterRole;
  const hasBodyPress =
    moveNameSet.has('扑击') || rawMovesJoined.includes('扑击');
  const supportMoveCount = resolvedMoves.filter(
    (m) =>
      PURE_SUPPORT_MOVES.has(m.name) ||
      PIERCE_ATK_MOVES.has(m.name) ||
      (m.cat === 'status' &&
        !['腹鼓', '剑舞', '诡计', '冥想', '健美', '龙之舞', '蝶舞', '大扫除', '聚气'].includes(
          m.name
        ))
  ).length;
  const highBpAttacks = resolvedMoves.filter(
    (m) => m.cat !== 'status' && m.bp >= 60 && !PIERCE_ATK_MOVES.has(m.name)
  );

  if (
    hasBodyPress &&
    (evs.includes('物防') ||
      evs.includes('防御') ||
      (!evs.includes('物攻') && !evs.includes('特攻')))
  ) {
    role = 'body_press_tank';
  } else if (
    highBpAttacks.length === 0 &&
    (supportMoveCount >= 2 ||
      (!evs.includes('物攻') && !evs.includes('特攻')))
  ) {
    role = 'dedicated_support';
  } else if (
    supportMoveCount >= 3 &&
    !evs.includes('物攻') &&
    !evs.includes('特攻')
  ) {
    role = 'dedicated_support';
  } else if (evs.includes('特攻')) {
    role = 'special_attacker';
  } else if (evs.includes('物攻') || evs.includes('攻击')) {
    role = 'physical_attacker';
  } else {
    const specAttacks = resolvedMoves.filter((m) => m.cat === 'special').length;
    const physAttacks = resolvedMoves.filter((m) => m.cat === 'physical').length;
    if (specAttacks > physAttacks) {
      role = 'special_attacker';
    } else if (physAttacks > specAttacks) {
      role = 'physical_attacker';
    } else if (dexRef && dexRef.baseStats.spa > dexRef.baseStats.atk) {
      role = 'special_attacker';
    } else {
      role = 'physical_attacker';
    }
  }

  // 2. 自动计算能力标签 (capabilityTags)
  const caps = new Set<CapabilityTag>();
  if (
    resolvedMoves.some((m) => PIERCE_DEF_MOVES.has(m.name)) ||
    rawMovesJoined.includes('酸液炸弹') ||
    rawMovesJoined.includes('流光冲激')
  ) {
    caps.add('pierce_def_down');
  }
  if (
    resolvedMoves.some((m) => PIERCE_ATK_MOVES.has(m.name)) ||
    rawMovesJoined.includes('泼冷水') ||
    rawMovesJoined.includes('广域破坏') ||
    rawMovesJoined.includes('大声咆哮') ||
    rawMovesJoined.includes('虫之抵抗') ||
    rawMovesJoined.includes('魔法火焰')
  ) {
    caps.add('pierce_atk_down');
  }
  if (
    draft.types.includes('火') ||
    ['热交换', '水幕', '水泡', '黄金之躯', '清净之盐'].includes(cleanAb)
  ) {
    caps.add('burn_immune');
  }
  if (['黄金之躯', '清净之盐', '绝对睡眠', '粉彩护幕'].includes(cleanAb)) {
    caps.add('status_immune');
  }
  if (
    draft.types.includes('草') ||
    ['强子引擎', '电气制造者', '薄雾制造者', '不眠', '干劲', '防尘'].includes(cleanAb) ||
    moveNameSet.has('电气场地') ||
    moveNameSet.has('薄雾场地') ||
    rawMovesJoined.includes('电气场地') ||
    rawMovesJoined.includes('薄雾场地')
  ) {
    caps.add('sleep_terrain');
  }
  if (
    resolvedMoves.some((m) => MULTI_HIT_OR_CRIT_MOVES.has(m.name)) ||
    cleanAb === '连续攻击' ||
    rawMovesJoined.includes('鼠数儿') ||
    rawMovesJoined.includes('迅子利刃') ||
    rawMovesJoined.includes('暗冥强击')
  ) {
    caps.add('multi_hit_breaker');
  }
  if (cleanAb === '唱反调') {
    caps.add('contrary_boost');
  }

  // 3. 自动收集进攻打点属性与穿盾/受阻变化招
  const covSet = new Set<TeraType>([draft.teraType]);
  const subCovSet = new Set<PokemonType>();

  for (const m of resolvedMoves) {
    if (m.cat !== 'status' && m.bp >= 40) {
      if (m.name === '太晶爆发' || m.name === '太晶星晶爆发') {
        covSet.add(draft.teraType);
      } else if (m.type === draft.teraType || draft.types.includes(m.type as PokemonType)) {
        covSet.add(m.type);
      } else if (m.type !== '星晶') {
        subCovSet.add(m.type as PokemonType);
      }
    }
  }
  if (covSet.size === 0) {
    for (const t of draft.types) covSet.add(t);
  }

  const piercingMoves = resolvedMoves
    .filter((m) => PIERCE_DEF_MOVES.has(m.name) || PIERCE_ATK_MOVES.has(m.name))
    .map((m) => m.name);

  const shieldBlockedMoves = resolvedMoves
    .filter((m) => SHIELD_BLOCKED_STATUS_MOVES.has(m.name))
    .map((m) => m.name);

  const isPopBomb =
    moveNameSet.has('鼠数儿') || rawMovesJoined.includes('鼠数儿');

  // 4. 清理无意义默认备注，留空时自动生成精准属性弱点提示
  let cleanedWarning = (draft.shortWarning ?? '').trim();
  if (
    cleanedWarning === '注意规避克制属性' ||
    cleanedWarning === '注意规避克制属性与反制特性'
  ) {
    cleanedWarning = '';
  }
  if (!cleanedWarning) {
    cleanedWarning = buildAutoWeaknessSummary(draft.types, draft.ability);
  }

  return {
    ...draft,
    role,
    damageClass:
      role === 'special_attacker' || role === 'dedicated_support'
        ? 'special'
        : 'physical',
    usesBodyPress: role === 'body_press_tank',
    capabilityTags: Array.from(caps),
    moves: normalizedMoves.map((m) => m || '待补充'),
    coverageTypes: Array.from(covSet),
    subCoverageTypes:
      subCovSet.size > 0 ? Array.from(subCovSet) : draft.subCoverageTypes,
    piercingMoves: piercingMoves.length > 0 ? piercingMoves : undefined,
    shieldBlockedMoves:
      shieldBlockedMoves.length > 0 ? shieldBlockedMoves : undefined,
    isPopulationBombUser: isPopBomb,
    shortWarning: cleanedWarning,
  };
}
