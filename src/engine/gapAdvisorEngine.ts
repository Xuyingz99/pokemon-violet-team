import pokedexData from '../data/pokedex_sv.json';
import {
  BaseStats,
  GameVersion,
  PokedexEntry,
  PokemonType,
  RosterPokemon,
  TeraType,
} from '../types/pokemon';
import {
  ALL_POKEMON_TYPES,
  getDefensiveProfile,
  getTypeEffectiveness,
} from './typeChart';
import { evaluateRaidMatchup } from './raidEngine';
import { BUILTIN_ROSTER_SPRITE_ID } from '../components/PokemonAvatar';

export type VersionAvailability = 'both' | 'violet' | 'scarlet';
export type CandidateRole = 'attacker' | 'support';
export type ObtainTier = 'solo' | 'union_circle' | 'home_trade';

export interface ObtainInfo {
  tier: ObtainTier;
  /** 随当前所选学院动态展示的精确获取门槛标签（零隐藏加分） */
  label: string;
}

/** 客观机制标签（完全按游戏招式/特性规则判定，无主观偏置） */
export type ObjectiveMechanismTag =
  | 'unaware'
  | 'anti_status_bounce'
  | 'pierce_debuff'
  | 'attack_boost'
  | 'reliable_recovery';

export interface ObjectiveMechanismGap {
  id: ObjectiveMechanismTag;
  label: string;
  teamCount: number;
}

export interface NeutralCandidateSpec {
  id: string;
  spriteId: number;
  nameZh: string;
  role: CandidateRole;
  teraType: TeraType;
  damageClass: 'physical' | 'special';
  usesBodyPress?: boolean;
  ability: string;
  nature: string;
  evs: string;
  item: string;
  moves: string[];
  /** 版本归属：仅做客观版本过滤（葡萄=violet / 橙子=scarlet），不加任何主观分 */
  versionAvailability: VersionAvailability;
  /** 双版本精确获取门槛（零隐藏加分，随学院实时切换 3 级徽章并支持单人可抓过滤） */
  obtainByVersion: Record<GameVersion, ObtainInfo>;
  /** 客观机制标签列表 */
  mechanismTags: ObjectiveMechanismTag[];
}

export interface ScoreBreakdown {
  offenseGapScore: number;
  offenseStatScore: number;
  mechanismScore: number;
  bulkScore: number;
  typeRiskPenalty: number;
  totalScore: number;
  /** Lv.100 31个体 HP252 真实有效面板：(2*HP+204) * (2*Def+36 + 2*SpD+36) */
  realBulkIndex: number;
  /** 经特性真实倍率折算后的有效主攻数值（扑击按物防结算） */
  effectiveOffenseStat: number;
  quadWeakTypes: PokemonType[];
  doubleWeakTypes: PokemonType[];
  /** 简短客观加减分标签，供用户直接检验算法 */
  tags: { label: string; delta: number; kind: 'pos' | 'neg' | 'neutral' }[];
}

export interface DynamicReinforcementItem {
  candidate: NeutralCandidateSpec;
  obtainInfo: ObtainInfo;
  types: PokemonType[];
  baseStats: BaseStats;
  trackKey: string;
  trackLabel: string;
  breakdown: ScoreBreakdown;
  dynamicReasons: string[];
}

export interface GapAnalysisReport {
  gameVersion: GameVersion;
  academyLabel: string;
  onlySoloCatchable: boolean;
  enabledCount: number;
  bothZeroTypes: PokemonType[];
  physicalZeroTypes: PokemonType[];
  specialZeroTypes: PokemonType[];
  mitigatedTypes: PokemonType[];
  mechanismStatus: ObjectiveMechanismGap[];
  priorityGapLabels: string[];
  recommendations: DynamicReinforcementItem[];
}

const MECHANISM_LABEL_MAP: Record<ObjectiveMechanismTag, string> = {
  unaware: '纯朴无视强化',
  anti_status_bounce: '魔法镜/黄金之躯反变化',
  pierce_debuff: '穿盾降防/降攻',
  attack_boost: '边打边强化',
  reliable_recovery: '自带稳定回复',
};

const POKEDEX_BY_SPRITE = new Map<number, PokedexEntry>();
for (const entry of pokedexData as PokedexEntry[]) {
  if (!POKEDEX_BY_SPRITE.has(entry.spriteId)) {
    POKEDEX_BY_SPRITE.set(entry.spriteId, entry);
  }
}

const obBoth = (
  tier: ObtainTier,
  label: string
): Record<GameVersion, ObtainInfo> => ({
  violet: { tier, label },
  scarlet: { tier, label },
});

const OB_SOLO_COMMON = obBoth('solo', '本版单人直抓');
const OB_SOLO_STARTER = obBoth('solo', '初始御三家 / 交换');
const OB_SOLO_KITAKAMI = obBoth('solo', '北上乡单人直抓');
const OB_SOLO_SNACK_BOTH = obBoth('solo', '本版单人点心');
const OB_SOLO_RUIN = obBoth('solo', '帕底亚灾兽');
const OB_SOLO_LEAGUE_CLUB = obBoth('solo', '联盟社免费换');
const OB_SOLO_VIOLET_ONLY: Record<GameVersion, ObtainInfo> = {
  violet: { tier: 'solo', label: '紫版单人直抓' },
  scarlet: { tier: 'home_trade', label: '需与紫版交换' },
};
const OB_SOLO_SCARLET_ONLY: Record<GameVersion, ObtainInfo> = {
  violet: { tier: 'home_trade', label: '需与朱版交换' },
  scarlet: { tier: 'solo', label: '朱版单人直抓' },
};
const OB_SNACK_VIOLET_SOLO: Record<GameVersion, ObtainInfo> = {
  violet: { tier: 'solo', label: '本版单人点心' },
  scarlet: { tier: 'union_circle', label: '需集友圈联机（点心大叔）' },
};
const OB_SNACK_SCARLET_SOLO: Record<GameVersion, ObtainInfo> = {
  violet: { tier: 'union_circle', label: '需集友圈联机（点心大叔）' },
  scarlet: { tier: 'solo', label: '本版单人点心' },
};
const OB_SNACK_GROUP_BOTH = obBoth('union_circle', '需集友圈联机（点心大叔）');
const OB_HOME_BOTH = obBoth('home_trade', '需 HOME 传入 / 交换');
const OB_EVENT_SCARLET_ONLY: Record<GameVersion, ObtainInfo> = {
  violet: { tier: 'home_trade', label: '需 HOME 传入 / 交换' },
  scarlet: { tier: 'home_trade', label: '往期活动 / 需 HOME 交换' },
};

/**
 * 覆盖全 18 属性的全生态中立太晶坑强宠候选池（78 项配置，涵盖平民开荒核心与高难补强位）
 * - 零硬编码黑名单（超梦、月亮伊布、电肚蛙、梦幻、杖尾鳞甲龙一律公平参与客观评分）
 * - 零人工特权加分：属性与六维种族值直接读取官方 pokedex_sv.json
 * - 面向全量玩家通用：当其他玩家清空默认队或导入自定义阵容时，铁臂膀/弃世猴/玛力露丽/苍炎刃鬼等基石主力均可动态参与补强推荐；已在现役队伍中的宝可梦自动去重剔除
 */
export const NEUTRAL_CANDIDATE_POOL: NeutralCandidateSpec[] = [
  // ---------- 草系（物/特） ----------
  {
    id: 'cand-hydrapple',
    spriteId: 1019,
    nameZh: '蜜集大蛇',
    role: 'attacker',
    teraType: '草',
    damageClass: 'special',
    ability: '再生力',
    nature: '内敛（+特攻 -物攻）',
    evs: 'HP 252 / 特攻 252 / 物防 4',
    item: '贝壳之铃',
    moves: ['终极吸取', '诡计', '糖浆炸弹', '自我再生'],
    versionAvailability: 'both',
    obtainByVersion: OB_SOLO_LEAGUE_CLUB,
    mechanismTags: ['reliable_recovery'],
  },
  {
    id: 'cand-serperior',
    spriteId: 497,
    nameZh: '君主蛇',
    role: 'attacker',
    teraType: '草',
    damageClass: 'special',
    ability: '唱反调（梦特）',
    nature: '内敛（+特攻 -物攻）',
    evs: 'HP 252 / 特攻 252 / 物防 4',
    item: '贝壳之铃',
    moves: ['飞叶风暴', '终极吸取', '胃液', '青草场地'],
    versionAvailability: 'both',
    obtainByVersion: OB_SOLO_COMMON,
    mechanismTags: ['attack_boost', 'reliable_recovery'],
  },
  {
    id: 'cand-sinistcha',
    spriteId: 1013,
    nameZh: '来悲粗茶',
    role: 'attacker',
    teraType: '草',
    damageClass: 'special',
    ability: '耐热（梦特）',
    nature: '内敛（+特攻 -物攻）',
    evs: 'HP 252 / 特攻 252 / 物防 4',
    item: '贝壳之铃',
    moves: ['刷刷茶炮', '诡计', '反射壁', '吸取力量'],
    versionAvailability: 'both',
    obtainByVersion: OB_SOLO_LEAGUE_CLUB,
    mechanismTags: ['reliable_recovery'],
  },
  {
    id: 'cand-venusaur',
    spriteId: 3,
    nameZh: '妙蛙花',
    role: 'attacker',
    teraType: '草',
    damageClass: 'special',
    ability: '叶绿素',
    nature: '内敛（+特攻 -物攻）',
    evs: 'HP 252 / 特攻 252 / 物防 4',
    item: '贝壳之铃',
    moves: ['终极吸取', '酸液炸弹', '生长', '光合作用'],
    versionAvailability: 'both',
    obtainByVersion: OB_SOLO_COMMON,
    mechanismTags: ['pierce_debuff', 'reliable_recovery'],
  },
  {
    id: 'cand-rillaboom',
    spriteId: 812,
    nameZh: '轰擂金刚猩',
    role: 'attacker',
    teraType: '草',
    damageClass: 'physical',
    ability: '青草制造者（梦特）',
    nature: '固执（+物攻 -特攻）',
    evs: 'HP 252 / 物攻 252 / 物防 4',
    item: '贝壳之铃',
    moves: ['鼓击', '剑舞', '木槌', '挑衅'],
    versionAvailability: 'both',
    obtainByVersion: OB_SOLO_COMMON,
    mechanismTags: ['pierce_debuff'],
  },
  {
    id: 'cand-wo-chien',
    spriteId: 1001,
    nameZh: '古简蜗',
    role: 'attacker',
    teraType: '草',
    damageClass: 'special',
    ability: '灾祸之简',
    nature: '内敛（+特攻 -物攻）',
    evs: 'HP 252 / 特攻 252 / 物防 4',
    item: '贝壳之铃',
    moves: ['终极吸取', '大声咆哮', '花粉团', '反射壁'],
    versionAvailability: 'both',
    obtainByVersion: OB_SOLO_RUIN,
    mechanismTags: ['pierce_debuff', 'reliable_recovery'],
  },

  // ---------- 电系（物/特） ----------
  {
    id: 'cand-bellibolt',
    spriteId: 939,
    nameZh: '电肚蛙',
    role: 'attacker',
    teraType: '电',
    damageClass: 'special',
    ability: '电力转换',
    nature: '内敛（+特攻 -物攻）',
    evs: 'HP 252 / 特攻 252 / 物防 4',
    item: '节拍器 / 贝壳之铃',
    moves: ['抛物面充电', '酸液炸弹', '泼冷水', '电气场地'],
    versionAvailability: 'both',
    obtainByVersion: OB_SOLO_COMMON,
    mechanismTags: ['pierce_debuff', 'reliable_recovery'],
  },
  {
    id: 'cand-raging-bolt',
    spriteId: 1021,
    nameZh: '猛雷鼓',
    role: 'attacker',
    teraType: '电',
    damageClass: 'special',
    ability: '古代活性',
    nature: '内敛（+特攻 -物攻）',
    evs: 'HP 252 / 特攻 252 / 物防 4',
    item: '贝壳之铃',
    moves: ['迅雷', '冥想', '大声咆哮', '十万伏特'],
    versionAvailability: 'scarlet',
    obtainByVersion: OB_SOLO_SCARLET_ONLY,
    mechanismTags: ['pierce_debuff'],
  },
  {
    id: 'cand-miraidon',
    spriteId: 1008,
    nameZh: '密勒顿',
    role: 'attacker',
    teraType: '电',
    damageClass: 'special',
    ability: '强子引擎',
    nature: '内敛（+特攻 -物攻）',
    evs: 'HP 252 / 特攻 252 / 物防 4',
    item: '贝壳之铃',
    moves: ['闪电猛冲', '抛物面充电', '金属音', '龙之波动'],
    versionAvailability: 'violet',
    obtainByVersion: OB_SOLO_VIOLET_ONLY,
    mechanismTags: ['reliable_recovery'],
  },

  // ---------- 地面系（物/特） ----------
  {
    id: 'cand-clodsire',
    spriteId: 980,
    nameZh: '土王',
    role: 'attacker',
    teraType: '地面',
    damageClass: 'physical',
    ability: '纯朴（梦特）',
    nature: '固执（+物攻 -特攻）',
    evs: 'HP 252 / 物攻 252 / 特防 4',
    item: '贝壳之铃',
    moves: ['地震', '咒术', '自我再生', '酸液炸弹'],
    versionAvailability: 'both',
    obtainByVersion: OB_SOLO_LEAGUE_CLUB,
    mechanismTags: ['unaware', 'pierce_debuff', 'reliable_recovery'],
  },
  {
    id: 'cand-quagsire',
    spriteId: 195,
    nameZh: '沼王',
    role: 'attacker',
    teraType: '地面',
    damageClass: 'physical',
    ability: '纯朴（梦特）',
    nature: '固执（+物攻 -特攻）',
    evs: 'HP 252 / 物攻 252 / 物防 4',
    item: '贝壳之铃',
    moves: ['地震', '咒术', '自我再生', '泼冷水'],
    versionAvailability: 'both',
    obtainByVersion: OB_SOLO_COMMON,
    mechanismTags: ['unaware', 'pierce_debuff', 'reliable_recovery'],
  },
  {
    id: 'cand-sandy-shocks',
    spriteId: 989,
    nameZh: '沙铁皮',
    role: 'attacker',
    teraType: '地面',
    damageClass: 'special',
    ability: '古代活性',
    nature: '内敛（+特攻 -物攻）',
    evs: 'HP 252 / 特攻 252 / 特防 4',
    item: '贝壳之铃',
    moves: ['大地之力', '金属音', '电气场地', '抛物面充电'],
    versionAvailability: 'scarlet',
    obtainByVersion: OB_SOLO_SCARLET_ONLY,
    mechanismTags: ['reliable_recovery'],
  },
  {
    id: 'cand-gastrodon',
    spriteId: 423,
    nameZh: '海兔兽',
    role: 'attacker',
    teraType: '地面',
    damageClass: 'special',
    ability: '引水',
    nature: '内敛（+特攻 -物攻）',
    evs: 'HP 252 / 特攻 252 / 物防 4',
    item: '贝壳之铃',
    moves: ['大地之力', '自我再生', '清除之烟', '泼冷水'],
    versionAvailability: 'both',
    obtainByVersion: OB_SOLO_COMMON,
    mechanismTags: ['pierce_debuff', 'reliable_recovery'],
  },
  {
    id: 'cand-ting-lu',
    spriteId: 1003,
    nameZh: '古鼎鹿',
    role: 'attacker',
    teraType: '地面',
    damageClass: 'physical',
    ability: '灾祸之鼎',
    nature: '固执（+物攻 -特攻）',
    evs: 'HP 252 / 物攻 252 / 特防 4',
    item: '贝壳之铃',
    moves: ['地震', '大声咆哮', '健美', '睡觉'],
    versionAvailability: 'both',
    obtainByVersion: OB_SOLO_RUIN,
    mechanismTags: ['pierce_debuff'],
  },
  {
    id: 'cand-great-tusk',
    spriteId: 984,
    nameZh: '雄伟牙',
    role: 'attacker',
    teraType: '地面',
    damageClass: 'physical',
    ability: '古代活性',
    nature: '固执（+物攻 -特攻）',
    evs: 'HP 252 / 物攻 252 / 物防 4',
    item: '贝壳之铃',
    moves: ['突飞猛扑', '健美', '地震', '吸收拳'],
    versionAvailability: 'scarlet',
    obtainByVersion: OB_SOLO_SCARLET_ONLY,
    mechanismTags: ['reliable_recovery'],
  },
  {
    id: 'cand-iron-treads',
    spriteId: 990,
    nameZh: '铁辙迹',
    role: 'attacker',
    teraType: '地面',
    damageClass: 'physical',
    ability: '夸克充能',
    nature: '固执（+物攻 -特攻）',
    evs: 'HP 252 / 物攻 252 / 物防 4',
    item: '贝壳之铃',
    moves: ['地震', '铁壁', '扑击', '电气场地'],
    versionAvailability: 'violet',
    obtainByVersion: OB_SOLO_VIOLET_ONLY,
    mechanismTags: [],
  },
  {
    id: 'cand-mudsdale',
    spriteId: 750,
    nameZh: '重泥挽马',
    role: 'attacker',
    teraType: '地面',
    damageClass: 'physical',
    ability: '持久力',
    nature: '固执（+物攻 -特攻）',
    evs: 'HP 252 / 物攻 252 / 物防 4',
    item: '贝壳之铃',
    moves: ['十万马力', '铁壁', '扑击', '睡觉'],
    versionAvailability: 'both',
    obtainByVersion: OB_SOLO_COMMON,
    mechanismTags: [],
  },
  {
    id: 'cand-groudon',
    spriteId: 383,
    nameZh: '固拉多',
    role: 'attacker',
    teraType: '地面',
    damageClass: 'physical',
    ability: '日照',
    nature: '固执（+物攻 -特攻）',
    evs: 'HP 252 / 物攻 252 / 物防 4',
    item: '贝壳之铃',
    moves: ['断崖之剑', '健美', '剑舞', '火焰拳'],
    versionAvailability: 'both',
    obtainByVersion: OB_SNACK_SCARLET_SOLO,
    mechanismTags: [],
  },
  {
    id: 'cand-swampert',
    spriteId: 260,
    nameZh: '巨沼怪',
    role: 'attacker',
    teraType: '地面',
    damageClass: 'physical',
    ability: '激流',
    nature: '固执（+物攻 -特攻）',
    evs: 'HP 252 / 物攻 252 / 物防 4',
    item: '贝壳之铃',
    moves: ['地震', '健美', '水流裂破', '哈欠'],
    versionAvailability: 'both',
    obtainByVersion: OB_SOLO_COMMON,
    mechanismTags: [],
  },
  {
    id: 'cand-landorus',
    spriteId: 645,
    nameZh: '土地云',
    role: 'attacker',
    teraType: '地面',
    damageClass: 'special',
    ability: '强行（梦特）',
    nature: '内敛（+特攻 -物攻）',
    evs: 'HP 252 / 特攻 252 / 特防 4',
    item: '贝壳之铃',
    moves: ['大地之力', '冥想', '污泥炸弹', '挑衅'],
    versionAvailability: 'both',
    obtainByVersion: OB_HOME_BOTH,
    mechanismTags: [],
  },

  // ---------- 妖精 / 超能 / 魔法镜 ----------
  {
    id: 'cand-hatterene',
    spriteId: 858,
    nameZh: '布莉姆温',
    role: 'attacker',
    teraType: '妖精',
    damageClass: 'special',
    ability: '魔法镜（梦特）',
    nature: '内敛（+特攻 -物攻）',
    evs: 'HP 252 / 特攻 252 / 物防 4',
    item: '贝壳之铃',
    moves: ['冥想', '吸取之吻', '精神强念', '魔法火焰'],
    versionAvailability: 'both',
    obtainByVersion: OB_SOLO_LEAGUE_CLUB,
    mechanismTags: ['anti_status_bounce', 'reliable_recovery'],
  },
  {
    id: 'cand-clefable',
    spriteId: 36,
    nameZh: '皮可西',
    role: 'attacker',
    teraType: '妖精',
    damageClass: 'special',
    ability: '纯朴（梦特）',
    nature: '内敛（+特攻 -物攻）',
    evs: 'HP 252 / 特攻 252 / 物防 4',
    item: '贝壳之铃',
    moves: ['月亮之力', '冥想', '月光', '生命水滴'],
    versionAvailability: 'both',
    obtainByVersion: OB_SOLO_COMMON,
    mechanismTags: ['unaware', 'reliable_recovery'],
  },
  {
    id: 'cand-primarina',
    spriteId: 730,
    nameZh: '西狮海壬',
    role: 'attacker',
    teraType: '妖精',
    damageClass: 'special',
    ability: '湿润之声（梦特）',
    nature: '内敛（+特攻 -物攻）',
    evs: 'HP 252 / 特攻 252 / 物防 4',
    item: '贝壳之铃',
    moves: ['月亮之力', '吸取之吻', '冥想', '生命水滴'],
    versionAvailability: 'both',
    obtainByVersion: OB_SOLO_COMMON,
    mechanismTags: ['reliable_recovery'],
  },
  {
    id: 'cand-espathra',
    spriteId: 956,
    nameZh: '超能艳鸵',
    role: 'attacker',
    teraType: '超能',
    damageClass: 'special',
    ability: '加速（梦特）',
    nature: '内敛（+特攻 -物攻）',
    evs: 'HP 252 / 特攻 252 / 物防 4',
    item: '贝壳之铃',
    moves: ['琉光冲激', '辅助力量', '冥想', '羽栖'],
    versionAvailability: 'both',
    obtainByVersion: OB_SOLO_LEAGUE_CLUB,
    mechanismTags: ['pierce_debuff', 'reliable_recovery'],
  },
  {
    id: 'cand-mewtwo',
    spriteId: 150,
    nameZh: '超梦',
    role: 'attacker',
    teraType: '超能',
    damageClass: 'special',
    ability: '压迫感',
    nature: '内敛（+特攻 -物攻）',
    evs: 'HP 252 / 特攻 252 / 物防 4',
    item: '贝壳之铃',
    moves: ['精神击破', '冥想', '自我再生', '波导弹'],
    versionAvailability: 'both',
    obtainByVersion: OB_HOME_BOTH,
    mechanismTags: ['reliable_recovery'],
  },
  {
    id: 'cand-mew',
    spriteId: 151,
    nameZh: '梦幻',
    role: 'attacker',
    teraType: '超能',
    damageClass: 'special',
    ability: '同步',
    nature: '内敛（+特攻 -物攻）',
    evs: 'HP 252 / 特攻 252 / 物防 4',
    item: '贝壳之铃',
    moves: ['酸液炸弹', '诡计', '辅助力量', '生命水滴'],
    versionAvailability: 'both',
    obtainByVersion: OB_HOME_BOTH,
    mechanismTags: ['pierce_debuff', 'reliable_recovery'],
  },
  {
    id: 'cand-slowbro',
    spriteId: 80,
    nameZh: '呆壳兽',
    role: 'attacker',
    teraType: '超能',
    damageClass: 'special',
    ability: '迟钝',
    nature: '内敛（+特攻 -物攻）',
    evs: 'HP 252 / 特攻 252 / 物防 4',
    item: '贝壳之铃',
    moves: ['铁壁', '诡计', '辅助力量', '偷懒'],
    versionAvailability: 'both',
    obtainByVersion: OB_SOLO_COMMON,
    mechanismTags: ['reliable_recovery'],
  },
  {
    id: 'cand-latias',
    spriteId: 380,
    nameZh: '拉帝亚斯',
    role: 'attacker',
    teraType: '超能',
    damageClass: 'special',
    ability: '飘浮',
    nature: '内敛（+特攻 -物攻）',
    evs: 'HP 252 / 特攻 252 / 物防 4',
    item: '贝壳之铃',
    moves: ['薄雾球', '冥想', '辅助力量', '自我再生'],
    versionAvailability: 'both',
    obtainByVersion: OB_SNACK_VIOLET_SOLO,
    mechanismTags: ['reliable_recovery'],
  },
  {
    id: 'cand-latios',
    spriteId: 381,
    nameZh: '拉帝欧斯',
    role: 'attacker',
    teraType: '超能',
    damageClass: 'special',
    ability: '飘浮',
    nature: '内敛（+特攻 -物攻）',
    evs: 'HP 252 / 特攻 252 / 物防 4',
    item: '贝壳之铃',
    moves: ['洁净光芒', '冥想', '自我再生', '龙之波动'],
    versionAvailability: 'both',
    obtainByVersion: OB_SNACK_SCARLET_SOLO,
    mechanismTags: ['reliable_recovery'],
  },

  // ---------- 恶 / 幽灵 / 纯辅助 ----------
  {
    id: 'cand-umbreon',
    spriteId: 197,
    nameZh: '月亮伊布',
    role: 'support',
    teraType: '恶',
    damageClass: 'special',
    ability: '精神力（梦特）',
    nature: '大胆（+物防 -物攻）',
    evs: 'HP 252 / 物防 252 / 特防 4',
    item: '光之黏土 / 吃剩的东西',
    moves: ['大声咆哮', '假哭', '挑衅', '月光'],
    versionAvailability: 'both',
    obtainByVersion: OB_SOLO_COMMON,
    mechanismTags: ['pierce_debuff', 'reliable_recovery'],
  },
  {
    id: 'cand-chi-yu',
    spriteId: 1004,
    nameZh: '古玉鱼',
    role: 'attacker',
    teraType: '恶',
    damageClass: 'special',
    ability: '灾祸之玉',
    nature: '内敛（+特攻 -物攻）',
    evs: 'HP 252 / 特攻 252 / 物防 4',
    item: '贝壳之铃',
    moves: ['恶之波动', '诡计', '大声咆哮', '喷射火焰'],
    versionAvailability: 'both',
    obtainByVersion: OB_SOLO_RUIN,
    mechanismTags: ['pierce_debuff'],
  },
  {
    id: 'cand-hydreigon',
    spriteId: 635,
    nameZh: '三首恶龙',
    role: 'attacker',
    teraType: '恶',
    damageClass: 'special',
    ability: '飘浮',
    nature: '内敛（+特攻 -物攻）',
    evs: 'HP 252 / 特攻 252 / 特防 4',
    item: '贝壳之铃',
    moves: ['恶之波动', '诡计', '大声咆哮', '挑衅'],
    versionAvailability: 'scarlet',
    obtainByVersion: OB_SOLO_SCARLET_ONLY,
    mechanismTags: ['pierce_debuff'],
  },
  {
    id: 'cand-darkrai',
    spriteId: 491,
    nameZh: '达克莱伊',
    role: 'attacker',
    teraType: '恶',
    damageClass: 'special',
    ability: '梦魇',
    nature: '内敛（+特攻 -物攻）',
    evs: 'HP 252 / 特攻 252 / 物防 4',
    item: '贝壳之铃',
    moves: ['恶之波动', '诡计', '大声咆哮', '挑衅'],
    versionAvailability: 'both',
    obtainByVersion: OB_HOME_BOTH,
    mechanismTags: ['pierce_debuff'],
  },
  {
    id: 'cand-chien-pao',
    spriteId: 1002,
    nameZh: '古剑豹',
    role: 'attacker',
    teraType: '冰',
    damageClass: 'physical',
    ability: '灾祸之剑',
    nature: '固执（+物攻 -特攻）',
    evs: 'HP 252 / 物攻 252 / 物防 4',
    item: '贝壳之铃',
    moves: ['冰柱坠击', '剑舞', '咬碎', '自我再生'],
    versionAvailability: 'both',
    obtainByVersion: OB_SOLO_RUIN,
    mechanismTags: ['reliable_recovery'],
  },

  // ---------- 格斗 / 扑击 / 龙系 ----------
  {
    id: 'cand-kommo-o',
    spriteId: 784,
    nameZh: '杖尾鳞甲龙',
    role: 'attacker',
    teraType: '格斗',
    damageClass: 'physical',
    usesBodyPress: true,
    ability: '防弹',
    nature: '淘气（+物防 -特攻）',
    evs: 'HP 252 / 物防 252 / HP 4',
    item: '贝壳之铃',
    moves: ['扑击', '铁壁', '魂舞烈音爆', '吸收拳'],
    versionAvailability: 'both',
    obtainByVersion: OB_SOLO_KITAKAMI,
    mechanismTags: ['reliable_recovery'],
  },
  {
    id: 'cand-koraidon',
    spriteId: 1007,
    nameZh: '故勒顿',
    role: 'attacker',
    teraType: '格斗',
    damageClass: 'physical',
    ability: '绯红脉动',
    nature: '固执（+物攻 -特攻）',
    evs: 'HP 252 / 物攻 252 / 物防 4',
    item: '贝壳之铃',
    moves: ['全开猛撞', '吸收拳', '剑舞', '广域破坏'],
    versionAvailability: 'scarlet',
    obtainByVersion: OB_SOLO_SCARLET_ONLY,
    mechanismTags: ['pierce_debuff', 'reliable_recovery'],
  },
  {
    id: 'cand-lucario',
    spriteId: 448,
    nameZh: '路卡利欧',
    role: 'attacker',
    teraType: '格斗',
    damageClass: 'special',
    ability: '精神力',
    nature: '内敛（+特攻 -物攻）',
    evs: 'HP 252 / 特攻 252 / 物防 4',
    item: '贝壳之铃',
    moves: ['波导弹', '诡计', '金属音', '治愈波动'],
    versionAvailability: 'both',
    obtainByVersion: OB_SOLO_COMMON,
    mechanismTags: [],
  },
  {
    id: 'cand-keldeo',
    spriteId: 647,
    nameZh: '凯路迪欧',
    role: 'attacker',
    teraType: '格斗',
    damageClass: 'special',
    ability: '正义之心',
    nature: '内敛（+特攻 -物攻）',
    evs: 'HP 252 / 特攻 252 / 物防 4',
    item: '贝壳之铃',
    moves: ['神秘之剑', '冥想', '波导弹', '冲浪'],
    versionAvailability: 'both',
    obtainByVersion: OB_HOME_BOTH,
    mechanismTags: [],
  },
  {
    id: 'cand-kyurem',
    spriteId: 646,
    nameZh: '酋雷姆',
    role: 'attacker',
    teraType: '冰',
    damageClass: 'special',
    ability: '压迫感',
    nature: '内敛（+特攻 -物攻）',
    evs: 'HP 252 / 特攻 252 / 物防 4',
    item: '贝壳之铃',
    moves: ['冰冻光束', '下雪', '龙之波动', '广域破坏'],
    versionAvailability: 'both',
    obtainByVersion: OB_SNACK_GROUP_BOTH,
    mechanismTags: ['pierce_debuff'],
  },

  // ---------- 水 / 冰系 ----------
  {
    id: 'cand-dondozo',
    spriteId: 977,
    nameZh: '吃吼霸',
    role: 'attacker',
    teraType: '水',
    damageClass: 'physical',
    ability: '纯朴',
    nature: '固执（+物攻 -特攻）',
    evs: 'HP 252 / 物攻 252 / 物防 4',
    item: '贝壳之铃',
    moves: ['水流裂破', '咒术', '泼冷水', '睡觉'],
    versionAvailability: 'both',
    obtainByVersion: OB_SOLO_COMMON,
    mechanismTags: ['unaware', 'pierce_debuff'],
  },
  {
    id: 'cand-walking-wake',
    spriteId: 1009,
    nameZh: '波荡水',
    role: 'attacker',
    teraType: '水',
    damageClass: 'special',
    ability: '古代活性',
    nature: '内敛（+特攻 -物攻）',
    evs: 'HP 252 / 特攻 252 / 特防 4',
    item: '贝壳之铃',
    moves: ['水蒸气', '大晴天', '大声咆哮', '龙之波动'],
    versionAvailability: 'scarlet',
    obtainByVersion: OB_EVENT_SCARLET_ONLY,
    mechanismTags: ['pierce_debuff'],
  },
  {
    id: 'cand-suicune',
    spriteId: 245,
    nameZh: '水君',
    role: 'attacker',
    teraType: '水',
    damageClass: 'special',
    ability: '压迫感',
    nature: '内敛（+特攻 -物攻）',
    evs: 'HP 252 / 特攻 252 / 物防 4',
    item: '贝壳之铃',
    moves: ['热水', '冥想', '大声咆哮', '水流环'],
    versionAvailability: 'both',
    obtainByVersion: OB_SNACK_SCARLET_SOLO,
    mechanismTags: ['pierce_debuff', 'reliable_recovery'],
  },
  {
    id: 'cand-iron-bundle',
    spriteId: 991,
    nameZh: '铁包袱',
    role: 'attacker',
    teraType: '冰',
    damageClass: 'special',
    ability: '夸克充能',
    nature: '内敛（+特攻 -物攻）',
    evs: 'HP 252 / 特攻 252 / 物防 4',
    item: '贝壳之铃',
    moves: ['冷冻干燥', '泼冷水', '下雪', '冰冻光束'],
    versionAvailability: 'violet',
    obtainByVersion: OB_SOLO_VIOLET_ONLY,
    mechanismTags: ['pierce_debuff'],
  },

  // ---------- 火 / 毒 / 钢 / 岩石 / 飞行 / 辅助 ----------
  {
    id: 'cand-iron-moth',
    spriteId: 994,
    nameZh: '铁毒蛾',
    role: 'attacker',
    teraType: '毒',
    damageClass: 'special',
    ability: '夸克充能',
    nature: '内敛（+特攻 -物攻）',
    evs: 'HP 252 / 特攻 252 / 物防 4',
    item: '贝壳之铃',
    moves: ['酸液炸弹', '污泥波', '火之舞', '晨光'],
    versionAvailability: 'violet',
    obtainByVersion: OB_SOLO_VIOLET_ONLY,
    mechanismTags: ['pierce_debuff', 'attack_boost', 'reliable_recovery'],
  },
  {
    id: 'cand-heatran',
    spriteId: 485,
    nameZh: '席多蓝恩',
    role: 'attacker',
    teraType: '钢',
    damageClass: 'special',
    ability: '引火',
    nature: '内敛（+特攻 -物攻）',
    evs: 'HP 252 / 特攻 252 / 物防 4',
    item: '贝壳之铃',
    moves: ['加农光炮', '金属音', '熔岩风暴', '挑衅'],
    versionAvailability: 'both',
    obtainByVersion: OB_HOME_BOTH,
    mechanismTags: [],
  },
  {
    id: 'cand-metagross',
    spriteId: 376,
    nameZh: '巨金怪',
    role: 'attacker',
    teraType: '钢',
    damageClass: 'physical',
    ability: '恒净之躯',
    nature: '固执（+物攻 -特攻）',
    evs: 'HP 252 / 物攻 252 / 物防 4',
    item: '贝壳之铃',
    moves: ['彗星拳', '磨爪', '铁壁', '扑击'],
    versionAvailability: 'both',
    obtainByVersion: OB_SOLO_COMMON,
    mechanismTags: [],
  },
  {
    id: 'cand-garganacl',
    spriteId: 934,
    nameZh: '盐石巨灵',
    role: 'attacker',
    teraType: '岩石',
    damageClass: 'physical',
    usesBodyPress: true,
    ability: '洁净之盐',
    nature: '淘气（+物防 -特攻）',
    evs: 'HP 252 / 物防 252 / 特防 4',
    item: '吃剩的东西 / 贝壳之铃',
    moves: ['铁壁', '扑击', '盐腌', '自我再生'],
    versionAvailability: 'both',
    obtainByVersion: OB_SOLO_COMMON,
    mechanismTags: ['reliable_recovery'],
  },
  {
    id: 'cand-volcarona',
    spriteId: 637,
    nameZh: '火神蛾',
    role: 'attacker',
    teraType: '虫',
    damageClass: 'special',
    ability: '火焰之躯',
    nature: '内敛（+特攻 -物攻）',
    evs: 'HP 252 / 特攻 252 / 物防 4',
    item: '贝壳之铃',
    moves: ['虫鸣', '蝶舞', '虫之抵抗', '晨光'],
    versionAvailability: 'both',
    obtainByVersion: OB_SOLO_COMMON,
    mechanismTags: ['pierce_debuff', 'reliable_recovery'],
  },
  {
    id: 'cand-lugia',
    spriteId: 249,
    nameZh: '洛奇亚',
    role: 'attacker',
    teraType: '飞行',
    damageClass: 'special',
    ability: '多重鳞片（梦特）',
    nature: '内敛（+特攻 -物攻）',
    evs: 'HP 252 / 特攻 252 / 物防 4',
    item: '贝壳之铃',
    moves: ['气旋攻击', '冥想', '自我再生', '羽栖'],
    versionAvailability: 'both',
    obtainByVersion: OB_SNACK_VIOLET_SOLO,
    mechanismTags: ['reliable_recovery'],
  },
  {
    id: 'cand-dragonite',
    spriteId: 149,
    nameZh: '快龙',
    role: 'attacker',
    teraType: '飞行',
    damageClass: 'physical',
    ability: '多重鳞片（梦特）',
    nature: '固执（+物攻 -特攻）',
    evs: 'HP 252 / 物攻 252 / 物防 4',
    item: '贝壳之铃',
    moves: ['龙之舞', '燕返', '广域破坏', '羽栖'],
    versionAvailability: 'both',
    obtainByVersion: OB_SOLO_COMMON,
    mechanismTags: ['pierce_debuff', 'reliable_recovery'],
  },
  {
    id: 'cand-ho-oh',
    spriteId: 250,
    nameZh: '凤王',
    role: 'attacker',
    teraType: '火',
    damageClass: 'physical',
    ability: '再生力（梦特）',
    nature: '固执（+物攻 -特攻）',
    evs: 'HP 252 / 物攻 252 / 物防 4',
    item: '贝壳之铃',
    moves: ['神圣之火', '自我再生', '神鸟猛击', '勇鸟猛攻'],
    versionAvailability: 'both',
    obtainByVersion: OB_SNACK_SCARLET_SOLO,
    mechanismTags: ['reliable_recovery'],
  },
  {
    id: 'cand-blissey',
    spriteId: 242,
    nameZh: '幸福蛋',
    role: 'support',
    teraType: '一般',
    damageClass: 'special',
    ability: '天恩',
    nature: '温和（+特防 -物攻）',
    evs: 'HP 252 / 特防 252 / 物防 4',
    item: '光之黏土',
    moves: ['生命水滴', '光墙', '生蛋', '帮助'],
    versionAvailability: 'both',
    obtainByVersion: OB_SOLO_COMMON,
    mechanismTags: ['reliable_recovery'],
  },
  // 核心主力回补条目（当任意玩家清空默认队、导入自定义残阵或停用对应主力时，自动纳入客观补强评估；已在队内时自动去重）
  {
    id: 'cand-kyogre',
    spriteId: 382,
    nameZh: '盖欧卡',
    role: 'attacker',
    teraType: '水',
    damageClass: 'special',
    ability: '降雨',
    nature: '内敛（+特攻 -物攻）',
    evs: 'HP 252 / 特攻 252 / 物防 4',
    item: '贝壳之铃',
    moves: ['喷水', '冲浪', '冥想', '水流环'],
    versionAvailability: 'both',
    obtainByVersion: OB_SNACK_VIOLET_SOLO,
    mechanismTags: ['reliable_recovery'],
  },
  {
    id: 'cand-gholdengo',
    spriteId: 1000,
    nameZh: '赛富豪',
    role: 'attacker',
    teraType: '钢',
    damageClass: 'special',
    ability: '黄金之躯',
    nature: '内敛（+特攻 -物攻）',
    evs: 'HP 252 / 特攻 252 / 物防 4',
    item: '贝壳之铃',
    moves: ['淘金潮', '暗影球', '诡计', '金属音'],
    versionAvailability: 'both',
    obtainByVersion: OB_SOLO_COMMON,
    mechanismTags: ['anti_status_bounce'],
  },
  {
    id: 'cand-iron-hands',
    spriteId: 992,
    nameZh: '铁臂膀',
    role: 'attacker',
    teraType: '格斗',
    damageClass: 'physical',
    ability: '夸克充能',
    nature: '固执（+物攻 -特攻）',
    evs: 'HP 252 / 物攻 252 / 特防 4',
    item: '节拍器 / 驱劲能量 / 贝壳之铃',
    moves: ['腹鼓', '吸收拳', '雷电拳', '电气场地'],
    versionAvailability: 'violet',
    obtainByVersion: OB_SOLO_VIOLET_ONLY,
    mechanismTags: ['reliable_recovery'],
  },
  {
    id: 'cand-annihilape',
    spriteId: 979,
    nameZh: '弃世猴',
    role: 'attacker',
    teraType: '幽灵',
    damageClass: 'physical',
    ability: '不服输（梦特）',
    nature: '固执（+物攻 -特攻）',
    evs: 'HP 252 / 物攻 252 / 物防 4',
    item: '贝壳之铃',
    moves: ['愤怒之拳', '吸收拳', '健美', '刺耳声'],
    versionAvailability: 'both',
    obtainByVersion: OB_SOLO_COMMON,
    mechanismTags: ['reliable_recovery'],
  },
  {
    id: 'cand-azumarill-fairy',
    spriteId: 184,
    nameZh: '玛力露丽（太晶妖精）',
    role: 'attacker',
    teraType: '妖精',
    damageClass: 'physical',
    ability: '大力士',
    nature: '固执（+物攻 -特攻）',
    evs: 'HP 252 / 物攻 252 / 物防 4',
    item: '贝壳之铃',
    moves: ['腹鼓', '嬉闹', '水流裂破', '薄雾场地'],
    versionAvailability: 'both',
    obtainByVersion: OB_SOLO_COMMON,
    mechanismTags: [],
  },
  {
    id: 'cand-azumarill-water',
    spriteId: 184,
    nameZh: '玛力露丽（太晶水）',
    role: 'attacker',
    teraType: '水',
    damageClass: 'physical',
    ability: '大力士',
    nature: '固执（+物攻 -特攻）',
    evs: 'HP 252 / 物攻 252 / 物防 4',
    item: '贝壳之铃',
    moves: ['腹鼓', '水流裂破', '求雨', '泼冷水'],
    versionAvailability: 'both',
    obtainByVersion: OB_SOLO_COMMON,
    mechanismTags: ['pierce_debuff'],
  },
  {
    id: 'cand-ceruledge',
    spriteId: 937,
    nameZh: '苍炎刃鬼',
    role: 'attacker',
    teraType: '火',
    damageClass: 'physical',
    ability: '引火',
    nature: '固执（+物攻 -特攻）',
    evs: 'HP 252 / 物攻 252 / 特防 4',
    item: '节拍器 / 贝壳之铃',
    moves: ['剑舞', '悔念剑', '暗影爪', '清除之烟'],
    versionAvailability: 'violet',
    obtainByVersion: OB_SOLO_VIOLET_ONLY,
    mechanismTags: ['reliable_recovery'],
  },
  {
    id: 'cand-armarouge',
    spriteId: 936,
    nameZh: '红莲铠骑',
    role: 'attacker',
    teraType: '火',
    damageClass: 'special',
    ability: '引火',
    nature: '内敛（+特攻 -物攻）',
    evs: 'HP 252 / 特攻 252 / 物防 4',
    item: '贝壳之铃',
    moves: ['酸液炸弹', '冥想', '铠农炮', '喷射火焰'],
    versionAvailability: 'scarlet',
    obtainByVersion: OB_SOLO_SCARLET_ONLY,
    mechanismTags: ['pierce_debuff'],
  },
  {
    id: 'cand-skeledirge',
    spriteId: 911,
    nameZh: '骨纹巨声鳄',
    role: 'attacker',
    teraType: '火',
    damageClass: 'special',
    ability: '纯朴（梦特）',
    nature: '内敛（+特攻 -物攻）',
    evs: 'HP 252 / 特攻 252 / 物防 4',
    item: '贝壳之铃',
    moves: ['闪焰高歌', '偷懒', '鬼火', '暗影球'],
    versionAvailability: 'both',
    obtainByVersion: OB_SOLO_STARTER,
    mechanismTags: ['unaware', 'attack_boost', 'reliable_recovery'],
  },
  {
    id: 'cand-sylveon',
    spriteId: 700,
    nameZh: '仙子伊布',
    role: 'attacker',
    teraType: '妖精',
    damageClass: 'special',
    ability: '妖精皮肤（梦特）',
    nature: '内敛（+特攻 -物攻）',
    evs: 'HP 252 / 特攻 252 / 物防 4',
    item: '贝壳之铃',
    moves: ['巨声', '吸取之吻', '冥想', '假哭'],
    versionAvailability: 'both',
    obtainByVersion: OB_SOLO_LEAGUE_CLUB,
    mechanismTags: ['reliable_recovery'],
  },
  {
    id: 'cand-flutter-mane',
    spriteId: 987,
    nameZh: '振翼发',
    role: 'attacker',
    teraType: '妖精',
    damageClass: 'special',
    ability: '古代活性',
    nature: '内敛（+特攻 -物攻）',
    evs: 'HP 252 / 特攻 252 / 物防 4',
    item: '贝壳之铃',
    moves: ['冥想', '假哭', '吸取之吻', '月亮之力'],
    versionAvailability: 'scarlet',
    obtainByVersion: OB_SOLO_SCARLET_ONLY,
    mechanismTags: ['reliable_recovery'],
  },
  {
    id: 'cand-archaludon',
    spriteId: 1018,
    nameZh: '铝钢桥龙',
    role: 'attacker',
    teraType: '格斗',
    damageClass: 'physical',
    usesBodyPress: true,
    ability: '持久力',
    nature: '大胆（+物防 -物攻）',
    evs: 'HP 252 / 物防 252 / 特防 4',
    item: '贝壳之铃',
    moves: ['扑击', '铁壁', '广域破坏', '金属音'],
    versionAvailability: 'both',
    obtainByVersion: OB_SOLO_LEAGUE_CLUB,
    mechanismTags: ['pierce_debuff'],
  },
  {
    id: 'cand-corviknight',
    spriteId: 823,
    nameZh: '钢铠鸦',
    role: 'attacker',
    teraType: '格斗',
    damageClass: 'physical',
    usesBodyPress: true,
    ability: '镜甲（梦特）',
    nature: '淘气（+物防 -特攻）',
    evs: 'HP 252 / 物防 252 / 特防 4',
    item: '贝壳之铃',
    moves: ['扑击', '铁壁', '刺耳声', '羽栖'],
    versionAvailability: 'both',
    obtainByVersion: OB_SOLO_COMMON,
    mechanismTags: ['reliable_recovery'],
  },
  {
    id: 'cand-kingambit',
    spriteId: 983,
    nameZh: '仆刀将军',
    role: 'attacker',
    teraType: '恶',
    damageClass: 'physical',
    ability: '不服输',
    nature: '固执（+物攻 -特攻）',
    evs: 'HP 252 / 物攻 252 / 特防 4',
    item: '贝壳之铃',
    moves: ['仆刀', '剑舞', '大声咆哮', '铁头'],
    versionAvailability: 'both',
    obtainByVersion: OB_SOLO_COMMON,
    mechanismTags: ['pierce_debuff'],
  },
  {
    id: 'cand-urshifu-single',
    spriteId: 892,
    nameZh: '一击流武道熊师',
    role: 'attacker',
    teraType: '恶',
    damageClass: 'physical',
    ability: '无形拳',
    nature: '固执（+物攻 -特攻）',
    evs: 'HP 252 / 物攻 252 / 物防 4',
    item: '贝壳之铃',
    moves: ['剑舞', '暗冥强击', '吸收拳', '挑衅'],
    versionAvailability: 'both',
    obtainByVersion: OB_SOLO_SNACK_BOTH,
    mechanismTags: ['reliable_recovery'],
  },
  {
    id: 'cand-scizor-steel',
    spriteId: 212,
    nameZh: '巨钳螳螂（太晶钢）',
    role: 'attacker',
    teraType: '钢',
    damageClass: 'physical',
    ability: '技术高手',
    nature: '固执（+物攻 -特攻）',
    evs: 'HP 252 / 物攻 252 / 物防 4',
    item: '贝壳之铃',
    moves: ['子弹拳', '铁头', '剑舞', '聚气'],
    versionAvailability: 'both',
    obtainByVersion: OB_SOLO_COMMON,
    mechanismTags: [],
  },
  {
    id: 'cand-scizor-bug',
    spriteId: 212,
    nameZh: '巨钳螳螂（太晶虫）',
    role: 'attacker',
    teraType: '虫',
    damageClass: 'physical',
    ability: '技术高手',
    nature: '固执（+物攻 -特攻）',
    evs: 'HP 252 / 物攻 252 / 物防 4',
    item: '贝壳之铃',
    moves: ['猛扑', '虫咬', '剑舞', '铁壁'],
    versionAvailability: 'both',
    obtainByVersion: OB_SOLO_COMMON,
    mechanismTags: ['pierce_debuff'],
  },
  {
    id: 'cand-ogerpon-teal',
    spriteId: 1017,
    nameZh: '厄诡椪',
    role: 'attacker',
    teraType: '草',
    damageClass: 'physical',
    ability: '不服输',
    nature: '固执（+物攻 -特攻）',
    evs: 'HP 252 / 物攻 252 / 物防 4',
    item: '贝壳之铃 / 四面具可换',
    moves: ['剑舞', '棘藤棒', '木角', '聚气'],
    versionAvailability: 'both',
    obtainByVersion: OB_SOLO_KITAKAMI,
    mechanismTags: ['reliable_recovery'],
  },
  {
    id: 'cand-garchomp',
    spriteId: 445,
    nameZh: '烈咬陆鲨',
    role: 'attacker',
    teraType: '地面',
    damageClass: 'physical',
    ability: '粗糙皮肤（梦特）',
    nature: '固执（+物攻 -特攻）',
    evs: 'HP 252 / 物攻 252 / 物防 4',
    item: '贝壳之铃',
    moves: ['剑舞', '地震', '龙爪', '广域破坏'],
    versionAvailability: 'both',
    obtainByVersion: OB_SOLO_COMMON,
    mechanismTags: ['pierce_debuff'],
  },
  {
    id: 'cand-baxcalibur',
    spriteId: 998,
    nameZh: '戟脊龙',
    role: 'attacker',
    teraType: '冰',
    damageClass: 'physical',
    ability: '热交换',
    nature: '固执（+物攻 -特攻）',
    evs: 'HP 252 / 物攻 252 / 物防 4',
    item: '贝壳之铃',
    moves: ['剑舞', '冰柱坠击', '下雪', '广域破坏'],
    versionAvailability: 'both',
    obtainByVersion: OB_SOLO_COMMON,
    mechanismTags: ['pierce_debuff'],
  },
  {
    id: 'cand-kleavor',
    spriteId: 900,
    nameZh: '劈斧螳螂',
    role: 'attacker',
    teraType: '岩石',
    damageClass: 'physical',
    ability: '锋锐',
    nature: '固执（+物攻 -特攻）',
    evs: 'HP 252 / 物攻 252 / 物防 4',
    item: '贝壳之铃',
    moves: ['剑舞', '岩斧', '十字剪', '聚气'],
    versionAvailability: 'both',
    obtainByVersion: OB_SOLO_COMMON,
    mechanismTags: [],
  },
  {
    id: 'cand-iron-crown',
    spriteId: 1023,
    nameZh: '铁头壳',
    role: 'attacker',
    teraType: '超能',
    damageClass: 'special',
    ability: '夸克充能',
    nature: '内敛（+特攻 -物攻）',
    evs: 'HP 252 / 特攻 252 / 物防 4',
    item: '贝壳之铃',
    moves: ['冥想', '金属音', '精神强念', '迅子利刃'],
    versionAvailability: 'violet',
    obtainByVersion: OB_SOLO_VIOLET_ONLY,
    mechanismTags: [],
  },
  {
    id: 'cand-slowking-galar',
    spriteId: 10172,
    nameZh: '伽勒尔呆呆王',
    role: 'attacker',
    teraType: '毒',
    damageClass: 'special',
    ability: '再生力（梦特）',
    nature: '内敛（+特攻 -物攻）',
    evs: 'HP 252 / 特攻 252 / 物防 4',
    item: '贝壳之铃',
    moves: ['酸液炸弹', '诡计', '污泥炸弹', '精神强念'],
    versionAvailability: 'both',
    obtainByVersion: OB_SOLO_COMMON,
    mechanismTags: ['pierce_debuff'],
  },
  {
    id: 'cand-pecharunt',
    spriteId: 1025,
    nameZh: '桃歹郎',
    role: 'attacker',
    teraType: '毒',
    damageClass: 'special',
    ability: '毒傀儡',
    nature: '内敛（+特攻 -物攻）',
    evs: 'HP 252 / 特攻 252 / 特防 4',
    item: '贝壳之铃',
    moves: ['酸液炸弹', '诡计', '邪毒锁链', '自我再生'],
    versionAvailability: 'both',
    obtainByVersion: OB_SOLO_KITAKAMI,
    mechanismTags: ['pierce_debuff', 'reliable_recovery'],
  },
  {
    id: 'cand-ursaluna-bloodmoon',
    spriteId: 10272,
    nameZh: '赫月月月熊',
    role: 'attacker',
    teraType: '一般',
    damageClass: 'special',
    ability: '心眼',
    nature: '内敛（+特攻 -物攻）',
    evs: 'HP 252 / 特攻 252 / 特防 4',
    item: '贝壳之铃',
    moves: ['冥想', '血月', '大地之力', '月光'],
    versionAvailability: 'both',
    obtainByVersion: OB_SOLO_KITAKAMI,
    mechanismTags: ['reliable_recovery'],
  },
  {
    id: 'cand-goodra-hisui',
    spriteId: 10242,
    nameZh: '洗翠黏美龙',
    role: 'attacker',
    teraType: '龙',
    damageClass: 'special',
    ability: '硬壳盔甲',
    nature: '内敛（+特攻 -物攻）',
    evs: 'HP 252 / 特攻 252 / 物防 4',
    item: '贝壳之铃',
    moves: ['酸液炸弹', '龙之波动', '生命水滴', '铁壁'],
    versionAvailability: 'both',
    obtainByVersion: OB_HOME_BOTH,
    mechanismTags: ['pierce_debuff', 'reliable_recovery'],
  },
];

function normalizeNameForDedup(name: string): string {
  const trimmed = name.trim();
  if (trimmed === '水露露') return '玛力露丽';
  const regionTag = /伽勒尔/.test(trimmed)
    ? '伽勒尔'
    : /洗翠/.test(trimmed)
      ? '洗翠'
      : /赫月/.test(trimmed)
        ? '赫月'
        : /阿罗拉/.test(trimmed)
          ? '阿罗拉'
          : '';
  const base = trimmed
    .replace(/^闪光|^最强|^一击流|^连击流|^三只|^伽勒尔|^洗翠|^赫月|^阿罗拉/, '')
    .replace(/[（(].*?[）)]/g, '')
    .trim();
  return `${regionTag}${base}`;
}

/**
 * 客观计算 Lv.100 31个体、HP 252 的真实有效耐久面板：
 * realBulk = (2*HP + 204) * ((2*Def + 36) + (2*SpD + 36))
 */
export function computeLv100RealBulk(baseStats: BaseStats): {
  realHp: number;
  realDef: number;
  realSpd: number;
  realBulkIndex: number;
} {
  const realHp = 2 * baseStats.hp + 204;
  const realDef = 2 * baseStats.def + 36;
  const realSpd = 2 * baseStats.spd + 36;
  return {
    realHp,
    realDef,
    realSpd,
    realBulkIndex: realHp * (realDef + realSpd),
  };
}

/**
 * 客观计算候选打手的「有效主攻数值」（严格按官方种族值 + 特性真实倍率折算，扑击按物防结算）
 */
export function computeEffectiveOffenseStat(
  cand: NeutralCandidateSpec,
  baseStats: BaseStats
): number {
  const rawStat = cand.usesBodyPress
    ? baseStats.def
    : cand.damageClass === 'special'
      ? baseStats.spa
      : baseStats.atk;

  const cleanAb = cand.ability.split(/[（(/]/)[0].trim();
  const mvStr = cand.moves.join(' ');
  let mult = 1.0;

  if (
    cand.damageClass === 'physical' &&
    !cand.usesBodyPress &&
    (cleanAb === '大力士' || cleanAb === '瑜伽之力')
  ) {
    // Lv.100 31个体 252努力 +性格下：真实物攻翻倍等价种族值 = 2 * Base + 49.5（例如玛力露丽 50 种族值 -> 等效 149 种族值）
    return Math.round(2 * rawStat + 49.5);
  } else if (cleanAb === '唱反调' && mvStr.includes('飞叶风暴')) {
    mult = 1.45;
  } else if (cleanAb === '电力转换' && cand.teraType === '电') {
    mult = 1.35;
  } else if (
    (cleanAb === '灾祸之玉' && cand.damageClass === 'special') ||
    (cleanAb === '灾祸之剑' && cand.damageClass === 'physical') ||
    cleanAb === '强行' ||
    cleanAb === '强子引擎' ||
    cleanAb === '绯红脉动' ||
    cleanAb === '锋锐' ||
    cleanAb === '技术高手' ||
    (cleanAb === '古代活性' &&
      (mvStr.includes('大晴天') || cand.item.includes('驱劲能量'))) ||
    (cleanAb === '夸克充能' &&
      (mvStr.includes('电气场地') || cand.item.includes('驱劲能量')))
  ) {
    mult = 1.18;
  } else if (
    (cleanAb === '降雨' && cand.teraType === '水') ||
    (cleanAb === '日照' && cand.teraType === '火') ||
    cleanAb === '妖精皮肤'
  ) {
    mult = 1.15;
  }

  return Math.round(rawStat * mult);
}

/** 严格扫描当前启用队伍在 5 项客观机制标签上的真实覆盖数量（修正愤怒之拳/辅助力量误判） */
function countRosterMechanisms(
  enabledRoster: RosterPokemon[]
): Record<ObjectiveMechanismTag, number> {
  const counts: Record<ObjectiveMechanismTag, number> = {
    unaware: 0,
    anti_status_bounce: 0,
    pierce_debuff: 0,
    attack_boost: 0,
    reliable_recovery: 0,
  };

  for (const p of enabledRoster) {
    const ab = p.ability;
    const mvStr = p.moves.join(' ');

    if (ab.includes('纯朴')) counts.unaware++;
    if (ab.includes('魔法镜') || ab.includes('黄金之躯')) {
      counts.anti_status_bounce++;
    }
    if (
      /酸液炸弹|琉光冲激|流光冲激|苹果酸|火焰鞭|泼冷水|广域破坏|大声咆哮|虫之抵抗|猛扑|灵魂冲击|魔法火焰/.test(
        mvStr
      )
    ) {
      counts.pierce_debuff++;
    }
    // 严格限定「攻击同时高概率/必然提升己方攻击/特攻等级」的招式（剔除 20% 概率彗星拳及愤怒之拳/辅助力量/蓄能焰袭误判）
    if (
      /闪焰高歌|火之舞|烈焰舞|流星光束|电光束|增强拳/.test(mvStr) ||
      (ab.includes('唱反调') && mvStr.includes('飞叶风暴'))
    ) {
      counts.attack_boost++;
    }
    if (
      /自我再生|羽栖|偷懒|月光|晨光|光合作用|吸取之吻|终极吸取|吸收拳|悔念剑|抛物面充电|生命水滴|刷刷茶炮|吸取力量|力量吸取|水流环|生蛋|木角/.test(
        mvStr
      )
    ) {
      counts.reliable_recovery++;
    }
  }

  return counts;
}

/**
 * 纯客观动态补强推荐引擎（定位：纯补短板，零黑名单、零人工偏心分）：
 * 总分 = 有效进攻缺口分 + 稀缺机制覆盖分 + 压缩静态面板分(有效主攻 + Lv.100真实坦度 + 抗性修正)
 */
export function analyzeTeamGapsAndRecommend(
  currentRoster: RosterPokemon[],
  gameVersion: GameVersion = 'violet',
  dismissedIds: string[] = [],
  maxRecommendations = 5,
  onlySoloCatchable = false
): GapAnalysisReport {
  const enabledRoster = currentRoster.filter((p) => p.enabled);
  const dismissedSet = new Set(dismissedIds);
  const academyLabel =
    gameVersion === 'violet' ? '葡萄学院（紫）' : '橙子学院（朱）';

  // 1. 客观扫描 18 属性覆盖深度与防降攻/扑击兜底状态
  const bothZeroTypes: PokemonType[] = [];
  const physicalZeroTypes: PokemonType[] = [];
  const specialZeroTypes: PokemonType[] = [];
  const mitigatedTypes: PokemonType[] = [];

  const typeCoverage = new Map<
    PokemonType,
    { phys: number; spec: number; hasAntiDropOrBodyPress: boolean }
  >();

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
    const hasAntiDropOrBodyPress = res.greenList.some((x) => {
      const ab = x.pokemon.ability;
      return (
        x.pokemon.role === 'body_press_tank' ||
        Boolean(x.pokemon.usesBodyPress) ||
        ab.includes('不服输') ||
        ab.includes('镜甲') ||
        ab.includes('纯朴') ||
        ab.includes('唱反调')
      );
    });

    typeCoverage.set(tt, {
      phys: physGreens.length,
      spec: specGreens.length,
      hasAntiDropOrBodyPress,
    });

    if (physGreens.length === 0 && specGreens.length === 0) {
      bothZeroTypes.push(tt);
    }
    if (physGreens.length === 0) physicalZeroTypes.push(tt);
    if (specGreens.length === 0) specialZeroTypes.push(tt);
    if (
      hasAntiDropOrBodyPress &&
      (physGreens.length === 0 || specGreens.length === 0)
    ) {
      mitigatedTypes.push(tt);
    }
  }

  // 2. 客观扫描 5 项机制覆盖数，确定稀缺机制集合（≤1 只）用于 Top 5 稀缺机制去重
  const mechCounts = countRosterMechanisms(enabledRoster);
  const mechanismStatus: ObjectiveMechanismGap[] = (
    Object.keys(MECHANISM_LABEL_MAP) as ObjectiveMechanismTag[]
  ).map((id) => ({
    id,
    label: MECHANISM_LABEL_MAP[id],
    teamCount: mechCounts[id],
  }));
  const scarceMechanismSet = new Set<ObjectiveMechanismTag>(
    mechanismStatus.filter((m) => m.teamCount <= 1).map((m) => m.id)
  );

  // 3. 构建当前队伍去重集合
  const existingSpriteIds = new Set<number>();
  const existingNormNames = new Set<string>();
  for (const p of enabledRoster) {
    const sid = p.spriteId ?? BUILTIN_ROSTER_SPRITE_ID[p.id];
    if (sid) existingSpriteIds.add(sid);
    existingNormNames.add(normalizeNameForDedup(p.nameZh));
  }

  // 4. 全候选池执行纯补短板公式算分
  const scored: DynamicReinforcementItem[] = [];

  for (const cand of NEUTRAL_CANDIDATE_POOL) {
    if (dismissedSet.has(cand.id)) continue;
    if (gameVersion === 'violet' && cand.versionAvailability === 'scarlet') continue;
    if (gameVersion === 'scarlet' && cand.versionAvailability === 'violet') continue;

    const obtainInfo = cand.obtainByVersion[gameVersion];
    if (onlySoloCatchable && obtainInfo.tier !== 'solo') continue;

    const normCandName = normalizeNameForDedup(cand.nameZh);
    if (
      existingSpriteIds.has(cand.spriteId) ||
      existingNormNames.has(normCandName)
    ) {
      continue;
    }

    const dex = POKEDEX_BY_SPRITE.get(cand.spriteId);
    if (!dex) continue;

    const cleanAb = cand.ability.split(/[（(/]/)[0].trim();
    const tags: ScoreBreakdown['tags'] = [];
    const dynamicReasons: string[] = [];

    // -------- (1) 有效进攻缺口分（最高单属性 + 次高折半封顶；成熟双修属性归零；纯辅助不吃进攻分） --------
    let offenseGapScore = 0;
    const perTypeGains: { type: PokemonType; pts: number; kind: string }[] = [];

    if (cand.role === 'attacker') {
      for (const targetTera of ALL_POKEMON_TYPES) {
        const offMult = getTypeEffectiveness(cand.teraType, [targetTera]);
        if (offMult < 2) continue;
        const defMult = getTypeEffectiveness(targetTera, dex.types, {
          defenderAbilities: [cleanAb],
        });
        if (defMult >= 2) continue;

        const cov = typeCoverage.get(targetTera)!;
        const mySide = cand.damageClass === 'special' ? cov.spec : cov.phys;
        const otherSide = cand.damageClass === 'special' ? cov.phys : cov.spec;

        if (mySide === 0 && otherSide === 0) {
          perTypeGains.push({ type: targetTera, pts: 36, kind: 'both_zero' });
        } else if (mySide === 0) {
          const pts = cov.hasAntiDropOrBodyPress ? 12 : 24;
          perTypeGains.push({
            type: targetTera,
            pts,
            kind: cov.hasAntiDropOrBodyPress ? 'zero_halved' : 'zero_full',
          });
        } else if (mySide === 1 && otherSide <= 1) {
          // 仅在双端均较薄（各 ≤1 只）时给予轻微补强分；成熟双修（总计 ≥3 只）严格归零！
          perTypeGains.push({ type: targetTera, pts: 6, kind: 'thin' });
        }
      }

      perTypeGains.sort((a, b) => b.pts - a.pts);
      const top1 = perTypeGains[0]?.pts ?? 0;
      const top2 = perTypeGains[1]?.pts ?? 0;
      offenseGapScore = Math.min(54, top1 + Math.round(top2 * 0.5));

      if (offenseGapScore > 0) {
        tags.push({
          label: `进攻缺口 +${offenseGapScore}`,
          delta: offenseGapScore,
          kind: 'pos',
        });
        const clsText = cand.damageClass === 'special' ? '特攻' : '物攻/扑击';
        const topLabels = perTypeGains
          .slice(0, 2)
          .map((g) => g.type)
          .join('/');
        if (perTypeGains[0].kind === 'both_zero') {
          dynamicReasons.push(`填补「${topLabels}」物特双端 0 覆盖缺口`);
        } else if (perTypeGains[0].kind === 'zero_full') {
          dynamicReasons.push(`补齐「${topLabels}」${clsText}端 0 覆盖缺口`);
        } else if (perTypeGains[0].kind === 'zero_halved') {
          dynamicReasons.push(
            `补足「${topLabels}」${clsText}互补（该属性已有扑击/防降攻主力，缺口折半）`
          );
        } else {
          dynamicReasons.push(`加深「${topLabels}」双端偏薄属性厚度`);
        }
      } else {
        tags.push({
          label: '对应属性已双修 +0',
          delta: 0,
          kind: 'neutral',
        });
      }
    } else {
      tags.push({
        label: '纯辅助位(不计进攻分)',
        delta: 0,
        kind: 'neutral',
      });
    }

    // -------- (2) 纯稀缺机制缺口分 --------
    let mechanismScore = 0;
    const scarceMechLabels: string[] = [];
    for (const mTag of cand.mechanismTags) {
      const cnt = mechCounts[mTag];
      if (cnt === 0) {
        mechanismScore += 30;
        scarceMechLabels.push(`${MECHANISM_LABEL_MAP[mTag]}(队内0只)`);
      } else if (cnt === 1) {
        mechanismScore += 18;
        scarceMechLabels.push(`${MECHANISM_LABEL_MAP[mTag]}(队内仅1只)`);
      } else if (cnt === 2) {
        mechanismScore += 8;
        scarceMechLabels.push(`${MECHANISM_LABEL_MAP[mTag]}(队内2只)`);
      }
    }
    if (mechanismScore > 0) {
      tags.push({
        label: `稀缺机制 +${mechanismScore}`,
        delta: mechanismScore,
        kind: 'pos',
      });
      dynamicReasons.push(`补强稀缺机制：${scarceMechLabels.join('、')}`);
    }

    // 硬性纯补短板入榜门槛：对当前队伍既不补进攻缺口、也不补任何稀缺机制（均为 0），直接不进入补强榜
    if (offenseGapScore === 0 && mechanismScore === 0) {
      continue;
    }

    // -------- (3) 有效主攻输出力分（权重减半压缩：正面上限 +7，用于补短板候选间分高低） --------
    const effectiveOffenseStat = computeEffectiveOffenseStat(cand, dex.baseStats);
    let offenseStatScore = 0;
    if (cand.role === 'attacker') {
      if (effectiveOffenseStat >= 135) {
        offenseStatScore = 7;
        tags.push({
          label: `高输出 +7 (${effectiveOffenseStat})`,
          delta: 7,
          kind: 'pos',
        });
      } else if (effectiveOffenseStat >= 115) {
        offenseStatScore = 4;
        tags.push({
          label: `主力输出 +4 (${effectiveOffenseStat})`,
          delta: 4,
          kind: 'pos',
        });
      } else if (effectiveOffenseStat >= 95) {
        offenseStatScore = 1;
        tags.push({
          label: `输出达标 +1 (${effectiveOffenseStat})`,
          delta: 1,
          kind: 'neutral',
        });
      } else if (effectiveOffenseStat >= 85) {
        offenseStatScore = -4;
        tags.push({
          label: `输出偏低 -4 (${effectiveOffenseStat})`,
          delta: -4,
          kind: 'neg',
        });
      } else {
        offenseStatScore = -12;
        tags.push({
          label: `输出不足 -12 (${effectiveOffenseStat})`,
          delta: -12,
          kind: 'neg',
        });
      }
    }

    // -------- (4) Lv.100 满HP真实有效坦度分（权重减半压缩：正面上限 +7，含单防极脆修正） --------
    const { realDef, realSpd, realBulkIndex } = computeLv100RealBulk(dex.baseStats);
    const bulkK = `${(realBulkIndex / 1000).toFixed(1)}k`;
    let bulkScore = 0;
    if (realBulkIndex >= 200000) {
      bulkScore = 7;
      tags.push({ label: `高坦度 +7 (${bulkK})`, delta: 7, kind: 'pos' });
    } else if (realBulkIndex >= 170000) {
      bulkScore = 4;
      tags.push({ label: `耐久优良 +4 (${bulkK})`, delta: 4, kind: 'pos' });
    } else if (realBulkIndex >= 145000) {
      bulkScore = 1;
      tags.push({ label: `坦度达标 +1 (${bulkK})`, delta: 1, kind: 'neutral' });
    } else if (realBulkIndex >= 130000) {
      bulkScore = -4;
      tags.push({ label: `身板偏脆 -4 (${bulkK})`, delta: -4, kind: 'neg' });
    } else {
      bulkScore = -12;
      tags.push({ label: `脆皮告急 -12 (${bulkK})`, delta: -12, kind: 'neg' });
    }

    const minSideDef = Math.min(realDef, realSpd);
    if (minSideDef < 120) {
      bulkScore -= 8;
      tags.push({ label: `单防极脆 -8 (最低防${minSideDef})`, delta: -8, kind: 'neg' });
    } else if (minSideDef < 150) {
      bulkScore -= 2;
      tags.push({ label: `单防偏弱 -2 (最低防${minSideDef})`, delta: -2, kind: 'neg' });
    }

    // -------- (5) 客观属性风险与压缩抗性奖励（抗性正面上限 +2，静态面板三项总正面上限 7+7+2=16） --------
    const defProfile = getDefensiveProfile(dex.types, [cleanAb]);
    const postTeraTypes: PokemonType[] =
      cand.teraType === '星晶' ? dex.types : [cand.teraType as PokemonType];
    const postTeraProfile = getDefensiveProfile(postTeraTypes, [cleanAb]);

    const quadWeakTypes: PokemonType[] = [];
    const doubleWeakTypes: PokemonType[] = [];
    for (const atkT of ALL_POKEMON_TYPES) {
      const m = defProfile[atkT];
      if (m >= 4) quadWeakTypes.push(atkT);
      else if (m >= 2) doubleWeakTypes.push(atkT);
    }

    let typeRiskPenalty = 0;
    for (const qt of quadWeakTypes) {
      const washed = postTeraProfile[qt] < 4;
      const pen = washed ? 8 : 14;
      typeRiskPenalty += pen;
      tags.push({
        label: washed ? `太晶前4×弱${qt} -8` : `4×弱${qt} -14`,
        delta: -pen,
        kind: 'neg',
      });
    }
    if (doubleWeakTypes.length >= 5) {
      const extraPen = (doubleWeakTypes.length - 4) * 4;
      typeRiskPenalty += extraPen;
      tags.push({
        label: `弱点偏多(${doubleWeakTypes.length}个) -${extraPen}`,
        delta: -extraPen,
        kind: 'neg',
      });
    } else if (quadWeakTypes.length === 0 && doubleWeakTypes.length <= 2) {
      typeRiskPenalty -= 2;
      tags.push({ label: '抗性优良 +2', delta: 2, kind: 'pos' });
    }

    const totalScore =
      offenseGapScore + offenseStatScore + mechanismScore + bulkScore - typeRiskPenalty;

    if (dynamicReasons.length === 0) {
      dynamicReasons.push(
        cand.role === 'support'
          ? `专职辅助定位，Lv.100 综合坦度 ${bulkK}`
          : `折算主攻 ${effectiveOffenseStat}、Lv.100 坦度 ${bulkK}，可补强太晶${cand.teraType}轮换位`
      );
    }

    const trackKey =
      cand.role === 'support'
        ? 'support'
        : `${cand.teraType}-${cand.damageClass}`;
    const trackLabel =
      cand.role === 'support'
        ? '专职辅助'
        : `太晶${cand.teraType}·${
            cand.damageClass === 'special'
              ? '特攻'
              : cand.usesBodyPress
                ? '扑击'
                : '物攻'
          }`;

    scored.push({
      candidate: cand,
      obtainInfo,
      types: dex.types,
      baseStats: dex.baseStats,
      trackKey,
      trackLabel,
      breakdown: {
        offenseGapScore,
        offenseStatScore,
        mechanismScore,
        bulkScore,
        typeRiskPenalty,
        totalScore,
        realBulkIndex,
        effectiveOffenseStat,
        quadWeakTypes,
        doubleWeakTypes,
        tags,
      },
      dynamicReasons,
    });
  }

  // 纯按客观总分降序排列
  scored.sort(
    (a, b) =>
      b.breakdown.totalScore - a.breakdown.totalScore ||
      b.breakdown.effectiveOffenseStat - a.breakdown.effectiveOffenseStat ||
      b.breakdown.realBulkIndex - a.breakdown.realBulkIndex ||
      a.candidate.spriteId - b.candidate.spriteId
  );

  // 三重去重：1) 同一图鉴物种（如双配置玛力露丽/巨钳螳螂）最多占 1 位；2) 同赛道（太晶+物/特）最多占 1 位；3) 同一核心稀缺机制（队内 ≤1 只）最多占 1 位
  const picked: DynamicReinforcementItem[] = [];
  const usedSprites = new Set<number>();
  const usedTracks = new Set<string>();
  const usedScarceMechs = new Set<ObjectiveMechanismTag>();

  for (const item of scored) {
    if (picked.length >= maxRecommendations) break;
    if (usedSprites.has(item.candidate.spriteId)) continue;
    if (usedTracks.has(item.trackKey)) continue;

    const itemScarceMechs = item.candidate.mechanismTags.filter((m) =>
      scarceMechanismSet.has(m)
    );
    if (itemScarceMechs.some((m) => usedScarceMechs.has(m))) {
      continue;
    }

    picked.push(item);
    usedSprites.add(item.candidate.spriteId);
    usedTracks.add(item.trackKey);
    for (const sm of itemScarceMechs) usedScarceMechs.add(sm);
  }

  if (picked.length === 0 && scored.length > 0) {
    picked.push(scored[0]);
  }

  const priorityGapLabels: string[] = [];
  if (bothZeroTypes.length > 0) {
    priorityGapLabels.push(`双端0覆盖(${bothZeroTypes.join('/')})`);
  }
  const unmitigatedSpecZero = specialZeroTypes.filter(
    (t) => !mitigatedTypes.includes(t)
  );
  if (unmitigatedSpecZero.length > 0) {
    priorityGapLabels.push(`特攻缺口(${unmitigatedSpecZero.join('/')})`);
  }
  const unmitigatedPhysZero = physicalZeroTypes.filter(
    (t) => !mitigatedTypes.includes(t)
  );
  if (unmitigatedPhysZero.length > 0) {
    priorityGapLabels.push(`物攻缺口(${unmitigatedPhysZero.join('/')})`);
  }
  for (const ms of mechanismStatus) {
    if (ms.teamCount <= 1) {
      priorityGapLabels.push(`${ms.label}(${ms.teamCount}只)`);
    }
  }

  return {
    gameVersion,
    academyLabel,
    onlySoloCatchable,
    enabledCount: enabledRoster.length,
    bothZeroTypes,
    physicalZeroTypes,
    specialZeroTypes,
    mitigatedTypes,
    mechanismStatus,
    priorityGapLabels: priorityGapLabels.slice(0, 4),
    recommendations: picked.slice(0, Math.max(1, Math.min(5, maxRecommendations))),
  };
}
