export type PokemonType =
  | '一般'
  | '火'
  | '水'
  | '电'
  | '草'
  | '冰'
  | '格斗'
  | '毒'
  | '地面'
  | '飞行'
  | '超能'
  | '虫'
  | '岩石'
  | '幽灵'
  | '龙'
  | '恶'
  | '钢'
  | '妖精';

export type TeraType = PokemonType | '星晶';
export type GameVersion = 'violet' | 'scarlet';

export type RaidHazardTag =
  | '飘浮'
  | '食土'
  | '引火/焦香'
  | '储水/引水/干皮'
  | '避雷针/蓄电/电引擎'
  | '食草'
  | '厚脂肪/耐热'
  | '黄金之躯'
  | '清净之盐'
  | '不服输/好胜/镜甲'
  | '唱反调'
  | '纯朴'
  | '魔法镜'
  | '粗糙皮肤/铁刺'
  | '火焰之躯'
  | '静电/毒刺/孢子'
  | '持久力'
  | '催眠高危'
  | '鬼火高危'
  | '降攻/威吓'
  | '欺诈高危'
  | '清强化高危'
  | '改天气常见';

export interface BaseStats {
  hp: number;
  atk: number;
  def: number;
  spa: number;
  spd: number;
  spe: number;
}

export interface PokedexEntry {
  id: string;
  dexNum: number;
  spriteId: number;
  nameZh: string;
  pinyinInitials: string;
  nameEn: string;
  types: PokemonType[];
  baseStats: BaseStats;
  abilities: string[];
  /** 官方隐藏特性（梦特），无梦特的宝可梦为空 */
  hiddenAbility?: string;
  raidHazardTags?: RaidHazardTag[];
  raidNote?: string;
}

/** V2 角色定位：支持物攻/特攻/物防扑击/专职辅助 */
export type RosterRole =
  | 'physical_attacker' // 物攻输出
  | 'special_attacker' // 特攻输出
  | 'body_press_tank' // 物防扑击
  | 'dedicated_support'; // 专职辅助

/** V2 通用能力标签：完全数据驱动，未来新增任意宝可梦均可自由勾选 */
export type CapabilityTag =
  | 'pierce_def_down' // 穿盾降防（如酸液炸弹、流光冲激）
  | 'pierce_atk_down' // 穿盾降攻（如泼冷水、广域破坏、大声咆哮、虫之抵抗）
  | 'burn_immune' // 免疫烧伤（火系/热交换/水幕）
  | 'status_immune' // 免疫异常（黄金之躯/清净之盐/绝对睡眠）
  | 'sleep_terrain' // 防睡场地（强子引擎/电气场地/薄雾场地/青草场地免粉）
  | 'multi_hit_breaker' // 必中/多段破盾（鼠数儿/迅子利刃/暗冥强击必暴击）
  | 'contrary_boost'; // 唱反调自强化（唱反调飞叶风暴/太晶爆发）

export type OgerponMaskMode =
  | 'auto' // 根据当前 Boss / NPC 自动推荐最佳面具
  | 'teal' // 碧草面具（草 · 不服输 · 可带贝壳之铃）
  | 'wellspring' // 水井面具（草/水 · 储水 · 绑定水井面具）
  | 'hearthflame' // 火灶面具（草/火 · 破格 · 绑定火灶面具）
  | 'cornerstone'; // 础石面具（草/岩石 · 结实 · 绑定础石面具）

export interface RosterPokemon {
  id: string;
  order: number;
  /** 宝可梦当前等级（Lv.1 ~ Lv.100，默认 100，实时参与太晶坑与 NPC 战伤害/承伤/速度计算） */
  level?: number;
  spriteId?: number;
  /** 是否为闪光（异色）宝可梦，自动切换对应闪光高清立绘 */
  isShiny?: boolean;
  /** 厄诡椪专属面具模式（支持四面具切换或交由引擎自动择优） */
  ogerponMaskMode?: OgerponMaskMode;
  nameZh: string;
  pinyinInitials: string;
  nameEn: string;
  enabled: boolean;
  isReserveTemplate?: boolean;
  isCustom?: boolean;
  /** 角色定位（V2 新增） */
  role: RosterRole;
  /** 保留兼容伤害分类 */
  damageClass: 'physical' | 'special';
  usesBodyPress?: boolean;
  /** 通用能力标签列表（V2 新增） */
  capabilityTags: CapabilityTag[];
  types: PokemonType[];
  teraType: TeraType;
  ability: string;
  nature?: string;
  evs: string;
  item: string;
  moves: string[];
  /** 主攻招式覆盖属性 */
  coverageTypes: TeraType[];
  /** 副补盲招式覆盖属性 */
  subCoverageTypes?: PokemonType[];
  /** 攻击附带削弱（可穿太晶盾）招式名 */
  piercingMoves?: string[];
  /** 纯变化降能力/控场招式名（开盾失效、魔法镜反弹） */
  shieldBlockedMoves?: string[];
  /** 是否依赖多段接触连击（如鼠数儿） */
  isPopulationBombUser?: boolean;
  /** 双打中会波及己方队友的 AOE 属性（如地震['地面']、冲浪['水']、放电/抛物面充电['电']） */
  friendlySpreadTypes?: PokemonType[];
  /** 双打中仅命中敌方不伤队友的优质 AOE（如淘金潮、根源波动、吸取之吻/魔法闪耀） */
  hasSafeDoublesSpread?: boolean;
  /** 等效速度评分（用于双打先手与戏法空间风险判定） */
  effectiveSpeedScore: number;
  raidRotation: string;
  npcStrategy: string;
  shortWarning: string;
  notes: string[];
}

export type RaidStarLevel = '6star' | '5star' | '34star' | '45star';
export type RaidPlayMode = 'solo' | 'online';

/** V2 扩展太晶坑常见干扰与高危机制标签 */
export type BossManualHazard =
  | 'foul_play' // 欺诈（按我方物攻算伤）
  | 'sleep' // 蘑菇孢子/催眠粉/哈欠（无限睡眠）
  | 'clear_smog' // 黑雾/清除之烟（频繁清强化）
  | 'weather_conflict' // 大晴天/求雨/沙暴（天气场地冲突）
  | 'will_o_wisp' // 会鬼火
  | 'breaking_swipe' // 威吓/广域破坏
  | 'contact_punish' // 接触反伤/持久力
  | 'high_atk' // 高物攻压制
  | 'high_spa'; // 高特攻压制

export type RaidTier = 'green' | 'yellow' | 'orange' | 'red';

export interface RaidQueryInput {
  teraType: PokemonType;
  bossEntry?: PokedexEntry | null;
  manualBaseTypes: PokemonType[];
  starLevel: RaidStarLevel;
  playMode: RaidPlayMode;
  manualHazards?: BossManualHazard[];
}

export interface RaidRecommendationItem {
  pokemon: RosterPokemon;
  tier: RaidTier;
  /** 是否因为绿榜不足3只而被自动提拔展示在主推荐区 */
  promotedFallback?: 'deadlock_yellow' | 'extreme_orange';
  score: number;
  stars: number;
  reasons: string[];
  redReasons: string[];
  /** 红色高危特性/招式陷阱警告（如假克制免疫、不服输禁降防、纯朴禁强化、恶作剧之心对恶失效） */
  trapAlerts: string[];
  cautionNotes: string[];
  /** 橙榜强打保命提示（如前3回合注意保命，开太晶后可洗掉某弱点） */
  survivalBanner?: string;
  abilityNullifyWarning?: string;
  /** 由 raidEngine 根据配招/道具/特性与当前 Boss 机制实时推导的 1 行出招节奏 */
  autoRotation: string;
  shieldAdvice: string;
  maxIncomingMultiplier: number;
  postTeraMaxIncomingMultiplier: number;
  washedWeaknesses: PokemonType[];
  bestOffensiveMultiplier: number;
  shieldMultiplier: number;
}

export interface RaidRecommendationResult {
  /** 主展示推荐列表（保证非空兜底：优先绿榜，不足3只自动以黄榜[死局兜底]补齐，仍不足3只以橙榜[极端强打]补齐） */
  topRecommendations: RaidRecommendationItem[];
  greenList: RaidRecommendationItem[];
  yellowList: RaidRecommendationItem[];
  orangeList: RaidRecommendationItem[];
  redList: RaidRecommendationItem[];
  bossDefenseHint: string;
  /** 全局 Boss 特性/环境高危横幅提示 */
  globalTrapBanners: string[];
  environmentTips: string[];
}

export type NpcCategory =
  | 'paldea_story'
  | 'paldea_postgame'
  | 'kitakami'
  | 'bb_elite4'
  | 'bb_core'
  | 'special_coach'
  | 'academy_ace';

export type NpcHazardTag =
  | '气势披带'
  | '结实'
  | '多重鳞片'
  | '持久力'
  | '火焰之躯'
  | '静电'
  | '粗糙皮肤/铁刺'
  | '飘浮'
  | '引火'
  | '储水/引水'
  | '避雷针/蓄电'
  | '食草'
  | '威吓'
  | '天气手'
  | '戏法空间'
  | '空间/控速';

export interface NpcPokemon {
  nameZh: string;
  spriteId?: number;
  /** 是否为天星队改造车等剧情特殊 Boss 单位（使用对应基础立绘但拥有专属改造属性与特性） */
  isSpecialBossForm?: boolean;
  level: number;
  types: PokemonType[];
  teraType?: PokemonType;
  isTeraAce?: boolean;
  ability: string;
  item?: string;
  hazardTags?: NpcHazardTag[];
  note?: string;
}

export interface NpcTrainer {
  id: string;
  nameZh: string;
  aliases?: string[];
  pinyinInitials: string;
  title: string;
  /** 细分章节标签（如 冠军之路道馆 / 星尘之路天星队 / 帕底亚四天王 / 道馆再战 / 鬼面组 等） */
  subGroup?: string;
  category: NpcCategory;
  battleFormat: 'doubles' | 'singles';
  levelRange: string;
  summary: string;
  team: NpcPokemon[];
}

export interface NpcSquadMemberRec {
  pokemon: RosterPokemon;
  roleLabel: '首发核心' | '首发搭档' | '第一轮转位' | '后排联防/收割';
  targetNames: string[];
  actionPlan: string;
  warning?: string;
}

export interface NpcSquadRecommendation {
  leads: NpcSquadMemberRec[];
  backline: NpcSquadMemberRec[];
  pitfalls: string[];
  tacticalSummary: string;
  /** 按 trainer.team 下标一一对应的我方压制队员名列表 */
  enemyCounters?: string[][];
}
