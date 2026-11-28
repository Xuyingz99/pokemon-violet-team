import { PokemonType, RosterPokemon } from '../types/pokemon';

export interface HeldItemSpec {
  name: string;
  group: '太晶坑核心推荐' | '对战爆发与功能装' | '18属性1.2×强化装' | '专属绑定道具';
  effectSummary: string;
  boostType?: PokemonType;
  multiplier?: number;
  sustain?: 'high' | 'medium' | 'recoil';
  locksMove?: boolean;
  blocksStatusMoves?: boolean;
  immunesPowder?: boolean;
  immunesStatDrop?: boolean;
  immunesSecondary?: boolean;
  immunesGroundOnce?: boolean;
}

export const SV_HELD_ITEMS: HeldItemSpec[] = [
  // ==================== 1. 太晶坑核心推荐 ====================
  {
    name: '贝壳之铃',
    group: '太晶坑核心推荐',
    effectSummary: '造成伤害的 1/8 转化为自身 HP 回复（6★坑通用续航首选）',
    sustain: 'high',
  },
  {
    name: '节拍器',
    group: '太晶坑核心推荐',
    effectSummary: '连续使用同一招式每次 +20% 伤害，最高达 2.0×（适合自带吸血招）',
    multiplier: 1.4,
  },
  {
    name: '广角镜',
    group: '太晶坑核心推荐',
    effectSummary: '招式命中率 ×1.1（一家鼠鼠数儿、岩斧、金属音防Miss核心）',
  },
  {
    name: '防尘护目镜',
    group: '太晶坑核心推荐',
    effectSummary: '免疫蘑菇孢子/催眠粉/愤怒粉等粉末招式与沙暴伤害',
    immunesPowder: true,
  },
  {
    name: '清净坠饰',
    group: '太晶坑核心推荐',
    effectSummary: '免疫敌方威吓、岩石封锁、酸液炸弹等一切能力等级下降',
    immunesStatDrop: true,
  },
  {
    name: '隐密斗篷',
    group: '太晶坑核心推荐',
    effectSummary: '免疫敌方攻击招式追加效果（如大声咆哮降攻、盐腌、击掌奇袭畏缩）',
    immunesSecondary: true,
  },
  {
    name: '吃剩的东西',
    group: '太晶坑核心推荐',
    effectSummary: '每回合结束回复 1/16 最大 HP（适合盾牌或专职辅助）',
    sustain: 'medium',
  },
  {
    name: '焦点镜',
    group: '太晶坑核心推荐',
    effectSummary: '暴击率 +1 级（配合聚气可达 100% 必定暴击，无视敌方铁壁）',
  },
  {
    name: '驱劲能量',
    group: '太晶坑核心推荐',
    effectSummary: '出场一次性激活古代活性/夸克充能（最高项能力×1.3 或速度×1.5）',
    multiplier: 1.3,
  },
  {
    name: '光之黏土',
    group: '太晶坑核心推荐',
    effectSummary: '反射壁/光墙/极光幕持续时间由 5 回合延长至 8 回合',
  },
  {
    name: '特性护具',
    group: '太晶坑核心推荐',
    effectSummary: '免疫敌方胃液/烦恼种子/木乃伊等改变或消除我方特性的效果',
  },

  // ==================== 2. 对战爆发与功能装 ====================
  {
    name: '生命宝珠',
    group: '对战爆发与功能装',
    effectSummary: '招式威力 ×1.3，每次攻击自损 10% HP（适合NPC与速刷，6★持久坑慎用）',
    multiplier: 1.3,
    sustain: 'recoil',
  },
  {
    name: '达人带',
    group: '对战爆发与功能装',
    effectSummary: '打出克制招式时伤害 ×1.2，无自损副作用',
    multiplier: 1.2,
  },
  {
    name: '突击背心',
    group: '对战爆发与功能装',
    effectSummary: '特防 ×1.5，但无法使用任何变化招式',
    blocksStatusMoves: true,
  },
  {
    name: '气势披带',
    group: '对战爆发与功能装',
    effectSummary: '满血受致命伤害必留 1 点 HP（NPC单双打脆皮高速核心）',
  },
  {
    name: '讲究头带',
    group: '对战爆发与功能装',
    effectSummary: '物攻 ×1.5，但锁死使用的第一个招式',
    multiplier: 1.5,
    locksMove: true,
  },
  {
    name: '讲究眼镜',
    group: '对战爆发与功能装',
    effectSummary: '特攻 ×1.5，但锁死使用的第一个招式',
    multiplier: 1.5,
    locksMove: true,
  },
  {
    name: '讲究围巾',
    group: '对战爆发与功能装',
    effectSummary: '速度 ×1.5，但锁死使用的第一个招式',
    locksMove: true,
  },
  {
    name: '力量头带',
    group: '对战爆发与功能装',
    effectSummary: '物理招式威力 ×1.1，无副作用',
    multiplier: 1.1,
  },
  {
    name: '博识眼镜',
    group: '对战爆发与功能装',
    effectSummary: '特殊招式威力 ×1.1，无副作用',
    multiplier: 1.1,
  },
  {
    name: '文柚果',
    group: '对战爆发与功能装',
    effectSummary: 'HP 降至半血以下时立即回复 1/4 最大 HP（腹鼓手常用）',
    sustain: 'medium',
  },
  {
    name: '气球',
    group: '对战爆发与功能装',
    effectSummary: '受攻击破裂前免疫地面系招式（双打可免队友首轮地震）',
    immunesGroundOnce: true,
  },
  {
    name: '弱点保险',
    group: '对战爆发与功能装',
    effectSummary: '受到克制伤害后物攻与特攻同时 +2 级',
  },
  {
    name: '凸凸头盔',
    group: '对战爆发与功能装',
    effectSummary: '受到接触类攻击时反弹对手 1/6 最大 HP',
  },
  {
    name: '白色香草',
    group: '对战爆发与功能装',
    effectSummary: '能力下降时自动恢复一次（适合飞叶风暴/流星群/近身战）',
  },
  {
    name: '爽喉喷雾',
    group: '对战爆发与功能装',
    effectSummary: '使用声音类招式后特攻 +1 级',
  },
  {
    name: '黑色污泥',
    group: '对战爆发与功能装',
    effectSummary: '毒系每回合回 1/16 HP（注意开非毒系太晶后会反扣血！）',
    sustain: 'medium',
  },

  // ==================== 3. 18 属性 1.2× 强化装 ====================
  { name: '丝绸围巾', group: '18属性1.2×强化装', effectSummary: '一般属性招式威力 ×1.2', boostType: '一般', multiplier: 1.2 },
  { name: '木炭', group: '18属性1.2×强化装', effectSummary: '火属性招式威力 ×1.2', boostType: '火', multiplier: 1.2 },
  { name: '神秘水滴', group: '18属性1.2×强化装', effectSummary: '水属性招式威力 ×1.2', boostType: '水', multiplier: 1.2 },
  { name: '磁铁', group: '18属性1.2×强化装', effectSummary: '电属性招式威力 ×1.2', boostType: '电', multiplier: 1.2 },
  { name: '奇迹种子', group: '18属性1.2×强化装', effectSummary: '草属性招式威力 ×1.2', boostType: '草', multiplier: 1.2 },
  { name: '不融冰', group: '18属性1.2×强化装', effectSummary: '冰属性招式威力 ×1.2', boostType: '冰', multiplier: 1.2 },
  { name: '黑带', group: '18属性1.2×强化装', effectSummary: '格斗属性招式威力 ×1.2', boostType: '格斗', multiplier: 1.2 },
  { name: '毒针', group: '18属性1.2×强化装', effectSummary: '毒属性招式威力 ×1.2', boostType: '毒', multiplier: 1.2 },
  { name: '柔软沙子', group: '18属性1.2×强化装', effectSummary: '地面属性招式威力 ×1.2', boostType: '地面', multiplier: 1.2 },
  { name: '锐利鸟嘴', group: '18属性1.2×强化装', effectSummary: '飞行属性招式威力 ×1.2', boostType: '飞行', multiplier: 1.2 },
  { name: '弯曲的汤匙', group: '18属性1.2×强化装', effectSummary: '超能力属性招式威力 ×1.2', boostType: '超能', multiplier: 1.2 },
  { name: '银粉', group: '18属性1.2×强化装', effectSummary: '虫属性招式威力 ×1.2', boostType: '虫', multiplier: 1.2 },
  { name: '硬石头', group: '18属性1.2×强化装', effectSummary: '岩石属性招式威力 ×1.2', boostType: '岩石', multiplier: 1.2 },
  { name: '诅咒之符', group: '18属性1.2×强化装', effectSummary: '幽灵属性招式威力 ×1.2', boostType: '幽灵', multiplier: 1.2 },
  { name: '龙之牙', group: '18属性1.2×强化装', effectSummary: '龙属性招式威力 ×1.2', boostType: '龙', multiplier: 1.2 },
  { name: '黑色眼镜', group: '18属性1.2×强化装', effectSummary: '恶属性招式威力 ×1.2', boostType: '恶', multiplier: 1.2 },
  { name: '金属膜', group: '18属性1.2×强化装', effectSummary: '钢属性招式威力 ×1.2', boostType: '钢', multiplier: 1.2 },
  { name: '妖精之羽', group: '18属性1.2×强化装', effectSummary: '妖精属性招式威力 ×1.2', boostType: '妖精', multiplier: 1.2 },

  // ==================== 4. 专属绑定道具 ====================
  { name: '水井面具', group: '专属绑定道具', effectSummary: '厄诡椪水井形态绑定：全招式威力 ×1.2', multiplier: 1.2 },
  { name: '火灶面具', group: '专属绑定道具', effectSummary: '厄诡椪火灶形态绑定：全招式威力 ×1.2', multiplier: 1.2 },
  { name: '础石面具', group: '专属绑定道具', effectSummary: '厄诡椪础石形态绑定：全招式威力 ×1.2', multiplier: 1.2 },
  { name: '腐朽的剑', group: '专属绑定道具', effectSummary: '苍响剑之王形态绑定道具', multiplier: 1.1 },
  { name: '腐朽的盾', group: '专属绑定道具', effectSummary: '藏玛然特盾之王形态绑定道具' },
  { name: '心之水滴', group: '专属绑定道具', effectSummary: '拉帝欧斯/拉帝亚斯超能与龙系威力 ×1.2', multiplier: 1.2 },
  { name: '大白金宝玉', group: '专属绑定道具', effectSummary: '骑拉帝纳幽灵与龙系威力 ×1.2', multiplier: 1.2 },
  { name: '大金刚宝玉', group: '专属绑定道具', effectSummary: '帝牙卢卡钢与龙系威力 ×1.2', multiplier: 1.2 },
  { name: '大白玉宝玉', group: '专属绑定道具', effectSummary: '帕路奇亚水与龙系威力 ×1.2', multiplier: 1.2 },
];

export const HELD_ITEM_MAP = new Map<string, HeldItemSpec>(
  SV_HELD_ITEMS.map((it) => [it.name, it])
);

export const HELD_ITEM_GROUPS = [
  '太晶坑核心推荐',
  '对战爆发与功能装',
  '18属性1.2×强化装',
  '专属绑定道具',
] as const;

const DRAIN_OR_HEAL_MOVES = [
  '吸收拳',
  '悔念剑',
  '吸取之吻',
  '抛物面充电',
  '木角',
  '终极吸取',
  '吸取力量',
  '羽栖',
  '自我再生',
  '月光',
  '晨光',
  '光合作用',
  '生命水滴',
  '偷懒',
];

/**
 * 计算携带道具在太晶坑中的真实加成、续航修正与配招冲突警告
 */
export function evaluateRaidItemImpact(
  pokemon: RosterPokemon,
  context: {
    teraType: PokemonType;
    starLevel: '6star' | '45star';
    hasSleep: boolean;
    hasBreakingSwipe: boolean;
    hasHighSpa: boolean;
    hasClearSmog: boolean;
  }
): {
  scoreDelta: number;
  reasons: string[];
  warnings: string[];
} {
  let scoreDelta = 0;
  const reasons: string[] = [];
  const warnings: string[] = [];

  const rawItem = pokemon.item || '';
  const primaryItemName = rawItem.split(/[/（(]/)[0].trim();
  const spec = HELD_ITEM_MAP.get(primaryItemName);
  const movesStr = pokemon.moves.join(' ');
  const hasNaturalHeal = DRAIN_OR_HEAL_MOVES.some((m) => movesStr.includes(m));
  const hasStatusMoveInSet =
    movesStr.includes('剑舞') ||
    movesStr.includes('腹鼓') ||
    movesStr.includes('诡计') ||
    movesStr.includes('冥想') ||
    movesStr.includes('铁壁') ||
    movesStr.includes('健美') ||
    movesStr.includes('挑衅') ||
    movesStr.includes('金属音') ||
    movesStr.includes('刺耳声') ||
    movesStr.includes('假哭');

  // 1. 续航评估（6★ 高难坑尤为关键）
  if (rawItem.includes('贝壳之铃')) {
    scoreDelta += context.starLevel === '6star' ? 9 : 4;
  } else if (spec?.sustain === 'recoil') {
    // 生命宝珠
    if (context.starLevel === '6star' && !hasNaturalHeal) {
      scoreDelta -= 14;
      warnings.push(
        '携带「生命宝珠」每次攻击自扣10%HP且无吸血招，6★坑极易暴毙，建议换贝壳之铃'
      );
    } else if (context.starLevel === '45star') {
      scoreDelta += 8;
      reasons.push('生命宝珠×1.3速刷爆发');
    }
  }

  // 2. 节拍器连点加成
  if (rawItem.includes('节拍器') && (hasNaturalHeal || context.hasClearSmog)) {
    scoreDelta += 10;
    reasons.push('节拍器连点最高2.0×增伤');
  }

  // 3. 讲究系列锁招与强化招冲突检测
  if (spec?.locksMove) {
    if (hasStatusMoveInSet) {
      scoreDelta -= 18;
      warnings.push(
        `携带「${spec.name}」会锁死第一招，太晶坑中无法先点强化再输出！`
      );
    } else if (context.starLevel === '45star') {
      scoreDelta += 8;
    }
  }

  // 4. 突击背心与变化招冲突检测 + 特防加成
  if (spec?.blocksStatusMoves) {
    if (hasStatusMoveInSet) {
      scoreDelta -= 16;
      warnings.push(
        '道具冲突：携带「突击背心」时无法使用冥想/剑舞/金属音等任何变化招式！'
      );
    }
    if (context.hasHighSpa) {
      scoreDelta += 14;
      reasons.push('突击背心特防×1.5硬吃特攻');
    }
  }

  // 5. 防尘护目镜 / 清净坠饰 / 隐密斗篷 / 焦点镜 / 广角镜 / 光之黏土
  if (spec?.immunesPowder && context.hasSleep) {
    scoreDelta += 18;
    reasons.push('防尘护目镜免孢子/催眠粉');
  }
  if (spec?.immunesStatDrop && context.hasBreakingSwipe) {
    scoreDelta += 20;
    reasons.push('清净坠饰免疫威吓与降能力');
  }
  if (spec?.immunesSecondary) {
    scoreDelta += 10;
    reasons.push('隐密斗篷免疫招式追加干扰');
  }
  if (
    rawItem.includes('焦点镜') &&
    movesStr.includes('聚气')
  ) {
    scoreDelta += 16;
    reasons.push('聚气+焦点镜100%必暴击');
  }
  if (
    rawItem.includes('广角镜') &&
    (movesStr.includes('鼠数儿') ||
      movesStr.includes('岩斧') ||
      movesStr.includes('冰柱坠击') ||
      movesStr.includes('金属音') ||
      movesStr.includes('刺耳声'))
  ) {
    scoreDelta += 8;
    reasons.push('广角镜补正命中率');
  }
  if (
    rawItem.includes('光之黏土') &&
    (movesStr.includes('反射壁') || movesStr.includes('光墙'))
  ) {
    scoreDelta += 12;
    reasons.push('光之黏土8回合双墙');
  }

  // 6. 18 属性 1.2× 增伤道具与面具 ×1.2 加成
  if (spec?.boostType && spec.boostType === pokemon.teraType) {
    scoreDelta += 6;
    reasons.push(`${spec.name}本系×1.2增伤`);
  } else if (
    rawItem.includes('水井面具') ||
    rawItem.includes('火灶面具') ||
    rawItem.includes('础石面具')
  ) {
    scoreDelta += 8;
    reasons.push(`${primaryItemName}全招式×1.2`);
  } else if (rawItem.includes('达人带')) {
    scoreDelta += 6;
  }

  // 7. 黑色污泥开非毒太晶反伤防坑警告
  if (rawItem.includes('黑色污泥') && pokemon.teraType !== '毒') {
    scoreDelta -= 12;
    warnings.push(
      `道具防坑：携带「黑色污泥」开启太晶${pokemon.teraType}后，每回合会反扣自身 1/8 HP！`
    );
  }

  return { scoreDelta, reasons, warnings };
}
