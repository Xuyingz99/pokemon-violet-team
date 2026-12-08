import { PokemonType, RosterPokemon, TeraType } from '../types/pokemon';
import { ALL_POKEMON_TYPES, getTypeEffectiveness } from './typeChart';
import { evaluateRaidMatchup } from './raidEngine';
import { BUILTIN_ROSTER_SPRITE_ID } from '../components/PokemonAvatar';

/** 硬性排除名单（用户明确不使用，无论缺口如何绝不推荐） */
export const EXCLUDED_CANDIDATE_NAMES = new Set([
  '超梦',
  '月亮伊布',
  '电肚蛙',
  '梦幻',
  '杖尾鳞甲龙',
]);
export const EXCLUDED_CANDIDATE_SPRITE_IDS = new Set([150, 197, 939, 151, 784]);

export type MechanismGapId =
  | 'grass_special'
  | 'non_fire_unaware'
  | 'magic_bounce'
  | 'ground_special'
  | 'dark_ghost_special'
  | 'fighting_special'
  | 'sun_water_counter'
  | 'rain_setter'
  | 'electric_terrain'
  | 'body_press_tank'
  | 'status_immune_attacker';

export interface MechanismGapInfo {
  id: MechanismGapId;
  label: string;
  detail: string;
}

export interface ReinforcementCandidateSpec {
  id: string;
  spriteId: number;
  nameZh: string;
  types: PokemonType[];
  teraType: TeraType;
  damageClass: 'physical' | 'special';
  ability: string;
  nature: string;
  evs: string;
  item: string;
  moves: string[];
  /** 主打击面属性（用于匹配当前队伍 18 属性物/特缺口） */
  offensiveTypes: PokemonType[];
  /** 可填补的高难 6★ 机制标签 */
  mechanisms: MechanismGapId[];
  /** 基础战术简介 */
  corePitch: string;
}

export interface DynamicReinforcementItem {
  candidate: ReinforcementCandidateSpec;
  gainScore: number;
  /** 动态生成的精准补强理由（直接对应当前队伍的实时缺口） */
  dynamicReasons: string[];
  /** 直接补齐的 0 覆盖属性 */
  filledZeroTypes: PokemonType[];
  /** 直接补齐的薄弱单维属性 */
  filledThinTypes: PokemonType[];
  /** 直接补齐的高难机制标签 */
  filledMechanismLabels: string[];
}

export interface GapAnalysisReport {
  enabledCount: number;
  physicalZeroTypes: PokemonType[];
  specialZeroTypes: PokemonType[];
  physicalThinTypes: PokemonType[];
  specialThinTypes: PokemonType[];
  mechanismGaps: MechanismGapInfo[];
  recommendations: DynamicReinforcementItem[];
}

const MECHANISM_LABELS: Record<MechanismGapId, { label: string; detail: string }> = {
  grass_special: {
    label: '草系特攻缺口',
    detail: '当前缺少草太晶特攻手，面对高物防/威吓的水/地面/岩石坑特攻端缺少草系破盾点',
  },
  non_fire_unaware: {
    label: '非火系纯朴防强化',
    detail: '火系纯朴怕水/地/岩，缺少非火系纯朴手应对水/地/岩高危强化 Boss',
  },
  magic_bounce: {
    label: '魔法镜反异常/变化',
    detail: '缺少魔法镜特性打手直接反弹 Boss 蘑菇孢子、挑衅、撒娇与诡计干扰',
  },
  ground_special: {
    label: '地面系特攻缺口',
    detail: '当前电/火/毒/钢坑缺少本命地面特攻手（高物防电/钢坑易卡手）',
  },
  dark_ghost_special: {
    label: '恶/幽灵特攻缺口',
    detail: '当前超能/幽灵太晶坑缺少本命太晶恶或太晶幽灵特攻大核',
  },
  fighting_special: {
    label: '格斗系特攻缺口',
    detail: '当前一般/恶/冰/钢/岩坑缺少格斗特攻手应对高物防或鬼火物理干扰坑',
  },
  sun_water_counter: {
    label: '晴天火坑水蒸气对策',
    detail: '缺少在敌方大晴天下反增威力的水蒸气特攻手，易被晴天火 Boss 压制水招',
  },
  rain_setter: {
    label: '降雨天气控场',
    detail: '缺少出场自动降雨改写天气并强化水系输出的天气大核',
  },
  electric_terrain: {
    label: '电气场地防睡引擎',
    detail: '缺少强子引擎/电气场地自动防睡眠与拉高电系爆发的核心',
  },
  body_press_tank: {
    label: '物防扑击铁壁',
    detail: '缺少按物防结算的铁壁扑击手，遇欺诈与高物攻威吓坑容错不足',
  },
  status_immune_attacker: {
    label: '全异常免疫特攻',
    detail: '缺少黄金之躯/洁净之盐类免疫催眠/鬼火/挑衅的稳态核心',
  },
};

/**
 * 内置高实战价值 6★ 候选补强池（严格不含超梦、月亮伊布、电肚蛙、梦幻、杖尾鳞甲龙）
 */
export const REINFORCEMENT_CANDIDATE_POOL: ReinforcementCandidateSpec[] = [
  {
    id: 'cand-serperior',
    spriteId: 497,
    nameZh: '君主蛇',
    types: ['草'],
    teraType: '草',
    damageClass: 'special',
    ability: '唱反调（梦特）',
    nature: '内敛（+特攻 -物攻）',
    evs: 'HP 252 / 特攻 252 / 物防 4',
    item: '贝壳之铃',
    moves: ['飞叶风暴', '终极吸取', '胃液 / 挑衅', '青草场地 / 大蛇瞪眼'],
    offensiveTypes: ['草'],
    mechanisms: ['grass_special'],
    corePitch: '唱反调飞叶风暴边打边 +2 特攻，不浪费强化回合、天然免疫蘑菇孢子，完克高物防水/地/岩坑。',
  },
  {
    id: 'cand-sinistcha',
    spriteId: 1013,
    nameZh: '来悲粗茶',
    types: ['草', '幽灵'],
    teraType: '草',
    damageClass: 'special',
    ability: '耐热（梦特）',
    nature: '内敛（+特攻 -物攻）',
    evs: 'HP 252 / 特攻 252 / 物防 4',
    item: '贝壳之铃',
    moves: ['刷刷茶炮', '诡计', '反射壁', '力量吸取 / 暗影球'],
    offensiveTypes: ['草', '幽灵'],
    mechanisms: ['grass_special'],
    corePitch: '106 高物防 + 刷刷茶炮吸血兼烧伤压物攻，耐热抵消火弱点，物理水/地/岩坑站桩永动机。',
  },
  {
    id: 'cand-sandy-shocks',
    spriteId: 989,
    nameZh: '沙铁皮',
    types: ['电', '地面'],
    teraType: '地面',
    damageClass: 'special',
    ability: '古代活性',
    nature: '内敛（+特攻 -物攻）',
    evs: 'HP 252 / 特攻 252 / 特防 4',
    item: '贝壳之铃',
    moves: ['大地之力', '金属音', '电气场地 / 重力', '十万伏特 / 抛物面充电'],
    offensiveTypes: ['地面'],
    mechanisms: ['ground_special', 'electric_terrain'],
    corePitch: '地面系稀缺特攻大核，免疫电系且带金属音破盾，完美填补高物防电/钢/毒太晶坑特攻空白。',
  },
  {
    id: 'cand-landorus',
    spriteId: 645,
    nameZh: '土地云（化身）',
    types: ['地面', '飞行'],
    teraType: '地面',
    damageClass: 'special',
    ability: '强行（梦特）',
    nature: '内敛（+特攻 -物攻）',
    evs: 'HP 252 / 特攻 252 / 特防 4',
    item: '生命宝珠 / 贝壳之铃',
    moves: ['大地之力', '冥想', '淤泥波 / 气合弹', '挑衅 / 沙暴'],
    offensiveTypes: ['地面'],
    mechanisms: ['ground_special'],
    corePitch: '强行大地之力自带 1.3× 爆发且免疫电与地面，轻松攻克高物防电/毒/岩/钢坑。',
  },
  {
    id: 'cand-hydreigon',
    spriteId: 635,
    nameZh: '三首恶龙',
    types: ['恶', '龙'],
    teraType: '恶',
    damageClass: 'special',
    ability: '飘浮',
    nature: '内敛（+特攻 -物攻）',
    evs: 'HP 252 / 特攻 252 / 特防 4',
    item: '贝壳之铃',
    moves: ['恶之波动', '诡计', '大声咆哮', '挑衅 / 暗影球'],
    offensiveTypes: ['恶'],
    mechanisms: ['dark_ghost_special'],
    corePitch: '恶系特攻大核：免疫超能与地面、0.5× 抗幽灵，诡计 + 大声咆哮填补超能/幽灵坑特攻空白。',
  },
  {
    id: 'cand-chi-yu',
    spriteId: 1004,
    nameZh: '古玉鱼',
    types: ['恶', '火'],
    teraType: '恶',
    damageClass: 'special',
    ability: '灾祸之玉',
    nature: '内敛（+特攻 -物攻）',
    evs: 'HP 252 / 特攻 252 / 物防 4',
    item: '贝壳之铃',
    moves: ['恶之波动', '诡计', '大声咆哮', '喷射火焰 / 挑衅'],
    offensiveTypes: ['恶', '火'],
    mechanisms: ['dark_ghost_special'],
    corePitch: '灾祸之玉自带全队特防 -25% 光环（单刷等效穿盾增伤），135 特攻恶波轰穿高物防超能/幽灵坑。',
  },
  {
    id: 'cand-lucario',
    spriteId: 448,
    nameZh: '路卡利欧',
    types: ['格斗', '钢'],
    teraType: '格斗',
    damageClass: 'special',
    ability: '精神力',
    nature: '内敛（+特攻 -物攻）',
    evs: 'HP 252 / 特攻 252 / 物防 4',
    item: '贝壳之铃',
    moves: ['波导弹', '诡计', '金属音', '治愈波动 / 真气弹'],
    offensiveTypes: ['格斗'],
    mechanisms: ['fighting_special'],
    corePitch: '格斗系特攻破壁手：精神力免疫畏缩与威吓，必中波导弹 + 诡计 + 金属音填补一般/恶/冰/岩/钢特攻空白。',
  },
  {
    id: 'cand-hatterene',
    spriteId: 858,
    nameZh: '布莉姆温',
    types: ['超能', '妖精'],
    teraType: '妖精',
    damageClass: 'special',
    ability: '魔法镜（梦特）',
    nature: '内敛（+特攻 -物攻）',
    evs: 'HP 252 / 特攻 252 / 物防 4',
    item: '贝壳之铃',
    moves: ['冥想', '吸取之吻', '精神冲击 / 精神强念', '魔法火焰'],
    offensiveTypes: ['妖精', '超能'],
    mechanisms: ['magic_bounce'],
    corePitch: '魔法镜将 Boss 的蘑菇孢子、哈欠、挑衅、撒娇与降能力变化招原样反弹，专治毒瘤干扰型 6★ 坑。',
  },
  {
    id: 'cand-clodsire',
    spriteId: 980,
    nameZh: '土王',
    types: ['毒', '地面'],
    teraType: '地面',
    damageClass: 'physical',
    ability: '纯朴（梦特）',
    nature: '固执（+物攻 -特攻）',
    evs: 'HP 252 / 物攻 252 / 物防 4',
    item: '贝壳之铃 / 吃剩的东西',
    moves: ['地震', '诅咒', '自我再生', '毒击 / 酸液炸弹'],
    offensiveTypes: ['地面', '毒'],
    mechanisms: ['non_fire_unaware'],
    corePitch: '非火系纯朴防强化重盾！130 HP + 100 特防 + 免疫电系，补足骨纹巨声鳄怕水/地/岩的纯朴盲区。',
  },
  {
    id: 'cand-dondozo',
    spriteId: 977,
    nameZh: '吃吼霸',
    types: ['水'],
    teraType: '水',
    damageClass: 'physical',
    ability: '纯朴',
    nature: '固执（+物攻 -特攻）',
    evs: 'HP 252 / 物攻 252 / 物防 4',
    item: '贝壳之铃',
    moves: ['水流裂破', '诅咒', '睡觉 / 泼冷水', '雪崩'],
    offensiveTypes: ['水'],
    mechanisms: ['non_fire_unaware'],
    corePitch: '150 HP + 115 物防的纯朴物理叹息之墙，诅咒叠攻防完全无视火/岩/地物理强化 Boss。',
  },
  {
    id: 'cand-walking-wake',
    spriteId: 1009,
    nameZh: '波荡水',
    types: ['水', '龙'],
    teraType: '水',
    damageClass: 'special',
    ability: '古代活性',
    nature: '内敛（+特攻 -物攻）',
    evs: 'HP 252 / 特攻 252 / 特防 4',
    item: '贝壳之铃',
    moves: ['水蒸气', '大晴天', '大声咆哮', '龙之波动'],
    offensiveTypes: ['水', '龙'],
    mechanisms: ['sun_water_counter'],
    corePitch: '专属技「水蒸气」在大晴天下反而威力 ×1.5 并激活古代活性，专杀频繁开晴天的火系 6★ Boss。',
  },
  {
    id: 'cand-keldeo',
    spriteId: 647,
    nameZh: '凯路迪欧',
    types: ['水', '格斗'],
    teraType: '格斗',
    damageClass: 'special',
    ability: '正义之心',
    nature: '内敛（+特攻 -物攻）',
    evs: 'HP 252 / 特攻 252 / 物防 4',
    item: '贝壳之铃',
    moves: ['神秘之剑', '冥想', '波导弹', '冲浪 / 挑衅'],
    offensiveTypes: ['格斗', '水'],
    mechanisms: ['fighting_special'],
    corePitch: '格斗特攻王牌，神秘之剑按自身特攻打敌方物防，同时兼顾高特防与高物防两种一般/恶/冰/钢/岩坑。',
  },
  {
    id: 'cand-iron-moth',
    spriteId: 994,
    nameZh: '铁毒蛾',
    types: ['火', '毒'],
    teraType: '毒',
    damageClass: 'special',
    ability: '夸克充能',
    nature: '内敛（+特攻 -物攻）',
    evs: 'HP 252 / 特攻 252 / 物防 4',
    item: '贝壳之铃',
    moves: ['酸液炸弹', '污泥波', '烈焰舞', '晨光 / 电气场地'],
    offensiveTypes: ['毒', '火'],
    mechanisms: ['electric_terrain'],
    corePitch: '140 超高特攻 + 酸液炸弹穿盾降特防 + 烈焰舞边打边加特攻，毒/火双端顶级特攻手。',
  },
  {
    id: 'cand-koraidon',
    spriteId: 1007,
    nameZh: '故勒顿',
    types: ['格斗', '龙'],
    teraType: '格斗',
    damageClass: 'physical',
    ability: '绯红脉动',
    nature: '固执（+物攻 -特攻）',
    evs: 'HP 252 / 物攻 252 / 物防 4',
    item: '贝壳之铃',
    moves: ['碰撞冲击', '吸收拳', '剑舞', '刺耳声 / 广域破坏'],
    offensiveTypes: ['格斗', '龙'],
    mechanisms: [],
    corePitch: '开局晴天物攻 ×1.33，碰撞冲击克制再 ×1.33，格斗物理核爆天花板。',
  },
  {
    id: 'cand-gholdengo',
    spriteId: 1000,
    nameZh: '赛富豪',
    types: ['钢', '幽灵'],
    teraType: '钢',
    damageClass: 'special',
    ability: '黄金之躯',
    nature: '内敛（+特攻 -物攻）',
    evs: 'HP 252 / 特攻 252 / 物防 4',
    item: '贝壳之铃',
    moves: ['诡计', '金属音', '淘金潮', '暗影球'],
    offensiveTypes: ['钢', '幽灵'],
    mechanisms: ['status_immune_attacker'],
    corePitch: '黄金之躯免疫一切催眠/鬼火/挑衅，钢/幽灵双系破盾核心。',
  },
  {
    id: 'cand-kyogre',
    spriteId: 382,
    nameZh: '盖欧卡',
    types: ['水'],
    teraType: '水',
    damageClass: 'special',
    ability: '降雨',
    nature: '内敛（+特攻 -物攻）',
    evs: 'HP 252 / 特攻 252 / 物防 4',
    item: '贝壳之铃',
    moves: ['冥想', '喷水', '冲浪', '水流环'],
    offensiveTypes: ['水'],
    mechanisms: ['rain_setter'],
    corePitch: '降雨自动提供水系 ×1.5 且削弱火伤，火/地/岩坑顶级水系特攻大核。',
  },
  {
    id: 'cand-miraidon',
    spriteId: 1008,
    nameZh: '密勒顿',
    types: ['电', '龙'],
    teraType: '电',
    damageClass: 'special',
    ability: '强子引擎',
    nature: '内敛（+特攻 -物攻）',
    evs: 'HP 252 / 特攻 252 / 物防 4',
    item: '贝壳之铃',
    moves: ['金属音', '闪电猛冲', '抛物面充电', '龙之波动'],
    offensiveTypes: ['电', '龙'],
    mechanisms: ['electric_terrain'],
    corePitch: '出场电气场地防一切睡眠并拉高电招倍率，水/飞行坑最强特攻核心。',
  },
  {
    id: 'cand-corviknight',
    spriteId: 823,
    nameZh: '钢铠鸦',
    types: ['飞行', '钢'],
    teraType: '格斗',
    damageClass: 'physical',
    ability: '镜甲（梦特）',
    nature: '淘气（+物防 -特攻）',
    evs: 'HP 252 / 物防 252 / HP 4',
    item: '贝壳之铃',
    moves: ['扑击', '铁壁', '挑衅 / 刺耳声', '羽栖'],
    offensiveTypes: ['格斗'],
    mechanisms: ['body_press_tank'],
    corePitch: '镜甲反弹降能力 + 铁壁扑击无视欺诈与威吓，高危物理坑铁壁。',
  },
  {
    id: 'cand-dragonite',
    spriteId: 149,
    nameZh: '快龙',
    types: ['龙', '飞行'],
    teraType: '飞行',
    damageClass: 'physical',
    ability: '多重鳞片（梦特）',
    nature: '固执（+物攻 -特攻）',
    evs: 'HP 252 / 物攻 252 / 物防 4',
    item: '贝壳之铃',
    moves: ['龙之舞', '燕返 / 暴风', '羽栖', '广域破坏'],
    offensiveTypes: ['飞行'],
    mechanisms: [],
    corePitch: '稀缺飞行太晶主力，多重鳞片满血减伤 50%，草/格斗/虫坑高稳度打手。',
  },
  {
    id: 'cand-baxcalibur',
    spriteId: 998,
    nameZh: '戟脊龙',
    types: ['龙', '冰'],
    teraType: '冰',
    damageClass: 'physical',
    ability: '热交换',
    nature: '固执（+物攻 -特攻）',
    evs: 'HP 252 / 物攻 252 / 物防 4',
    item: '贝壳之铃',
    moves: ['剑舞', '冰柱坠击', '下雪', '广域破坏'],
    offensiveTypes: ['冰'],
    mechanisms: [],
    corePitch: '热交换免疫烧伤，下雪物防 ×1.5，稳吃草/地/飞/龙太晶坑。',
  },
];

function normalizeNameForDedup(name: string): string {
  return name
    .replace(/^闪光|^最强|^一击流|^连击流|^三只|^伽勒尔|^洗翠|^赫月/, '')
    .replace(/[（(].*?[）)]/g, '')
    .trim();
}

/**
 * 实时读取当前网页「我的队伍」数组，动态诊断 18 属性物/特缺口与 6★ 高难机制缺口，
 * 并从候选池中输出 1–5 只增益最大的补强推荐（自动过滤已有成员与黑名单）。
 */
export function analyzeTeamGapsAndRecommend(
  currentRoster: RosterPokemon[],
  maxRecommendations = 5
): GapAnalysisReport {
  const enabledRoster = currentRoster.filter((p) => p.enabled);

  // 1. 实时扫描当前启用队伍在全部 18 种太晶属性上的物攻/特攻绿榜覆蓋数
  const physicalZeroTypes: PokemonType[] = [];
  const specialZeroTypes: PokemonType[] = [];
  const physicalThinTypes: PokemonType[] = [];
  const specialThinTypes: PokemonType[] = [];

  for (const tt of ALL_POKEMON_TYPES) {
    const res = evaluateRaidMatchup(enabledRoster, {
      teraType: tt,
      bossEntry: null,
      manualBaseTypes: [],
      starLevel: '6star',
      playMode: 'solo',
    });
    const physCount = res.greenList.filter(
      (x) => x.pokemon.damageClass === 'physical'
    ).length;
    const specCount = res.greenList.filter(
      (x) => x.pokemon.damageClass === 'special'
    ).length;

    if (physCount === 0) physicalZeroTypes.push(tt);
    else if (physCount === 1) physicalThinTypes.push(tt);

    if (specCount === 0) specialZeroTypes.push(tt);
    else if (specCount === 1) specialThinTypes.push(tt);
  }

  // 2. 实时检测 6★ 高难机制缺口
  const mechanismGaps: MechanismGapInfo[] = [];
  const addMechGap = (id: MechanismGapId) => {
    mechanismGaps.push({ id, ...MECHANISM_LABELS[id] });
  };

  const hasGrassSpecial = enabledRoster.some(
    (p) => p.damageClass === 'special' && p.teraType === '草'
  );
  if (!hasGrassSpecial) addMechGap('grass_special');

  const hasNonFireUnaware = enabledRoster.some(
    (p) => p.ability.includes('纯朴') && !p.types.includes('火')
  );
  if (!hasNonFireUnaware) addMechGap('non_fire_unaware');

  const hasMagicBounce = enabledRoster.some((p) => p.ability.includes('魔法镜'));
  if (!hasMagicBounce) addMechGap('magic_bounce');

  const hasGroundSpecial = enabledRoster.some(
    (p) => p.damageClass === 'special' && p.teraType === '地面'
  );
  if (!hasGroundSpecial) addMechGap('ground_special');

  const hasDarkOrGhostSpecial = enabledRoster.some(
    (p) =>
      p.damageClass === 'special' &&
      (p.teraType === '恶' || p.teraType === '幽灵')
  );
  if (!hasDarkOrGhostSpecial) addMechGap('dark_ghost_special');

  const hasFightingSpecial = enabledRoster.some(
    (p) => p.damageClass === 'special' && p.teraType === '格斗'
  );
  if (!hasFightingSpecial) addMechGap('fighting_special');

  const hasSunWaterCounter = enabledRoster.some((p) =>
    p.moves.some((m) => m.includes('水蒸气'))
  );
  if (!hasSunWaterCounter) addMechGap('sun_water_counter');

  const hasRainSetter = enabledRoster.some(
    (p) => p.ability.includes('降雨') || p.moves.some((m) => m.includes('求雨'))
  );
  if (!hasRainSetter) addMechGap('rain_setter');

  const hasElectricTerrain = enabledRoster.some(
    (p) =>
      p.ability.includes('强子引擎') ||
      p.ability.includes('电气制造者') ||
      p.moves.some((m) => m.includes('电气场地'))
  );
  if (!hasElectricTerrain) addMechGap('electric_terrain');

  const hasBodyPressTank = enabledRoster.some(
    (p) => p.role === 'body_press_tank' || Boolean(p.usesBodyPress)
  );
  if (!hasBodyPressTank) addMechGap('body_press_tank');

  const hasStatusImmune = enabledRoster.some(
    (p) =>
      p.ability.includes('黄金之躯') ||
      p.ability.includes('清净之盐') ||
      p.ability.includes('洁净之盐')
  );
  if (!hasStatusImmune) addMechGap('status_immune_attacker');

  const activeGapIds = new Set(mechanismGaps.map((g) => g.id));

  // 3. 构造去重集合：当前队伍中已存在（无论启停？优先过滤已启用+已拥有，避免重复推荐用户已有队员；若用户删除或停用则视为不在现役启用队列）
  // 说明：按 spriteId 与标准化中文名过滤「已启用」成员；若队伍中未停用则直接排除
  const existingSpriteIds = new Set<number>();
  const existingNormNames = new Set<string>();
  for (const p of enabledRoster) {
    const sid = p.spriteId ?? BUILTIN_ROSTER_SPRITE_ID[p.id];
    if (sid) existingSpriteIds.add(sid);
    existingNormNames.add(normalizeNameForDedup(p.nameZh));
  }

  // 4. 对候选池实时打分并动态生成推荐理由
  const scored: DynamicReinforcementItem[] = [];

  for (const cand of REINFORCEMENT_CANDIDATE_POOL) {
    // 硬性排除黑名单（超梦/月亮伊布/电肚蛙/梦幻/杖尾鳞甲龙）
    const normCandName = normalizeNameForDedup(cand.nameZh);
    if (
      EXCLUDED_CANDIDATE_SPRITE_IDS.has(cand.spriteId) ||
      EXCLUDED_CANDIDATE_NAMES.has(cand.nameZh) ||
      EXCLUDED_CANDIDATE_NAMES.has(normCandName)
    ) {
      continue;
    }
    // 过滤当前已在启用队伍中的成员
    if (existingSpriteIds.has(cand.spriteId) || existingNormNames.has(normCandName)) {
      continue;
    }

    const zeroPool =
      cand.damageClass === 'special' ? specialZeroTypes : physicalZeroTypes;
    const thinPool =
      cand.damageClass === 'special' ? specialThinTypes : physicalThinTypes;

    const filledZeroTypes: PokemonType[] = [];
    const filledThinTypes: PokemonType[] = [];

    // 校验该候选的本命太晶属性对哪些缺口太晶属性构成 2× 安全克制
    for (const targetTera of ALL_POKEMON_TYPES) {
      const offMult = getTypeEffectiveness(cand.teraType, [targetTera]);
      if (offMult < 2) continue;
      // 自身不得弱于该太晶属性
      const defMult = getTypeEffectiveness(targetTera, cand.types, {
        defenderAbilities: [cand.ability.split(/[（(]/)[0]],
      });
      if (defMult >= 2) continue;

      if (zeroPool.includes(targetTera)) filledZeroTypes.push(targetTera);
      else if (thinPool.includes(targetTera)) filledThinTypes.push(targetTera);
    }

    const filledMechanisms = cand.mechanisms.filter((m) => activeGapIds.has(m));
    const filledMechanismLabels = filledMechanisms.map(
      (m) => MECHANISM_LABELS[m].label
    );

    let gainScore = 0;
    gainScore += filledZeroTypes.length * 36;
    gainScore += filledThinTypes.length * 14;
    gainScore += filledMechanisms.length * 30;
    // 兼顾多样化补强：若能同时补齐 0 覆盖属性与高难机制，额外加成
    if (filledZeroTypes.length > 0 && filledMechanisms.length > 0) {
      gainScore += 18;
    }

    const dynamicReasons: string[] = [];
    const clsLabel = cand.damageClass === 'special' ? '特攻' : '物攻/物防';
    if (filledZeroTypes.length > 0) {
      dynamicReasons.push(
        `直接填补「${filledZeroTypes.join(' / ')}」太晶坑${clsLabel}端 0 覆盖空白`
      );
    }
    if (filledMechanisms.length > 0) {
      dynamicReasons.push(
        `补齐 6★ 高难机制：${filledMechanismLabels.join(' + ')}`
      );
    }
    if (filledThinTypes.length > 0) {
      dynamicReasons.push(
        `补强当前偏薄的「${filledThinTypes.slice(0, 3).join(' / ')}」${clsLabel}深度`
      );
    }
    if (dynamicReasons.length === 0) {
      dynamicReasons.push(cand.corePitch);
      gainScore += 5;
    }

    scored.push({
      candidate: cand,
      gainScore,
      dynamicReasons,
      filledZeroTypes,
      filledThinTypes,
      filledMechanismLabels,
    });
  }

  scored.sort((a, b) => b.gainScore - a.gainScore);

  // 贪心去重多样性挑选 Top 1–5：避免同一机制/同一太晶属性（如两只地面特攻或两只草特攻）重复占据推荐席位
  const picked: DynamicReinforcementItem[] = [];
  const usedTeras = new Set<TeraType>();
  const usedPrimaryMechs = new Set<MechanismGapId>();

  for (const item of scored) {
    if (picked.length >= maxRecommendations) break;
    const primaryMech = item.candidate.mechanisms[0];
    if (
      usedTeras.has(item.candidate.teraType) ||
      (primaryMech && usedPrimaryMechs.has(primaryMech))
    ) {
      continue;
    }
    picked.push(item);
    usedTeras.add(item.candidate.teraType);
    if (primaryMech) usedPrimaryMechs.add(primaryMech);
  }

  // 若过滤后不足 1 只（极端情况），保底取最高分 1 只
  if (picked.length === 0 && scored.length > 0) {
    picked.push(scored[0]);
  }

  return {
    enabledCount: enabledRoster.length,
    physicalZeroTypes,
    specialZeroTypes,
    physicalThinTypes,
    specialThinTypes,
    mechanismGaps,
    recommendations: picked.slice(0, Math.max(1, Math.min(5, maxRecommendations))),
  };
}
