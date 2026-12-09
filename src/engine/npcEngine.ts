import {
  NpcPokemon,
  NpcSquadMemberRec,
  NpcSquadRecommendation,
  NpcTrainer,
  PokemonType,
  RosterPokemon,
} from '../types/pokemon';
import { getTypeEffectiveness } from './typeChart';
import { extractMemberTraits } from './raidEngine';
import {
  hasPunchingMoveInSet,
  hasPunchingMoveProtectedByGlove,
} from '../data/items_sv';
import {
  computeRealBattleSpeed,
  evaluateNpcLevelDelta,
  isEvUnallocated,
} from './levelCalc';
import {
  getAntiDropClashingMoves,
  getNpcBaseStats,
  getRosterBaseStats,
  hasPriorityAttack,
} from './rosterStats';
import {
  expandRosterForEvaluation,
  isOgerponVariantId,
} from '../data/ogerpon_masks';

export function getFriendlySpreadTypes(pokemon: RosterPokemon): PokemonType[] {
  const set = new Set<PokemonType>(pokemon.friendlySpreadTypes ?? []);
  for (const mv of pokemon.moves) {
    if (mv.includes('地震') || mv.includes('重踏')) set.add('地面');
    if (mv.includes('冲浪')) set.add('水');
    if (mv.includes('放电') || mv.includes('抛物面充电')) set.add('电');
    if (mv.includes('污泥波')) set.add('毒');
  }
  return Array.from(set);
}

export function isAllyImmuneToSpread(
  ally: RosterPokemon,
  spreadType: PokemonType
): boolean {
  if (spreadType === '地面' && ally.item.includes('气球')) {
    return true;
  }
  const cleanAb = ally.ability.split(/[（(→]/)[0].trim();
  const mult = getTypeEffectiveness(spreadType, ally.types, {
    defenderAbilities: [cleanAb],
  });
  return mult === 0;
}

function scoreVsNpcTarget(
  attacker: RosterPokemon,
  target: NpcPokemon,
  battleFormat: 'doubles' | 'singles',
  enemyHasIntimidate: boolean,
  enemyHasTrickRoom: boolean
): {
  score: number;
  hitsSuperEffective: boolean;
  resistTarget: boolean;
  antiDropWarning?: string;
} {
  const traits = extractMemberTraits(attacker);
  const myStats = getRosterBaseStats(attacker);
  const targetStats = getNpcBaseStats(target);
  const targetEffectiveTypes: PokemonType[] =
    target.isTeraAce && target.teraType ? [target.teraType] : target.types;

  const targetDefAbilities: string[] = [target.ability];
  if (target.hazardTags?.includes('飘浮')) targetDefAbilities.push('飘浮');
  if (target.hazardTags?.includes('引火')) targetDefAbilities.push('引火');
  if (target.hazardTags?.includes('储水/引水')) targetDefAbilities.push('储水');
  if (target.hazardTags?.includes('避雷针/蓄电')) targetDefAbilities.push('蓄电');
  if (target.hazardTags?.includes('食草')) targetDefAbilities.push('食草');

  const targetHasAirBalloon = Boolean(target.item?.includes('气球'));
  const attackerIgnoresAbility = traits.cleanAbility === '破格';

  let bestPrimaryOff = 0;
  let bestSubOff = 0;
  let usedStellarOnly = false;

  for (const cov of attacker.coverageTypes) {
    if (cov === '地面' && targetHasAirBalloon) continue;
    const m = getTypeEffectiveness(cov, targetEffectiveTypes, {
      attackerAbility: traits.cleanAbility,
      defenderAbilities: targetDefAbilities,
      isDefenderTerastallized: Boolean(target.isTeraAce),
    });
    if (cov === '星晶') {
      if (m > bestSubOff) {
        bestSubOff = m;
        usedStellarOnly = true;
      }
    } else if (m > bestPrimaryOff) {
      bestPrimaryOff = m;
    }
  }
  for (const cov of attacker.subCoverageTypes ?? []) {
    if (cov === '地面' && targetHasAirBalloon) continue;
    const m = getTypeEffectiveness(cov, targetEffectiveTypes, {
      attackerAbility: traits.cleanAbility,
      defenderAbilities: targetDefAbilities,
      isDefenderTerastallized: Boolean(target.isTeraAce),
    });
    if (m > bestSubOff) {
      bestSubOff = m;
      usedStellarOnly = false;
    }
  }

  const bestOff = Math.max(bestPrimaryOff, bestSubOff);

  let worstInc = 0;
  for (const tType of target.types) {
    const m = getTypeEffectiveness(tType, attacker.types, {
      defenderAbilities: [traits.cleanAbility],
    });
    if (m > worstInc) worstInc = m;
  }
  if (target.isTeraAce && target.teraType) {
    const m = getTypeEffectiveness(target.teraType, attacker.types, {
      defenderAbilities: [traits.cleanAbility],
    });
    if (m > worstInc) worstInc = m;
  }

  // 检查开太晶后抗性是否丢失（如 草/水 厄诡椪开太晶水面对草系由 1× 变 2× 弱草）
  let postTeraWorstInc = worstInc;
  if (attacker.teraType !== '星晶') {
    let ptMax = 0;
    for (const tType of target.types) {
      const m = getTypeEffectiveness(tType, [attacker.teraType as PokemonType], {
        defenderAbilities: [traits.cleanAbility],
      });
      if (m > ptMax) ptMax = m;
    }
    if (target.isTeraAce && target.teraType) {
      const m = getTypeEffectiveness(
        target.teraType,
        [attacker.teraType as PokemonType],
        { defenderAbilities: [traits.cleanAbility] }
      );
      if (m > ptMax) ptMax = m;
    }
    postTeraWorstInc = ptMax;
  }

  let score = 0;
  if (bestPrimaryOff >= 4) score += 40;
  else if (bestPrimaryOff >= 2) score += 28;
  else if (bestSubOff >= 4) score += 28;
  else if (bestSubOff >= 2) score += usedStellarOnly ? 12 : 16;
  else if (bestOff === 1) score += 8;
  else score -= 15;

  // 防御抗性/免疫加分与进攻压制挂钩：无克制招的纯免伤站场不能反超真正的 2× 克制输出手
  if (worstInc === 0) score += bestOff >= 2 ? 16 : 6;
  else if (worstInc <= 0.25) score += bestOff >= 2 ? 14 : 5;
  else if (worstInc <= 0.5) score += bestOff >= 2 ? 10 : 4;
  else if (worstInc >= 4) score -= 28;
  else if (worstInc >= 2) score -= 14;

  // 若主力原本平吃(1×)甚至抗住，但开本命太晶打王牌后反而露出 2× 弱点，扣减站场分
  if (worstInc <= 1 && postTeraWorstInc >= 2 && bestPrimaryOff >= 2) {
    score -= target.isTeraAce ? 14 : 9;
  }

  // 结合图鉴真实六维面板，校验特攻/物攻滚雪球风险（如 50速/68特防铁臂膀硬吃 唱反调君主蛇 飞叶风暴极易暴毙）
  const isTargetContrary =
    target.ability === '唱反调' ||
    target.ability === '好胜' ||
    target.ability === '不服输';
  const targetIsSpecialThreat =
    (target.ability === '唱反调' && target.types.includes('草')) ||
    (targetStats ? targetStats.spa >= targetStats.atk + 15 : false);
  const targetIsPhysicalThreat =
    (target.ability === '唱反调' && target.types.includes('恶')) ||
    (targetStats ? targetStats.atk >= targetStats.spa + 15 : false);

  if (myStats && targetStats) {
    const mySpe = computeRealBattleSpeed(attacker);
    const estTargetSpe =
      Math.floor(((2 * targetStats.spe + 25) * target.level) / 100) + 5;
    const targetFaster = !hasPriorityAttack(attacker) && estTargetSpe > mySpe;

    if (targetIsSpecialThreat && (targetStats.spa >= 95 || target.ability === '唱反调')) {
      if (myStats.spd < 75 && worstInc >= 1 && (targetFaster || traits.hasBellyDrum)) {
        score -= traits.hasBellyDrum ? 24 : 12;
      }
    }
    if (targetIsPhysicalThreat && targetStats.atk >= 105) {
      if (myStats.def < 70 && worstInc >= 1 && (targetFaster || traits.hasBellyDrum)) {
        score -= traits.hasBellyDrum ? 20 : 12;
      }
    }
  }

  // 针对「唱反调 / 好胜 / 不服输」目标：惩罚降能力主力招式并输出防翻车警示
  let antiDropWarning: string | undefined;
  if (isTargetContrary) {
    const { attackDrops, statusDrops } = getAntiDropClashingMoves(attacker);
    if (attackDrops.length > 0) {
      // 主打招式附带必降能力（如猛扑/魔法火焰/大声咆哮），会反向触发对手强化
      score -= 22;
      if (bestOff >= 2) {
        antiDropWarning = `对「${target.nameZh}(${target.ability})」严禁点 ${attackDrops.join('/')}，避免帮其强化`;
      }
    } else if (statusDrops.length > 0) {
      score -= 6;
      if (bestOff >= 2) {
        antiDropWarning = `对「${target.nameZh}(${target.ability})」勿点 ${statusDrops.join('/')}`;
      }
    }
  }

  // 针对首发毒满地（晶光花）：优先特攻手一击秒杀，避免物理攻击触发满地毒菱
  if (target.ability === '毒满地') {
    if (traits.role === 'special_attacker') score += 16;
    else if (traits.role === 'physical_attacker') score -= 8;
  }

  // 针对踩影（哥德小姐）：幽灵系完全不受踩影锁场限制；低特防/弱超能物理手被锁场易白给
  if (target.ability === '踩影') {
    if (attacker.types.includes('幽灵')) {
      score += 12;
    } else if (worstInc >= 2 && bestOff < 2) {
      score -= 14;
    }
  }

  // 针对破格对手（如双斧战龙/巨锻匠/龙头地鼠）：若我方原本靠特性免疫其本系，需扣回虚高免伤分
  if (target.ability === '破格' && !attackerIgnoresAbility) {
    for (const tType of target.types) {
      const rawMult = getTypeEffectiveness(tType, attacker.types);
      const abMult = getTypeEffectiveness(tType, attacker.types, {
        defenderAbilities: [traits.cleanAbility],
      });
      if (abMult === 0 && rawMult >= 2) {
        score -= 22;
      }
    }
  }

  // 注意：王牌加权仅在外层 weight (×1.30 / ×1.25) 统计 1 次，避免 1.35×1.3 双重叠乘挤压多目标队员

  // 引入第九世代等级与努力值伤害/承伤公式修正
  const lvEval = evaluateNpcLevelDelta(attacker, target.level);
  score += lvEval.scoreDelta;

  if (traits.isMultiHitContact) {
    const punish =
      target.hazardTags?.includes('持久力') ||
      target.hazardTags?.includes('粗糙皮肤/铁刺') ||
      target.hazardTags?.includes('火焰之躯') ||
      target.hazardTags?.includes('静电') ||
      target.ability === '持久力' ||
      target.ability === '粗糙皮肤' ||
      target.ability === '铁刺' ||
      target.ability === '火焰之躯' ||
      target.ability === '静电' ||
      target.ability === '毒刺' ||
      target.ability === '孢子' ||
      Boolean(target.item?.includes('凸凸头盔')) ||
      targetEffectiveTypes.includes('幽灵') ||
      targetEffectiveTypes.includes('钢') ||
      targetEffectiveTypes.includes('岩石');

    if (punish) {
      score -= 42;
    } else {
      if (
        target.hazardTags?.includes('气势披带') ||
        target.hazardTags?.includes('多重鳞片') ||
        target.hazardTags?.includes('结实') ||
        target.ability === '结实' ||
        target.ability === '多重鳞片' ||
        Boolean(target.item?.includes('气势披带'))
      ) {
        score += 28;
      }
      if (battleFormat === 'doubles' && !enemyHasTrickRoom) {
        score += 14;
      }
    }
  } else if (
    traits.caps.has('multi_hit_breaker') &&
    (target.hazardTags?.includes('气势披带') ||
      target.hazardTags?.includes('结实') ||
      target.ability === '结实' ||
      Boolean(target.item?.includes('气势披带'))) &&
    bestOff >= 1
  ) {
    score += 12;
  }

  const isTargetTrickRoomSetter =
    target.hazardTags?.includes('戏法空间') ||
    Boolean(target.note?.includes('戏法空间'));
  if (isTargetTrickRoomSetter) {
    if (bestOff >= 2) score += 22;
    if (attacker.moves.some((m) => m.includes('挑衅'))) score += 16;
  }

  if (enemyHasIntimidate && target.hazardTags?.includes('威吓')) {
    if (traits.cleanAbility === '不服输' || traits.cleanAbility === '好胜') {
      score += 16;
    }
  }

  return {
    score,
    hitsSuperEffective: bestOff >= 2,
    resistTarget: worstInc <= 0.5,
    antiDropWarning,
  };
}

export function recommendNpcSquad(
  roster: RosterPokemon[],
  trainer: NpcTrainer,
  overrideFormat?: 'doubles' | 'singles'
): NpcSquadRecommendation {
  const format = overrideFormat ?? trainer.battleFormat;
  const activeRoster = expandRosterForEvaluation(roster);
  const pitfalls: string[] = [];

  const trickRoomSetters = trainer.team.filter(
    (p) =>
      p.hazardTags?.includes('戏法空间') || Boolean(p.note?.includes('戏法空间'))
  );
  const tailwindSpeedHolders = trainer.team.filter(
    (p) =>
      !trickRoomSetters.includes(p) &&
      (p.hazardTags?.includes('空间/控速') || Boolean(p.note?.includes('顺风')))
  );
  const intimidators = trainer.team.filter(
    (p) => p.hazardTags?.includes('威吓') || p.ability === '威吓'
  );
  const staminaHolders = trainer.team.filter(
    (p) => p.hazardTags?.includes('持久力') || p.ability === '持久力'
  );
  const contactPunishers = trainer.team.filter(
    (p) =>
      p.hazardTags?.includes('粗糙皮肤/铁刺') ||
      p.hazardTags?.includes('火焰之躯') ||
      p.hazardTags?.includes('静电') ||
      p.ability === '粗糙皮肤' ||
      p.ability === '铁刺' ||
      p.ability === '火焰之躯' ||
      p.ability === '静电' ||
      p.ability === '孢子' ||
      p.ability === '毒刺' ||
      Boolean(p.item?.includes('凸凸头盔'))
  );
  const sashOrMultiscale = trainer.team.filter(
    (p) =>
      p.hazardTags?.includes('气势披带') ||
      p.hazardTags?.includes('多重鳞片') ||
      p.hazardTags?.includes('结实') ||
      p.ability === '结实' ||
      p.ability === '多重鳞片' ||
      Boolean(p.item?.includes('气势披带'))
  );
  const levitateHolders = trainer.team.filter(
    (p) =>
      p.hazardTags?.includes('飘浮') ||
      p.ability === '飘浮' ||
      p.ability === '食土'
  );
  const airBalloonHolders = trainer.team.filter((p) =>
    Boolean(p.item?.includes('气球'))
  );
  const waterImmune = trainer.team.filter(
    (p) =>
      p.hazardTags?.includes('储水/引水') ||
      p.ability === '储水' ||
      p.ability === '引水' ||
      p.ability === '干燥皮肤'
  );
  const fireImmune = trainer.team.filter(
    (p) =>
      p.hazardTags?.includes('引火') ||
      p.ability === '引火' ||
      p.ability === '焦香之躯'
  );
  const elecImmune = trainer.team.filter(
    (p) =>
      p.hazardTags?.includes('避雷针/蓄电') ||
      p.ability === '避雷针' ||
      p.ability === '蓄电' ||
      p.ability === '电气引擎'
  );
  const grassImmune = trainer.team.filter(
    (p) => p.hazardTags?.includes('食草') || p.ability === '食草'
  );
  const antiDropHolders = trainer.team.filter(
    (p) =>
      p.ability === '唱反调' || p.ability === '好胜' || p.ability === '不服输'
  );
  const shadowTagHolders = trainer.team.filter((p) => p.ability === '踩影');
  const priorityBlockers = trainer.team.filter(
    (p) => p.ability === '尾甲' || p.ability === '女王的威严'
  );
  const toxicDebrisHolders = trainer.team.filter((p) => p.ability === '毒满地');
  const myceliumHolders = trainer.team.filter((p) => p.ability === '菌丝之力');

  const hasTrickRoom = trickRoomSetters.length > 0;
  const hasTailwind = tailwindSpeedHolders.length > 0;
  const hasIntimidate = intimidators.length > 0;

  // 高危机制置顶优先展示，避免在双打长列表被基础属性提示挤掉
  if (hasTrickRoom) {
    pitfalls.push(
      `戏法空间预警：敌方「${trickRoomSetters.map((p) => p.nameZh).join('、')}」会开戏法空间，开启后高速单位最后出手，请第 1 回合集火秒杀或先手挑衅。`
    );
  }
  if (hasTailwind) {
    pitfalls.push(
      `顺风/控速预警：敌方「${tailwindSpeedHolders.map((p) => p.nameZh).join('、')}」具顺风或降速控场，建议优先集火或派先制招（子弹拳/神速/水流喷射）抢先手。`
    );
  }

  if (hasIntimidate) {
    pitfalls.push(
      `威吓预警：敌方含威吓手「${intimidators.map((p) => p.nameZh).join('、')}」，已优先加权特攻手与不服输/镜甲/必暴击打手（如碧草厄诡椪、闪光钢铠鸦、一击流武道熊师）。`
    );
  }

  if (staminaHolders.length > 0) {
    pitfalls.push(
      `持久力警告：敌方「${staminaHolders.map((p) => p.nameZh).join('、')}」为持久力特性，严禁三只一家鼠对其点鼠数儿（会瞬间帮对方叠满 +6 物防）。`
    );
  }
  if (contactPunishers.length > 0) {
    pitfalls.push(
      `接触反伤：敌方「${contactPunishers.map((p) => `${p.nameZh}(${p.item?.includes('凸凸头盔') ? '凸凸头盔' : p.ability})`).join('、')}」带接触惩罚，三只一家鼠切勿对其点鼠数儿。`
    );
  }
  if (antiDropHolders.length > 0) {
    pitfalls.push(
      `反降能力预警：敌方「${antiDropHolders.map((p) => `${p.nameZh}(${p.ability})`).join('、')}」被降能力会大幅反强化，切勿对其使用金属音/刺耳声/酸液炸弹/泼冷水/广域破坏。`
    );
  }
  if (shadowTagHolders.length > 0) {
    pitfalls.push(
      `踩影锁场：敌方「${shadowTagHolders.map((p) => p.nameZh).join('、')}」具踩影特性禁止非幽灵系换人，幽灵系（振翼发/赛富豪/苍炎刃鬼/弃世猴）不受影响。`
    );
  }
  if (priorityBlockers.length > 0) {
    pitfalls.push(
      `禁先制招：敌方「${priorityBlockers.map((p) => `${p.nameZh}(${p.ability})`).join('、')}」在场时，子弹拳等先制招式对其无效。`
    );
  }
  if (toxicDebrisHolders.length > 0) {
    pitfalls.push(
      `毒满地预警：敌方「${toxicDebrisHolders.map((p) => p.nameZh).join('、')}」受物理攻击会自动铺设毒菱，推荐用特攻招直接击杀。`
    );
  }
  if (myceliumHolders.length > 0) {
    pitfalls.push(
      `菌丝之力催眠：敌方「${myceliumHolders.map((p) => p.nameZh).join('、')}」后手蘑菇孢子可无视黄金之躯强行催眠，可用草系（厄诡椪）或电气场地免疫。`
    );
  }
  if (sashOrMultiscale.length > 0) {
    pitfalls.push(
      `锁血/多鳞提示：敌方「${sashOrMultiscale.map((p) => `${p.nameZh}(${p.item?.includes('气势披带') ? '气势披带' : p.ability})`).join('、')}」具气势披带/结实/多重鳞片，可用多段连击或岩斧撒钉破除。`
    );
  }
  if (levitateHolders.length > 0) {
    pitfalls.push(
      `免地面特性：敌方「${levitateHolders.map((p) => `${p.nameZh}(${p.ability})`).join('、')}」免疫地面系招式。`
    );
  }
  if (airBalloonHolders.length > 0) {
    pitfalls.push(
      `气球免地：敌方「${airBalloonHolders.map((p) => p.nameZh).join('、')}」携带气球，未受攻击破球前免疫地面系招式。`
    );
  }
  if (waterImmune.length > 0) {
    pitfalls.push(
      `免疫水系：敌方「${waterImmune.map((p) => p.nameZh).join('、')}」免疫水系招式并回血。`
    );
  }
  if (fireImmune.length > 0) {
    pitfalls.push(
      `引火免火：敌方「${fireImmune.map((p) => p.nameZh).join('、')}」免疫火系招式。`
    );
  }
  if (elecImmune.length > 0) {
    pitfalls.push(
      `免疫电系：敌方「${elecImmune.map((p) => `${p.nameZh}(${p.ability})`).join('、')}」免疫电系招式。`
    );
  }
  if (grassImmune.length > 0) {
    pitfalls.push(
      `食草免草：敌方「${grassImmune.map((p) => p.nameZh).join('、')}」免疫草系招式并加物攻。`
    );
  }

  const candidates = activeRoster.map((member) => {
    const traits = extractMemberTraits(member);
    let totalScore = 0;
    let lead0Score = 0;
    const hitTargets: string[] = [];
    const hitIndices: number[] = [];
    const perTargetScores: number[] = [];
    const antiDropWarnings: string[] = [];

    trainer.team.forEach((enemy, idx) => {
      const weight =
        format === 'doubles'
          ? idx < 2
            ? 1.25
            : enemy.isTeraAce
              ? 1.3
              : 1.0
          : idx === 0
            ? 1.3
            : enemy.isTeraAce
              ? 1.25
              : 1.0;
      const res = scoreVsNpcTarget(
        member,
        enemy,
        format,
        hasIntimidate,
        hasTrickRoom
      );
      if (idx === 0) {
        lead0Score = res.score;
      }
      perTargetScores[idx] = res.score;
      totalScore += res.score * weight;
      if (res.hitsSuperEffective || (traits.isMultiHitContact && res.score >= 25)) {
        hitTargets.push(enemy.isTeraAce ? `${enemy.nameZh}(王牌)` : enemy.nameZh);
        hitIndices.push(idx);
      }
      if (res.antiDropWarning && !antiDropWarnings.includes(res.antiDropWarning)) {
        antiDropWarnings.push(res.antiDropWarning);
      }
    });

    if (hasIntimidate) {
      if (
        traits.cleanAbility === '不服输' ||
        traits.cleanAbility === '好胜' ||
        traits.cleanAbility === '唱反调'
      ) {
        totalScore += 24;
      } else if (member.item.includes('清净坠饰')) {
        totalScore += 18;
      } else if (traits.cleanAbility === '镜甲' || traits.role === 'body_press_tank') {
        totalScore += 18;
      } else if (traits.hasAlwaysCrit) {
        totalScore += 15;
      } else if (traits.role === 'special_attacker') {
        totalScore += 16;
      } else if (traits.role === 'physical_attacker') {
        totalScore -= 14;
      }
    }

    // 结合当前等级、努力值与讲究围巾计算实战真实速度，并与敌方平均等级速度线对比
    const realSpe = computeRealBattleSpeed(member);
    const avgEnemyLv =
      trainer.team.reduce((acc, cur) => acc + cur.level, 0) /
      Math.max(1, trainer.team.length);
    const fastBenchmark = Math.floor(((2 * 102 + 25) * avgEnemyLv) / 100) + 5;
    const midBenchmark = Math.floor(((2 * 78 + 25) * avgEnemyLv) / 100) + 5;
    const slowBenchmark = Math.floor(((2 * 55 + 25) * avgEnemyLv) / 100) + 5;

    if (
      member.item.includes('生命宝珠') ||
      member.item.includes('讲究头带') ||
      member.item.includes('讲究眼镜') ||
      member.item.includes('水井面具') ||
      member.item.includes('火灶面具') ||
      member.item.includes('础石面具')
    ) {
      totalScore += 10;
    } else if (
      member.item.includes('达人带') ||
      member.item.includes('气势披带') ||
      member.item.includes('突击背心') ||
      member.item.includes('进化奇石') ||
      member.item.includes('机变骰子')
    ) {
      totalScore += 8;
    } else if (
      (member.item.includes('拳击手套') || member.item.includes('拳套')) &&
      hasPunchingMoveInSet(member)
    ) {
      totalScore += contactPunishers.length > 0 ? 18 : 9;
    }

    if (
      hasPunchingMoveProtectedByGlove(member) &&
      contactPunishers.length > 0
    ) {
      totalScore += 6;
    }

    const hasPriority = hasPriorityAttack(member) && priorityBlockers.length === 0;
    if (format === 'doubles') {
      if (!hasTrickRoom) {
        if (realSpe >= fastBenchmark) totalScore += 20;
        else if (hasPriority) totalScore += 18;
        else if (realSpe >= midBenchmark) totalScore += 10;
      } else if (realSpe <= slowBenchmark) {
        totalScore += 10;
      }

      if (member.hasSafeDoublesSpread) totalScore += 12;
      if (traits.hasElectricTerrain) totalScore += 18;
      if (traits.cleanAbility === '无形拳') totalScore += 12;
    } else {
      if (member.item.includes('贝壳之铃')) totalScore += 8;
      if (realSpe >= fastBenchmark) {
        totalScore += 12;
      } else if (hasPriority && !priorityBlockers.length) {
        totalScore += 10;
      }
    }

    // 1. 无任何克制压制目标的纯等倍/纯免伤队员大幅降权（避免如赫月月月熊打幽灵系莱姆无压制却挤掉幽灵/恶系打手）
    if (
      hitTargets.length === 0 &&
      traits.role !== 'dedicated_support' &&
      !traits.isMultiHitContact
    ) {
      totalScore -= 55;
    } else if (
      trainer.team.length >= 5 &&
      hitTargets.length === 1 &&
      traits.role !== 'dedicated_support'
    ) {
      // 大阵容对战中仅克制 1 只的专精位略降权，防止同质挂件扎堆挤占全能打手
      totalScore -= 14;
    } else if (
      hitTargets.length >= Math.max(2, Math.ceil(trainer.team.length * 0.75))
    ) {
      // 全队高覆盖克制加权（如火系通杀草系全队含草/毒霸王花）
      totalScore += 16;
    }

    // 2. 太乐巴戈斯（星晶）严格降为兜底解法：需消耗全队太晶且星晶爆发自降双攻，不抢占专精属性打手推荐位
    if (member.teraType === '星晶') {
      totalScore -= 55;
    }

    return {
      pokemon: member,
      totalScore,
      lead0Score,
      hitTargets,
      hitIndices,
      perTargetScores,
      antiDropWarnings,
    };
  });

  candidates.sort(
    (a, b) => b.totalScore - a.totalScore || a.pokemon.order - b.pokemon.order
  );

  // 厄诡椪唯一性保证：4种面具中仅保留对该NPC得分最高的1种面具进入候选队！
  let ogerponPicked = false;
  const uniqueCandidates = candidates.filter((c) => {
    if (!isOgerponVariantId(c.pokemon.id)) return true;
    if (!ogerponPicked) {
      ogerponPicked = true;
      return true;
    }
    return false;
  });

  // 全队覆盖补位选人（Set-Cover 互补编队）：
  // 避免 6 个位置被同属性打手扎堆占满而漏掉敌方 1~2 只关键宝可梦
  const selected6: (typeof candidates)[number][] = [];
  const coveredEnemyIndices = new Set<number>();
  const remainingPool = [...uniqueCandidates];

  while (selected6.length < 6 && remainingPool.length > 0) {
    let pickIdx = 0;
    if (selected6.length > 0) {
      let bestCombined = -Infinity;
      for (let i = 0; i < remainingPool.length; i++) {
        const cand = remainingPool[i];
        let coverageBonus = 0;
        if (
          coveredEnemyIndices.size < trainer.team.length &&
          cand.pokemon.teraType !== '星晶'
        ) {
          for (const enemyIdx of cand.hitIndices) {
            if (!coveredEnemyIndices.has(enemyIdx)) {
              const targetScore = cand.perTargetScores[enemyIdx] ?? 0;
              const isAce = Boolean(trainer.team[enemyIdx]?.isTeraAce);
              if (targetScore >= 5) {
                coverageBonus += isAce ? 62 : 54;
              } else if (targetScore > -10) {
                coverageBonus += isAce ? 32 : 26;
              }
            }
          }
        }
        // 全队已覆盖后，后续补位按克制广度适度加权，避免单目标挂件扎堆
        const breadthBonus =
          trainer.team.length >= 5 ? Math.min(3, cand.hitIndices.length) * 6 : 0;
        const combined = cand.totalScore + coverageBonus + breadthBonus;
        if (combined > bestCombined) {
          bestCombined = combined;
          pickIdx = i;
        }
      }
    }
    const [picked] = remainingPool.splice(pickIdx, 1);
    selected6.push(picked);
    for (const enemyIdx of picked.hitIndices) {
      coveredEnemyIndices.add(enemyIdx);
    }
  }

  // 若仍存在因「飘浮+纯电/太晶电」等机制导致全场无 2× 弱点的敌方宝可梦，主动给出硬灌对策提示
  const trulyZeroWeaknessEnemies = trainer.team.filter((enemy, idx) => {
    if (coveredEnemyIndices.has(idx)) return false;
    const effTypes: PokemonType[] =
      enemy.isTeraAce && enemy.teraType ? [enemy.teraType] : enemy.types;
    return (
      effTypes.length === 1 &&
      effTypes[0] === '电' &&
      (enemy.ability === '飘浮' || enemy.hazardTags?.includes('飘浮'))
    );
  });
  if (trulyZeroWeaknessEnemies.length > 0) {
    pitfalls.push(
      `无弱点对策：敌方「${trulyZeroWeaknessEnemies
        .map((e) => (e.isTeraAce ? `${e.nameZh}(太晶电+飘浮)` : `${e.nameZh}(电+飘浮)`))
        .join('、')}」因飘浮免疫地面系，全场不存在 2× 属性弱点，请用高威力 1× 本系主力（如振翼发、密勒顿、赛富豪、一击流武道熊师）直接硬灌。`
    );
  }

  // 单打专属首发排序：从 6 人名单中选出对位敌方第 1 只首发最稳的先锋排第 1 位，其余 5 只按全队综合得分排后排
  if (format === 'singles' && selected6.length >= 2 && trainer.team.length > 0) {
    let bestLeadIdx = 0;
    let bestLeadRank = -Infinity;
    selected6.forEach((cand, idx) => {
      const rankScore = cand.lead0Score * 2.0 + cand.totalScore * 0.25;
      if (rankScore > bestLeadRank) {
        bestLeadRank = rankScore;
        bestLeadIdx = idx;
      }
    });
    if (bestLeadIdx > 0) {
      const [chosenLead] = selected6.splice(bestLeadIdx, 1);
      selected6.unshift(chosenLead);
    }
  }

  if (format === 'doubles' && selected6.length >= 2) {
    // 1. 双打地震安全搭档兜底（绝不覆盖地震手自身，且仅当池中飞行/飘浮队友具备克制收益时才调入）
    for (let i = 0; i < selected6.length; i++) {
      const spreadTypes = getFriendlySpreadTypes(selected6[i].pokemon);
      if (spreadTypes.includes('地面')) {
        const immuneIn6Idx = selected6.findIndex(
          (c, idx) => idx !== i && isAllyImmuneToSpread(c.pokemon, '地面')
        );
        if (immuneIn6Idx === -1) {
          const immuneFromPool = uniqueCandidates.find(
            (c) =>
              !selected6.some((s) => s.pokemon.id === c.pokemon.id) &&
              isAllyImmuneToSpread(c.pokemon, '地面') &&
              c.hitIndices.length > 0 &&
              c.totalScore > -20
          );
          if (immuneFromPool) {
            // 严禁覆盖 i 自身！优先替换末尾其他槽位
            const replaceIdx =
              i <= 1
                ? i === 0
                  ? 1
                  : 0
                : selected6.length - 1 === i
                  ? selected6.length - 2
                  : selected6.length - 1;
            selected6[replaceIdx] = immuneFromPool;
          }
        }
      }
    }

    // 2. 双打前排对位双首发优选：综合敌方前排(team[0]+team[1])克制/生存与双打协同，避免靠后排王牌刷分却在前排毫无压制
    if (trainer.team.length >= 2) {
      const scoreFrontMatch = (cand: (typeof selected6)[number]) =>
        (cand.perTargetScores[0] ?? 0) + (cand.perTargetScores[1] ?? 0);

      let bestPair: [number, number] = [0, 1];
      let bestPairRank = -Infinity;

      for (let a = 0; a < selected6.length; a++) {
        for (let b = a + 1; b < selected6.length; b++) {
          const ca = selected6[a];
          const cb = selected6[b];
          const frontCovered0 = ca.hitIndices.includes(0) || cb.hitIndices.includes(0);
          const frontCovered1 = ca.hitIndices.includes(1) || cb.hitIndices.includes(1);
          const spreadA = getFriendlySpreadTypes(ca.pokemon);
          const spreadB = getFriendlySpreadTypes(cb.pokemon);

          let synergy = 0;
          if (spreadA.includes('地面')) {
            synergy += isAllyImmuneToSpread(cb.pokemon, '地面') ? 16 : -28;
          }
          if (spreadB.includes('地面')) {
            synergy += isAllyImmuneToSpread(ca.pokemon, '地面') ? 16 : -28;
          }
          if (
            (extractMemberTraits(ca.pokemon).hasElectricTerrain &&
              cb.pokemon.ability.includes('夸克充能')) ||
            (extractMemberTraits(cb.pokemon).hasElectricTerrain &&
              ca.pokemon.ability.includes('夸克充能'))
          ) {
            synergy += 16;
          }

          const rank =
            (scoreFrontMatch(ca) + scoreFrontMatch(cb)) * 1.45 +
            (ca.totalScore + cb.totalScore) * 0.45 +
            (frontCovered0 ? 28 : 0) +
            (frontCovered1 ? 28 : 0) +
            synergy;

          if (rank > bestPairRank) {
            bestPairRank = rank;
            bestPair = [a, b];
          }
        }
      }

      const [idxA, idxB] = bestPair;
      const pairItems = [selected6[idxA], selected6[idxB]].sort(
        (x, y) =>
          scoreFrontMatch(y) +
          y.totalScore * 0.3 -
          (scoreFrontMatch(x) + x.totalScore * 0.3)
      );
      const restItems = selected6.filter((_, i) => i !== idxA && i !== idxB);
      selected6.splice(0, selected6.length, ...pairItems, ...restItems);
    }

    const lead0 = selected6[0]?.pokemon;
    const lead1 = selected6[1]?.pokemon;

    for (let idx = 0; idx < selected6.length; idx++) {
      const p = selected6[idx].pokemon;
      const spreadTypes = getFriendlySpreadTypes(p);
      for (const st of spreadTypes) {
        const moveLabel =
          st === '地面'
            ? '地震'
            : st === '水'
              ? '冲浪'
              : st === '电'
                ? '放电/抛物面充电'
                : `${st}系群攻`;

        const immuneAllies = selected6
          .filter((c) => c.pokemon.id !== p.id && isAllyImmuneToSpread(c.pokemon, st))
          .map((c) => c.pokemon.nameZh);

        const partnerInLead = idx === 0 ? lead1 : idx === 1 ? lead0 : null;
        const partnerSafe = partnerInLead
          ? isAllyImmuneToSpread(partnerInLead, st)
          : false;

        if (st === '地面') {
          pitfalls.unshift(
            partnerSafe
              ? `双打地震协同：「${p.nameZh}」首发搭档「${partnerInLead?.nameZh}」免疫地面系，可安全释放地震；换上地面队友时请改点单体招。`
              : `双打误伤提醒：「${p.nameZh}」的「${moveLabel}」会误伤非飞行/飘浮队友，${
                  immuneAllies.length > 0
                    ? `请仅在与「${immuneAllies.join(' / ')}」同场时点地震，否则改点单体招。`
                    : '请改点单体招式。'
                }`
          );
        } else {
          pitfalls.push(
            partnerSafe
              ? `双打群攻协同：「${p.nameZh}」的「${moveLabel}」不会伤害免疫搭档「${partnerInLead?.nameZh}」。`
              : `双打误伤提醒：「${p.nameZh}」释放「${moveLabel}」会波及非免疫队友${
                  partnerInLead ? `（如「${partnerInLead.nameZh}」）` : ''
                }，${
                  immuneAllies.length > 0
                    ? `非「${immuneAllies.join(' / ')}」同场时请点单体主攻招。`
                    : '双打建议优先点单体招式。'
                }`
          );
        }
      }
    }
  }

  const buildMemberRec = (
    cand: (typeof candidates)[number],
    idx: number
  ): NpcSquadMemberRec => {
    const p = cand.pokemon;
    const traits = extractMemberTraits(p);
    const roleLabel: NpcSquadMemberRec['roleLabel'] =
      format === 'doubles'
        ? idx === 0
          ? '首发核心'
          : idx === 1
            ? '首发搭档'
            : '后排联防/收割'
        : idx === 0
          ? '首发核心'
          : idx === 1
            ? '第一轮转位'
            : '后排联防/收割';

    const spreadTypes = format === 'doubles' ? getFriendlySpreadTypes(p) : [];
    const warnings: string[] = [];

    if (format === 'doubles' && spreadTypes.length > 0) {
      const partner =
        idx === 0 ? selected6[1]?.pokemon : idx === 1 ? selected6[0]?.pokemon : undefined;
      for (const st of spreadTypes) {
        const mvName =
          st === '地面' ? '地震' : st === '水' ? '冲浪' : '放电/抛物面充电';
        if (partner && !isAllyImmuneToSpread(partner, st)) {
          warnings.push(`搭档${partner.nameZh}不免${st}，勿盲点${mvName}`);
        } else if (st === '地面') {
          const eqImmune = selected6
            .filter((c) => c.pokemon.id !== p.id && isAllyImmuneToSpread(c.pokemon, '地面'))
            .map((c) => c.pokemon.nameZh);
          warnings.push(
            eqImmune.length > 0
              ? `地震仅限与「${eqImmune.join('/')}」同场时使用`
              : '双打地震会误伤队友，请改点单体招'
          );
        }
      }
    }

    if (
      traits.isMultiHitContact &&
      (staminaHolders.length > 0 || contactPunishers.length > 0)
    ) {
      const badNames = [...staminaHolders, ...contactPunishers]
        .map((x) => x.nameZh)
        .join('、');
      warnings.push(`严禁对「${badNames}」点鼠数儿`);
    }

    if (
      hasTrickRoom &&
      computeRealBattleSpeed(p) >= 160 &&
      (format === 'doubles' ? idx <= 1 : idx === 0)
    ) {
      warnings.push(
        `首回合集火敌方空间手「${trickRoomSetters.map((s) => s.nameZh).join('/')}」`
      );
    }

    for (const adw of cand.antiDropWarnings) {
      warnings.push(adw);
    }

    const maxEnemyLv = Math.max(...trainer.team.map((e) => e.level));
    const myLv = p.level ?? 100;
    if (myLv < maxEnemyLv - 4) {
      warnings.push(
        `当前 Lv.${myLv} 低于敌方主力(Lv.${maxEnemyLv})，承伤偏高请注意先练级或谨慎联防`
      );
    } else if (maxEnemyLv >= 80 && isEvUnallocated(p.evs)) {
      warnings.push('努力值暂未分配，高难对战建议适当补充基础点数药剂');
    }

    let actionPlan = p.npcStrategy;
    if (cand.hitTargets.length > 0) {
      actionPlan = `压制目标：${cand.hitTargets.join('、')}。${p.npcStrategy}`;
    }

    return {
      pokemon: p,
      roleLabel,
      targetNames: cand.hitTargets,
      actionPlan,
      warning: warnings.length > 0 ? warnings.join('；') : undefined,
    };
  };

  const leadCount = format === 'doubles' ? 2 : 1;
  const leads = selected6.slice(0, leadCount).map((c, i) => buildMemberRec(c, i));
  const backline = selected6
    .slice(leadCount, 6)
    .map((c, i) => buildMemberRec(c, i + leadCount));

  const tacticalSummary =
    format === 'doubles'
      ? `双打建议「${leads.map((l) => l.pokemon.nameZh).join(' + ')}」首发${
          hasTrickRoom ? '（首回合优先处理空间手）' : '压制前排'
        }，后排 ${backline.length} 只负责联防与收割。`
      : `单打建议「${leads[0]?.pokemon.nameZh ?? ''}」首发对位敌方「${
          trainer.team[0]?.nameZh ?? '首发'
        }」抢节奏${
          backline[0]
            ? `，「${backline[0].pokemon.nameZh}」作为第一轮转位，其余 ${Math.max(0, backline.length - 1)} 只负责联防与收割。`
            : '。'
        }`;

  const enemyCounters: string[][] = trainer.team.map((_, idx) =>
    selected6
      .filter((c) => c.hitIndices.includes(idx))
      .map((c) => c.pokemon.nameZh)
  );

  // 按危险度对避坑提示分级排序：高危战场机制优先在前，基础属性/免伤提醒排后
  const pitfallPriority = (msg: string): number => {
    if (msg.startsWith('戏法空间') || msg.startsWith('顺风/控速')) return 1;
    if (msg.startsWith('反降能力') || msg.startsWith('踩影锁场')) return 2;
    if (msg.startsWith('双打地震') || msg.startsWith('双打误伤') || msg.startsWith('威吓预警')) return 3;
    if (msg.startsWith('持久力') || msg.startsWith('接触反伤') || msg.startsWith('毒满地') || msg.startsWith('菌丝之力')) return 4;
    if (msg.startsWith('禁先制招') || msg.startsWith('无弱点对策')) return 5;
    return 9;
  };
  pitfalls.sort((a, b) => pitfallPriority(a) - pitfallPriority(b));

  return {
    leads,
    backline,
    pitfalls,
    tacticalSummary,
    enemyCounters,
  };
}
