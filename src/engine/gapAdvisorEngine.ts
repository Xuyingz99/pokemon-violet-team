import { GameVersion, PokemonType, RosterPokemon, TeraType } from '../types/pokemon';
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

/** 核心功能赛道 ID（用于赛道互斥去重与实时已满足判定） */
export type TrackId =
  | 'grass_special'
  | 'magic_bounce'
  | 'non_fire_unaware'
  | 'dark_special'
  | 'psychic_pierce'
  | 'ground_special'
  | 'fighting_special'
  | 'rain_water'
  | 'electric_terrain'
  | 'body_press_tank'
  | 'status_immune'
  | 'sun_water'
  | 'poison_special'
  | 'flying_physical';

export type VersionAvailability = 'both' | 'violet_only' | 'scarlet_only';

export type ObtainTag =
  | '联盟社免费换'
  | '紫版直抓'
  | '朱版直抓'
  | '全版本通用'
  | '帕底亚灾兽'
  | '点心大叔';

export interface MechanismGapInfo {
  id: TrackId;
  label: string;
  detail: string;
  isIrreplaceable: boolean;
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
  /** 核心赛道（赛道互斥：队伍已满足该赛道即不再推荐，Top 5 同赛道最多占 1 位） */
  trackId: TrackId;
  /** 版本归属（用于葡萄学院=紫 / 橙子学院=朱 实时过滤） */
  versionAvailability: VersionAvailability;
  /** 获取途径小标签 */
  obtainTag: ObtainTag;
  /** 零门槛易获取微幅加权 */
  obtainBonus: number;
  /** 实战容错惩罚：脆皮身板（如路卡利欧） */
  isFragile?: boolean;
  /** 实战容错惩罚：打目标坑时易吃反克制 4 倍弱点（如三首恶龙打超能/幽灵坑 4× 弱妖精） */
  hasFourTimesCounterWeakness?: boolean;
  /** 可覆盖的高难机制 */
  mechanisms: TrackId[];
  /** 基础战术简介 */
  corePitch: string;
}

export interface DynamicReinforcementItem {
  candidate: ReinforcementCandidateSpec;
  gainScore: number;
  trackLabel: string;
  dynamicReasons: string[];
  filledEffectiveZeroTypes: PokemonType[];
  filledThinTypes: PokemonType[];
  filledMechanismLabels: string[];
}

export interface GapAnalysisReport {
  gameVersion: GameVersion;
  academyLabel: string;
  enabledCount: number;
  physicalZeroTypes: PokemonType[];
  /** 有效特攻 0 覆盖（已排除「已有不怕威吓的物防结算扑击手」兜底的一般系等伪缺口） */
  specialZeroTypes: PokemonType[];
  /** 已被物防扑击手覆盖、不计为特攻缺口的属性 */
  bodyPressCoveredSpecialTypes: PokemonType[];
  physicalThinTypes: PokemonType[];
  specialThinTypes: PokemonType[];
  mechanismGaps: MechanismGapInfo[];
  /** 顶部体检摘要优先缺口标签列表 */
  priorityGapLabels: string[];
  recommendations: DynamicReinforcementItem[];
}

const TRACK_META: Record<
  TrackId,
  { label: string; detail: string; isIrreplaceable: boolean }
> = {
  grass_special: {
    label: '草系特攻',
    detail: '克制高物防地/水/岩太晶坑，规避威吓与接触惩罚',
    isIrreplaceable: true,
  },
  magic_bounce: {
    label: '魔法镜反异常',
    detail: '直接反弹蘑菇孢子、哈欠、挑衅、撒娇与诡计等变化干扰',
    isIrreplaceable: true,
  },
  non_fire_unaware: {
    label: '非火系纯朴',
    detail: '无视 Boss 强化且不弱水/地/岩，补足火系纯朴的属性盲区',
    isIrreplaceable: true,
  },
  dark_special: {
    label: '恶系特攻',
    detail: '攻克高物防超能/幽灵坑，补齐恶系远程特攻输出位',
    isIrreplaceable: true,
  },
  psychic_pierce: {
    label: '超能破盾',
    detail: '琉光冲激穿盾稳定降 2 级特防（连钢太晶都吃）+ 辅助力量爆发',
    isIrreplaceable: true,
  },
  ground_special: {
    label: '地面特攻',
    detail: '攻克高物防电/钢/毒/火坑的稀缺地面特攻大核',
    isIrreplaceable: true,
  },
  fighting_special: {
    label: '格斗特攻',
    detail: '仅当队伍缺少物防扑击手时作为一般/恶/钢坑特攻备选',
    isIrreplaceable: false,
  },
  rain_water: {
    label: '降雨水特攻',
    detail: '自动降雨提供水招 ×1.5 并压制火伤',
    isIrreplaceable: true,
  },
  electric_terrain: {
    label: '电气场地防睡',
    detail: '出场防睡眠并触发夸克充能与电招倍率',
    isIrreplaceable: true,
  },
  body_press_tank: {
    label: '物防扑击铁壁',
    detail: '按物防结算，无视威吓与欺诈的物理铁壁',
    isIrreplaceable: true,
  },
  status_immune: {
    label: '全异常免疫特攻',
    detail: '免疫催眠、鬼火、挑衅等一切变化招干扰',
    isIrreplaceable: true,
  },
  sun_water: {
    label: '晴天水蒸气对策',
    detail: '大晴天下水蒸气威力反增 ×1.5，专克晴天火 Boss',
    isIrreplaceable: false,
  },
  poison_special: {
    label: '毒系穿盾特攻',
    detail: '高特攻酸液炸弹穿盾降特防输出',
    isIrreplaceable: false,
  },
  flying_physical: {
    label: '飞行太晶主力',
    detail: '补强草/格斗/虫坑的飞行太晶物攻覆盖',
    isIrreplaceable: false,
  },
};

/**
 * 内置高适配实战候选池（按版本归属 + 获取途径 + 赛道标签建模；严格不含超梦、月亮伊布、电肚蛙、梦幻、杖尾鳞甲龙）
 */
export const REINFORCEMENT_CANDIDATE_POOL: ReinforcementCandidateSpec[] = [
  // ==================== 草系特攻赛道 ====================
  {
    id: 'cand-hydrapple',
    spriteId: 1019,
    nameZh: '蜜集大蛇',
    types: ['草', '龙'],
    teraType: '草',
    damageClass: 'special',
    ability: '再生力 / 甘露之蜜',
    nature: '内敛（+特攻 -物攻）',
    evs: 'HP 252 / 特攻 252 / 物防 4',
    item: '贝壳之铃',
    moves: ['终极吸取', '诡计', '糖浆炸弹 / 能量球', '自我再生'],
    trackId: 'grass_special',
    versionAvailability: 'both',
    obtainTag: '联盟社免费换',
    obtainBonus: 8,
    mechanisms: ['grass_special'],
    corePitch: '乌栗联盟社免费交换啃果虫进化（搭档奖章）！106 HP + 110 物防 + 120 特攻，草系特攻单刷极稳，4× 抗水/草/电，完克高物防地/水/岩坑。',
  },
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
    trackId: 'grass_special',
    versionAvailability: 'both',
    obtainTag: '全版本通用',
    obtainBonus: 4,
    mechanisms: ['grass_special'],
    corePitch: '蓝莓极地区全版本直抓！唱反调飞叶风暴边打边 +2 特攻不浪费强化回合，天然免孢子，专治高物防水/地/岩坑。',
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
    moves: ['刷刷茶炮', '诡计', '反射壁', '力量吸取'],
    trackId: 'grass_special',
    versionAvailability: 'both',
    obtainTag: '联盟社免费换',
    obtainBonus: 6,
    mechanisms: ['grass_special'],
    corePitch: '丹瑜联盟社免费交换斯魔茶进化！106 物防 + 刷刷茶炮吸血兼烧伤压物攻，耐热削弱火伤。',
  },

  // ==================== 魔法镜反异常赛道 ====================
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
    trackId: 'magic_bounce',
    versionAvailability: 'both',
    obtainTag: '联盟社免费换',
    obtainBonus: 8,
    mechanisms: ['magic_bounce'],
    corePitch: '萨瓦罗联盟社免费交换提布莉姆进化（搭档奖章）！魔法镜原样反弹 Boss 蘑菇孢子、哈欠、挑衅与撒娇，136 特攻吸取之吻续航拉满。',
  },

  // ==================== 非火系纯朴防强化赛道 ====================
  {
    id: 'cand-clodsire',
    spriteId: 980,
    nameZh: '土王',
    types: ['毒', '地面'],
    teraType: '地面',
    damageClass: 'physical',
    ability: '纯朴（梦特）',
    nature: '固执（+物攻 -特攻）',
    evs: 'HP 252 / 物攻 252 / 特防 4',
    item: '贝壳之铃 / 吃剩的东西',
    moves: ['地震', '诅咒', '自我再生', '毒击 / 酸液炸弹'],
    trackId: 'non_fire_unaware',
    versionAvailability: 'both',
    obtainTag: '联盟社免费换',
    obtainBonus: 8,
    mechanisms: ['non_fire_unaware'],
    corePitch: '辛俐联盟社免费交换帕底亚乌波进化（搭档奖章）！130 HP + 100 特防 + 非火系纯朴防强化，补齐骨纹巨声鳄怕水/地/岩的纯朴盲区。',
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
    moves: ['水流裂破', '诅咒', '泼冷水 / 睡觉', '雪崩'],
    trackId: 'non_fire_unaware',
    versionAvailability: 'both',
    obtainTag: '全版本通用',
    obtainBonus: 4,
    mechanisms: ['non_fire_unaware'],
    corePitch: '大锅湖全版本直抓！150 HP + 115 物防非火系纯朴重盾，专治火/岩/地物理强化 Boss。',
  },

  // ==================== 恶系特攻赛道（优先古玉鱼，三首恶龙仅朱版且受4×弱妖精惩罚） ====================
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
    trackId: 'dark_special',
    versionAvailability: 'both',
    obtainTag: '帕底亚灾兽',
    obtainBonus: 4,
    mechanisms: ['dark_special'],
    corePitch: '火难祠堂拔 8 蓝桩即可捕捉！恶/火双属性妖精仅 1× 等倍（绝不吃 4× 妖精反杀），灾祸之玉自带全场特防 -25% 增伤光环，135 特攻恶波完克高物防超能/幽灵坑。',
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
    moves: ['恶之波动', '诡计', '大声咆哮', '挑衅'],
    trackId: 'dark_special',
    versionAvailability: 'scarlet_only',
    obtainTag: '朱版直抓',
    obtainBonus: 2,
    hasFourTimesCounterWeakness: true,
    mechanisms: ['dark_special'],
    corePitch: '朱版限定飘浮恶系特攻手；但恶/龙 4× 弱妖精，打带妖精补盲的超能/幽灵坑极易暴毙，优先级低于古玉鱼。',
  },

  // ==================== 超能穿盾破防赛道 ====================
  {
    id: 'cand-espathra',
    spriteId: 956,
    nameZh: '超能艳鸵',
    types: ['超能'],
    teraType: '超能',
    damageClass: 'special',
    ability: '加速（梦特）',
    nature: '内敛（+特攻 -物攻）',
    evs: 'HP 252 / 特攻 252 / 物防 4',
    item: '贝壳之铃',
    moves: ['琉光冲激', '辅助力量', '冥想', '羽栖 / 反射壁'],
    trackId: 'psychic_pierce',
    versionAvailability: 'both',
    obtainTag: '联盟社免费换',
    obtainBonus: 8,
    mechanisms: ['psychic_pierce'],
    corePitch: '莉普联盟社免费交换飘飘雏进化（搭档奖章）！专属技「琉光冲激」无视太晶盾 100% 降 2 级特防（连钢太晶都生效），配合加速叠满辅助力量单刷格斗/毒及通用高特防 6★ 坑极神！',
  },

  // ==================== 地面特攻赛道（朱版沙铁皮 vs 通用/点心大叔） ====================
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
    moves: ['大地之力', '金属音', '重力 / 电气场地', '抛物面充电'],
    trackId: 'ground_special',
    versionAvailability: 'scarlet_only',
    obtainTag: '朱版直抓',
    obtainBonus: 4,
    mechanisms: ['ground_special', 'electric_terrain'],
    corePitch: '朱版第零区直抓！稀缺地面特攻大核，免疫电系且带金属音破盾，填补高物防电/钢/毒坑特攻缺口。',
  },
  {
    id: 'cand-gastrodon',
    spriteId: 423,
    nameZh: '海兔兽',
    types: ['水', '地面'],
    teraType: '地面',
    damageClass: 'special',
    ability: '引水',
    nature: '内敛（+特攻 -物攻）',
    evs: 'HP 252 / 特攻 252 / 物防 4',
    item: '贝壳之铃',
    moves: ['大地之力', '自我再生', '清除之烟', '热水 / 泥巴射击'],
    trackId: 'ground_special',
    versionAvailability: 'both',
    obtainTag: '全版本通用',
    obtainBonus: 4,
    hasFourTimesCounterWeakness: true,
    mechanisms: ['ground_special'],
    corePitch: '全版本通用引水免疫水与电的地面特攻盾（注意 4× 弱草），清除之烟 + 自我再生偏稳健消耗。',
  },

  // ==================== 格斗特攻赛道（脆皮惩罚：仅在缺扑击手时触发） ====================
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
    moves: ['波导弹', '诡计', '金属音', '治愈波动'],
    trackId: 'fighting_special',
    versionAvailability: 'both',
    obtainTag: '全版本通用',
    obtainBonus: 2,
    isFragile: true,
    mechanisms: ['fighting_special'],
    corePitch: '格斗特攻备选；但 70/70/70 耐久偏脆，若队内已有铝钢桥龙/钢铠鸦等扑击铁壁则无需培养。',
  },

  // ==================== 版本限定与核心主力动态回补池（删除主力后实时触发） ====================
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
    trackId: 'poison_special',
    versionAvailability: 'violet_only',
    obtainTag: '紫版直抓',
    obtainBonus: 4,
    hasFourTimesCounterWeakness: true,
    mechanisms: ['poison_special', 'electric_terrain'],
    corePitch: '紫版第零区直抓！140 超高特攻 + 酸液炸弹穿盾 + 烈焰舞边打边加特攻（注意 4× 弱地面）。',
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
    moves: ['碰撞冲击', '吸收拳', '剑舞', '刺耳声'],
    trackId: 'body_press_tank',
    versionAvailability: 'scarlet_only',
    obtainTag: '朱版直抓',
    obtainBonus: 6,
    mechanisms: [],
    corePitch: '朱版封面神兽！开局大晴天物攻 ×1.33，碰撞冲击打克制再 ×1.33，格斗物理核爆核心。',
  },
  {
    id: 'cand-great-tusk',
    spriteId: 984,
    nameZh: '雄伟牙',
    types: ['地面', '格斗'],
    teraType: '地面',
    damageClass: 'physical',
    ability: '古代活性',
    nature: '固执（+物攻 -特攻）',
    evs: 'HP 252 / 物攻 252 / 物防 4',
    item: '贝壳之铃',
    moves: ['突飞猛扑 / 地震', '健美', '吸取拳 / 扑击', '大晴天'],
    trackId: 'body_press_tank',
    versionAvailability: 'scarlet_only',
    obtainTag: '朱版直抓',
    obtainBonus: 4,
    mechanisms: ['body_press_tank'],
    corePitch: '朱版第零区直抓！115 HP + 131 物攻 + 131 物防地面格斗重装坦克。',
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
    trackId: 'sun_water',
    versionAvailability: 'scarlet_only',
    obtainTag: '朱版直抓',
    obtainBonus: 2,
    mechanisms: ['sun_water'],
    corePitch: '朱版限定活动悖谬水龙，水蒸气在大晴天下反增威力 ×1.5，专克晴天火 Boss。',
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
    trackId: 'rain_water',
    versionAvailability: 'both',
    obtainTag: '点心大叔',
    obtainBonus: 4,
    mechanisms: ['rain_water'],
    corePitch: '点心大叔（紫版单人蓝乐活直出）！降雨自带水招 ×1.5 并压制火伤，火/地/岩坑顶级水系特攻大核。',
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
    trackId: 'electric_terrain',
    versionAvailability: 'violet_only',
    obtainTag: '紫版直抓',
    obtainBonus: 6,
    mechanisms: ['electric_terrain'],
    corePitch: '紫版封面神兽！强子引擎出场铺电气场地防睡眠并拉高电招爆发。',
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
    trackId: 'status_immune',
    versionAvailability: 'both',
    obtainTag: '全版本通用',
    obtainBonus: 4,
    mechanisms: ['status_immune'],
    corePitch: '全版本 999 硬币进化！黄金之躯免疫催眠/鬼火/挑衅，钢/幽灵双端稳态特攻核心。',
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
    trackId: 'body_press_tank',
    versionAvailability: 'both',
    obtainTag: '全版本通用',
    obtainBonus: 4,
    mechanisms: ['body_press_tank'],
    corePitch: '全版本直抓！镜甲反弹降能力 + 铁壁扑击无视欺诈与威吓。',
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
    trackId: 'flying_physical',
    versionAvailability: 'both',
    obtainTag: '全版本通用',
    obtainBonus: 4,
    hasFourTimesCounterWeakness: true,
    mechanisms: ['flying_physical'],
    corePitch: '多重鳞片满血减伤 50%，可作为草/格斗/虫坑飞行太晶备选（注意 4× 弱冰）。',
  },
];

function normalizeNameForDedup(name: string): string {
  return name
    .replace(/^闪光|^最强|^一击流|^连击流|^三只|^伽勒尔|^洗翠|^赫月/, '')
    .replace(/[（(].*?[）)]/g, '')
    .trim();
}

/**
 * 判断当前启用的「我的队伍」是否已经满足某个核心功能赛道
 * （只要队内已有成员满足该赛道，整条赛道立刻标为已满足，不再推荐同赛道其他候选！）
 */
function detectSatisfiedTracks(enabledRoster: RosterPokemon[]): Set<TrackId> {
  const satisfied = new Set<TrackId>();

  if (
    enabledRoster.some((p) => p.damageClass === 'special' && p.teraType === '草')
  ) {
    satisfied.add('grass_special');
  }
  if (enabledRoster.some((p) => p.ability.includes('魔法镜'))) {
    satisfied.add('magic_bounce');
  }
  if (
    enabledRoster.some(
      (p) => p.ability.includes('纯朴') && !p.types.includes('火')
    )
  ) {
    satisfied.add('non_fire_unaware');
  }
  if (
    enabledRoster.some(
      (p) =>
        p.damageClass === 'special' &&
        (p.teraType === '恶' || p.teraType === '幽灵')
    )
  ) {
    satisfied.add('dark_special');
  }
  if (
    enabledRoster.some((p) =>
      p.moves.some((m) => m.includes('琉光冲激') || m.includes('流光冲激'))
    )
  ) {
    satisfied.add('psychic_pierce');
  }
  if (
    enabledRoster.some(
      (p) => p.damageClass === 'special' && p.teraType === '地面'
    )
  ) {
    satisfied.add('ground_special');
  }
  if (
    enabledRoster.some(
      (p) => p.damageClass === 'special' && p.teraType === '格斗'
    )
  ) {
    satisfied.add('fighting_special');
  }
  if (
    enabledRoster.some(
      (p) =>
        p.ability.includes('降雨') ||
        (p.damageClass === 'special' && p.teraType === '水')
    )
  ) {
    satisfied.add('rain_water');
  }
  if (
    enabledRoster.some(
      (p) =>
        p.ability.includes('强子引擎') ||
        p.ability.includes('电气制造者') ||
        p.moves.some((m) => m.includes('电气场地'))
    )
  ) {
    satisfied.add('electric_terrain');
  }
  if (
    enabledRoster.some(
      (p) => p.role === 'body_press_tank' || Boolean(p.usesBodyPress)
    )
  ) {
    satisfied.add('body_press_tank');
  }
  if (
    enabledRoster.some(
      (p) =>
        p.ability.includes('黄金之躯') ||
        p.ability.includes('清净之盐') ||
        p.ability.includes('洁净之盐')
    )
  ) {
    satisfied.add('status_immune');
  }
  if (
    enabledRoster.some((p) => p.moves.some((m) => m.includes('水蒸气')))
  ) {
    satisfied.add('sun_water');
  }
  if (
    enabledRoster.some(
      (p) => p.damageClass === 'special' && p.teraType === '毒'
    )
  ) {
    satisfied.add('poison_special');
  }
  if (
    enabledRoster.some(
      (p) => p.damageClass === 'physical' && p.teraType === '飞行'
    )
  ) {
    satisfied.add('flying_physical');
  }

  return satisfied;
}

/**
 * 实时读取当前网页「我的队伍」数组 + 当前学院版本（葡萄学院=紫 / 橙子学院=朱），
 * 按「三层加减分模型（+50 不可替代机制 / +25 有效物特互补 / -30 脆皮与4×弱点）+ 赛道互斥去重」
 * 动态推荐 Top 1–5 只最值得补强的实用宝可梦。
 */
export function analyzeTeamGapsAndRecommend(
  currentRoster: RosterPokemon[],
  gameVersion: GameVersion = 'violet',
  maxRecommendations = 5
): GapAnalysisReport {
  const enabledRoster = currentRoster.filter((p) => p.enabled);
  const academyLabel =
    gameVersion === 'violet' ? '葡萄学院（紫）' : '橙子学院（朱）';

  // 1. 实时扫描 18 属性物/特覆盖，并智能剔除「已有不怕威吓的物防结算扑击手」兜底的伪特攻缺口
  const physicalZeroTypes: PokemonType[] = [];
  const specialZeroTypes: PokemonType[] = [];
  const bodyPressCoveredSpecialTypes: PokemonType[] = [];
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
    const physGreens = res.greenList.filter(
      (x) => x.pokemon.damageClass === 'physical'
    );
    const specGreens = res.greenList.filter(
      (x) => x.pokemon.damageClass === 'special'
    );
    const hasIntimidateProofBodyPress = physGreens.some(
      (x) =>
        x.pokemon.role === 'body_press_tank' || Boolean(x.pokemon.usesBodyPress)
    );

    if (physGreens.length === 0) physicalZeroTypes.push(tt);
    else if (physGreens.length === 1) physicalThinTypes.push(tt);

    if (specGreens.length === 0) {
      // 若该属性已有铝钢桥龙/钢铠鸦等不怕威吓的物防扑击手，不再把「特攻 0 覆盖」算作有效缺口（避免误推脆皮路卡利欧）
      if (hasIntimidateProofBodyPress) {
        bodyPressCoveredSpecialTypes.push(tt);
      } else {
        specialZeroTypes.push(tt);
      }
    } else if (specGreens.length === 1) {
      specialThinTypes.push(tt);
    }
  }

  // 2. 实时判定哪些核心机制赛道尚未被当前队伍满足
  const satisfiedTracks = detectSatisfiedTracks(enabledRoster);
  const coreCheckOrder: TrackId[] = [
    'grass_special',
    'magic_bounce',
    'non_fire_unaware',
    'dark_special',
    'psychic_pierce',
    'ground_special',
    'rain_water',
    'electric_terrain',
    'body_press_tank',
    'status_immune',
  ];

  const mechanismGaps: MechanismGapInfo[] = [];
  for (const tid of coreCheckOrder) {
    if (!satisfiedTracks.has(tid)) {
      // 若处于紫版模式且地面特攻无高稳度紫版直抓非4×弱点选手，依然记录但排序由候选实力动态决定
      mechanismGaps.push({
        id: tid,
        ...TRACK_META[tid],
      });
    }
  }

  // 3. 过滤已在启用队伍中的成员（按 spriteId + 标准化中文名去重）
  const existingSpriteIds = new Set<number>();
  const existingNormNames = new Set<string>();
  for (const p of enabledRoster) {
    const sid = p.spriteId ?? BUILTIN_ROSTER_SPRITE_ID[p.id];
    if (sid) existingSpriteIds.add(sid);
    existingNormNames.add(normalizeNameForDedup(p.nameZh));
  }

  // 4. 三层加减分模型实时打分
  const scored: DynamicReinforcementItem[] = [];

  for (const cand of REINFORCEMENT_CANDIDATE_POOL) {
    // 4.1 黑名单硬排除
    const normCandName = normalizeNameForDedup(cand.nameZh);
    if (
      EXCLUDED_CANDIDATE_SPRITE_IDS.has(cand.spriteId) ||
      EXCLUDED_CANDIDATE_NAMES.has(cand.nameZh) ||
      EXCLUDED_CANDIDATE_NAMES.has(normCandName)
    ) {
      continue;
    }

    // 4.2 版本限定实时过滤（葡萄学院=紫过滤朱限定；橙子学院=朱过滤紫限定）
    if (gameVersion === 'violet' && cand.versionAvailability === 'scarlet_only') {
      continue;
    }
    if (gameVersion === 'scarlet' && cand.versionAvailability === 'violet_only') {
      continue;
    }

    // 4.3 已有成员去重 & 赛道已满足过滤（如队里已练蜜集大蛇，则整个草系特攻赛道全部跳过！）
    if (
      existingSpriteIds.has(cand.spriteId) ||
      existingNormNames.has(normCandName)
    ) {
      continue;
    }
    if (satisfiedTracks.has(cand.trackId)) {
      continue;
    }

    const zeroPool =
      cand.damageClass === 'special' ? specialZeroTypes : physicalZeroTypes;
    const thinPool =
      cand.damageClass === 'special' ? specialThinTypes : physicalThinTypes;

    const filledEffectiveZeroTypes: PokemonType[] = [];
    const filledThinTypes: PokemonType[] = [];

    for (const targetTera of ALL_POKEMON_TYPES) {
      const offMult = getTypeEffectiveness(cand.teraType, [targetTera]);
      if (offMult < 2) continue;
      const defMult = getTypeEffectiveness(targetTera, cand.types, {
        defenderAbilities: [cand.ability.split(/[（(/]/)[0].trim()],
      });
      if (defMult >= 2) continue;

      if (zeroPool.includes(targetTera)) filledEffectiveZeroTypes.push(targetTera);
      else if (thinPool.includes(targetTera)) filledThinTypes.push(targetTera);
    }

    const unfilledMechs = cand.mechanisms.filter((m) => !satisfiedTracks.has(m));
    const irreplaceableHits = unfilledMechs.filter(
      (m) => TRACK_META[m].isIrreplaceable
    );

    let gainScore = cand.obtainBonus;

    // 第一层：高权重 (+50 分) — 6★ 不可替代机制缺口
    if (irreplaceableHits.length > 0) {
      gainScore += 50 + (irreplaceableHits.length - 1) * 15;
    } else if (unfilledMechs.length > 0) {
      gainScore += 18;
    }

    // 第二层：中权重 (+25 分) — 有效物特互补（已剔除扑击手兜底的伪缺口）
    if (filledEffectiveZeroTypes.length > 0) {
      gainScore += 25 + Math.min(2, filledEffectiveZeroTypes.length - 1) * 8;
    } else if (filledThinTypes.length > 0) {
      gainScore += Math.min(18, filledThinTypes.length * 6);
    }

    // 第三层：实战容错扣分 (-30 分) — 脆皮身板 & 对位 4 倍弱点惩罚
    if (cand.isFragile) {
      gainScore -= 30;
    }
    if (cand.hasFourTimesCounterWeakness) {
      gainScore -= 30;
    }

    // 生成精准对应当前队伍缺口的动态理由
    const dynamicReasons: string[] = [];
    const clsLabel = cand.damageClass === 'special' ? '特攻' : '物攻/物防';
    const filledMechanismLabels = unfilledMechs.map((m) => TRACK_META[m].label);

    if (irreplaceableHits.length > 0) {
      dynamicReasons.push(
        `填补 6★ 不可替代机制缺口：${irreplaceableHits
          .map((m) => TRACK_META[m].label)
          .join(' + ')}`
      );
    }
    if (filledEffectiveZeroTypes.length > 0) {
      dynamicReasons.push(
        `有效物特互补：补齐「${filledEffectiveZeroTypes.join(' / ')}」太晶坑${clsLabel}盲区`
      );
    } else if (filledThinTypes.length > 0) {
      dynamicReasons.push(
        `深化「${filledThinTypes.slice(0, 3).join(' / ')}」太晶坑${clsLabel}轮换厚度`
      );
    }
    if (cand.obtainTag === '联盟社免费换') {
      dynamicReasons.push('零门槛获取：蓝莓联盟社免费交换自带搭档奖章');
    }
    if (dynamicReasons.length === 0) {
      dynamicReasons.push(cand.corePitch);
    }

    scored.push({
      candidate: cand,
      gainScore,
      trackLabel: TRACK_META[cand.trackId].label,
      dynamicReasons,
      filledEffectiveZeroTypes,
      filledThinTypes,
      filledMechanismLabels,
    });
  }

  scored.sort(
    (a, b) =>
      b.gainScore - a.gainScore ||
      b.candidate.obtainBonus - a.candidate.obtainBonus
  );

  // 赛道互斥去重：Top 5 中每条核心赛道最多占 1 个名额，且过滤掉实战容错扣分后明显负价值的脆皮项（保底至少 1 只）
  const picked: DynamicReinforcementItem[] = [];
  const usedTracks = new Set<TrackId>();

  for (const item of scored) {
    if (picked.length >= maxRecommendations) break;
    if (usedTracks.has(item.candidate.trackId)) continue;
    if (item.gainScore < 20 && picked.length >= 1) continue;
    picked.push(item);
    usedTracks.add(item.candidate.trackId);
  }

  if (picked.length === 0 && scored.length > 0) {
    picked.push(scored[0]);
  }

  const priorityGapLabels = picked.slice(0, 4).map((p) => p.trackLabel);

  return {
    gameVersion,
    academyLabel,
    enabledCount: enabledRoster.length,
    physicalZeroTypes,
    specialZeroTypes,
    bodyPressCoveredSpecialTypes,
    physicalThinTypes,
    specialThinTypes,
    mechanismGaps,
    priorityGapLabels,
    recommendations: picked.slice(0, Math.max(1, Math.min(5, maxRecommendations))),
  };
}
