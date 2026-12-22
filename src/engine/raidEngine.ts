import {
  PokemonType,
  RaidQueryInput,
  RaidRecommendationItem,
  RaidRecommendationResult,
  RaidTier,
  RosterPokemon,
} from '../types/pokemon';
import { getTypeEffectiveness } from './typeChart';
import {
  OGERPON_MASKS,
  expandRosterForEvaluation,
  isOgerponVariantId,
} from '../data/ogerpon_masks';
import {
  evaluateRaidItemImpact,
  hasPunchingMoveProtectedByGlove,
} from '../data/items_sv';
import {
  evaluateRaidLevelAndEv,
  isEvUnallocated,
} from './levelCalc';
import { getRosterBaseStats } from './rosterStats';
import { resolveMoveTokens } from './moveIntelligence';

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
  '洁净之盐',
  '水泡',
  '妖精皮肤',
  '纯朴',
  '魔法镜',
]);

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
      pokemon.piercingMoves?.some(
        (m) =>
          m.includes('酸液炸弹') ||
          m.includes('琉光冲激') ||
          m.includes('流光冲激')
      )
    ) ||
    movesStr.includes('酸液炸弹') ||
    movesStr.includes('琉光冲激') ||
    movesStr.includes('流光冲激');

  const hasPierceAtkDrop =
    caps.has('pierce_atk_down') ||
    Boolean(
      pokemon.piercingMoves?.some(
        (m) =>
          m.includes('泼冷水') ||
          m.includes('广域破坏') ||
          m.includes('大声咆哮') ||
          m.includes('虫之抵抗') ||
          m.includes('猛扑') ||
          m.includes('灵魂冲击') ||
          m.includes('魔法火焰')
      )
    ) ||
    movesStr.includes('泼冷水') ||
    movesStr.includes('广域破坏') ||
    movesStr.includes('大声咆哮') ||
    movesStr.includes('虫之抵抗') ||
    movesStr.includes('猛扑') ||
    movesStr.includes('灵魂冲击') ||
    movesStr.includes('魔法火焰');

  const hasPierceSpaDrop =
    movesStr.includes('魔法火焰') ||
    movesStr.includes('大声咆哮') ||
    movesStr.includes('虫之抵抗') ||
    movesStr.includes('灵魂冲击');

  const hasMagicBounce = cleanAbility === '魔法镜';
  const hasStoredPowerCombo =
    (movesStr.includes('辅助力量') || movesStr.includes('嚣张')) && usesSelfBuff;
  const hasDrainSustain =
    movesStr.includes('吸取之吻') ||
    movesStr.includes('悔念剑') ||
    movesStr.includes('吸收拳') ||
    movesStr.includes('抛物面充电') ||
    movesStr.includes('终极吸取') ||
    movesStr.includes('木角');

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
    cleanAbility === '水泡' ||
    cleanAbility === '黄金之躯' ||
    cleanAbility === '清净之盐' ||
    cleanAbility === '洁净之盐';

  const isStatusImmune =
    caps.has('status_immune') ||
    cleanAbility === '黄金之躯' ||
    cleanAbility === '清净之盐' ||
    cleanAbility === '洁净之盐' ||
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
  const hasFocusEnergy = movesStr.includes('聚气');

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
    hasPierceSpaDrop,
    hasMagicBounce,
    hasStoredPowerCombo,
    hasDrainSustain,
    isBurnImmune,
    isStatusImmune,
    isPowderImmune,
    hasElectricTerrain,
    hasMistyTerrain,
    hasSleepCounter,
    isMultiHitContact,
    hasAlwaysCrit,
    hasFocusEnergy,
    hasPsyshock,
    hasHydroSteam,
    clearsWeatherTerrainOnTera,
    isPrankster,
  };
}

export interface RaidRotationContext {
  teraType?: PokemonType;
  bossPunishesDrops?: boolean;
  bossHasUnaware?: boolean;
  bossHasMagicBounceOrGold?: boolean;
  usingOffTeraMove?: boolean;
  bestOffTeraType?: PokemonType | null;
}

/**
 * 纯规则自动推导 1 行太晶坑出招节奏（严禁按宝可梦名字/ID 硬编码，100% 由配招、道具、特性与 Boss 机制实时合成）
 */
export function deriveRaidMoveRotation(
  pokemon: RosterPokemon,
  ctx: RaidRotationContext = {}
): string {
  const traits = extractMemberTraits(pokemon);
  const resolved = pokemon.moves.flatMap(resolveMoveTokens);
  const moveNames = resolved.map((m) => m.name);
  const rawJoined = pokemon.moves.join(' ');
  const hasMv = (name: string) =>
    moveNames.includes(name) || rawJoined.includes(name);
  const pickFirst = (candidates: string[]) =>
    candidates.find((c) => hasMv(c)) ?? null;

  const primaryItem = pokemon.item.split(/[/（(]/)[0].trim();
  const isMetronome = primaryItem === '节拍器';
  const isShellBell = primaryItem === '贝壳之铃';
  const teraLabel =
    pokemon.teraType === '星晶' ? '星晶太晶' : `太晶${pokemon.teraType}`;

  const terrainMove = pickFirst([
    '电气场地',
    '薄雾场地',
    '青草场地',
    '精神场地',
  ]);
  const weatherMove = pickFirst(['求雨', '大晴天', '下雪']);

  const rawPierceDef = pickFirst([
    '酸液炸弹',
    '琉光冲激',
    '流光冲激',
    '苹果酸',
    '火焰鞭',
  ]);
  const pierceDef =
    rawPierceDef &&
    !ctx.bossPunishesDrops &&
    !(rawPierceDef === '酸液炸弹' && ctx.teraType === '钢')
      ? rawPierceDef
      : null;

  const rawPierceSpa = pickFirst([
    '魔法火焰',
    '大声咆哮',
    '虫之抵抗',
    '灵魂冲击',
  ]);
  const pierceSpa =
    rawPierceSpa && !ctx.bossPunishesDrops ? rawPierceSpa : null;

  const rawPierceAtk = pickFirst(['广域破坏', '泼冷水', '猛扑']);
  const pierceAtk =
    rawPierceAtk && !ctx.bossPunishesDrops ? rawPierceAtk : null;

  const rawStatusDefDrop = pickFirst(['金属音', '刺耳声', '假哭']);
  const statusDefDrop =
    rawStatusDefDrop &&
    !ctx.bossPunishesDrops &&
    !ctx.bossHasMagicBounceOrGold
      ? rawStatusDefDrop
      : null;

  const statusBurn =
    hasMv('鬼火') && !ctx.bossHasMagicBounceOrGold ? '鬼火' : null;
  const bellyDrum = hasMv('腹鼓') && !ctx.bossHasUnaware ? '腹鼓' : null;
  const defSetup = pickFirst(['铁壁', '溶化', '棉花防守']);
  const rawAtkSetup = pickFirst([
    '冥想',
    '剑舞',
    '诡计',
    '健美',
    '蝶舞',
    '龙之舞',
    '大扫除',
    '萤火',
  ]);
  const atkSetup = rawAtkSetup && !ctx.bossHasUnaware ? rawAtkSetup : null;
  const hasFocusEnergy = hasMv('聚气');

  const chargeBoostMove = pickFirst(['闪焰高歌', '增强拳']);
  const contraryMove =
    traits.cleanAbility === '唱反调'
      ? pickFirst(['飞叶风暴', '过热', '流星群', '精神突进', '蛮力'])
      : null;
  const scaleAttack = chargeBoostMove ?? contraryMove;

  const storedPower = pickFirst(['辅助力量', '嚣张']);
  const drainMove = pickFirst([
    '吸取之吻',
    '吸收拳',
    '悔念剑',
    '抛物面充电',
    '木角',
    '终极吸取',
    '吸取',
  ]);
  const healStatus = pickFirst([
    '偷懒',
    '羽栖',
    '自我再生',
    '月光',
    '晨光',
    '光合作用',
    '生命水滴',
    '水流环',
  ]);

  // 解析有效属性（妖精皮肤将一般系攻击转为妖精；棘藤棒随面具太晶变属性）
  const getEffectiveMoveType = (mvName: string, rawType: string): string => {
    if (mvName === '棘藤棒' && pokemon.teraType !== '星晶') {
      return pokemon.teraType;
    }
    if (traits.cleanAbility === '妖精皮肤' && rawType === '一般') {
      return '妖精';
    }
    return rawType;
  };

  // 按机制计算招式等效实战威力（计入多段连击、技术高手≤60威力×1.5、妖精皮肤×1.2，零物种硬编码）
  const MULTI_HIT_EFF_BP: Record<string, number> = {
    鼠数儿: 200,
    迅子利刃: 100,
    水流连打: 75,
  };
  const getEffectiveBp = (mvName: string, rawBp: number, rawType: string): number => {
    if (MULTI_HIT_EFF_BP[mvName]) return MULTI_HIT_EFF_BP[mvName];
    let bp = rawBp;
    if (traits.cleanAbility === '技术高手' && rawBp <= 60) bp *= 1.5;
    if (traits.cleanAbility === '妖精皮肤' && rawType === '一般') bp *= 1.2;
    return bp;
  };

  const damagingMoves = resolved.filter(
    (m) => m.cat !== 'status' && getEffectiveBp(m.name, m.bp, m.type) >= 50
  );
  const isStellarTeraBlast =
    hasMv('太晶星晶爆发') || (pokemon.teraType === '星晶' && hasMv('太晶爆发'));
  if (isStellarTeraBlast) {
    const stellarName = hasMv('太晶星晶爆发') ? '太晶星晶爆发' : '太晶爆发';
    damagingMoves.unshift({
      name: stellarName,
      py: stellarName === '太晶星晶爆发' ? 'tjxjbf' : 'tjbf',
      type: '星晶',
      cat: pokemon.damageClass,
      bp: 100,
    });
  }

  const targetMoveType =
    ctx.usingOffTeraMove && ctx.bestOffTeraType
      ? ctx.bestOffTeraType
      : pokemon.teraType;

  const sortByEffBp = (a: (typeof damagingMoves)[number], b: (typeof damagingMoves)[number]) =>
    getEffectiveBp(b.name, b.bp, b.type) - getEffectiveBp(a.name, a.bp, a.type);

  const matchingAttacks = damagingMoves
    .filter(
      (m) => getEffectiveMoveType(m.name, m.type) === targetMoveType
    )
    .sort(sortByEffBp);

  const drainMatchesTera =
    drainMove &&
    resolved.some(
      (m) =>
        m.name === drainMove &&
        getEffectiveMoveType(m.name, m.type) === targetMoveType
    );

  let mainAtk =
    (isMetronome && drainMatchesTera ? drainMove : null) ??
    matchingAttacks[0]?.name ??
    [...damagingMoves].sort(sortByEffBp)[0]?.name ??
    '主攻招';

  if (pokemon.teraType === '星晶') {
    if (hasMv('太晶星晶爆发')) mainAtk = '太晶星晶爆发';
    else if (hasMv('太晶爆发')) mainAtk = '太晶爆发';
  }

  const secondaryAtk =
    damagingMoves.find(
      (m) =>
        m.name !== mainAtk &&
        m.name !== '酸液炸弹' &&
        !['魔法火焰', '大声咆哮', '广域破坏', '泼冷水'].includes(m.name)
    )?.name ?? null;

  // 0. 专职辅助流
  if (traits.role === 'dedicated_support') {
    const wall = pickFirst(['反射壁', '光墙', '极光幕', '薄雾场地']);
    const hasTaunt = hasMv('挑衅');
    const heal = pickFirst(['生命水滴', '花粉团', '治愈波动']) ?? '啦啦应援';
    if (!wall && hasTaunt && (statusDefDrop || pierceSpa || pierceAtk)) {
      const debuffPart = [
        statusDefDrop ? `${statusDefDrop}破物防` : null,
        pierceSpa ? `${pierceSpa}穿盾降特攻` : null,
        pierceAtk ? `${pierceAtk}穿盾降物攻` : null,
      ]
        .filter(Boolean)
        .join('/');
      const helpPart = hasMv('帮助') ? '帮助增伤队友' : '辅佐队友';
      return `开局挑衅防变化 → ${debuffPart} → ${helpPart}（残血${heal}保排）`;
    }
    const assist =
      statusDefDrop ??
      pierceAtk ??
      pierceSpa ??
      pickFirst(['帮助', '挑衅']) ??
      '变化招';
    return `${wall ? `开局${wall}减伤 → ` : ''}${assist}辅佐队友破盾 → 残血用${heal}保排`;
  }

  // 1. 铁壁 + 扑击（物防结算坦克流）
  if (traits.role === 'body_press_tank' && hasMv('扑击')) {
    const opener = pierceAtk
      ? `${pierceAtk}降攻攒珠${traits.cleanAbility === '持久力' ? '(挨打叠持久力)' : ''}`
      : statusDefDrop
        ? `开盾前${statusDefDrop}破防`
        : hasMv('挑衅')
          ? '开局挑衅防变化'
          : '先手挨打/攒珠';
    const sustainTail = isShellBell
      ? '配贝壳之铃续航'
      : healStatus
        ? `（残血${healStatus}）`
        : '强推';
    return `${opener} → ${defSetup ?? '铁壁'}拉满物防 → 开${teraLabel}扑击${sustainTail}`;
  }

  // 2. 腹鼓满攻爆发流
  if (bellyDrum) {
    let pre = '';
    if (terrainMove === '电气场地' && traits.cleanAbility === '夸克充能') {
      pre = '电气场地防睡开夸克 → ';
    } else if (weatherMove) {
      pre = `${weatherMove}铺场 → `;
    } else if (pierceAtk) {
      pre = `高压先${pierceAtk}稳血 → `;
    }
    const hitAction = drainMatchesTera
      ? `连点${drainMove}回满血攒珠，开${teraLabel}站撸`
      : `${mainAtk}${isShellBell ? '配贝壳之铃回血' : ''}攒珠，开${teraLabel}爆发`;
    return `${pre}腹鼓满攻 → ${hitAction}`;
  }

  // 3. 边打边强化流（闪焰高歌 / 增强拳 / 唱反调自降招）
  if (scaleAttack) {
    const abPrefix =
      traits.cleanAbility === '纯朴'
        ? '纯朴无视敌强化，'
        : traits.cleanAbility === '唱反调'
          ? '唱反调'
          : '';
    const gastroNote = hasMv('胃液') ? '(棘手特性补胃液)' : '';
    const drainNote = drainMove ? `（低血${drainMove}）` : '';
    if (
      traits.cleanAbility === '唱反调' &&
      pokemon.teraType === '星晶' &&
      isStellarTeraBlast
    ) {
      const stellarMove = hasMv('太晶星晶爆发') ? '太晶星晶爆发' : '太晶爆发';
      const sustain = isShellBell ? '配贝壳之铃续航' : '';
      return `${abPrefix}${scaleAttack}叠攻攒满3珠${gastroNote}${drainNote} → 开星晶太晶连打${stellarMove}反升双攻破盾${sustain}`;
    }
    const mitigation =
      statusBurn && pierceSpa
        ? `${statusBurn}/${pierceSpa}压攻 → `
        : pierceSpa || pierceAtk
          ? `${pierceSpa ?? pierceAtk}降攻 → `
          : statusBurn
            ? `${statusBurn}减物攻 → `
            : '';
    const healNote = healStatus
      ? `（残血${healStatus}兜底）`
      : drainMove && drainMove !== scaleAttack
        ? drainNote
        : isShellBell
          ? '配贝壳之铃续航'
          : '';
    if (ctx.usingOffTeraMove && mainAtk !== scaleAttack) {
      return `${abPrefix}${mitigation}连点${scaleAttack}攒珠叠攻${gastroNote} → 切${mainAtk}克制输出${healNote}`;
    }
    return `${abPrefix}${mitigation}连点${scaleAttack}叠攻攒珠${gastroNote} → 开${teraLabel}持续贯通${healNote}`;
  }

  // 4. 穿盾降防速攒珠流（酸液炸弹 / 琉光冲激等）
  if (pierceDef) {
    const midSetup = atkSetup ? ` → ${atkSetup}提伤` : '';
    const healTail =
      healStatus && !isShellBell
        ? `（残血${healStatus}）`
        : isShellBell
          ? '配贝壳之铃续航'
          : '';
    return `连喷${pierceDef}穿盾降防攒满3珠${midSetup} → 开${teraLabel}${mainAtk}爆发${healTail}`;
  }

  // 5. 强化 + 节拍器吸血连击 / 辅助力量叠层流
  if (atkSetup && (isMetronome || storedPower)) {
    const preMitigate = pierceSpa
      ? `${pierceSpa}降特攻攒珠 → `
      : pierceAtk
        ? `${pierceAtk}降物攻攒珠 → `
        : statusDefDrop
          ? `开盾前${statusDefDrop}破防 → `
          : '';
    if (isMetronome && drainMatchesTera) {
      const spTail = storedPower ? `（满层可切${storedPower}爆发）` : '';
      return `${preMitigate}${atkSetup}强化 → 开${teraLabel}连点${drainMove}叠节拍器续航${spTail}`;
    }
    if (storedPower && targetMoveType === '超能') {
      return `${preMitigate}${atkSetup}叠满能力 → 攒珠开${teraLabel}${storedPower}高威力爆发`;
    }
    return `${preMitigate}${atkSetup}强化 → 开${teraLabel}${mainAtk}${isMetronome ? '叠节拍器输出' : '爆发'}${storedPower ? `（满层切${storedPower}）` : ''}`;
  }

  // 6. 挨打叠层愤怒之拳流
  if (hasMv('愤怒之拳') && targetMoveType === '幽灵') {
    const setupPart = statusDefDrop
      ? `开局${statusDefDrop}${atkSetup ? `或${atkSetup}` : ''}`
      : atkSetup
        ? `开局${atkSetup}强化`
        : '开局稳血';
    const drainNote = drainMove ? `（残血${drainMove}回血）` : '';
    return `${setupPart} → 挨打叠高愤怒之拳威力${drainNote} → 开${teraLabel}愤怒之拳贯通`;
  }

  // 7. 常规强化 / 破防主攻流（含淘金潮自降特攻、血月冷却、喷水控血、星晶爆发等招式特性）
  let firstStep = '直伤攒满太晶珠';
  if (atkSetup && statusDefDrop) {
    firstStep = `开盾前${atkSetup}+${statusDefDrop}破防`;
  } else if (atkSetup && pierceSpa) {
    firstStep = `${pierceSpa}降特攻攒珠 → ${atkSetup}强化`;
  } else if (atkSetup && pierceAtk) {
    firstStep = `${pierceAtk}降物攻攒珠 → ${atkSetup}强化`;
  } else if (atkSetup && hasFocusEnergy) {
    firstStep = `${atkSetup}强化(遇威吓补聚气)`;
  } else if (atkSetup) {
    firstStep = `${atkSetup}强化`;
  } else if (statusDefDrop) {
    firstStep = `开盾前${statusDefDrop}破防`;
  } else if (pierceSpa) {
    firstStep = `${pierceSpa}压特攻攒珠`;
  } else if (pierceAtk) {
    firstStep = `${pierceAtk}压物攻攒珠`;
  }

  if (mainAtk === '淘金潮') {
    const orbStep = secondaryAtk ? ` → ${secondaryAtk}攒珠` : '';
    return `${firstStep}${orbStep} → 开${teraLabel}淘金潮爆发（自降特攻后补${atkSetup ?? '强化'}）`;
  }
  if (mainAtk === '血月') {
    const filler = secondaryAtk ?? '副招';
    return `${firstStep} → ${filler}攒珠 → 开${teraLabel}血月爆发（冷却穿插${filler}${healStatus ? `/${healStatus}` : ''}）`;
  }
  if (mainAtk === '喷水') {
    const lowHpAlt = hasMv('冲浪') ? '（低血切冲浪）' : '';
    return `${firstStep}${healStatus === '水流环' ? '+水流环稳血' : ''} → 开${teraLabel}满血喷水爆发${lowHpAlt}`;
  }
  if (pokemon.teraType === '星晶') {
    const orbFiller = secondaryAtk ?? '副招';
    return `${firstStep} → ${orbFiller}攒满3珠 → 开星晶太晶连打${mainAtk}破盾`;
  }

  const sustainTail =
    drainMove && drainMove !== mainAtk
      ? `（低血穿插${drainMove}）`
      : drainMatchesTera
        ? '吸血续航'
        : isShellBell
          ? '配贝壳之铃续航'
          : '';
  const chargePrefix = firstStep.includes('攒') ? '' : '攒珠';
  return `${firstStep} → ${chargePrefix}开${teraLabel}${mainAtk}${sustainTail || '输出'}`;
}

export function evaluateRaidMatchup(
  roster: RosterPokemon[],
  input: RaidQueryInput
): RaidRecommendationResult {
  const {
    teraType,
    bossEntry,
    manualBaseTypes,
    starLevel,
    playMode,
    manualHazards = [],
  } = input;

  const activeRoster = expandRosterForEvaluation(roster);
  const bossBaseTypes: PokemonType[] = bossEntry
    ? bossEntry.types
    : manualBaseTypes;
  const bossAttackTypes: PokemonType[] = Array.from(
    new Set<PokemonType>([teraType, ...bossBaseTypes])
  );
  const bossAbilities: string[] = bossEntry ? bossEntry.abilities : [];
  const bossAutoHazards = new Set(bossEntry?.raidHazardTags ?? []);
  const globalTrapBanners: string[] = [];

  if (bossEntry?.raidNote) {
    globalTrapBanners.push(`${bossEntry.nameZh}坑点情报：${bossEntry.raidNote}`);
  }

  // 1. 解析 Boss 特性免疫陷阱
  const guaranteedImmuneTypes = new Set<PokemonType>();
  const possibleImmuneAbilityByType = new Map<PokemonType, string[]>();

  if (bossAbilities.length > 0) {
    for (const ab of bossAbilities) {
      const immType = ABILITY_IMMUNE_TYPE_MAP[ab];
      if (immType) {
        const list = possibleImmuneAbilityByType.get(immType) ?? [];
        if (!list.includes(ab)) list.push(ab);
        possibleImmuneAbilityByType.set(immType, list);
      }
    }
    for (const [immType, abList] of possibleImmuneAbilityByType.entries()) {
      const allAbilitiesImmuneThisType = bossAbilities.every(
        (ab) => ABILITY_IMMUNE_TYPE_MAP[ab] === immType
      );
      if (allAbilitiesImmuneThisType) {
        guaranteedImmuneTypes.add(immType);
        globalTrapBanners.push(
          `特性免疫提示：${bossEntry?.nameZh}必带「${abList.join('/')}」，即使变为太晶${teraType}，${immType}系招式依然 0× 无效。`
        );
      } else if (getTypeEffectiveness(immType, [teraType]) >= 2) {
        globalTrapBanners.push(
          `假克制预警：${bossEntry?.nameZh}可能为「${abList.join('/')}」特性，使用${immType}系招式存在 0× 被吸收风险。`
        );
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
    (ab) =>
      ab === '厚脂肪' ||
      ab === '耐热' ||
      ab === '水泡' ||
      ab === '清净之盐' ||
      ab === '洁净之盐'
  );
  const bossHasGoodAsGold = bossAbilities.includes('黄金之躯');
  const bossHasBulletproof = bossAbilities.includes('防弹');

  if (bossAntiDropMatches.length > 0) {
    globalTrapBanners.push(
      `反降能力特性：${bossEntry?.nameZh}可能为「${bossAntiDropMatches.join('/')}」，严禁使用酸液炸弹、金属音、刺耳声、假哭、泼冷水、广域破坏、猛扑、大声咆哮等降能力招式。`
    );
  }
  if (bossHasContrary) {
    globalTrapBanners.push(
      `唱反调特性：${bossEntry?.nameZh}可能为「唱反调」，严禁对其使用任何降防/降攻招式，且其自降招式会越打越强。`
    );
  }
  if (bossHasUnaware) {
    globalTrapBanners.push(
      `纯朴特性：${bossEntry?.nameZh}可能为「纯朴」，无视我方腹鼓/剑舞/诡计/冥想强化，已自动优先推荐降 Boss 防御打手。`
    );
  }
  if (bossHasMagicBounce) {
    globalTrapBanners.push(
      `魔法镜特性：${bossEntry?.nameZh}可能为「魔法镜」，会反弹挑衅/金属音/刺耳声/假哭，仅可使用酸液炸弹等攻击附带降防。`
    );
  }

  // 2. Boss 六维物特防与物特攻倾向分析
  let bossDefBias: 'prefer_special' | 'prefer_physical' | 'balanced' = 'balanced';
  let bossOffenseWeakSide: 'physical_weaker' | 'special_weaker' | 'equal' = 'equal';
  let bossDefenseHint = `敌方本系打击面：${bossAttackTypes.join(' / ')}`;

  if (bossEntry) {
    const { def, spd, atk, spa } = bossEntry.baseStats;
    if (def > spd + 15) {
      bossDefBias = 'prefer_special';
      bossDefenseHint = `${bossEntry.nameZh} 物防(${def})高于特防(${spd}) · 优先特攻手`;
    } else if (spd > def + 15) {
      bossDefBias = 'prefer_physical';
      bossDefenseHint = `${bossEntry.nameZh} 特防(${spd})高于物防(${def}) · 优先物攻/扑击`;
    } else {
      bossDefenseHint = `${bossEntry.nameZh} 双防均衡（物防 ${def} / 特防 ${spd}）`;
    }

    if (atk >= spa + 20) bossOffenseWeakSide = 'special_weaker';
    else if (spa >= atk + 20) bossOffenseWeakSide = 'physical_weaker';
  }

  // 3. 基于内置图鉴太晶坑攻略库自动推理高危干扰（同时兼容单元测试传入 manualHazards）
  const isFoulPlayActive =
    manualHazards.includes('foul_play') || bossAutoHazards.has('欺诈高危');
  const hasSleep =
    manualHazards.includes('sleep') || bossAutoHazards.has('催眠高危');
  const hasClearSmog =
    manualHazards.includes('clear_smog') || bossAutoHazards.has('清强化高危');
  const hasWeatherConflict =
    manualHazards.includes('weather_conflict') || bossAutoHazards.has('改天气常见');
  const hasWillOWisp =
    manualHazards.includes('will_o_wisp') || bossAutoHazards.has('鬼火高危');
  const hasBreakingSwipe =
    manualHazards.includes('breaking_swipe') || bossAutoHazards.has('降攻/威吓');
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

  if (isFoulPlayActive && !bossEntry?.raidNote?.includes('欺诈')) {
    globalTrapBanners.push(
      `欺诈防备：该坑常见「欺诈」（按我方物攻算伤），已自动排除腹鼓/剑舞物攻手，优先推荐特攻与扑击手。`
    );
  }

  const guaranteedBossAbilityNames: string[] = [];
  for (const immType of guaranteedImmuneTypes) {
    const abs = possibleImmuneAbilityByType.get(immType);
    if (abs && abs[0]) guaranteedBossAbilityNames.push(abs[0]);
  }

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

    // 防御端：开太晶前 vs 开太晶后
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

    const washedWeaknesses = preTeraWeakTypes.filter(
      (wt) => !postTeraWeakTypes.includes(wt)
    );
    const newlyExposedPostTera = postTeraWeakTypes.filter(
      (wt) => !preTeraWeakTypes.includes(wt)
    );

    // 进攻端：仅针对 Boss 单一太晶属性 + 必带特性免疫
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

    // 等级与努力值公式校验（严格对应 6★Lv.90 / 5★Lv.75 / 3–4★Lv.45 内部等级）
    const levelEval = evaluateRaidLevelAndEv(pokemon, starLevel);
    if (levelEval.hardBlocked && levelEval.blockReason) {
      redReasons.push(levelEval.blockReason);
    }

    // 硬性拦截与特性陷阱判定
    if (traits.isMultiHitContact) {
      if (starLevel === '6star') {
        redReasons.push('6★坑禁用(身板脆)');
      }
      if (teraType === '幽灵') {
        redReasons.push('幽灵太晶免疫鼠数儿(0×)');
      } else if (teraType === '钢' || teraType === '岩石') {
        redReasons.push(`${teraType}太晶抵抗多段普招(0.5×)`);
      }
      if (hasContactPunish) {
        redReasons.push(
          `接触反伤/持久力[${bossContactPunishMatches.join('/') || '高危'}]禁用`
        );
      }
    }

    if (
      isFoulPlayActive &&
      (traits.role === 'physical_attacker' ||
        traits.hasBellyDrum ||
        traits.hasPhysSetup ||
        (!isEvUnallocated(pokemon.evs) && pokemon.evs.includes('物攻')))
    ) {
      redReasons.push('Boss含欺诈(反物攻自爆)');
      trapAlerts.push(
        '欺诈拦截：腹鼓/剑舞物攻手吃「欺诈」会按我方强化后物攻结算导致自爆。'
      );
    }

    const hasMoldBreaker = traits.cleanAbility === '破格';
    // 厄诡椪(火灶)开火太晶后会变为「面影辉映」，失去破格无视引火/厚脂肪的效果
    const effectiveMoldBreakerPostTera =
      hasMoldBreaker && !isOgerponVariantId(pokemon.id);

    if (
      !effectiveMoldBreakerPostTera &&
      pokemon.teraType !== '星晶' &&
      guaranteedImmuneTypes.has(pokemon.teraType as PokemonType) &&
      traits.role !== 'dedicated_support'
    ) {
      const immAbs =
        possibleImmuneAbilityByType.get(pokemon.teraType as PokemonType) ?? [];
      redReasons.push(
        `Boss必带[${immAbs.join('/')}]免疫${pokemon.teraType}招(0×)`
      );
      trapAlerts.push(
        `特性免疫：Boss必带「${immAbs.join('/')}」，${pokemon.teraType}系招式 0× 无效。`
      );
    } else if (
      bestOffensiveMult === 0 &&
      primaryTeraAtkMult === 0 &&
      traits.role !== 'dedicated_support'
    ) {
      redReasons.push(`主力输出对[${teraType}]无效(0×)`);
    }

    let hasPossibleImmunityTrap = false;
    const mainCheckType =
      pokemon.teraType !== '星晶'
        ? (pokemon.teraType as PokemonType)
        : bestNonStellarType;
    if (
      !effectiveMoldBreakerPostTera &&
      mainCheckType &&
      !guaranteedImmuneTypes.has(mainCheckType) &&
      possibleImmuneAbilityByType.has(mainCheckType) &&
      traits.role !== 'dedicated_support'
    ) {
      hasPossibleImmunityTrap = true;
      const immAbs = possibleImmuneAbilityByType.get(mainCheckType) ?? [];
      trapAlerts.push(
        hasMoldBreaker && isOgerponVariantId(pokemon.id)
          ? `太晶后破格失效：厄诡椪开太晶会变为面影辉映，若${bossEntry?.nameZh}为「${immAbs.join('/')}」，${mainCheckType}系招式将变为 0× 无效。`
          : `假克制风险：${bossEntry?.nameZh}可能携带「${immAbs.join('/')}」特性，${mainCheckType}系招式存在 0× 无效并给 Boss 回血/强化风险。`
      );
    }

    let halfDamagePenalty = 0;
    if (!effectiveMoldBreakerPostTera && bossHalfDmgMatches.length > 0 && mainCheckType) {
      if (
        (mainCheckType === '火' || mainCheckType === '冰') &&
        bossAbilities.includes('厚脂肪')
      ) {
        halfDamagePenalty = 18;
        trapAlerts.push(
          `减伤提示：${bossEntry?.nameZh}可能携带「厚脂肪」，火/冰系伤害减半。`
        );
      } else if (mainCheckType === '火' && (bossAbilities.includes('耐热') || bossAbilities.includes('水泡'))) {
        const halfAb = bossAbilities.includes('水泡') ? '水泡' : '耐热';
        halfDamagePenalty = 16;
        trapAlerts.push(
          `减伤提示：${bossEntry?.nameZh}可能携带「${halfAb}」，火系伤害减半。`
        );
      } else if (
        mainCheckType === '幽灵' &&
        (bossAbilities.includes('清净之盐') || bossAbilities.includes('洁净之盐'))
      ) {
        halfDamagePenalty = 18;
        trapAlerts.push(
          `减伤提示：${bossEntry?.nameZh}可能携带「洁净之盐」，幽灵系伤害减半。`
        );
      }
    }

    let pranksterBlocked = false;
    if (traits.isPrankster && (teraType === '恶' || bossBaseTypes.includes('恶'))) {
      pranksterBlocked = true;
      if (teraType === '恶' && traits.role === 'dedicated_support') {
        redReasons.push('恶作剧之心对太晶恶无效(0×)');
      }
      trapAlerts.push(
        '特性限制：我方「恶作剧之心」先手对敌变化招对恶系/太晶恶 Boss 无效。'
      );
    }

    // 综合评分计算
    let score = 50 - halfDamagePenalty + levelEval.scoreDelta;
    for (const lr of levelEval.reasons) {
      if (!reasons.includes(lr)) reasons.push(lr);
    }
    for (const lc of levelEval.cautionNotes) {
      cautionNotes.push(lc);
    }
    if (hasPossibleImmunityTrap) score -= 42;
    if (pranksterBlocked) score -= 35;

    if (traits.role === 'dedicated_support') {
      score += playMode === 'online' ? 36 : 12;
      reasons.push(playMode === 'online' ? '联机辅助保排' : '辅助定位');
    } else if (primaryTeraAtkMult >= 2) {
      if (pokemon.teraType === '星晶') {
        if (traits.hasContraryBoost) {
          score += 36;
          reasons.push('唱反调+星晶爆发反升双攻');
          cautionNotes.push(
            '唱反调配合星晶「太晶爆发」可边破盾边+1双攻；注意清特性回合暂停盲点自降招'
          );
        } else {
          score += 22;
          reasons.push('星晶兜底(需3珠开太晶)');
          cautionNotes.push(
            '兜底定位：星晶需先攒满 3 珠开太晶且每发星晶爆发自降双攻，有专精克制打手时请优先使用专精手'
          );
        }
      } else {
        const isNativeStab = pokemon.types.includes(pokemon.teraType as PokemonType);
        score += isNativeStab ? 58 : 52;
        reasons.push(
          `2×克制${teraType} · ${isNativeStab ? '双本' : '太晶'}0.75×破盾`
        );
      }
    } else if (usingOffTeraMove && bestOffensiveMult >= 2) {
      score += 18;
      reasons.push(`副招${bestNonStellarType} 2×克制(破盾×0.35)`);
      if (primaryTeraAtkMult === 0) {
        cautionNotes.push(
          `本命太晶[${pokemon.teraType}]对[${teraType}] 0×无效，严禁点${pokemon.teraType}招，仅可点${bestNonStellarType}招`
        );
      }
    } else if (primaryTeraAtkMult === 1) {
      const isNativeStab = pokemon.types.includes(pokemon.teraType as PokemonType);
      score += isNativeStab ? 20 : 14;
      reasons.push('1×等倍本系 · 0.75×破盾');
    } else if (primaryTeraAtkMult === 0.5) {
      score -= 32;
      cautionNotes.push(`主太晶[${pokemon.teraType}]被[${teraType}] 0.5×抵抗`);
    }

    let immuneCount = 0;
    let resistCount = 0;
    for (const bt of bossAttackTypes) {
      const m = getTypeEffectiveness(bt, pokemon.types, {
        defenderAbilities: myDefAbilities,
      });
      if (m === 0) {
        immuneCount++;
        score += 14;
        reasons.push(`0×免疫${bt}`);
      } else if (m <= 0.25) {
        resistCount++;
        score += 12;
        reasons.push(`0.25×抗${bt}`);
      } else if (m <= 0.5) {
        resistCount++;
        score += 7;
        reasons.push(`0.5×抗${bt}`);
      }
    }
    if (immuneCount === 0 && resistCount === 0 && maxIncoming <= 1) {
      reasons.push('全本系1×无弱点');
    }

    if (newlyExposedPostTera.length > 0 && preTeraWeakTypes.length === 0) {
      score -= 10;
      cautionNotes.push(
        `开[${pokemon.teraType}]太晶后会变为弱[${newlyExposedPostTera.join('/')}]，建议攒够斩杀线再开太晶`
      );
    }

    // Boss 反制特性矩阵
    const bossPunishesDrops =
      bossAntiDropMatches.length > 0 || bossHasContrary;

    if (bossPunishesDrops) {
      const label = bossHasContrary
        ? '唱反调'
        : bossAntiDropMatches.join('/');
      if (traits.hasAnyBossStatDrop) {
        score -= 28;
        trapAlerts.push(
          `严禁降能力招：Boss具「${label}」，切勿使用酸液炸弹/金属音/刺耳声/假哭/泼冷水/广域破坏/猛扑/大声咆哮。`
        );
      }
      if (traits.usesSelfBuff && !traits.hasPierceDefDrop) {
        score += 16;
        reasons.push(`纯自强化避开${label}`);
      }
    }

    if (bossHasUnaware) {
      if (hasMoldBreaker) {
        score += 22;
        reasons.push('破格无视敌方纯朴(开太晶前生效)');
        cautionNotes.push('打纯朴Boss提示：开火太晶后破格会变为面影辉映(+1物攻)，剑舞流注意节奏');
      } else if (traits.usesSelfBuff && !traits.hasPierceDefDrop && !traits.hasStatusDefDrop) {
        score -= 46;
        trapAlerts.push(
          '纯朴限制：Boss具「纯朴」无视我方腹鼓/剑舞/诡计/冥想强化，纯自强化效率极低。'
        );
      } else if (
        (traits.hasPierceDefDrop && teraType !== '钢') ||
        (traits.hasStatusDefDrop && !bossHasMagicBounce && !bossHasGoodAsGold)
      ) {
        if (!bossPunishesDrops) {
          score += 28;
          reasons.push('降敌方防御无视纯朴');
        }
      }
    }

    // 降雨特性（盖欧卡等）：水系输出 ×1.5 且削弱火系打击面
    if (traits.cleanAbility === '降雨') {
      if (pokemon.teraType === '水' && !hasWeatherConflict) {
        score += 10;
        reasons.push('降雨水招×1.5');
      }
      if (bossAttackTypes.includes('火')) {
        score += 6;
        reasons.push('雨天火伤减半');
      }
      if (hasWeatherConflict) {
        score += 10;
        reasons.push('降雨抢占天气');
      }
    }

    // 持久力扑击手（铝钢桥龙等）：挨打自动叠物防，物理与多段攻击坑首选
    if (traits.cleanAbility === '持久力' && traits.role === 'body_press_tank') {
      score += 6;
      reasons.unshift('物理/多段坑首选');
    }

    // 妖精皮肤特攻手（仙子伊布等）：巨声 108 威力妖精本系，高特耐单刷首选
    if (traits.cleanAbility === '妖精皮肤' && traits.role === 'special_attacker') {
      if (pokemon.teraType === '妖精' && primaryTeraAtkMult >= 2) {
        score += 10;
        reasons.unshift('高特耐单刷首选');
      } else {
        score += 4;
        reasons.push('妖精皮肤巨声1.2×');
      }
    }

    // 纯朴 + 闪焰高歌特攻手（骨纹巨声鳄等）：无视 Boss 强化、边破盾边叠特攻
    const hasTorchSong = pokemon.moves.some((m) => m.includes('闪焰高歌'));
    if (traits.cleanAbility === '纯朴' && hasTorchSong) {
      if (primaryTeraAtkMult >= 2) {
        score += 8;
        reasons.unshift('纯朴防强化首选');
      } else if (usingOffTeraMove && bestNonStellarType === '幽灵' && bestOffensiveMult >= 2) {
        score += 8;
        reasons.unshift('闪焰高歌叠特攻后暗影球输出');
      } else {
        score += 4;
        reasons.push('纯朴防强化');
      }
    }

    // 恶/钢不服输单刷核心（闪光仆刀将军等）：免疫超能/抗幽灵且不弱妖精
    if (
      pokemon.types.includes('恶') &&
      pokemon.types.includes('钢') &&
      traits.cleanAbility === '不服输' &&
      primaryTeraAtkMult >= 2
    ) {
      score += 8;
      reasons.unshift('不服输反强化 · 不弱妖精');
    }

    // 技师太晶虫（巨钳螳螂-虫）：90威力虫咬偷树果 + 猛扑穿盾降攻
    if (
      pokemon.teraType === '虫' &&
      traits.cleanAbility === '技术高手' &&
      pokemon.moves.some((m) => m.includes('虫咬')) &&
      primaryTeraAtkMult >= 2
    ) {
      score += 6;
      reasons.push('技师虫咬90威力偷树果');
    }

    // 厄诡椪换戴面具提示标签
    if (pokemon.ogerponMaskMode && pokemon.ogerponMaskMode !== 'auto') {
      const mSpec = OGERPON_MASKS[pokemon.ogerponMaskMode];
      if (mSpec) {
        reasons.unshift(`佩戴${mSpec.shortLabel}`);
      }
    }

    // 携带道具实战加成、续航与冲突校验
    const itemEval = evaluateRaidItemImpact(pokemon, {
      teraType,
      starLevel,
      hasSleep,
      hasBreakingSwipe,
      hasHighSpa,
      hasClearSmog,
      hasContactPunish,
      isNullifySensitiveAbility: NULLIFY_SENSITIVE_ABILITIES.has(traits.cleanAbility),
    });
    score += itemEval.scoreDelta;
    for (const r of itemEval.reasons) {
      if (!reasons.includes(r)) reasons.push(r);
    }
    for (const w of itemEval.warnings) {
      cautionNotes.push(w);
    }

    // 魔法镜反变化：反弹 Boss 催眠/挑衅/鬼火/假哭等一切变化招，单刷极稳
    if (traits.hasMagicBounce) {
      score += 8;
      if (!hasSleep && !hasWillOWisp) {
        reasons.push('魔法镜反弹变化干扰');
      }
    }

    // 冥想/强化 + 辅助力量爆发体系
    if (traits.hasStoredPowerCombo && bestOffensiveMult >= 1 && !bossHasUnaware && !hasClearSmog) {
      score += 6;
      reasons.push('冥想+辅助力量叠层爆发');
    }

    // 自带高额吸血续航招（如吸取之吻 75% 吸血），6★ 站场极稳（未带贝壳之铃/节拍器时单独高亮标签）
    if (traits.hasDrainSustain && starLevel === '6star' && !pokemon.item.includes('贝壳之铃')) {
      score += 4;
      if (!pokemon.item.includes('节拍器') && pokemon.moves.some((m) => m.includes('吸取之吻'))) {
        reasons.push('吸取之吻高额吸血续航');
      }
    }

    if (bossHasMagicBounce || bossHasGoodAsGold) {
      const bounceLabel = bossHasMagicBounce ? '魔法镜反弹' : '黄金之躯免疫';
      if (traits.hasPureStatusMoveOnBoss) {
        score -= 14;
        trapAlerts.push(
          `${bounceLabel}：切勿点挑衅/金属音/刺耳声/假哭，仅可用酸液炸弹或纯自我强化。`
        );
      }
      if (traits.hasPierceDefDrop && teraType !== '钢' && !bossPunishesDrops) {
        score += 16;
        reasons.push(`酸液炸弹无视${bossHasMagicBounce ? '魔法镜' : '黄金之躯'}`);
      }
    }

    if (
      bossHasBulletproof &&
      pokemon.moves.some(
        (m) =>
          m.includes('酸液炸弹') || m.includes('暗影球') || m.includes('污泥炸弹')
      )
    ) {
      score -= 14;
      trapAlerts.push(
        `防弹提示：${bossEntry?.nameZh}若为「防弹」特性会免疫酸液炸弹/暗影球/污泥炸弹。`
      );
    }

    // 穿盾招式与物特防针对
    let shieldAdvice = `太晶[${pokemon.teraType}]破盾系数 ×${shieldMultiplier.toFixed(2)}`;
    if (traits.hasPierceDefDrop) {
      if (teraType === '钢' && pokemon.moves.some((m) => m.includes('酸液炸弹'))) {
        score -= 8;
        cautionNotes.push(
          'Boss为钢太晶，免疫毒系「酸液炸弹」(0×)，请改用冥想/诡计直伤'
        );
        shieldAdvice += ' · 钢太晶免疫酸液炸弹';
      } else if (!bossPunishesDrops) {
        score += 10;
        reasons.push('穿盾降2级特防');
        shieldAdvice += ' · 穿盾降防生效';
      }
    } else if (traits.hasPierceAtkDrop && !bossPunishesDrops) {
      score += 7;
      reasons.push('穿盾降攻减伤');
      shieldAdvice += ' · 穿盾降攻生效';
    }
    if (pokemon.shieldBlockedMoves && pokemon.shieldBlockedMoves.length > 0) {
      shieldAdvice += `（开盾后 ${pokemon.shieldBlockedMoves.join('/')} 失效）`;
    }

    if (bossDefBias === 'prefer_special') {
      if (traits.role === 'special_attacker') {
        score += 16;
        reasons.push('针对薄弱特防');
      } else if (traits.role !== 'dedicated_support') {
        score -= 8;
        cautionNotes.push('Boss物防显著高于特防，物理破盾较慢');
      }
    } else if (bossDefBias === 'prefer_physical') {
      if (traits.role === 'physical_attacker' || traits.role === 'body_press_tank') {
        score += 16;
        reasons.push('针对薄弱物防');
      } else if (traits.role === 'special_attacker') {
        if (traits.hasPsyshock) {
          score += 6;
          cautionNotes.push('Boss特防高，可选「精神冲击」按物防结算伤害');
        } else if (traits.hasPierceDefDrop && teraType !== '钢' && !bossPunishesDrops) {
          score -= 2;
          cautionNotes.push('Boss特防高，先连喷酸液炸弹降满特防再输出');
        } else {
          score -= 10;
          cautionNotes.push('Boss特防显著高于物防');
        }
      }
    }

    // 自动高危技能应对加减权
    if (isFoulPlayActive) {
      if (traits.role === 'body_press_tank') {
        score += 26;
        reasons.push('扑击不拉物攻完克欺诈');
      } else if (traits.role === 'special_attacker') {
        score += 20;
        reasons.push('低物攻不怕欺诈');
      }
    }

    if (hasSleep) {
      if (traits.hasMagicBounce) {
        score += 26;
        reasons.splice(Math.min(1, reasons.length), 0, '魔法镜反弹催眠/哈欠/孢子');
      } else if (traits.isStatusImmune || traits.hasElectricTerrain) {
        score += 26;
        reasons.push(
          traits.hasElectricTerrain ? '电场地防一切地面睡眠' : '特性免疫催眠'
        );
      } else if (traits.hasMistyTerrain) {
        score += 22;
        reasons.push('薄雾场地防睡眠与异常');
      } else if (traits.isPowderImmune) {
        score += 24;
        reasons.push('草系免孢子/催眠粉');
      } else {
        score -= 14;
        cautionNotes.push(
          '该坑含催眠干扰：防孢子粉可临时换戴「防尘护目镜」，防哈欠需靠场地或应援'
        );
      }
    }

    if (hasClearSmog) {
      if (traits.usesSelfBuff && !traits.hasPierceDefDrop) {
        score -= 24;
        cautionNotes.push(
          '该Boss常带黑雾/清除之烟清我方强化，切勿贪多段强化，优先直伤攒珠'
        );
      }
      if (traits.hasPierceDefDrop && teraType !== '钢' && !bossPunishesDrops) {
        score += 20;
        reasons.push('穿盾降特防不怕清除之烟');
      } else if (
        !traits.hasBellyDrum &&
        (traits.cleanAbility === '强子引擎' ||
          traits.cleanAbility === '古代活性' ||
          traits.cleanAbility === '技术高手' ||
          traits.cleanAbility === '锋锐' ||
          traits.cleanAbility === '心眼')
      ) {
        score += 14;
        reasons.push('即时高倍率不依赖慢强化');
      }
    }

    if (hasWeatherConflict) {
      if (traits.hasHydroSteam) {
        score += 20;
        reasons.push('水蒸气在晴天下反增×1.5');
      }
      if (traits.clearsWeatherTerrainOnTera) {
        if (playMode === 'solo') {
          score += 12;
          reasons.push('归零化境清敌方天气');
        } else {
          score -= 12;
          cautionNotes.push(
            '联机注意：开星晶触发「归零化境」会一并清掉队友密勒顿的电气场地与戟脊龙的下雪'
          );
        }
      }
    }

    if (hasWillOWisp) {
      if (traits.hasMagicBounce && !pokemon.types.includes('火')) {
        score += 18;
        reasons.splice(Math.min(1, reasons.length), 0, '魔法镜反弹鬼火');
      } else if (traits.isBurnImmune) {
        score += 18;
        reasons.push('免疫鬼火烧伤');
      } else if (traits.role === 'special_attacker') {
        score += 8;
        reasons.push('特攻不怕烧伤减物攻');
      } else {
        score -= 22;
        cautionNotes.push('该Boss常带鬼火，物理/扑击手烧伤后伤害减半，注意挂薄雾场地或应援');
      }
    }

    if (hasBreakingSwipe) {
      if (traits.cleanAbility === '不服输' || traits.cleanAbility === '好胜') {
        score += 22;
        reasons.push(`${traits.cleanAbility}反制降攻`);
      } else if (traits.cleanAbility === '镜甲' || traits.role === 'body_press_tank') {
        score += 20;
        reasons.push('镜甲/扑击无视降物攻');
      } else if (traits.hasAlwaysCrit || traits.hasContraryBoost) {
        score += 18;
        reasons.push('必暴击/唱反调无视降攻');
      } else if (traits.hasFocusEnergy) {
        score += 14;
        reasons.push('聚气暴击防威吓');
      } else if (traits.role === 'special_attacker') {
        score += 10;
        reasons.push('特攻无视威吓/广域破坏');
      } else {
        score -= 16;
        cautionNotes.push('该Boss含威吓或降攻招式，普通物攻手易受压制');
      }
    }

    if (hasContactPunish && !traits.isMultiHitContact) {
      if (traits.role === 'special_attacker') {
        score += 16;
        reasons.push('远程特攻不触发接触惩罚');
      } else if (hasPunchingMoveProtectedByGlove(pokemon)) {
        // 携带「拳击手套」的拳类招式变为非接触，无视接触惩罚（加分已在 evaluateRaidItemImpact 中计入）
      } else {
        score -= 18;
        trapAlerts.push(
          `接触惩罚：Boss具「${bossContactPunishMatches.join('/') || '反伤/持久力'}」，近身物理接触易吃反伤或帮 Boss 叠物防（拳类打手可换戴「拳击手套」规避反伤）。`
        );
      }
    }

    const myStats = getRosterBaseStats(pokemon);
    // 唱反调 Boss（如君主蛇飞叶风暴）越打特攻越高，等同高特攻压制
    const bossContrarySpecialThreat =
      bossHasContrary &&
      bossEntry &&
      (bossEntry.types.includes('草') || bossEntry.baseStats.spa >= bossEntry.baseStats.atk);
    const effectiveHighSpa = hasHighSpa || Boolean(bossContrarySpecialThreat);

    if (hasHighAtk) {
      if (traits.role === 'body_press_tank' || pokemon.moves.some((m) => m.includes('铁壁'))) {
        score += 16;
        reasons.push('高物防抗住物理重炮');
      } else if (pokemon.moves.some((m) => m.includes('下雪')) && pokemon.types.includes('冰')) {
        score += 12;
        reasons.push('下雪冰系物防×1.5');
      } else if (myStats && myStats.def <= 65 && postTeraMaxIncoming >= 1) {
        score -= 22;
        cautionNotes.push(`物防仅${myStats.def}，面对高物攻Boss易被重创，慎上`);
      } else if (myStats && myStats.def <= 75 && traits.hasBellyDrum && postTeraMaxIncoming >= 1) {
        score -= 14;
        cautionNotes.push(`物防仅${myStats.def}且未抗住本系，慎点腹鼓自扣半血`);
      }
    }

    if (effectiveHighSpa) {
      if (
        traits.role === 'special_attacker' &&
        pokemon.moves.some((m) => m.includes('冥想') || m.includes('生命水滴'))
      ) {
        score += 10;
      }
      if (traits.hasPierceSpaDrop && !bossPunishesDrops) {
        score += 10;
        reasons.splice(
          Math.min(1, reasons.length),
          0,
          pokemon.moves.some((m) => m.includes('魔法火焰'))
            ? '魔法火焰穿盾降敌特攻'
            : '穿盾降敌特攻压制'
        );
      }
      if (myStats && myStats.spd <= 70 && postTeraMaxIncoming >= 1) {
        // 如铁臂膀(SpD 68)、铝钢桥龙(SpD 65)在开太晶后仍未抗住高特攻/唱反调Boss时大幅扣分
        score -= traits.hasBellyDrum ? 24 : 14;
        cautionNotes.push(
          traits.hasBellyDrum
            ? `特防仅${myStats.spd}且未抗住特攻本系，面对高特攻/唱反调慎开腹鼓`
            : `特防偏低(${myStats.spd})，面对高特攻压制掉血较快`
        );
      } else if (myStats && myStats.spd >= 90 && postTeraMaxIncoming <= 0.5) {
        score += 8;
      }
    }

    if (starLevel !== '6star' && traits.isMultiHitContact && redReasons.length === 0) {
      score += 38;
      reasons.push(starLevel === '34star' ? '3–4★速刷清场' : '5★脆皮速刷');
    }

    if (pokemon.teraType === '星晶' && traits.clearsWeatherTerrainOnTera) {
      if (playMode === 'online') {
        score -= 36;
        cautionNotes.push(
          '联机慎选：星晶攒珠偏慢且归零化境会清掉队友天气/场地，仅作极端兜底'
        );
      } else {
        score -= 10;
        reasons.push('仅作死局兜底');
      }
    }

    let abilityNullifyWarning: string | undefined;
    if (
      NULLIFY_SENSITIVE_ABILITIES.has(traits.cleanAbility) &&
      !pokemon.item.includes('特性护具')
    ) {
      abilityNullifyWarning = `Boss 清我方强化后的下一回合「${traits.cleanAbility}」会短暂失效 1 次，建议该回合用啦啦应援或守住过渡（或携带「特性护具」永久免疫清特性）。`;
    }

    const autoRotation = deriveRaidMoveRotation(pokemon, {
      teraType,
      bossPunishesDrops,
      bossHasUnaware,
      bossHasMagicBounceOrGold: bossHasMagicBounce || bossHasGoodAsGold,
      usingOffTeraMove,
      bestOffTeraType: bestNonStellarType,
    });

    const baseItem: Omit<RaidRecommendationItem, 'tier' | 'stars'> = {
      pokemon,
      score,
      reasons: reasons.slice(0, 5),
      redReasons,
      trapAlerts,
      cautionNotes,
      abilityNullifyWarning,
      autoRotation,
      shieldAdvice,
      maxIncomingMultiplier: maxIncoming,
      postTeraMaxIncomingMultiplier: postTeraMaxIncoming,
      washedWeaknesses,
      bestOffensiveMultiplier: bestOffensiveMult,
      shieldMultiplier,
    };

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
          wt === teraType ? `${m}×弱太晶${wt}` : `${m}×弱原属性${wt}`;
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

    if (preTeraWeakTypes.length === 1 && maxIncoming === 2) {
      const weakType = preTeraWeakTypes[0];
      const weakLabel =
        weakType === teraType
          ? `2×弱太晶${weakType}`
          : `2×弱原属性${weakType}`;

      let orangeScore = score - 15;
      const orangeReasons = [...reasons];
      let survivalBanner = `前 3 回合注意保命：初始 ${weakLabel}，建议开局挂「硬硬防守」应援稳住血线。`;

      if (washedWeaknesses.includes(weakType) && postTeraMaxIncoming <= 1) {
        orangeScore += 36;
        orangeReasons.unshift(`开太晶${pokemon.teraType}洗掉${weakType}弱点`);
        survivalBanner = `前 3 回合注意保命：初始 ${weakLabel}，攒满 3 珠开启「太晶${pokemon.teraType}」后即可洗掉该弱点。`;
      }

      if (bossOffenseWeakSide !== 'equal') {
        orangeScore += 14;
        orangeReasons.push(
          bossOffenseWeakSide === 'special_weaker'
            ? 'Boss特攻偏低可扛'
            : 'Boss物攻偏低可扛'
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

    const hasTrueTera2x =
      pokemon.teraType !== '星晶' && primaryTeraAtkMult >= 2;

    if (
      (hasTrueTera2x && !hasPossibleImmunityTrap && score >= 74) ||
      (traits.role === 'dedicated_support' && playMode === 'online' && score >= 82)
    ) {
      const stars = score >= 106 ? 5 : 4;
      greenPool.push({
        ...baseItem,
        tier: 'green',
        stars,
      });
    } else if (bestOffensiveMult >= 1 || traits.role === 'dedicated_support') {
      const stars = pokemon.teraType === '星晶' && primaryTeraAtkMult >= 2 ? 4 : 3;
      yellowPool.push({
        ...baseItem,
        tier: 'yellow',
        stars,
      });
    } else {
      yellowPool.push({
        ...baseItem,
        tier: 'yellow',
        score: score - 25,
        stars: 2,
      });
    }
  }

  const sortByScore = (a: RaidRecommendationItem, b: RaidRecommendationItem) =>
    b.score - a.score || a.pokemon.order - b.pokemon.order;

  greenPool.sort(sortByScore);
  yellowPool.sort(sortByScore);
  orangeCandidates.sort(sortByScore);

  // 厄诡椪唯一性去重：同一只厄诡椪四面具展开后，仅保留表现最优的 1 种面具形态参与推荐！
  let ogerponClaimed = false;
  const dedupeOgerponPool = (pool: RaidRecommendationItem[]) =>
    pool.filter((item) => {
      if (!isOgerponVariantId(item.pokemon.id)) return true;
      if (!ogerponClaimed) {
        ogerponClaimed = true;
        return true;
      }
      return false;
    });

  const finalGreenPool = dedupeOgerponPool(greenPool);
  const finalYellowPool = dedupeOgerponPool(yellowPool);
  const finalOrangeCandidates = dedupeOgerponPool(orangeCandidates);
  const finalRedPool = redPool.filter((item) => {
    if (!isOgerponVariantId(item.pokemon.id)) return true;
    if (!ogerponClaimed) {
      ogerponClaimed = true;
      return true;
    }
    return false;
  });

  const topRecommendations: RaidRecommendationItem[] = [];

  for (const g of finalGreenPool.slice(0, 3)) {
    topRecommendations.push(g);
  }

  if (topRecommendations.length < 3 && finalYellowPool.length > 0) {
    const needed = 3 - topRecommendations.length;
    for (let i = 0; i < Math.min(needed, finalYellowPool.length); i++) {
      const promoted: RaidRecommendationItem = {
        ...finalYellowPool[i],
        promotedFallback: 'deadlock_yellow',
        reasons: ['死局兜底', ...finalYellowPool[i].reasons].slice(0, 4),
      };
      finalYellowPool[i] = promoted;
      topRecommendations.push(promoted);
    }
  }

  let orangeList: RaidRecommendationItem[] = [];
  if (
    finalGreenPool.length + finalYellowPool.length < 3 &&
    finalOrangeCandidates.length > 0
  ) {
    const needed = 3 - (finalGreenPool.length + finalYellowPool.length);
    const triggered = finalOrangeCandidates.slice(0, needed).map((item) => ({
      ...item,
      tier: 'orange' as RaidTier,
      promotedFallback: 'extreme_orange' as const,
      reasons: ['极端强打', ...item.reasons].slice(0, 4),
    }));
    orangeList = triggered;
    topRecommendations.push(...triggered);

    for (const rest of finalOrangeCandidates.slice(needed)) {
      finalRedPool.push({
        ...rest,
        tier: 'red',
        stars: 0,
      });
    }
  } else {
    for (const oc of finalOrangeCandidates) {
      finalRedPool.push({
        ...oc,
        tier: 'red',
        stars: 0,
      });
    }
  }

  if (topRecommendations.length === 0 && finalRedPool.length > 0) {
    finalRedPool.sort(
      (a, b) => a.maxIncomingMultiplier - b.maxIncomingMultiplier
    );
    const emergency: RaidRecommendationItem = {
      ...finalRedPool[0],
      tier: 'orange',
      promotedFallback: 'extreme_orange',
      survivalBanner: '当前启用名单均存在明显克制，请前往我的队伍开启或补充主力。',
    };
    orangeList = [emergency];
    topRecommendations.push(emergency);
  }

  finalRedPool.sort(
    (a, b) =>
      b.maxIncomingMultiplier - a.maxIncomingMultiplier ||
      a.pokemon.order - b.pokemon.order
  );

  const environmentTips: string[] = [
    '攻防分离：Boss 挨打仅看单一「太晶属性 + 原特性」；进攻端同时享有「原属性1 + 原属性2 + 太晶属性」本系加成。',
    '破盾乘区：未太晶 ×0.20；太晶后非同属性招 ×0.35；太晶后同属性招及星晶爆发 ×0.75。',
    '啦啦应援（冲冲猛攻 / 硬硬防守）为独立乘区且不吃清强化；造成 ≥1 伤害才充能太晶珠。',
  ];
  if (hasSleep) {
    environmentTips.unshift(
      '催眠对策：草系或临时换戴「防尘护目镜」可免疫蘑菇孢子/催眠粉；电气场地与薄雾场地可防哈欠。'
    );
  }

  return {
    topRecommendations,
    greenList: finalGreenPool,
    yellowList: finalYellowPool,
    orangeList,
    redList: finalRedPool,
    bossDefenseHint,
    globalTrapBanners,
    environmentTips,
  };
}
