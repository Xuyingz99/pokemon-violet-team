import { RaidStarLevel, RosterPokemon } from '../types/pokemon';

/**
 * 判断该宝可梦是否处于「无 / 暂未分配」努力值状态（新手/剧情自然成长）
 */
export function isEvUnallocated(evs: string | undefined): boolean {
  if (!evs) return true;
  const t = evs.trim();
  return (
    t === '' ||
    t === '无' ||
    t.includes('暂未分配') ||
    t.includes('未分配') ||
    t.includes('无努力')
  );
}

/**
 * 获取《宝可梦 朱／紫》各星级太晶团体战 Boss 真实内部战斗等级（官方解包数据）
 * - 6★ 黑色太晶坑：战斗等级 Lv.90（25倍HP，捕获后变为Lv.75）
 * - 5★ 太晶坑：战斗等级 Lv.75（20倍HP）
 * - 3–4★ 剧情过渡坑：战斗等级 Lv.35–45（8~12倍HP）
 */
export function getRaidBossBattleLevel(starLevel: RaidStarLevel): number {
  if (starLevel === '6star') return 90;
  if (starLevel === '34star') return 45;
  return 75; // '5star' | '45star'
}

/**
 * 第九世代官方伤害公式等级系数：floor(2 * Level / 5) + 2
 */
export function getDamageLevelFactor(level: number): number {
  const lv = Math.max(1, Math.min(100, Math.round(level)));
  return Math.floor((2 * lv) / 5) + 2;
}

/**
 * 按第九世代能力值公式估算实战速度实数值（纳入等级、速度252努力值、讲究围巾）
 */
export function computeRealBattleSpeed(pokemon: RosterPokemon): number {
  const lv = Math.max(1, Math.min(100, pokemon.level ?? 100));
  const hasSpeEv = Boolean(pokemon.evs && pokemon.evs.includes('速度'));
  // 兼容预设一家鼠 effectiveSpeedScore=163（对应种族值 111）
  const baseSpe =
    pokemon.id === 'maushold-three' ? 111 : Math.min(150, pokemon.effectiveSpeedScore || 80);
  const evTerm = hasSpeEv && !isEvUnallocated(pokemon.evs) ? 63 : 0;
  const iv = isEvUnallocated(pokemon.evs) ? 20 : 31;
  const nature = hasSpeEv ? 1.1 : 1.0;
  let stat = Math.floor((Math.floor(((2 * baseSpe + iv + evTerm) * lv) / 100) + 5) * nature);
  if (pokemon.item?.includes('讲究围巾')) {
    stat = Math.floor(stat * 1.5);
  } else if (pokemon.item?.includes('黑色铁球')) {
    stat = Math.floor(stat * 0.5);
  }
  return stat;
}

/**
 * 计算太晶团体战中「我方等级 + 努力值分配」相对于坑主等级的实战攻防修正
 */
export function evaluateRaidLevelAndEv(
  pokemon: RosterPokemon,
  starLevel: RaidStarLevel
): {
  hardBlocked: boolean;
  blockReason?: string;
  scoreDelta: number;
  reasons: string[];
  cautionNotes: string[];
} {
  const myLv = Math.max(1, Math.min(100, pokemon.level ?? 100));
  const bossLv = getRaidBossBattleLevel(starLevel);
  const untrained = isEvUnallocated(pokemon.evs);
  const reasons: string[] = [];
  const cautionNotes: string[] = [];
  let scoreDelta = 0;

  // 1. 等级硬门槛拦截（防止跨级进高星坑被一击秒杀坑全队时间条）
  if (starLevel === '6star' && myLv < 75) {
    return {
      hardBlocked: true,
      blockReason: `等级过低(Lv.${myLv} 禁入6★Lv.90坑)`,
      scoreDelta: -80,
      reasons,
      cautionNotes: [
        `等级不足：6★ 太晶坑 Boss 实际战斗等级高达 Lv.90（25倍血量），Lv.${myLv} 入场会被等倍招秒杀，请先用经验糖果升至 Lv.90~100。`,
      ],
    };
  }
  if ((starLevel === '5star' || starLevel === '45star') && myLv < 55) {
    return {
      hardBlocked: true,
      blockReason: `等级过低(Lv.${myLv} 禁入5★Lv.75坑)`,
      scoreDelta: -70,
      reasons,
      cautionNotes: [
        `等级不足：5★ 太晶坑 Boss 战斗等级为 Lv.75，当前 Lv.${myLv} 跨级承伤过高，建议先升至 Lv.65+ 或改刷 3–4★ 坑。`,
      ],
    };
  }
  if (starLevel === '34star' && myLv < 25) {
    return {
      hardBlocked: true,
      blockReason: `等级偏低(Lv.${myLv} 建议Lv.35+打3–4★坑)`,
      scoreDelta: -60,
      reasons,
      cautionNotes: [`3–4★ 太晶坑 Boss 约 Lv.35–45，当前 Lv.${myLv} 建议先推进道馆提升等级。`],
    };
  }

  // 2. 基于官方伤害公式 (2L/5+2) 与攻防实数值比例计算连续等级修正
  if (starLevel === '6star') {
    // 6★ 坑基准推荐 Lv.100
    if (myLv < 100) {
      const diff = 100 - myLv;
      scoreDelta -= Math.round(diff * 1.5);
      if (myLv < 90) {
        cautionNotes.push(
          `当前 Lv.${myLv} 低于 6★ 坑 Boss(Lv.90)，按伤害公式输出与承伤明显吃亏，建议喂满 Lv.100`
        );
      } else {
        cautionNotes.push(`当前 Lv.${myLv} 接近满级，升至 Lv.100 可进一步提高 6★ 坑斩杀容错`);
      }
    }
  } else if (starLevel === '5star' || starLevel === '45star') {
    // 5★ 坑 Boss Lv.75
    if (myLv >= 90) {
      scoreDelta += 8;
      reasons.push(`Lv.${myLv}等级压制5★坑`);
    } else if (myLv < 75) {
      scoreDelta -= Math.round((75 - myLv) * 1.5);
      cautionNotes.push(
        `当前 Lv.${myLv} 低于 5★ 坑 Boss(Lv.75)，战斗中注意及时挂防守应援或回血`
      );
    }
  } else {
    // 3–4★ 坑 Boss Lv.45
    if (myLv >= 60) {
      scoreDelta += 12;
      reasons.push(`Lv.${myLv}碾压3–4★坑`);
    } else if (myLv < 45) {
      scoreDelta -= Math.round((45 - myLv) * 1.3);
      cautionNotes.push(`当前 Lv.${myLv} 略低于 4★ 坑(Lv.45)，注意属性克制与血线`);
    }
  }

  // 3. 努力值未分配（0 EV）对实数值影响的精确扣减
  if (untrained) {
    if (starLevel === '6star') {
      scoreDelta -= 14;
      cautionNotes.push(
        '努力值暂未分配：满级下比 252 满努力少 63 点主属性（输出与耐久各差约 20%），单刷 6★ 坑建议补满营养饮料'
      );
    } else if (starLevel === '5star' || starLevel === '45star') {
      scoreDelta -= 5;
    } else {
      scoreDelta -= 2;
    }
  }

  return {
    hardBlocked: false,
    scoreDelta,
    reasons,
    cautionNotes,
  };
}

/**
 * 计算 NPC 对战中单只我方宝可梦（含等级与努力值）对特定等级敌方宝可梦的等级压制/跨级惩罚
 * 严格遵循宝可梦伤害公式：
 *   我方输出比 ≈ [(0.4*L_my + 2) * (2.8*L_my + 5)] / [(0.4*L_enemy + 2) * (2.5*L_enemy + 5)]
 */
export function evaluateNpcLevelDelta(
  pokemon: RosterPokemon,
  enemyLevel: number
): {
  scoreDelta: number;
  isSeverelyUnderleveled: boolean;
} {
  const myLv = Math.max(1, Math.min(100, pokemon.level ?? 100));
  const enLv = Math.max(1, Math.min(100, enemyLevel));
  const untrained = isEvUnallocated(pokemon.evs);

  const myAtkFactor = getDamageLevelFactor(myLv) * ((untrained ? 2.35 : 3.04) * myLv + 5);
  const enDefFactor = getDamageLevelFactor(enLv) * (2.55 * enLv + 5);
  const combatRatio = myAtkFactor / Math.max(1, enDefFactor);

  if (combatRatio < 0.48 || myLv <= enLv - 14) {
    // 严重跨级劣势：即使 2x 克制也刮痧且被敌方 1x 招式秒杀
    return {
      scoreDelta: -42,
      isSeverelyUnderleveled: true,
    };
  }
  if (myLv < enLv - 2) {
    const gap = enLv - myLv;
    return {
      scoreDelta: -Math.round(gap * 2.1) - (untrained ? 3 : 0),
      isSeverelyUnderleveled: gap >= 8,
    };
  }
  if (myLv > enLv + 4) {
    // 等级领先加成设合理上限(+20)，确保属性相克与特性免疫始终主导战术推荐
    const leadBonus = Math.min(20, Math.round((myLv - enLv) * 0.65));
    return {
      scoreDelta: leadBonus - (untrained ? 2 : 0),
      isSeverelyUnderleveled: false,
    };
  }

  return {
    scoreDelta: untrained ? -3 : 0,
    isSeverelyUnderleveled: false,
  };
}
