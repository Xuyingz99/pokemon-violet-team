import {
  PokemonType,
  RaidQueryInput,
  RaidRecommendationItem,
  RaidRecommendationResult,
  RaidTier,
  RosterPokemon,
} from '../types/pokemon';
import { getTypeEffectiveness } from './typeChart';

const NULLIFY_SENSITIVE_ABILITIES = new Set([
  '黄金之躯',
  '引火',
  '大力士',
  '热交换',
  '硬壳盔甲',
  '唱反调',
  '焦香之躯',
  '储水',
  '引水',
  '避雷针',
  '蓄电',
  '食草',
  '食土',
  '飘浮',
  '清净之盐',
]);

// Boss 属性吸收/免疫映射表（用于识别 100% 必免 vs 1/2~1/3 概率假克制陷阱）
const ABILITY_IMMUNE_TYPE_MAP: Record<string, PokemonType> = {
  飘浮: '地面',
  食土: '地面',
  储水: '水',
  引水: '水',
  干燥皮肤: '水',
  引火: '火',
  焦香之躯: '火',
  蓄电: '电',
  避雷针: '电',
  电气引擎: '电',
  食草: '草',
};

const ANTI_DROP_ABILITIES = ['不服输', '好胜', '镜甲'];
const CONTACT_PUNISH_ABILITIES = [
  '粗糙皮肤',
  '铁刺',
  '火焰之躯',
  '静电',
  '毒刺',
  '孢子',
  '持久力',
];

/**
 * 纯数据驱动特征提取器：不写死任何宝可梦 ID，未来新增任意输出/盾牌/辅助手自动适配
 */
export function extractMemberTraits(pokemon: RosterPokemon) {
  const role =
    pokemon.role ??
    (pokemon.usesBodyPress
      ? 'body_press_tank'
      : pokemon.damageClass === 'special'
        ? 'special_attacker'
        : 'physical_attacker');
  const caps = new Set(pokemon.capabilityTags ?? []);
  const movesStr = pokemon.moves.join(' ');
  const cleanAbility = pokemon.ability.split(/[（(→]/)[0].trim();

  const hasBellyDrum = movesStr.includes('腹鼓');
  const hasPhysSetup =
    hasBellyDrum ||
    movesStr.includes('剑舞') ||
    movesStr.includes('健美') ||
    movesStr.includes('龙之舞') ||
    movesStr.includes('大扫除');
  const hasSpecSetup =
    movesStr.includes('诡计') ||
    movesStr.includes('冥想') ||
    movesStr.includes('蝶舞') ||
    movesStr.includes('萤火');
  const hasDefSetup =
    movesStr.includes('铁壁') ||
    movesStr.includes('溶化') ||
    movesStr.includes('棉花防守');
  const hasContraryBoost =
    caps.has('contrary_boost') || cleanAbility === '唱反调';

  const usesSelfBuff =
    hasPhysSetup ||
    hasSpecSetup ||
    hasContraryBoost ||
    (role === 'body_press_tank' && hasDefSetup);

  const hasPierceDefDrop =
    caps.has('pierce_def_down') ||
    Boolean(
      pokemon.piercingMoves?.some((m) => m.includes('酸液炸弹') || m.includes('流光冲激'))
    ) ||
    movesStr.includes('酸液炸弹') ||
    movesStr.includes('流光冲激');

  const hasPierceAtkDrop =
    caps.has('pierce_atk_down') ||
    Boolean(
      pokemon.piercingMoves?.some(
        (m) =>
          m.includes('泼冷水') ||
          m.includes('广域破坏') ||
          m.includes('大声咆哮') ||
          m.includes('虫之抵抗')
      )
    ) ||
    movesStr.includes('泼冷水') ||
    movesStr.includes('广域破坏') ||
    movesStr.includes('大声咆哮') ||
    movesStr.includes('虫之抵抗');

  const hasStatusDefDrop =
    movesStr.includes('金属音') ||
    movesStr.includes('刺耳声') ||
    movesStr.includes('假哭');

  const hasPureStatusMoveOnBoss =
    hasStatusDefDrop ||
    movesStr.includes('挑衅') ||
    movesStr.includes('胃液') ||
    movesStr.includes('鬼火') ||
    movesStr.includes('电磁波') ||
    Boolean(pokemon.shieldBlockedMoves && pokemon.shieldBlockedMoves.length > 0);

  const hasAnyBossStatDrop =
    hasPierceDefDrop || hasPierceAtkDrop || hasStatusDefDrop;

  const isBurnImmune =
    caps.has('burn_immune') ||
    caps.has('status_immune') ||
    pokemon.types.includes('火') ||
    cleanAbility === '热交换' ||
    cleanAbility === '水幕' ||
    cleanAbility === '黄金之躯' ||
    cleanAbility === '清净之盐';

  const isStatusImmune =
    caps.has('status_immune') ||
    cleanAbility === '黄金之躯' ||
    cleanAbility === '清净之盐' ||
    cleanAbility === '绝对睡眠';

  const isPowderImmune =
    pokemon.types.includes('草') ||
    cleanAbility === '防尘' ||
    pokemon.item.includes('防尘护目镜');

  const hasElectricTerrain =
    cleanAbility === '强子引擎' ||
    cleanAbility === '电气制造者' ||
    movesStr.includes('电气场地');

  const hasMistyTerrain =
    cleanAbility === '薄雾制造者' || movesStr.includes('薄雾场地');

  const hasSleepCounter =
    isStatusImmune ||
    hasElectricTerrain ||
    hasMistyTerrain ||
    caps.has('sleep_terrain') ||
    cleanAbility === '不眠' ||
    cleanAbility === '干劲';

  const isMultiHitContact =
    Boolean(pokemon.isPopulationBombUser) ||
    movesStr.includes('鼠数儿') ||
    movesStr.includes('水流连打');

  const hasAlwaysCrit =
    movesStr.includes('暗冥强击') ||
    movesStr.includes('千变万花') ||
    movesStr.includes('冰息');

  const hasPsyshock =
    movesStr.includes('精神冲击') ||
    movesStr.includes('精神击破') ||
    movesStr.includes('神秘之剑');

  const hasHydroSteam = movesStr.includes('水蒸气');
  const clearsWeatherTerrainOnTera = pokemon.ability.includes('归零化境');
  const isPrankster = cleanAbility === '恶作剧之心';

  return {
    role,
    caps,
    cleanAbility,
    hasBellyDrum,
    hasPhysSetup,
    hasSpecSetup,
    hasDefSetup,
    hasContraryBoost,
    usesSelfBuff,
    hasPierceDefDrop,
    hasPierceAtkDrop,
    hasStatusDefDrop,
    hasPureStatusMoveOnBoss,
    hasAnyBossStatDrop,
    isBurnImmune,
    isStatusImmune,
    isPowderImmune,
    hasElectricTerrain,
    hasMistyTerrain,
    hasSleepCounter,
    isMultiHitContact,
    hasAlwaysCrit,
    hasPsyshock,
    hasHydroSteam,
    clearsWeatherTerrainOnTera,
    isPrankster,
  };
}

/**
 * V2 太晶团体战智能选人决策引擎
 * - 攻防分离计算 + 开太晶前后弱点洗除分析
 * - 绿榜 / 黄榜(死局兜底) / 橙榜(极端强打) 3 级自动降级，永不返回空推荐
 * - Boss 隐藏/反制特性假克制陷阱拦截
 */
export function evaluateRaidMatchup(
  roster: RosterPokemon[],
  input: RaidQueryInput
): RaidRecommendationResult {
  const { teraType, bossEntry, manualBaseTypes, starLevel, playMode, manualHazards } =
    input;

  const activeRoster = roster.filter((p) => p.enabled);
  const bossBaseTypes: PokemonType[] = bossEntry
    ? bossEntry.types
    : manualBaseTypes;
  const bossAttackTypes: PokemonType[] = Array.from(
    new Set<PokemonType>([teraType, ...bossBaseTypes])
  );
  const bossAbilities: string[] = bossEntry ? bossEntry.abilities : [];
  const bossAutoHazards = new Set(bossEntry?.raidHazardTags ?? []);
  const globalTrapBanners: string[] = [];

  // 1. 解析 Boss 特性陷阱（区分「唯一必带免疫」与「多特性概率免疫/反制陷阱」）
  const guaranteedImmuneTypes = new Set<PokemonType>();
  const possibleImmuneAbilityByType = new Map<PokemonType, string[]>();

  if (bossAbilities.length > 0) {
    // 统计每种属性被多少个可能特性免疫
    for (const ab of bossAbilities) {
      const immType = ABILITY_IMMUNE_TYPE_MAP[ab];
      if (immType) {
        const list = possibleImmuneAbilityByType.get(immType) ?? [];
        if (!list.includes(ab)) list.push(ab);
        possibleImmuneAbilityByType.set(immType, list);
      }
    }
    // 如果 Boss 全部可能特性都免疫同一属性（如洛托姆唯一特性飘浮），则为 100% 必免
    for (const [immType, abList] of possibleImmuneAbilityByType.entries()) {
      const allAbilitiesImmuneThisType = bossAbilities.every(
        (ab) => ABILITY_IMMUNE_TYPE_MAP[ab] === immType
      );
      if (allAbilitiesImmuneThisType) {
        guaranteedImmuneTypes.add(immType);
        globalTrapBanners.push(
          `🚨 特性免疫锁死：${bossEntry?.nameZh} 必带【${abList.join('/')}】特性，即使变为太晶[${teraType}]，【${immType}】属性招式依然 0× 完全无效！`
        );
      } else {
        // 如果该属性恰好克制 Boss 太晶属性，则是极易踩坑的“假克制陷阱”！
        if (getTypeEffectiveness(immType, [teraType]) >= 2) {
          globalTrapBanners.push(
            `🚨 假克制特性陷阱：${bossEntry?.nameZh} 可能携带【${abList.join('/')}】特性！使用【${immType}】招式可能 0× 无效并反强化/回血 Boss！`
          );
        }
      }
    }
  }

  const bossAntiDropMatches = bossAbilities.filter((ab) =>
    ANTI_DROP_ABILITIES.includes(ab)
  );
  const bossHasContrary = bossAbilities.includes('唱反调');
  const bossHasUnaware = bossAbilities.includes('纯朴');
  const bossHasMagicBounce = bossAbilities.includes('魔法镜');
  const bossContactPunishMatches = bossAbilities.filter((ab) =>
    CONTACT_PUNISH_ABILITIES.includes(ab)
  );
  const bossHalfDmgMatches = bossAbilities.filter(
    (ab) => ab === '厚脂肪' || ab === '耐热' || ab === '清净之盐'
  );
  const bossHasGoodAsGold = bossAbilities.includes('黄金之躯');
  const bossHasBulletproof = bossAbilities.includes('防弹');

  if (bossAntiDropMatches.length > 0) {
    globalTrapBanners.push(
      `🚨 反降能力高危 Boss：${bossEntry?.nameZh} 可能为【${bossAntiDropMatches.join('/')}】！全员严禁放酸液炸弹/金属音/刺耳声/假哭/泼冷水/广域破坏，否则帮 Boss 叠满 +6 灭团！`
    );
  }
  if (bossHasContrary) {
    globalTrapBanners.push(
      `🚨 唱反调高危 Boss：${bossEntry?.nameZh} 可能为【唱反调】！严禁对其使用任何降防/降攻招（会反变加防加攻），且 Boss 放自降招会越打越强！`
    );
  }
  if (bossHasUnaware) {
    globalTrapBanners.push(
      `🚨 纯朴特性 Boss：${bossEntry?.nameZh} 可能为【纯朴】，我方腹鼓/剑舞/诡计/冥想强化全部无效！必须改用降 Boss 防御（酸液炸弹/金属音/假哭/刺耳声）打手！`
    );
  }
  if (bossHasMagicBounce) {
    globalTrapBanners.push(
      `🪞 魔法镜 Boss：${bossEntry?.nameZh} 可能为【魔法镜】，反弹挑衅/金属音/刺耳声/假哭！仅可用「酸液炸弹」等攻击附带降防或纯自我强化。`
    );
  }

  // 2. Boss 六维物特防与物特攻倾向分析
  let bossDefBias: 'prefer_special' | 'prefer_physical' | 'balanced' = 'balanced';
  let bossOffenseWeakSide: 'physical_weaker' | 'special_weaker' | 'equal' = 'equal';
  let bossDefenseHint = `Boss 进攻本系：${bossAttackTypes.join(' / ')}（未选具体怪，按属性计算）`;

  if (bossEntry) {
    const { def, spd, atk, spa } = bossEntry.baseStats;
    if (def > spd + 15) {
      bossDefBias = 'prefer_special';
      bossDefenseHint = `${bossEntry.nameZh} 物防(${def}) > 特防(${spd}) → 优先加权【特攻输出】`;
    } else if (spd > def + 15) {
      bossDefBias = 'prefer_physical';
      bossDefenseHint = `${bossEntry.nameZh} 特防(${spd}) > 物防(${def}) → 优先加权【物攻/扑击】`;
    } else {
      bossDefenseHint = `${bossEntry.nameZh} 双防均衡(物防${def}/特防${spd} · 物攻${atk}/特攻${spa})`;
    }

    if (atk >= spa + 20) bossOffenseWeakSide = 'special_weaker';
    else if (spa >= atk + 20) bossOffenseWeakSide = 'physical_weaker';
  }

  // 3. 干扰与特殊招式开关汇总
  const isFoulPlayChecked = manualHazards.includes('foul_play');
  const hasFoulPlayHint = !isFoulPlayChecked && bossAutoHazards.has('欺诈常见');
  const hasSleep =
    manualHazards.includes('sleep') || bossAutoHazards.has('催眠常见');
  const hasClearSmog =
    manualHazards.includes('clear_smog') || bossAutoHazards.has('黑雾/清烟常见');
  const hasWeatherConflict = manualHazards.includes('weather_conflict');
  const hasWillOWisp =
    manualHazards.includes('will_o_wisp') || bossAutoHazards.has('鬼火常见');
  const hasBreakingSwipe =
    manualHazards.includes('breaking_swipe') || bossAutoHazards.has('广域破坏/威吓');
  const hasHighAtk =
    manualHazards.includes('high_atk') ||
    (bossEntry
      ? bossEntry.baseStats.atk >= 115 &&
        bossEntry.baseStats.atk >= bossEntry.baseStats.spa + 15
      : false);
  const hasHighSpa =
    manualHazards.includes('high_spa') ||
    (bossEntry
      ? bossEntry.baseStats.spa >= 115 &&
        bossEntry.baseStats.spa >= bossEntry.baseStats.atk + 15
      : false);
  const hasContactPunish =
    manualHazards.includes('contact_punish') ||
    bossContactPunishMatches.length > 0;

  if (isFoulPlayChecked) {
    globalTrapBanners.push(
      `🃏 欺诈高危拦截已启用：Boss「欺诈」按我方物攻计算伤害，已自动屏蔽腹鼓/剑舞物攻手，强制推荐特攻手与物防扑击手！`
    );
  }
  if (hasWeatherConflict) {
    globalTrapBanners.push(
      `🌦️ 天气/场地冲突提醒：注意晴天水招减半（波荡水水蒸气除外）、雨天火招减半；太乐巴戈斯开星晶触发「归零化境」会一并清空队友密勒顿的电气场地与戟脊龙的下雪！`
    );
  }

  // 仅将 100% 必带免疫特性传给底层 0x 硬拦截计算
  const guaranteedBossAbilityNames: string[] = [];
  for (const immType of guaranteedImmuneTypes) {
    const abs = possibleImmuneAbilityByType.get(immType);
    if (abs && abs[0]) guaranteedBossAbilityNames.push(abs[0]);
  }

  // 内部候选分类池
  const greenPool: RaidRecommendationItem[] = [];
  const yellowPool: RaidRecommendationItem[] = [];
  const orangeCandidates: RaidRecommendationItem[] = [];
  const redPool: RaidRecommendationItem[] = [];

  for (const pokemon of activeRoster) {
    const traits = extractMemberTraits(pokemon);
    const reasons: string[] = [];
    const redReasons: string[] = [];
    const trapAlerts: string[] = [];
    const cautionNotes: string[] = [];

    const myDefAbilities = [traits.cleanAbility];

    // ==================== A. 防御端计算：开太晶前 vs 开太晶后 ====================
    const preTeraWeakTypes: PokemonType[] = [];
    let maxIncoming = 0;

    for (const bType of bossAttackTypes) {
      const m = getTypeEffectiveness(bType, pokemon.types, {
        defenderAbilities: myDefAbilities,
      });
      if (m > maxIncoming) maxIncoming = m;
      if (m >= 2) {
        preTeraWeakTypes.push(bType);
      }
    }

    // 计算我方太晶化后的防御属性（星晶保持原防御属性不变；18属性变为单一太晶属性）
    const myPostTeraDefTypes: PokemonType[] =
      pokemon.teraType === '星晶'
        ? pokemon.types
        : [pokemon.teraType as PokemonType];

    const postTeraWeakTypes: PokemonType[] = [];
    let postTeraMaxIncoming = 0;
    for (const bType of bossAttackTypes) {
      const pm = getTypeEffectiveness(bType, myPostTeraDefTypes, {
        defenderAbilities: myDefAbilities,
      });
      if (pm > postTeraMaxIncoming) postTeraMaxIncoming = pm;
      if (pm >= 2) {
        postTeraWeakTypes.push(bType);
      }
    }

    // 开太晶后成功洗掉的原属性弱点（如铁头壳开超能太晶洗掉火/地，戟脊龙开冰太晶洗掉龙/妖）
    const washedWeaknesses = preTeraWeakTypes.filter(
      (wt) => !postTeraWeakTypes.includes(wt)
    );
    // 开太晶后新暴露出的弱点
    const newlyExposedPostTera = postTeraWeakTypes.filter(
      (wt) => !preTeraWeakTypes.includes(wt)
    );

    // ==================== B. 进攻端计算（仅针对 Boss 单一太晶属性 + 特性免疫） ====================
    const primaryTeraAtkMult = getTypeEffectiveness(
      pokemon.teraType,
      [teraType],
      {
        attackerAbility: traits.cleanAbility,
        defenderAbilities: guaranteedBossAbilityNames,
        isDefenderTerastallized: true,
      }
    );

    const allAttackTypes = [
      ...pokemon.coverageTypes,
      ...(pokemon.subCoverageTypes ?? []),
    ];

    let bestNonStellarMult = 0;
    let bestNonStellarType: PokemonType | null = null;
    for (const atkT of allAttackTypes) {
      if (atkT === '星晶') continue;
      const m = getTypeEffectiveness(atkT, [teraType], {
        attackerAbility: traits.cleanAbility,
        defenderAbilities: guaranteedBossAbilityNames,
        isDefenderTerastallized: true,
      });
      if (m > bestNonStellarMult) {
        bestNonStellarMult = m;
        bestNonStellarType = atkT as PokemonType;
      }
    }

    let bestOffensiveMult = primaryTeraAtkMult;
    let shieldMultiplier = 0.75;
    let usingOffTeraMove = false;

    if (bestNonStellarMult > primaryTeraAtkMult && primaryTeraAtkMult < 2) {
      bestOffensiveMult = bestNonStellarMult;
      shieldMultiplier = 0.35;
      usingOffTeraMove = true;
    }

    // ==================== C. 硬性拦截与特性陷阱判定 ====================
    // 1) 多段接触招禁区（一家鼠等）
    if (traits.isMultiHitContact) {
      if (starLevel === '6star') {
        redReasons.push('6★高难坑严禁上场(身板脆/动画慢)');
      }
      if (teraType === '幽灵') {
        redReasons.push('幽灵太晶免疫鼠数儿(0×)');
      } else if (teraType === '钢' || teraType === '岩石') {
        redReasons.push(`${teraType}太晶抵抗多段普招(0.5×刮痧)`);
      }
      if (hasContactPunish) {
        redReasons.push(
          `Boss具接触惩罚[${bossContactPunishMatches.join('/') || '反伤/持久力'}]，多段连击自爆严禁`
        );
      }
    }

    // 2) 欺诈勾选硬屏蔽：腹鼓/剑舞物攻输出手一票否决
    if (
      isFoulPlayChecked &&
      (traits.role === 'physical_attacker' ||
        traits.hasBellyDrum ||
        traits.hasPhysSetup ||
        pokemon.evs.includes('物攻'))
    ) {
      redReasons.push('Boss会欺诈(按我方物攻算伤)，物攻手自爆严禁');
      trapAlerts.push(
        '🃏 欺诈致命拦截：腹鼓/剑舞物攻手吃「欺诈」会按我方强化后物攻结算秒杀自己！'
      );
    } else if (hasFoulPlayHint && traits.hasBellyDrum) {
      cautionNotes.push(
        '🃏 该Boss图鉴常见「欺诈」，若实测带欺诈请勿腹鼓，改换特攻或闪光钢铠鸦！'
      );
    }

    // 3) Boss 必带属性免疫特性硬拦截（如太晶电洛托姆必带飘浮 -> 禁止地面太晶主攻手）
    if (
      pokemon.teraType !== '星晶' &&
      guaranteedImmuneTypes.has(pokemon.teraType as PokemonType) &&
      traits.role !== 'dedicated_support'
    ) {
      const immAbs =
        possibleImmuneAbilityByType.get(pokemon.teraType as PokemonType) ?? [];
      redReasons.push(
        `Boss必带[${immAbs.join('/')}]特性，0×免疫${pokemon.teraType}主攻招`
      );
      trapAlerts.push(
        `🚨 假克制致命陷阱：Boss 必带【${immAbs.join('/')}】特性，${pokemon.teraType}系招式 0× 完全无效！`
      );
    } else if (
      bestOffensiveMult === 0 &&
      primaryTeraAtkMult === 0 &&
      traits.role !== 'dedicated_support'
    ) {
      redReasons.push(`主力输出对[${teraType}]完全无效(0×)`);
    }

    // 4) Boss 多特性“可能免疫”假克制陷阱（降权 + 红色警告）
    let hasPossibleImmunityTrap = false;
    const mainCheckType =
      pokemon.teraType !== '星晶'
        ? (pokemon.teraType as PokemonType)
        : bestNonStellarType;
    if (
      mainCheckType &&
      !guaranteedImmuneTypes.has(mainCheckType) &&
      possibleImmuneAbilityByType.has(mainCheckType) &&
      traits.role !== 'dedicated_support'
    ) {
      hasPossibleImmunityTrap = true;
      const immAbs = possibleImmuneAbilityByType.get(mainCheckType) ?? [];
      trapAlerts.push(
        `🚨 假克制特性警告：${bossEntry?.nameZh} 可能携带【${immAbs.join('/')}】特性！若触发则【${mainCheckType}】招式 0× 无效并反强化/回血 Boss！`
      );
    }

    // 5) 厚脂肪 / 耐热 / 清净之盐 减半警告
    let halfDamagePenalty = 0;
    if (bossHalfDmgMatches.length > 0 && mainCheckType) {
      if (
        (mainCheckType === '火' || mainCheckType === '冰') &&
        bossAbilities.includes('厚脂肪')
      ) {
        halfDamagePenalty = 18;
        trapAlerts.push(
          `⚠️ 减伤特性提示：${bossEntry?.nameZh} 可能携带【厚脂肪】，火/冰系伤害减半！`
        );
      } else if (mainCheckType === '火' && bossAbilities.includes('耐热')) {
        halfDamagePenalty = 16;
        trapAlerts.push(
          `⚠️ 减伤特性提示：${bossEntry?.nameZh} 可能携带【耐热】，火系伤害减半！`
        );
      } else if (mainCheckType === '幽灵' && bossAbilities.includes('清净之盐')) {
        halfDamagePenalty = 18;
        trapAlerts.push(
          `⚠️ 减伤特性提示：${bossEntry?.nameZh} 可能携带【清净之盐】，幽灵系伤害减半！`
        );
      }
    }

    // 6) 恶作剧之心对太晶恶（或恶系）失效
    let pranksterBlocked = false;
    if (traits.isPrankster && (teraType === '恶' || bossBaseTypes.includes('恶'))) {
      pranksterBlocked = true;
      if (teraType === '恶' && traits.role === 'dedicated_support') {
        redReasons.push('恶作剧之心变化招对太晶恶Boss完全无效(0×)');
      }
      trapAlerts.push(
        `⛔ 恶作剧之心失效：我方【恶作剧之心】先手对敌变化招对恶属性/太晶恶 Boss 完全无效！`
      );
    }

    // ==================== D. 综合评分计算 ====================
    let score = 50 - halfDamagePenalty;

    if (hasPossibleImmunityTrap) {
      score -= 42;
    }
    if (pranksterBlocked) {
      score -= 35;
    }

    // 进攻端得分
    if (traits.role === 'dedicated_support') {
      score += playMode === 'online' ? 36 : 12;
      reasons.push(
        playMode === 'online' ? '联机专职辅助保队友稳过' : '纯辅助位(单刷输出偏慢)'
      );
    } else if (primaryTeraAtkMult >= 2) {
      if (pokemon.teraType === '星晶') {
        // 星晶恒定 2x：在单刷死局下高居所有黄榜兜底之首（高于一切 1x 站撸手）
        score += 64;
        reasons.push('星晶恒2×克制 · 0.75×破盾');
      } else {
        const isNativeStab = pokemon.types.includes(pokemon.teraType as PokemonType);
        score += isNativeStab ? 58 : 52;
        reasons.push(
          `2×克制[${teraType}] · ${isNativeStab ? '双本2×太晶' : '太晶本系'}0.75×破盾`
        );
      }
    } else if (usingOffTeraMove && bestOffensiveMult >= 2) {
      score += 18;
      reasons.push(`副招[${bestNonStellarType}]2×克制(破盾×0.35)`);
      if (primaryTeraAtkMult === 0) {
        cautionNotes.push(
          `⚠️ 本命太晶[${pokemon.teraType}]对[${teraType}]0×无效！严禁点${pokemon.teraType}招，仅可点[${bestNonStellarType}]招`
        );
      }
    } else if (primaryTeraAtkMult === 1) {
      const isNativeStab = pokemon.types.includes(pokemon.teraType as PokemonType);
      score += isNativeStab ? 20 : 14;
      reasons.push(`1×等倍本系站撸 · 0.75×破盾`);
    } else if (primaryTeraAtkMult === 0.5) {
      score -= 32;
      cautionNotes.push(`主太晶[${pokemon.teraType}]被[${teraType}]0.5×抵抗`);
    }

    // 防御抗性加分（基于 Boss 全部最多 3 个本系）
    let immuneCount = 0;
    let resistCount = 0;
    for (const bt of bossAttackTypes) {
      const m = getTypeEffectiveness(bt, pokemon.types, {
        defenderAbilities: myDefAbilities,
      });
      if (m === 0) {
        immuneCount++;
        score += 14;
        reasons.push(`0×免疫[${bt}]`);
      } else if (m <= 0.25) {
        resistCount++;
        score += 12;
        reasons.push(`0.25×四倍抗[${bt}]`);
      } else if (m <= 0.5) {
        resistCount++;
        score += 7;
        reasons.push(`0.5×抗[${bt}]`);
      }
    }
    if (immuneCount === 0 && resistCount === 0 && maxIncoming <= 1) {
      reasons.push('对Boss全本系1×无弱点');
    }

    if (newlyExposedPostTera.length > 0 && preTeraWeakTypes.length === 0) {
      score -= 10;
      cautionNotes.push(
        `⚠️ 开[${pokemon.teraType}]太晶后会失去原抗性并变为弱[${newlyExposedPostTera.join('/')}]，建议攒好斩杀线再开太晶`
      );
    }

    // ==================== E. Boss 特性反制矩阵（不服输/好胜/镜甲/唱反调/纯朴/魔法镜/黄金之躯/防弹） ====================
    const bossPunishesDrops =
      bossAntiDropMatches.length > 0 || bossHasContrary;

    if (bossPunishesDrops) {
      const label = bossHasContrary
        ? '唱反调'
        : bossAntiDropMatches.join('/');
      if (traits.hasAnyBossStatDrop) {
        score -= 28;
        trapAlerts.push(
          `🚨 严禁降能力招：Boss 具【${label}】，严禁点酸液炸弹/金属音/刺耳声/假哭/泼冷水/广域破坏（会反帮 Boss 狂叠能力）！`
        );
      }
      if (traits.usesSelfBuff && !traits.hasPierceDefDrop) {
        score += 16;
        reasons.push(`纯自我强化避开[${label}]陷阱`);
      }
    }

    if (bossHasUnaware) {
      if (traits.usesSelfBuff && !traits.hasPierceDefDrop && !traits.hasStatusDefDrop) {
        score -= 46;
        trapAlerts.push(
          `🚨 纯朴克制警告：Boss 具【纯朴】无视我方腹鼓/剑舞/诡计/冥想/唱反调强化！纯自强化严重刮痧！`
        );
      } else if (
        (traits.hasPierceDefDrop && teraType !== '钢') ||
        (traits.hasStatusDefDrop && !bossHasMagicBounce && !bossHasGoodAsGold)
      ) {
        if (!bossPunishesDrops) {
          score += 28;
          reasons.push('降Boss防御无视纯朴特性');
        }
      }
    }

    if (bossHasMagicBounce || bossHasGoodAsGold) {
      const bounceLabel = bossHasMagicBounce ? '魔法镜(反弹变化招)' : '黄金之躯(免疫变化招)';
      if (traits.hasPureStatusMoveOnBoss) {
        score -= 14;
        trapAlerts.push(
          `🪞 ${bounceLabel}：严禁点挑衅/金属音/刺耳声/假哭！仅可用攻击附带削弱（如酸液炸弹）或自我强化。`
        );
      }
      if (traits.hasPierceDefDrop && teraType !== '钢' && !bossPunishesDrops) {
        score += 16;
        reasons.push(`酸液炸弹无视${bossHasMagicBounce ? '魔法镜' : '黄金之躯'}`);
      }
    }

    if (bossHasBulletproof && pokemon.moves.some((m) => m.includes('酸液炸弹') || m.includes('暗影球') || m.includes('污泥炸弹'))) {
      score -= 14;
      trapAlerts.push(
        `🛡️ 防弹特性警告：${bossEntry?.nameZh} 若为【防弹】会 0× 免疫酸液炸弹/暗影球/污泥炸弹等球弹类招式！`
      );
    }

    // ==================== F. 穿盾招式与物特防六维针对 ====================
    let shieldAdvice = `太晶[${pokemon.teraType}]破盾倍率 ×${shieldMultiplier.toFixed(2)}`;
    if (traits.hasPierceDefDrop) {
      if (teraType === '钢' && pokemon.moves.some((m) => m.includes('酸液炸弹'))) {
        score -= 8;
        cautionNotes.push(
          '⛔ Boss为钢太晶，免疫毒系「酸液炸弹」(0×无效)，请改用冥想/诡计直伤'
        );
        shieldAdvice += ' · 钢太晶免疫酸液炸弹！';
      } else if (!bossPunishesDrops) {
        score += 10;
        reasons.push('穿盾降2级特防');
        shieldAdvice += ' · 穿盾降防生效';
      }
    } else if (traits.hasPierceAtkDrop && !bossPunishesDrops) {
      score += 7;
      reasons.push('穿盾降Boss攻击');
      shieldAdvice += ' · 穿盾降攻保全队';
    }
    if (pokemon.shieldBlockedMoves && pokemon.shieldBlockedMoves.length > 0) {
      shieldAdvice += `（开盾后 ${pokemon.shieldBlockedMoves.join('/')} 失效）`;
    }

    if (bossDefBias === 'prefer_special') {
      if (traits.role === 'special_attacker') {
        score += 16;
        reasons.push('打Boss薄弱特防');
      } else if (traits.role !== 'dedicated_support') {
        score -= 8;
        cautionNotes.push('Boss物防显著高于特防，物理破盾较慢');
      }
    } else if (bossDefBias === 'prefer_physical') {
      if (traits.role === 'physical_attacker' || traits.role === 'body_press_tank') {
        score += 16;
        reasons.push('打Boss薄弱物防');
      } else if (traits.role === 'special_attacker') {
        if (traits.hasPsyshock) {
          score += 6;
          cautionNotes.push('Boss特防高，请选「精神冲击」按物防结算伤害');
        } else if (traits.hasPierceDefDrop && teraType !== '钢' && !bossPunishesDrops) {
          score -= 2;
          cautionNotes.push('Boss特防高，先连喷酸液炸弹降满特防再输出');
        } else {
          score -= 10;
          cautionNotes.push('Boss特防显著高于物防');
        }
      }
    }

    // ==================== G. 极端干扰 Tag 动态加减权 ====================
    if (isFoulPlayChecked) {
      if (traits.role === 'body_press_tank') {
        score += 26;
        reasons.push('物防扑击无视欺诈');
      } else if (traits.role === 'special_attacker') {
        score += 20;
        reasons.push('低物攻特攻手不怕欺诈');
      }
    }

    if (hasSleep) {
      if (traits.isStatusImmune || traits.hasElectricTerrain) {
        score += 26;
        reasons.push(
          traits.hasElectricTerrain
            ? '电气场地免一切地面睡(孢子/哈欠)'
            : '特性免疫一切催眠'
        );
      } else if (traits.hasMistyTerrain) {
        score += 22;
        reasons.push('薄雾场地防一切地面异常与催眠');
      } else if (traits.isPowderImmune) {
        score += 24;
        reasons.push('草系免疫蘑菇孢子/催眠粉');
      } else {
        score -= 14;
        cautionNotes.push(
          '💤 Boss会催眠：防孢子/催眠粉可临时换戴「防尘护目镜」，防哈欠需靠场地或应援'
        );
      }
    }

    if (hasClearSmog) {
      if (traits.usesSelfBuff && !traits.hasPierceDefDrop) {
        score -= 24;
        cautionNotes.push(
          '💨 Boss会黑雾/清除之烟频繁清我方强化！切勿贪强化，优先直伤攒珠开太晶'
        );
      }
      if (traits.hasPierceDefDrop && teraType !== '钢' && !bossPunishesDrops) {
        score += 20;
        reasons.push('穿盾降Boss特防不怕清除之烟');
      } else if (
        !traits.hasBellyDrum &&
        (traits.cleanAbility === '强子引擎' ||
          traits.cleanAbility === '古代活性' ||
          traits.cleanAbility === '技术高手' ||
          traits.cleanAbility === '锋锐' ||
          traits.cleanAbility === '心眼')
      ) {
        score += 14;
        reasons.push('高基础爆发不依赖长线强化');
      }
    }

    if (hasWeatherConflict) {
      if (traits.hasHydroSteam) {
        score += 20;
        reasons.push('水蒸气在晴天下反增×1.5伤害');
      }
      if (traits.clearsWeatherTerrainOnTera) {
        if (playMode === 'solo') {
          score += 12;
          reasons.push('归零化境一键清空Boss恶劣天气');
        } else {
          score -= 12;
          cautionNotes.push(
            '🌦️ 联机注意：开星晶触发「归零化境」会清掉队友密勒顿的电气场地与戟脊龙的下雪！'
          );
        }
      }
    }

    if (hasWillOWisp) {
      if (traits.isBurnImmune) {
        score += 18;
        reasons.push('免疫鬼火烧伤');
      } else if (traits.role === 'special_attacker') {
        score += 8;
        reasons.push('特攻手不怕烧伤减物攻');
      } else {
        score -= 22;
        cautionNotes.push('🔥 Boss会鬼火！物理/扑击手烧伤伤害减半，需薄雾场地或治愈应援');
      }
    }

    if (hasBreakingSwipe) {
      if (traits.cleanAbility === '不服输' || traits.cleanAbility === '好胜') {
        score += 22;
        reasons.push(`${traits.cleanAbility}反制威吓/广域破坏`);
      } else if (traits.cleanAbility === '镜甲' || traits.role === 'body_press_tank') {
        score += 20;
        reasons.push('镜甲/扑击无视降物攻');
      } else if (traits.hasAlwaysCrit || traits.hasContraryBoost) {
        score += 18;
        reasons.push('必暴击/唱反调无视降攻');
      } else if (traits.role === 'special_attacker') {
        score += 10;
        reasons.push('特攻手无视威吓/广域破坏');
      } else {
        score -= 16;
        cautionNotes.push('Boss会威吓/广域破坏持续压制物攻');
      }
    }

    if (hasContactPunish && !traits.isMultiHitContact) {
      if (traits.role === 'special_attacker') {
        score += 16;
        reasons.push('远程特攻不触发接触反伤/持久力');
      } else {
        score -= 18;
        trapAlerts.push(
          `🌵 接触惩罚警告：Boss 具【${bossContactPunishMatches.join('/') || '接触反伤/持久力'}】，近身物理攻击易受反伤/异常或叠高 Boss 持久力物防！`
        );
      }
    }

    if (hasHighAtk) {
      if (traits.role === 'body_press_tank' || pokemon.moves.some((m) => m.includes('铁壁'))) {
        score += 16;
        reasons.push('超高物防顶住物理重炮');
      } else if (pokemon.moves.some((m) => m.includes('下雪')) && pokemon.types.includes('冰')) {
        score += 12;
        reasons.push('下雪冰系物防×1.5');
      } else if (pokemon.nameZh === '振翼发') {
        score -= 22;
        cautionNotes.push('⚠️ 物防偏脆，面对高物攻Boss极易被秒，慎上！');
      }
    }

    if (hasHighSpa && traits.role === 'special_attacker' && pokemon.moves.some((m) => m.includes('冥想') || m.includes('生命水滴'))) {
      score += 10;
    }

    // 4-5★ 速刷与联机/单刷修正
    if (starLevel === '45star' && traits.isMultiHitContact && redReasons.length === 0) {
      score += 38;
      reasons.push('4–5★脆皮坑极速清场');
    }

    if (pokemon.teraType === '星晶' && traits.clearsWeatherTerrainOnTera) {
      if (playMode === 'online') {
        score -= 30;
        cautionNotes.push(
          '🌐 联机队友掉血快，星晶攒珠偏慢且归零化境会清队友场地，优先选快攻手！'
        );
      } else {
        reasons.push('3属性死局兜底王');
      }
    }

    // 清强化特性失效自动预警
    let abilityNullifyWarning: string | undefined;
    if (NULLIFY_SENSITIVE_ABILITIES.has(traits.cleanAbility)) {
      abilityNullifyWarning = `Boss 清我方强化后的下一回合【${traits.cleanAbility}】特性会短暂失效 1 次，建议该回合用啦啦应援或守住过渡（唱反调切勿在该回合点飞叶风暴/星晶爆发）！`;
    }

    // ==================== H. 归入四级候选池（绿 / 黄 / 橙候选 / 红） ====================
    const baseItem: Omit<RaidRecommendationItem, 'tier' | 'stars'> = {
      pokemon,
      score,
      reasons: reasons.slice(0, 4),
      redReasons,
      trapAlerts,
      cautionNotes,
      abilityNullifyWarning,
      shieldAdvice,
      maxIncomingMultiplier: maxIncoming,
      postTeraMaxIncomingMultiplier: postTeraMaxIncoming,
      washedWeaknesses,
      bestOffensiveMultiplier: bestOffensiveMult,
      shieldMultiplier,
    };

    // 1. 存在硬性机制封锁、4x 致命弱点、或同时暴露 >=2 个弱点 → 直接红榜
    if (
      redReasons.length > 0 ||
      maxIncoming >= 4 ||
      preTeraWeakTypes.length >= 2
    ) {
      const allRed = [...redReasons];
      for (const wt of preTeraWeakTypes) {
        const m = getTypeEffectiveness(wt, pokemon.types, {
          defenderAbilities: myDefAbilities,
        });
        const label =
          wt === teraType ? `${m}×弱太晶[${wt}]` : `${m}×弱原属性[${wt}]`;
        if (!allRed.includes(label)) allRed.push(label);
      }
      redPool.push({
        ...baseItem,
        tier: 'red',
        score: -100 - maxIncoming * 15,
        stars: 0,
        redReasons: allRed,
      });
      continue;
    }

    // 2. 存在恰好 1 个 2× 弱点 → 放入橙榜强打候选池（若绿+黄>=3 则归回红榜，若<3 则择优触发橙榜！）
    if (preTeraWeakTypes.length === 1 && maxIncoming === 2) {
      const weakType = preTeraWeakTypes[0];
      const weakLabel =
        weakType === teraType
          ? `2×弱太晶[${weakType}]`
          : `2×弱原属性[${weakType}]`;

      let orangeScore = score - 15;
      const orangeReasons = [...reasons];
      let survivalBanner = `⚠️ 前 3 回合注意保命：初始 ${weakLabel}，建议开局挂「硬硬防守」应援稳血线！`;

      // 优先条件 A：我方开太晶后可洗掉该 2× 弱点！
      if (washedWeaknesses.includes(weakType) && postTeraMaxIncoming <= 1) {
        orangeScore += 36;
        orangeReasons.unshift(`开太晶[${pokemon.teraType}]洗掉[${weakType}]弱点`);
        survivalBanner = `🛡️ 前 3 回合注意保命：初始 ${weakLabel}，攒满 3 珠开启【太晶${pokemon.teraType}】后即可彻底洗掉该弱点（变为 1× 以下）！`;
      }

      // 优先条件 B：Boss 存在明显偏科短板进攻端
      if (bossOffenseWeakSide !== 'equal') {
        orangeScore += 14;
        orangeReasons.push(
          bossOffenseWeakSide === 'special_weaker'
            ? 'Boss特攻端偏弱可扛'
            : 'Boss物攻端偏弱可扛'
        );
      }

      orangeCandidates.push({
        ...baseItem,
        tier: 'orange',
        score: orangeScore,
        stars: 3,
        reasons: orangeReasons.slice(0, 4),
        redReasons: [weakLabel],
        survivalBanner,
      });
      continue;
    }

    // 3. 对 Boss 全部 3 个本系承伤均 <= 1×（零弱点安全池！）
    // 🟢 绿榜严格要求：非星晶本命太晶招 2× 克制 Boss 太晶（享 ×0.75 破盾）且无概率免疫陷阱
    const hasTrueTera2x =
      pokemon.teraType !== '星晶' && primaryTeraAtkMult >= 2;

    if (
      (hasTrueTera2x && !hasPossibleImmunityTrap && score >= 74) ||
      (traits.role === 'dedicated_support' && playMode === 'online' && score >= 82)
    ) {
      // 🟢 绿榜（完美解）：全本系 <=1x 且具备常规 2x 克制高分输出
      const stars = score >= 106 ? 5 : 4;
      greenPool.push({
        ...baseItem,
        tier: 'green',
        stars,
      });
    } else if (bestOffensiveMult >= 1 || traits.role === 'dedicated_support') {
      // 🟡 黄榜（死局兜底）：全本系 <=1x，包含太乐巴戈斯星晶恒2x兜底王 & 1x等倍本系0.75x破盾站撸手
      const stars = pokemon.teraType === '星晶' && primaryTeraAtkMult >= 2 ? 4 : 3;
      yellowPool.push({
        ...baseItem,
        tier: 'yellow',
        stars,
      });
    } else {
      // 虽然不弱 Boss，但自身所有招式打 Boss 均 <=0.5x 严重刮痧 -> 放入末位黄榜备注
      yellowPool.push({
        ...baseItem,
        tier: 'yellow',
        score: score - 25,
        stars: 2,
      });
    }
  }

  // 排序各池
  const sortByScore = (a: RaidRecommendationItem, b: RaidRecommendationItem) =>
    b.score - a.score || a.pokemon.order - b.pokemon.order;

  greenPool.sort(sortByScore);
  yellowPool.sort(sortByScore);
  orangeCandidates.sort(sortByScore);

  // ==================== I. 3 级自动降级补齐逻辑（保证永不返回空列表） ====================
  const topRecommendations: RaidRecommendationItem[] = [];

  // 第 1 级：优先放入绿榜完美解（取前 3，其余绿榜依然保留在 greenList）
  for (const g of greenPool.slice(0, 3)) {
    topRecommendations.push(g);
  }

  // 第 2 级：若绿榜不足 3 只，自动从黄榜提拔补齐并标注「死局兜底」
  if (topRecommendations.length < 3 && yellowPool.length > 0) {
    const needed = 3 - topRecommendations.length;
    for (let i = 0; i < Math.min(needed, yellowPool.length); i++) {
      const promoted: RaidRecommendationItem = {
        ...yellowPool[i],
        promotedFallback: 'deadlock_yellow',
        reasons: ['死局兜底', ...yellowPool[i].reasons].slice(0, 4),
      };
      yellowPool[i] = promoted;
      topRecommendations.push(promoted);
    }
  }

  // 第 3 级：仅当 绿 + 黄 合计不足 3 只时，触发 🟠 橙榜（极端强打）补齐！
  let orangeList: RaidRecommendationItem[] = [];
  if (greenPool.length + yellowPool.length < 3 && orangeCandidates.length > 0) {
    const needed = 3 - (greenPool.length + yellowPool.length);
    const triggered = orangeCandidates.slice(0, needed).map((item) => ({
      ...item,
      tier: 'orange' as RaidTier,
      promotedFallback: 'extreme_orange' as const,
      reasons: ['极端强打', ...item.reasons].slice(0, 4),
    }));
    orangeList = triggered;
    topRecommendations.push(...triggered);

    // 未被选入橙榜强打的其余 1 弱点成员退回红榜
    for (const rest of orangeCandidates.slice(needed)) {
      redPool.push({
        ...rest,
        tier: 'red',
        stars: 0,
      });
    }
  } else {
    // 绿+黄充足（>=3 只）时，不触发橙榜，所有存在 2x 弱点的成员严格留在红榜避坑！
    for (const oc of orangeCandidates) {
      redPool.push({
        ...oc,
        tier: 'red',
        stars: 0,
      });
    }
  }

  // 极端边界终极保底：若用户只启用了 1~2 只 4x 弱点怪导致连橙榜都为空，仍从红榜提 1 只警告展示确保不白屏
  if (topRecommendations.length === 0 && redPool.length > 0) {
    redPool.sort((a, b) => a.maxIncomingMultiplier - b.maxIncomingMultiplier);
    const emergency: RaidRecommendationItem = {
      ...redPool[0],
      tier: 'orange',
      promotedFallback: 'extreme_orange',
      survivalBanner:
        '🚨 紧急兜底：当前已启用国家队全员均被重度克制，请前往「我的国家队」开启更多主力或候补模板！',
    };
    orangeList = [emergency];
    topRecommendations.push(emergency);
  }

  redPool.sort((a, b) => b.maxIncomingMultiplier - a.maxIncomingMultiplier || a.pokemon.order - b.pokemon.order);

  const environmentTips: string[] = [
    '攻防分离铁律：Boss 挨打只看单一【太晶属性 + 原特性】；但 Boss 打人同时拥有【原属性1 + 原属性2 + 太晶属性】3 个本系加成！',
    '破盾乘区：未太晶打盾 ×0.20；太晶后非同属性招 ×0.35；太晶后同属性招(及星晶爆发)享最高 ×0.75！',
    '啦啦应援（冲冲猛攻 / 硬硬防守）独立乘区且不吃清强化；只有造成 ≥1 点伤害的招式才充能太晶珠。',
  ];
  if (hasSleep) {
    environmentTips.unshift(
      '💤 睡眠坑贴士：草系或临时携带「防尘护目镜」可无视蘑菇孢子/催眠粉；电气场地与薄雾场地可防哈欠。'
    );
  }
  if (playMode === 'online') {
    environmentTips.unshift(
      '🌐 联机模式：野队队友阵亡扣时间极快，优先选快攻或穿盾酸液炸弹辅助全队。'
    );
  }

  return {
    topRecommendations,
    greenList: greenPool,
    yellowList: yellowPool,
    orangeList,
    redList: redPool,
    bossDefenseHint,
    globalTrapBanners,
    environmentTips,
  };
}
