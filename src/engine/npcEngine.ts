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

/**
 * 提取某队员在双打中会误伤己方队友的 AOE 属性（完全数据驱动：读取字段 + 自动扫描招式名）
 */
export function getFriendlySpreadTypes(pokemon: RosterPokemon): PokemonType[] {
  const set = new Set<PokemonType>(pokemon.friendlySpreadTypes ?? []);
  for (const mv of pokemon.moves) {
    if (mv.includes('地震') || mv.includes('重踏')) set.add('地面');
    // 若仅带冲浪/浊流（未带根源波动/喷水替代时提示，或含冲浪即提示切勿乱点冲浪）
    if (mv.includes('冲浪')) set.add('水');
    if (mv.includes('放电') || mv.includes('抛物面充电')) set.add('电');
    if (mv.includes('污泥波')) set.add('毒');
  }
  return Array.from(set);
}

/**
 * 判断队友 ally 是否对友伤 AOE 属性 spreadType 完全免疫 (0x)
 */
export function isAllyImmuneToSpread(
  ally: RosterPokemon,
  spreadType: PokemonType
): boolean {
  const cleanAb = ally.ability.split(/[（(→]/)[0].trim();
  const mult = getTypeEffectiveness(spreadType, ally.types, {
    defenderAbilities: [cleanAb],
  });
  return mult === 0;
}

/**
 * 计算某国家队成员对单只 NPC 宝可梦的单体克制与站场评分
 */
function scoreVsNpcTarget(
  attacker: RosterPokemon,
  target: NpcPokemon,
  battleFormat: 'doubles' | 'singles',
  enemyHasIntimidate: boolean,
  enemyHasTrickRoom: boolean
): { score: number; hitsSuperEffective: boolean; resistTarget: boolean } {
  const traits = extractMemberTraits(attacker);
  const targetEffectiveTypes: PokemonType[] = target.teraType
    ? [target.teraType]
    : target.types;

  const targetDefAbilities: string[] = [target.ability];
  if (target.hazardTags?.includes('飘浮')) targetDefAbilities.push('飘浮');
  if (target.hazardTags?.includes('引火')) targetDefAbilities.push('引火');
  if (target.hazardTags?.includes('储水/引水')) targetDefAbilities.push('储水');
  if (target.hazardTags?.includes('避雷针/蓄电')) targetDefAbilities.push('蓄电');
  if (target.hazardTags?.includes('食草')) targetDefAbilities.push('食草');

  let bestOff = 0;
  const allCov = [...attacker.coverageTypes, ...(attacker.subCoverageTypes ?? [])];
  for (const cov of allCov) {
    const m = getTypeEffectiveness(cov, targetEffectiveTypes, {
      attackerAbility: traits.cleanAbility,
      defenderAbilities: targetDefAbilities,
      isDefenderTerastallized: Boolean(target.isTeraAce),
    });
    if (m > bestOff) bestOff = m;
  }

  let worstInc = 0;
  for (const tType of target.types) {
    const m = getTypeEffectiveness(tType, attacker.types, {
      defenderAbilities: [traits.cleanAbility],
    });
    if (m > worstInc) worstInc = m;
  }
  if (target.teraType) {
    const m = getTypeEffectiveness(target.teraType, attacker.types, {
      defenderAbilities: [traits.cleanAbility],
    });
    if (m > worstInc) worstInc = m;
  }

  let score = 0;
  if (bestOff >= 4) score += 36;
  else if (bestOff >= 2) score += 24;
  else if (bestOff === 1) score += 8;
  else score -= 15;

  if (worstInc === 0) score += 16;
  else if (worstInc <= 0.5) score += 10;
  else if (worstInc >= 4) score -= 28;
  else if (worstInc >= 2) score -= 14;

  if (target.isTeraAce) {
    score *= 1.35;
  }

  // 多段破盾手 vs 气势披带/多重鳞片 vs 接触惩罚/持久力
  if (traits.isMultiHitContact) {
    const punish =
      target.hazardTags?.includes('持久力') ||
      target.hazardTags?.includes('粗糙皮肤/铁刺') ||
      target.hazardTags?.includes('火焰之躯') ||
      target.hazardTags?.includes('静电') ||
      targetEffectiveTypes.includes('幽灵') ||
      targetEffectiveTypes.includes('钢') ||
      targetEffectiveTypes.includes('岩石');

    if (punish) {
      score -= 42;
    } else {
      if (
        target.hazardTags?.includes('气势披带') ||
        target.hazardTags?.includes('多重鳞片') ||
        target.hazardTags?.includes('结实')
      ) {
        score += 28;
      }
      if (battleFormat === 'doubles' && !enemyHasTrickRoom) {
        score += 14;
      }
    }
  } else if (
    traits.caps.has('multi_hit_breaker') &&
    (target.hazardTags?.includes('气势披带') || target.hazardTags?.includes('结实')) &&
    bestOff >= 1
  ) {
    score += 12;
  }

  // 若该敌方为戏法空间手，能对其造成 2x 克制或带挑衅的队员额外加分（方便首回合集火秒杀/封锁空间手！）
  const isTargetTrickRoomSetter =
    target.hazardTags?.includes('戏法空间') ||
    Boolean(target.note?.includes('戏法空间'));
  if (isTargetTrickRoomSetter) {
    if (bestOff >= 2) score += 22;
    if (attacker.moves.some((m) => m.includes('挑衅'))) score += 16;
  }

  // 针对威吓微调
  if (enemyHasIntimidate && target.hazardTags?.includes('威吓')) {
    if (traits.cleanAbility === '不服输' || traits.cleanAbility === '好胜') {
      score += 16;
    }
  }

  return {
    score,
    hitsSuperEffective: bestOff >= 2,
    resistTarget: worstInc <= 0.5,
  };
}

/**
 * V2 NPC 单打 / 蓝莓双打 一键生成「2 首发 + 4 后排」国家队方案
 * 新增：戏法空间预警、威吓反制动态加权、双打友伤 AOE（地震/冲浪/放电/抛物面充电）免疫搭档匹配与拦截
 */
export function recommendNpcSquad(
  roster: RosterPokemon[],
  trainer: NpcTrainer,
  overrideFormat?: 'doubles' | 'singles'
): NpcSquadRecommendation {
  const format = overrideFormat ?? trainer.battleFormat;
  const activeRoster = roster.filter((p) => p.enabled);
  const pitfalls: string[] = [];

  // 1. 扫描敌方阵容关键战术标签
  const trickRoomSetters = trainer.team.filter(
    (p) =>
      p.hazardTags?.includes('戏法空间') || Boolean(p.note?.includes('戏法空间'))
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
      p.hazardTags?.includes('静电')
  );
  const sashOrMultiscale = trainer.team.filter(
    (p) =>
      p.hazardTags?.includes('气势披带') ||
      p.hazardTags?.includes('多重鳞片') ||
      p.hazardTags?.includes('结实')
  );
  const levitateHolders = trainer.team.filter(
    (p) => p.hazardTags?.includes('飘浮') || p.ability === '飘浮'
  );
  const waterImmune = trainer.team.filter((p) =>
    p.hazardTags?.includes('储水/引水')
  );
  const fireImmune = trainer.team.filter((p) => p.hazardTags?.includes('引火'));
  const elecImmune = trainer.team.filter((p) =>
    p.hazardTags?.includes('避雷针/蓄电')
  );
  const grassImmune = trainer.team.filter((p) => p.hazardTags?.includes('食草'));

  const hasTrickRoom = trickRoomSetters.length > 0;
  const hasIntimidate = intimidators.length > 0;

  // V2: 戏法空间置顶高危预警
  if (hasTrickRoom) {
    pitfalls.push(
      `🌀 戏法空间高危预警：对方阵容含空间手【${trickRoomSetters.map((p) => p.nameZh).join('、')}】！一旦开出戏法空间，我方高速打手（一家鼠 / 密勒顿 / 振翼发）会变为最后出手挨打！请第 1 回合集火秒杀空间手或先手「挑衅」封锁！`
    );
  }

  // V2: 威吓预警与反制提示
  if (hasIntimidate) {
    pitfalls.push(
      `💢 威吓反制预警：对方含威吓手【${intimidators.map((p) => p.nameZh).join('、')}】！引擎已自动加权特攻手及「不服输 / 镜甲 / 必暴击」打手（如碧草厄诡椪、弃世猴、闪光钢铠鸦、一击流武道熊师）。`
    );
  }

  if (staminaHolders.length > 0) {
    pitfalls.push(
      `⛔ 严禁鼠数儿警告：敌方【${staminaHolders.map((p) => p.nameZh).join('、')}】为「持久力」特性，三只一家鼠点鼠数儿会瞬间把对方物防叠满 +6 并被扑击反杀！`
    );
  }
  if (contactPunishers.length > 0) {
    pitfalls.push(
      `⛔ 接触反伤警告：敌方【${contactPunishers.map((p) => `${p.nameZh}(${p.ability})`).join('、')}】具接触惩罚，三只一家鼠严禁对其点鼠数儿！`
    );
  }
  if (sashOrMultiscale.length > 0) {
    pitfalls.push(
      `🎯 破盾提示：敌方【${sashOrMultiscale.map((p) => `${p.nameZh}(${p.item || p.ability})`).join('、')}】具锁血/满血减半机制，可用多段连击或撒钉破除。`
    );
  }
  if (levitateHolders.length > 0) {
    pitfalls.push(
      `🎈 飘浮免地：敌方【${levitateHolders.map((p) => p.nameZh).join('、')}】具飘浮特性，地面招式 0× 无效！`
    );
  }
  if (waterImmune.length > 0) {
    pitfalls.push(
      `💧 储水免水：敌方【${waterImmune.map((p) => p.nameZh).join('、')}】免疫水系招式并回血。`
    );
  }
  if (fireImmune.length > 0) {
    pitfalls.push(
      `🔥 引火免火：敌方【${fireImmune.map((p) => p.nameZh).join('、')}】免疫火系招式。`
    );
  }
  if (elecImmune.length > 0) {
    pitfalls.push(
      `⚡ 免疫电系：敌方【${elecImmune.map((p) => p.nameZh).join('、')}】免疫电系招式。`
    );
  }
  if (grassImmune.length > 0) {
    pitfalls.push(
      `🌿 食草免草：敌方【${grassImmune.map((p) => p.nameZh).join('、')}】免疫草系招式并加物攻。`
    );
  }

  // 2. 数据驱动对已启用成员打分
  const candidates = activeRoster.map((member) => {
    const traits = extractMemberTraits(member);
    let totalScore = 0;
    const hitTargets: string[] = [];

    trainer.team.forEach((enemy, idx) => {
      const weight = idx < 2 ? 1.25 : enemy.isTeraAce ? 1.3 : 1.0;
      const res = scoreVsNpcTarget(
        member,
        enemy,
        format,
        hasIntimidate,
        hasTrickRoom
      );
      totalScore += res.score * weight;
      if (res.hitsSuperEffective || (traits.isMultiHitContact && res.score >= 25)) {
        hitTargets.push(enemy.isTeraAce ? `${enemy.nameZh}(王牌)` : enemy.nameZh);
      }
    });

    // V2: 威吓全局加减权（完全数据驱动）
    if (hasIntimidate) {
      if (
        traits.cleanAbility === '不服输' ||
        traits.cleanAbility === '好胜' ||
        traits.cleanAbility === '唱反调'
      ) {
        totalScore += 24;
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

    // 双打高速、安全 AOE 与戏法空间适应性
    if (format === 'doubles') {
      if (!hasTrickRoom) {
        if (member.effectiveSpeedScore >= 130) totalScore += 24;
        else if (member.effectiveSpeedScore >= 100) totalScore += 12;
      } else {
        // 对面有戏法空间时，中低速重炮也能在空间下反制，且能秒空间手的恶/鬼系加权
        if (member.effectiveSpeedScore <= 65) totalScore += 10;
      }

      if (member.hasSafeDoublesSpread) {
        totalScore += 26; // 淘金潮/根源波动/喷水等只打敌方不伤队友
      }
      if (traits.hasElectricTerrain) {
        totalScore += 20;
      }
      if (traits.cleanAbility === '无形拳') {
        totalScore += 12;
      }
    } else {
      if (member.item.includes('贝壳之铃')) totalScore += 8;
      if (member.effectiveSpeedScore >= 120 || member.hasSafeDoublesSpread) {
        totalScore += 12;
      }
    }

    return {
      pokemon: member,
      totalScore,
      hitTargets,
    };
  });

  candidates.sort(
    (a, b) => b.totalScore - a.totalScore || a.pokemon.order - b.pokemon.order
  );

  const selected6 = candidates.slice(0, 6);

  // 3. V2 双打友伤 AOE（地震 / 冲浪 / 放电 / 抛物面充电）自动免疫搭档匹配与拦截警告
  if (format === 'doubles' && selected6.length >= 2) {
    // 优先为地震核心（地面系友伤 AOE，且无替代高威力本系大招）寻找飞行/飘浮免疫搭档！
    for (let i = 0; i < selected6.length; i++) {
      const spreadTypes = getFriendlySpreadTypes(selected6[i].pokemon);
      if (spreadTypes.includes('地面')) {
        const immuneIn6Idx = selected6.findIndex(
          (c, idx) => idx !== i && isAllyImmuneToSpread(c.pokemon, '地面')
        );
        if (immuneIn6Idx === -1) {
          const immuneFromPool = candidates.find(
            (c) =>
              !selected6.some((s) => s.pokemon.id === c.pokemon.id) &&
              isAllyImmuneToSpread(c.pokemon, '地面')
          );
          if (immuneFromPool) {
            if (i <= 1) {
              selected6[i === 0 ? 1 : 0] = immuneFromPool;
            } else {
              selected6[5] = immuneFromPool;
            }
          }
        } else if (i === 0 && immuneIn6Idx > 1) {
          const temp = selected6[1];
          selected6[1] = selected6[immuneIn6Idx];
          selected6[immuneIn6Idx] = temp;
        }
      }
    }

    // 电场地+夸克充能双打联动优化
    if (
      extractMemberTraits(selected6[0].pokemon).hasElectricTerrain &&
      !getFriendlySpreadTypes(selected6[0].pokemon).includes('地面')
    ) {
      const quarkIdx = selected6.findIndex(
        (c, idx) => idx > 1 && c.pokemon.ability.includes('夸克充能')
      );
      if (quarkIdx > 1 && selected6[quarkIdx].totalScore >= selected6[1].totalScore - 18) {
        const temp = selected6[1];
        selected6[1] = selected6[quarkIdx];
        selected6[quarkIdx] = temp;
      }
    }

    // 检查全部 6 名入选成员的友伤 AOE 并校验另一名首发是否免疫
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

        // 查找队内对该属性免疫的搭档名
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
              ? `✅ 双打地震协同就绪：【${p.nameZh}】首发搭档【${partnerInLead?.nameZh}】免疫地面系，可放心释放「地震」！若换上地面队友请改点单体招。`
              : `⚠️ 双打 AOE 误伤拦截：【${p.nameZh}】携带「${moveLabel}」会无差别重创非免疫队友！${
                  immuneAllies.length > 0
                    ? `请务必与队内【${immuneAllies.join(' / ')}】同场时再点${moveLabel}，否则改点单体招！`
                    : '当前无飞行/飘浮队友免疫，严禁盲点地震，请改点单体招！'
                }`
          );
        } else {
          pitfalls.push(
            partnerSafe
              ? `✅ 双打 AOE 协同：【${p.nameZh}】的「${moveLabel}」不会伤害免疫搭档【${partnerInLead?.nameZh}】。`
              : `⚠️ 双打 AOE 误伤提醒：【${p.nameZh}】若释放「${moveLabel}」会波及非免疫队友${
                  partnerInLead ? `（如当前搭档【${partnerInLead.nameZh}】）` : ''
                }！${
                  immuneAllies.length > 0
                    ? `仅在与【${immuneAllies.join(' / ')}】同场时可点群攻，其余时间请用单体主攻招（如闪电猛冲/根源波动/喷水）。`
                    : '双打请优先点单体或仅敌方命中的招式！'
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
    const roleLabel =
      idx === 0 ? '首发核心' : idx === 1 ? '首发搭档' : '后排联防/收割';

    const spreadTypes = format === 'doubles' ? getFriendlySpreadTypes(p) : [];
    const warnings: string[] = [];

    if (format === 'doubles' && spreadTypes.length > 0) {
      const partner = idx === 0 ? selected6[1]?.pokemon : idx === 1 ? selected6[0]?.pokemon : undefined;
      for (const st of spreadTypes) {
        const mvName = st === '地面' ? '地震' : st === '水' ? '冲浪' : '放电/抛物面充电';
        if (partner && !isAllyImmuneToSpread(partner, st)) {
          warnings.push(`搭档[${partner.nameZh}]不免${st}，切勿盲点${mvName}误伤队友，请改点单体招`);
        } else if (st === '地面') {
          warnings.push(`双打地震仅限与飞行/飘浮队友(如闪光钢铠鸦)同场时使用`);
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
      warnings.push(`严禁对敌方【${badNames}】使用鼠数儿！`);
    }

    if (hasTrickRoom && p.effectiveSpeedScore >= 120 && idx <= 1) {
      warnings.push(
        `第1回合优先集火秒杀敌方空间手【${trickRoomSetters.map((s) => s.nameZh).join('/')}】防开空间`
      );
    }

    let actionPlan = p.npcStrategy;
    if (cand.hitTargets.length > 0) {
      actionPlan = `重点压制：${cand.hitTargets.slice(0, 4).join('、')}。${p.npcStrategy}`;
    }

    return {
      pokemon: p,
      roleLabel,
      targetNames: cand.hitTargets.slice(0, 4),
      actionPlan,
      warning: warnings.length > 0 ? warnings.join('；') : undefined,
    };
  };

  const leads = selected6.slice(0, 2).map((c, i) => buildMemberRec(c, i));
  const backline = selected6
    .slice(2, 6)
    .map((c, i) => buildMemberRec(c, i + 2));

  const tacticalSummary =
    format === 'doubles'
      ? `蓝莓双打推荐【${leads.map((l) => l.pokemon.nameZh).join(' ＋ ')}】首发${
          hasTrickRoom ? '（首回合务必集火阻止戏法空间！）' : '抢占先手压制'
        }，后排 4 只联防敌方太晶王牌。`
      : `单打推荐【${leads[0]?.pokemon.nameZh ?? ''}】首发压制，【${leads[1]?.pokemon.nameZh ?? ''}】联防中转，稳健推平 6 只。`;

  return {
    leads,
    backline,
    pitfalls,
    tacticalSummary,
  };
}
