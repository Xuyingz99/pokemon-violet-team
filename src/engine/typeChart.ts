import { PokemonType, TeraType } from '../types/pokemon';

export const ALL_POKEMON_TYPES: PokemonType[] = [
  '一般',
  '火',
  '水',
  '电',
  '草',
  '冰',
  '格斗',
  '毒',
  '地面',
  '飞行',
  '超能',
  '虫',
  '岩石',
  '幽灵',
  '龙',
  '恶',
  '钢',
  '妖精',
];

/**
 * 18×18 官方第九世代（宝可梦 朱／紫）完整属性相克矩阵
 * 格式: TYPE_CHART[攻击属性][防御属性] = 倍率 (0 | 0.5 | 1 | 2)
 */
export const TYPE_CHART: Record<PokemonType, Record<PokemonType, number>> = {
  一般: {
    一般: 1, 火: 1, 水: 1, 电: 1, 草: 1, 冰: 1, 格斗: 1, 毒: 1, 地面: 1,
    飞行: 1, 超能: 1, 虫: 1, 岩石: 0.5, 幽灵: 0, 龙: 1, 恶: 1, 钢: 0.5, 妖精: 1,
  },
  火: {
    一般: 1, 火: 0.5, 水: 0.5, 电: 1, 草: 2, 冰: 2, 格斗: 1, 毒: 1, 地面: 1,
    飞行: 1, 超能: 1, 虫: 2, 岩石: 0.5, 幽灵: 1, 龙: 0.5, 恶: 1, 钢: 2, 妖精: 1,
  },
  水: {
    一般: 1, 火: 2, 水: 0.5, 电: 1, 草: 0.5, 冰: 1, 格斗: 1, 毒: 1, 地面: 2,
    飞行: 1, 超能: 1, 虫: 1, 岩石: 2, 幽灵: 1, 龙: 0.5, 恶: 1, 钢: 1, 妖精: 1,
  },
  电: {
    一般: 1, 火: 1, 水: 2, 电: 0.5, 草: 0.5, 冰: 1, 格斗: 1, 毒: 1, 地面: 0,
    飞行: 2, 超能: 1, 虫: 1, 岩石: 1, 幽灵: 1, 龙: 0.5, 恶: 1, 钢: 1, 妖精: 1,
  },
  草: {
    一般: 1, 火: 0.5, 水: 2, 电: 1, 草: 0.5, 冰: 1, 格斗: 1, 毒: 0.5, 地面: 2,
    飞行: 0.5, 超能: 1, 虫: 0.5, 岩石: 2, 幽灵: 1, 龙: 0.5, 恶: 1, 钢: 0.5, 妖精: 1,
  },
  冰: {
    一般: 1, 火: 0.5, 水: 0.5, 电: 1, 草: 2, 冰: 0.5, 格斗: 1, 毒: 1, 地面: 2,
    飞行: 2, 超能: 1, 虫: 1, 岩石: 1, 幽灵: 1, 龙: 2, 恶: 1, 钢: 0.5, 妖精: 1,
  },
  格斗: {
    一般: 2, 火: 1, 水: 1, 电: 1, 草: 1, 冰: 2, 格斗: 1, 毒: 0.5, 地面: 1,
    飞行: 0.5, 超能: 0.5, 虫: 0.5, 岩石: 2, 幽灵: 0, 龙: 1, 恶: 2, 钢: 2, 妖精: 0.5,
  },
  毒: {
    一般: 1, 火: 1, 水: 1, 电: 1, 草: 2, 冰: 1, 格斗: 1, 毒: 0.5, 地面: 0.5,
    飞行: 1, 超能: 1, 虫: 1, 岩石: 0.5, 幽灵: 0.5, 龙: 1, 恶: 1, 钢: 0, 妖精: 2,
  },
  地面: {
    一般: 1, 火: 2, 电: 2, 水: 1, 草: 0.5, 冰: 1, 格斗: 1, 毒: 2, 地面: 1,
    飞行: 0, 超能: 1, 虫: 0.5, 岩石: 2, 幽灵: 1, 龙: 1, 恶: 1, 钢: 2, 妖精: 1,
  },
  飞行: {
    一般: 1, 火: 1, 水: 1, 电: 0.5, 草: 2, 冰: 1, 格斗: 2, 毒: 1, 地面: 1,
    飞行: 1, 超能: 1, 虫: 2, 岩石: 0.5, 幽灵: 1, 龙: 1, 恶: 1, 钢: 0.5, 妖精: 1,
  },
  超能: {
    一般: 1, 火: 1, 水: 1, 电: 1, 草: 1, 冰: 1, 格斗: 2, 毒: 2, 地面: 1,
    飞行: 1, 超能: 0.5, 虫: 1, 岩石: 1, 幽灵: 1, 龙: 1, 恶: 0, 钢: 0.5, 妖精: 1,
  },
  虫: {
    一般: 1, 火: 0.5, 水: 1, 电: 1, 草: 2, 冰: 1, 格斗: 0.5, 毒: 0.5, 地面: 1,
    飞行: 0.5, 超能: 2, 虫: 1, 岩石: 1, 幽灵: 0.5, 龙: 1, 恶: 2, 钢: 0.5, 妖精: 0.5,
  },
  岩石: {
    一般: 1, 火: 2, 水: 1, 电: 1, 草: 1, 冰: 2, 格斗: 0.5, 毒: 1, 地面: 0.5,
    飞行: 2, 超能: 1, 虫: 2, 岩石: 1, 幽灵: 1, 龙: 1, 恶: 1, 钢: 0.5, 妖精: 1,
  },
  幽灵: {
    一般: 0, 火: 1, 水: 1, 电: 1, 草: 1, 冰: 1, 格斗: 1, 毒: 1, 地面: 1,
    飞行: 1, 超能: 2, 虫: 1, 岩石: 1, 幽灵: 2, 龙: 1, 恶: 0.5, 钢: 1, 妖精: 1,
  },
  龙: {
    一般: 1, 火: 1, 水: 1, 电: 1, 草: 1, 冰: 1, 格斗: 1, 毒: 1, 地面: 1,
    飞行: 1, 超能: 1, 虫: 1, 岩石: 1, 幽灵: 1, 龙: 2, 恶: 1, 钢: 0.5, 妖精: 0,
  },
  恶: {
    一般: 1, 火: 1, 水: 1, 电: 1, 草: 1, 冰: 1, 格斗: 0.5, 毒: 1, 地面: 1,
    飞行: 1, 超能: 2, 虫: 1, 岩石: 1, 幽灵: 2, 龙: 1, 恶: 0.5, 钢: 1, 妖精: 0.5,
  },
  钢: {
    一般: 1, 火: 0.5, 水: 0.5, 电: 0.5, 草: 1, 冰: 2, 格斗: 1, 毒: 1, 地面: 1,
    飞行: 1, 超能: 1, 虫: 1, 岩石: 2, 幽灵: 1, 龙: 1, 恶: 1, 钢: 0.5, 妖精: 2,
  },
  妖精: {
    一般: 1, 火: 0.5, 水: 1, 电: 1, 草: 1, 冰: 1, 格斗: 2, 毒: 0.5, 地面: 1,
    飞行: 1, 超能: 1, 虫: 1, 岩石: 1, 幽灵: 1, 龙: 2, 恶: 2, 钢: 0.5, 妖精: 1,
  },
};

export interface EffectivenessOptions {
  /** 防御方特性名称或标签（用于判定引火/飘浮/储水/避雷针/食草/清净之盐/厚脂肪等） */
  defenderAbilities?: string[];
  /** 攻击方特性（用于判定心眼/胆量破除幽灵对一般与格斗的免疫） */
  attackerAbility?: string;
  /** 防御方是否处于太晶化状态（用于判定星晶太晶爆发恒为 2x 克制） */
  isDefenderTerastallized?: boolean;
}

const FIRE_IMMUNE_ABILITIES = new Set(['引火', '焦香之躯', '引火/焦香']);
const WATER_IMMUNE_ABILITIES = new Set(['储水', '引水', '干燥皮肤', '储水/引水', '储水/引水/干皮']);
const ELECTRIC_IMMUNE_ABILITIES = new Set(['避雷针', '蓄电', '电气引擎', '避雷针/蓄电', '避雷针/蓄电/电引擎']);
const GRASS_IMMUNE_ABILITIES = new Set(['食草']);
const GROUND_IMMUNE_ABILITIES = new Set(['飘浮', '食土']);
const SCRAPPY_ABILITIES = new Set(['心眼', '胆量']);

/**
 * 计算单一攻击属性对单/双属性目标的最终伤害倍率
 * 支持精确返回: 0 | 0.25 | 0.5 | 1 | 2 | 4
 */
export function getTypeEffectiveness(
  attackType: TeraType,
  defenderTypes: PokemonType[],
  options: EffectivenessOptions = {}
): number {
  const {
    defenderAbilities = [],
    attackerAbility = '',
    isDefenderTerastallized = false,
  } = options;

  // 星晶攻击招式（如太乐巴戈斯的太晶星晶爆发 / 星晶太晶爆发）
  if (attackType === '星晶') {
    return isDefenderTerastallized ? 2 : 1;
  }

  // 防御方特殊免疫特性判定（攻击方非破格时生效）
  const hasBypassAbility = attackerAbility === '破格' || attackerAbility === '兆级电压' || attackerAbility === '涡轮火焰';
  if (!hasBypassAbility && defenderAbilities.length > 0) {
    for (const rawAb of defenderAbilities) {
      const ab = rawAb.trim();
      if (attackType === '火' && FIRE_IMMUNE_ABILITIES.has(ab)) return 0;
      if (attackType === '水' && WATER_IMMUNE_ABILITIES.has(ab)) return 0;
      if (attackType === '电' && ELECTRIC_IMMUNE_ABILITIES.has(ab)) return 0;
      if (attackType === '草' && GRASS_IMMUNE_ABILITIES.has(ab)) return 0;
      if (attackType === '地面' && GROUND_IMMUNE_ABILITIES.has(ab)) return 0;
    }
  }

  const uniqueDefTypes = Array.from(new Set(defenderTypes));
  const canHitGhost = SCRAPPY_ABILITIES.has(attackerAbility.trim());

  let multiplier = 1;
  for (const defType of uniqueDefTypes) {
    if (
      defType === '幽灵' &&
      (attackType === '一般' || attackType === '格斗') &&
      canHitGhost
    ) {
      multiplier *= 1;
    } else {
      multiplier *= TYPE_CHART[attackType][defType];
    }
  }

  // 防御方减半伤害特性（洁净之盐/清净之盐对幽灵减半，厚脂肪/耐热/水泡对火冰减半）
  if (!hasBypassAbility && multiplier > 0 && defenderAbilities.length > 0) {
    for (const rawAb of defenderAbilities) {
      const ab = rawAb.trim();
      if ((ab === '洁净之盐' || ab === '清净之盐') && attackType === '幽灵') {
        multiplier *= 0.5;
      } else if ((ab === '厚脂肪' || ab === '厚脂肪/耐热') && (attackType === '火' || attackType === '冰')) {
        multiplier *= 0.5;
      } else if ((ab === '耐热' || ab === '水泡') && attackType === '火') {
        multiplier *= 0.5;
      }
    }
  }

  return multiplier;
}

/**
 * 获取某防御方（单/双属性+特性）对全部 18 种攻击属性的受击倍率表
 */
export function getDefensiveProfile(
  defenderTypes: PokemonType[],
  defenderAbilities: string[] = []
): Record<PokemonType, number> {
  const profile = {} as Record<PokemonType, number>;
  for (const atkType of ALL_POKEMON_TYPES) {
    profile[atkType] = getTypeEffectiveness(atkType, defenderTypes, { defenderAbilities });
  }
  return profile;
}

/**
 * 规范化外部中文属性名称（兼容“超能力”->“超能”）
 */
export function normalizePokemonType(raw: string): PokemonType | null {
  const trimmed = raw.trim();
  if (trimmed === '超能力') return '超能';
  if ((ALL_POKEMON_TYPES as string[]).includes(trimmed)) {
    return trimmed as PokemonType;
  }
  return null;
}
