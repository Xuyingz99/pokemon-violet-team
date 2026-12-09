import { PokemonType, RosterPokemon } from '../types/pokemon';

export type HeldItemGroup =
  | '太晶坑与九代核心装'
  | '对战爆发与战术装'
  | '场地种子与天气岩石'
  | '实战回复与抗性树果'
  | '18属性1.2×强化装'
  | '专属绑定道具';

export interface HeldItemSpec {
  name: string;
  py: string;
  aliases?: string[];
  group: HeldItemGroup;
  effectSummary: string;
  boostType?: PokemonType;
  resistBerryType?: PokemonType;
  multiplier?: number;
  sustain?: 'high' | 'medium' | 'recoil';
  locksMove?: boolean;
  blocksStatusMoves?: boolean;
  immunesPowder?: boolean;
  immunesStatDrop?: boolean;
  immunesSecondary?: boolean;
  immunesGroundOnce?: boolean;
  protectsAbility?: boolean;
  protectsPunchContact?: boolean;
  boostsMultiStrike?: boolean;
}

export const HELD_ITEM_GROUPS: readonly HeldItemGroup[] = [
  '太晶坑与九代核心装',
  '对战爆发与战术装',
  '场地种子与天气岩石',
  '实战回复与抗性树果',
  '18属性1.2×强化装',
  '专属绑定道具',
] as const;

/**
 * 《宝可梦 朱／紫》（含碧之假面、蓝之圆盘）全量实战携带道具资料库（共 120 项）
 */
export const SV_HELD_ITEMS: HeldItemSpec[] = [
  // ==================== 1. 太晶坑与九代核心装（19 项） ====================
  {
    name: '贝壳之铃',
    py: 'bkzl',
    aliases: ['贝壳铃'],
    group: '太晶坑与九代核心装',
    effectSummary: '造成伤害的 1/8 转化为自身 HP 回复（6★太晶坑通用续航首选）',
    sustain: 'high',
  },
  {
    name: '节拍器',
    py: 'jpq',
    group: '太晶坑与九代核心装',
    effectSummary: '连续使用同一招式每次 +20% 伤害，最高 2.0×（适合自带吸血招打手）',
    multiplier: 1.4,
  },
  {
    name: '拳击手套',
    py: 'qjst',
    aliases: ['拳套', '手套'],
    group: '太晶坑与九代核心装',
    effectSummary: '拳类招式威力 ×1.1，且变为非接触攻击（免疫粗糙皮肤/火焰之躯/静电/凸凸头盔反伤）',
    multiplier: 1.1,
    protectsPunchContact: true,
  },
  {
    name: '机变骰子',
    py: 'jbtz',
    aliases: ['老千骰子', '骰子'],
    group: '太晶坑与九代核心装',
    effectSummary: '2～5次连续招式（冰锥/鳞射/种子机关枪/岩石爆击）保底命中 4～5 次',
    boostsMultiStrike: true,
  },
  {
    name: '特性护具',
    py: 'txhj',
    aliases: ['特性盾'],
    group: '太晶坑与九代核心装',
    effectSummary: '特性不会被消除或更改；太晶坑 Boss 清我方强化回合特性不会失效！',
    protectsAbility: true,
  },
  {
    name: '清净坠饰',
    py: 'qjzs',
    aliases: ['清净护符', '透明护符'],
    group: '太晶坑与九代核心装',
    effectSummary: '免疫敌方威吓、岩石封锁、酸液炸弹等一切能力等级下降',
    immunesStatDrop: true,
  },
  {
    name: '隐密斗篷',
    py: 'ymdp',
    aliases: ['密探斗篷', '斗篷'],
    group: '太晶坑与九代核心装',
    effectSummary: '免疫敌方攻击招式的追加效果（如盐腌持续掉血、击掌奇袭畏缩、大声咆哮降攻）',
    immunesSecondary: true,
  },
  {
    name: '模仿香草',
    py: 'mfxc',
    group: '太晶坑与九代核心装',
    effectSummary: '敌方能力提升时，一次性复制相同的能力提升（专治剑舞/龙舞对手）',
  },
  {
    name: '驱劲能量',
    py: 'qjnl',
    aliases: ['夸克胶囊', '悖谬胶囊'],
    group: '太晶坑与九代核心装',
    effectSummary: '出场一次性激活古代活性/夸克充能（最高项能力×1.3，速度最高则×1.5）',
    multiplier: 1.3,
  },
  {
    name: '防尘护目镜',
    py: 'fchmj',
    aliases: ['护目镜', '防尘镜'],
    group: '太晶坑与九代核心装',
    effectSummary: '免疫蘑菇孢子/催眠粉/愤怒粉等一切粉末类招式及沙暴伤害',
    immunesPowder: true,
  },
  {
    name: '广角镜',
    py: 'gjj',
    group: '太晶坑与九代核心装',
    effectSummary: '招式命中率 ×1.1（一家鼠鼠数儿、岩斧、金属音、刺耳声补正核心）',
  },
  {
    name: '焦点镜',
    py: 'jdj',
    group: '太晶坑与九代核心装',
    effectSummary: '暴击率 +1 级（配合聚气或高暴击招可达 100% 必定暴击，无视敌方铁壁）',
  },
  {
    name: '锐利之爪',
    py: 'rlzz',
    group: '太晶坑与九代核心装',
    effectSummary: '暴击率 +1 级（与焦点镜同效，配合聚气可达 100% 必暴击）',
  },
  {
    name: '大树根',
    py: 'dsg',
    group: '太晶坑与九代核心装',
    effectSummary: '吸取类招式（吸收拳/木角/吸取之吻/抛物面充电/终极吸取）HP 回复量 ×1.3',
    sustain: 'medium',
  },
  {
    name: '光之黏土',
    py: 'gznt',
    aliases: ['光土'],
    group: '太晶坑与九代核心装',
    effectSummary: '反射壁/光墙/极光幕持续回合由 5 回合延长至 8 回合',
  },
  {
    name: '吃剩的东西',
    py: 'csddx',
    aliases: ['剩饭'],
    group: '太晶坑与九代核心装',
    effectSummary: '每回合结束回复 1/16 最大 HP（适合盾牌与专职辅助）',
    sustain: 'medium',
  },
  {
    name: '黑色污泥',
    py: 'hswn',
    group: '太晶坑与九代核心装',
    effectSummary: '毒属性每回合回复 1/16 HP（注意开启非毒系太晶后会反扣 1/8 HP！）',
    sustain: 'medium',
  },
  {
    name: '紧绑束带',
    py: 'jbsd',
    group: '太晶坑与九代核心装',
    effectSummary: '束缚类招式（火焰旋涡/流沙地狱）每回合持续伤害由 1/8 提升至 1/6',
  },
  {
    name: '无道具',
    py: 'wdj',
    aliases: ['不携带', '空'],
    group: '太晶坑与九代核心装',
    effectSummary: '不携带任何道具（可用于触发杂技 110 翻倍威力）',
  },

  // ==================== 2. 对战爆发与战术装（32 项） ====================
  {
    name: '生命宝珠',
    py: 'smbz',
    aliases: ['命玉', '生珠'],
    group: '对战爆发与战术装',
    effectSummary: '招式威力 ×1.3，每次攻击自损 10% HP（适合NPC与4–5★速刷，6★坑慎用）',
    multiplier: 1.3,
    sustain: 'recoil',
  },
  {
    name: '讲究头带',
    py: 'jjtd',
    aliases: ['专爱头带', '砖头'],
    group: '对战爆发与战术装',
    effectSummary: '物攻 ×1.5，但上场后只能使用选择的第一个招式',
    multiplier: 1.5,
    locksMove: true,
  },
  {
    name: '讲究眼镜',
    py: 'jjyj',
    aliases: ['专爱眼镜', '眼镜'],
    group: '对战爆发与战术装',
    effectSummary: '特攻 ×1.5，但上场后只能使用选择的第一个招式',
    multiplier: 1.5,
    locksMove: true,
  },
  {
    name: '讲究围巾',
    py: 'jjwj',
    aliases: ['专爱围巾', '围巾'],
    group: '对战爆发与战术装',
    effectSummary: '速度 ×1.5，但上场后只能使用选择的第一个招式',
    locksMove: true,
  },
  {
    name: '突击背心',
    py: 'tjbx',
    aliases: ['背心'],
    group: '对战爆发与战术装',
    effectSummary: '特防 ×1.5，但无法使用任何变化招式',
    blocksStatusMoves: true,
  },
  {
    name: '进化奇石',
    py: 'jhqs',
    aliases: ['辉石'],
    group: '对战爆发与战术装',
    effectSummary: '还能进化的宝可梦（如吉利蛋/多边兽2/皮皮/铝钢龙）携带时物防与特防均 ×1.5',
  },
  {
    name: '气势披带',
    py: 'qspd',
    aliases: ['气腰', '气息腰带'],
    group: '对战爆发与战术装',
    effectSummary: '满血受到一击濒死伤害时必定保留 1 点 HP',
  },
  {
    name: '达人带',
    py: 'drd',
    aliases: ['专家带'],
    group: '对战爆发与战术装',
    effectSummary: '打出属性克制招式时伤害 ×1.2，无反伤副作用',
    multiplier: 1.2,
  },
  {
    name: '力量头带',
    py: 'lltd',
    group: '对战爆发与战术装',
    effectSummary: '物理攻击招式威力 ×1.1，无副作用',
    multiplier: 1.1,
  },
  {
    name: '博识眼镜',
    py: 'bsyj',
    group: '对战爆发与战术装',
    effectSummary: '特殊攻击招式威力 ×1.1，无副作用',
    multiplier: 1.1,
  },
  {
    name: '厚底靴',
    py: 'hdx',
    aliases: ['靴子'],
    group: '对战爆发与战术装',
    effectSummary: '免疫隐形岩、撒菱、毒菱与黏黏网等一切入场场地钉效果',
  },
  {
    name: '凸凸头盔',
    py: 'tttk',
    aliases: ['头盔', 'ゴツメ'],
    group: '对战爆发与战术装',
    effectSummary: '受到接触类招式攻击时，扣除攻击方 1/6 最大 HP',
  },
  {
    name: '气球',
    py: 'qq',
    group: '对战爆发与战术装',
    effectSummary: '受到攻击破裂前免疫地面属性招式（双打可免队友地震误伤）',
    immunesGroundOnce: true,
  },
  {
    name: '弱点保险',
    py: 'rdbx',
    aliases: ['弱策'],
    group: '对战爆发与战术装',
    effectSummary: '受到属性克制伤害后，物攻与特攻同时 +2 级',
  },
  {
    name: '爽喉喷雾',
    py: 'shpw',
    aliases: ['润喉喷雾'],
    group: '对战爆发与战术装',
    effectSummary: '使用声音类招式（金属音/闪焰高歌/巨声/虫鸣/大声咆哮）后特攻 +1 级',
  },
  {
    name: '强力香草',
    py: 'qlxc',
    group: '对战爆发与战术装',
    effectSummary: '两回合蓄力招式（电光束/流星光束/日光束）免蓄力立即发动一次',
  },
  {
    name: '白色香草',
    py: 'bsxc',
    group: '对战爆发与战术装',
    effectSummary: '自身能力等级下降时自动复原一次（配合飞叶风暴/流星群/淘金潮/破壳）',
  },
  {
    name: '心灵香草',
    py: 'xlxc',
    group: '对战爆发与战术装',
    effectSummary: '自动解除一次挑衅、再来一次、定身法、着迷等限制状态',
  },
  {
    name: '火焰宝珠',
    py: 'hybz',
    aliases: ['火珠'],
    group: '对战爆发与战术装',
    effectSummary: '回合结束陷入灼伤（激活毅力物攻×1.5 / 神奇鳞片 / 飞毛腿 / 热暴走）',
  },
  {
    name: '剧毒宝珠',
    py: 'jdbz',
    aliases: ['毒珠'],
    group: '对战爆发与战术装',
    effectSummary: '回合结束陷入剧毒（激活天蝎王/斗笠菇毒疗每回合回 1/8 HP 且免疫催眠）',
  },
  {
    name: '先制之爪',
    py: 'xzzz',
    aliases: ['先攻之爪'],
    group: '对战爆发与战术装',
    effectSummary: '20% 概率在同优先度内无视速度最先行动',
  },
  {
    name: '王者之证',
    py: 'wzzz',
    group: '对战爆发与战术装',
    effectSummary: '造成伤害的招式附加 10% 畏缩概率',
  },
  {
    name: '锐利之牙',
    py: 'rlzy',
    group: '对战爆发与战术装',
    effectSummary: '造成伤害的招式附加 10% 畏缩概率',
  },
  {
    name: '红牌',
    py: 'hp',
    group: '对战爆发与战术装',
    effectSummary: '受到攻击后消耗，强制将攻击方随机替换下场',
  },
  {
    name: '逃脱按键',
    py: 'ttaj',
    aliases: ['脱出按钮'],
    group: '对战爆发与战术装',
    effectSummary: '受到招式攻击后消耗，自身立即替换下场抢轮转',
  },
  {
    name: '避难背包',
    py: 'bnbb',
    aliases: ['脱出背包'],
    group: '对战爆发与战术装',
    effectSummary: '自身能力下降时立即替换下场（配合流星群/飞叶风暴/威吓轮转）',
  },
  {
    name: '打空保险',
    py: 'dkbx',
    group: '对战爆发与战术装',
    effectSummary: '招式未命中时消耗，自身速度立即 +2 级',
  },
  {
    name: '客房服务',
    py: 'kffw',
    group: '对战爆发与战术装',
    effectSummary: '戏法空间开启时消耗，自身速度 -1 级以在空间内抢先手',
  },
  {
    name: '胆怯球',
    py: 'dqq',
    aliases: ['肾上腺素宝珠'],
    group: '对战爆发与战术装',
    effectSummary: '受到威吓特性影响时消耗，自身速度 +1 级',
  },
  {
    name: '美丽空壳',
    py: 'mlkk',
    group: '对战爆发与战术装',
    effectSummary: '无视踩影、沙穴、磁力等禁止替换效果，必定可以换人',
  },
  {
    name: '光粉',
    py: 'gf',
    group: '对战爆发与战术装',
    effectSummary: '对手朝持有者释放招式的命中率 ×0.9',
  },
  {
    name: '黑色铁球',
    py: 'hstq',
    group: '对战爆发与战术装',
    effectSummary: '速度减半且飞行/飘浮变为会被地面系击中（空间降速或投掷 130 威力）',
  },
  {
    name: '后攻之尾',
    py: 'hgzw',
    group: '对战爆发与战术装',
    effectSummary: '同优先度必定最后行动（常配合戏法/掉包塞给高速对手）',
  },
  {
    name: '附着针',
    py: 'fzz',
    group: '对战爆发与战术装',
    effectSummary: '每回合损失 1/8 HP，受到未带道具对手接触攻击时会转移给对手',
  },

  // ==================== 3. 场地种子与天气岩石（8 项） ====================
  {
    name: '电气种子',
    py: 'dqzz',
    group: '场地种子与天气岩石',
    effectSummary: '处于电气场地时自动消耗，物防 +1 级（可瞬间触发轻装速度翻倍）',
  },
  {
    name: '精神种子',
    py: 'jszz',
    group: '场地种子与天气岩石',
    effectSummary: '处于精神场地时自动消耗，特防 +1 级（可瞬间触发轻装速度翻倍）',
  },
  {
    name: '薄雾种子',
    py: 'bwzz',
    group: '场地种子与天气岩石',
    effectSummary: '处于薄雾场地时自动消耗，特防 +1 级',
  },
  {
    name: '青草种子',
    py: 'qczz',
    group: '场地种子与天气岩石',
    effectSummary: '处于青草场地时自动消耗，物防 +1 级',
  },
  {
    name: '炽热岩石',
    py: 'crys',
    group: '场地种子与天气岩石',
    effectSummary: '大晴天/日照持续回合由 5 回合延长至 8 回合',
  },
  {
    name: '潮湿岩石',
    py: 'csys',
    group: '场地种子与天气岩石',
    effectSummary: '求雨/降雨持续回合由 5 回合延长至 8 回合',
  },
  {
    name: '冰冷岩石',
    py: 'blys',
    group: '场地种子与天气岩石',
    effectSummary: '下雪/降雪持续回合由 5 回合延长至 8 回合',
  },
  {
    name: '沙沙岩石',
    py: 'ssys',
    group: '场地种子与天气岩石',
    effectSummary: '沙暴/扬沙持续回合由 5 回合延长至 8 回合',
  },

  // ==================== 4. 实战回复与抗性树果（32 项） ====================
  {
    name: '文柚果',
    py: 'wyg',
    aliases: ['大柑果'],
    group: '实战回复与抗性树果',
    effectSummary: 'HP ≤ 50% 时立即回复 1/4 最大 HP（腹鼓与双打通用续航果）',
    sustain: 'medium',
  },
  {
    name: '木子果',
    py: 'mzg',
    aliases: ['奇迹果'],
    group: '实战回复与抗性树果',
    effectSummary: '自动治愈任何异常状态（睡眠/灼伤/麻痹/中毒/冰冻）或混乱一次',
  },
  {
    name: '零余果',
    py: 'lyg',
    aliases: ['醒睡果'],
    group: '实战回复与抗性树果',
    effectSummary: '自动解除睡眠状态一次（常配合「睡觉」满血秒醒）',
  },
  {
    name: '勿花果',
    py: 'whg',
    group: '实战回复与抗性树果',
    effectSummary: 'HP ≤ 25%（贪吃鬼 ≤ 50%）时回复 1/3 最大 HP（减物攻性格吃会混乱）',
    sustain: 'medium',
  },
  {
    name: '异奇果',
    py: 'yqg',
    group: '实战回复与抗性树果',
    effectSummary: 'HP ≤ 25% 时回复 1/3 最大 HP（减特攻性格吃会混乱）',
    sustain: 'medium',
  },
  {
    name: '芒芒果',
    py: 'mmg',
    group: '实战回复与抗性树果',
    effectSummary: 'HP ≤ 25% 时回复 1/3 最大 HP（减速性格吃会混乱）',
    sustain: 'medium',
  },
  {
    name: '乐芭果',
    py: 'lbg',
    group: '实战回复与抗性树果',
    effectSummary: 'HP ≤ 25% 时回复 1/3 最大 HP（减特防性格吃会混乱）',
    sustain: 'medium',
  },
  {
    name: '芭亚果',
    py: 'byg',
    group: '实战回复与抗性树果',
    effectSummary: 'HP ≤ 25% 时回复 1/3 最大 HP（减物防性格吃会混乱）',
    sustain: 'medium',
  },
  {
    name: '沙鳞果',
    py: 'slg',
    group: '实战回复与抗性树果',
    effectSummary: 'HP ≤ 25% 时速度 +1 级',
  },
  {
    name: '枝荔果',
    py: 'zlg',
    group: '实战回复与抗性树果',
    effectSummary: 'HP ≤ 25% 时物攻 +1 级',
  },
  {
    name: '龙睛果',
    py: 'ljg',
    group: '实战回复与抗性树果',
    effectSummary: 'HP ≤ 25% 时特攻 +1 级',
  },
  {
    name: '亚开果',
    py: 'ykg',
    group: '实战回复与抗性树果',
    effectSummary: '受到物理招式攻击后物防 +1 级',
  },
  {
    name: '香罗果',
    py: 'xlg',
    group: '实战回复与抗性树果',
    effectSummary: '受到特殊招式攻击后特防 +1 级',
  },
  {
    name: '释陀果',
    py: 'stg',
    group: '实战回复与抗性树果',
    effectSummary: 'HP ≤ 25% 时下一回合在同优先度内最先行动',
  },
  { name: '巧可果', py: 'qkg', aliases: ['抗火果'], group: '实战回复与抗性树果', effectSummary: '受到火属性克制招式时伤害减半一次', resistBerryType: '火' },
  { name: '千香果', py: 'qxg', aliases: ['抗水果'], group: '实战回复与抗性树果', effectSummary: '受到水属性克制招式时伤害减半一次', resistBerryType: '水' },
  { name: '烛木果', py: 'zmg', aliases: ['抗电果'], group: '实战回复与抗性树果', effectSummary: '受到电属性克制招式时伤害减半一次', resistBerryType: '电' },
  { name: '罗子果', py: 'lzg', aliases: ['抗草果'], group: '实战回复与抗性树果', effectSummary: '受到草属性克制招式时伤害减半一次', resistBerryType: '草' },
  { name: '番荔果', py: 'flg', aliases: ['抗冰果'], group: '实战回复与抗性树果', effectSummary: '受到冰属性克制招式时伤害减半一次', resistBerryType: '冰' },
  { name: '莲蒲果', py: 'lpg', aliases: ['抗斗果'], group: '实战回复与抗性树果', effectSummary: '受到格斗属性克制招式时伤害减半一次', resistBerryType: '格斗' },
  { name: '通通果', py: 'ttg', aliases: ['抗毒果'], group: '实战回复与抗性树果', effectSummary: '受到毒属性克制招式时伤害减半一次', resistBerryType: '毒' },
  { name: '腰木果', py: 'ymg', aliases: ['抗地果'], group: '实战回复与抗性树果', effectSummary: '受到地面属性克制招式时伤害减半一次', resistBerryType: '地面' },
  { name: '棱瓜果', py: 'lgg', aliases: ['抗飞果'], group: '实战回复与抗性树果', effectSummary: '受到飞行属性克制招式时伤害减半一次', resistBerryType: '飞行' },
  { name: '福禄果', py: 'flg', aliases: ['抗超果'], group: '实战回复与抗性树果', effectSummary: '受到超能力属性克制招式时伤害减半一次', resistBerryType: '超能' },
  { name: '扁樱果', py: 'byg', aliases: ['抗虫果'], group: '实战回复与抗性树果', effectSummary: '受到虫属性克制招式时伤害减半一次', resistBerryType: '虫' },
  { name: '草蚕果', py: 'ccg', aliases: ['抗岩果'], group: '实战回复与抗性树果', effectSummary: '受到岩石属性克制招式时伤害减半一次', resistBerryType: '岩石' },
  { name: '春日果', py: 'crg', aliases: ['抗鬼果'], group: '实战回复与抗性树果', effectSummary: '受到幽灵属性克制招式时伤害减半一次', resistBerryType: '幽灵' },
  { name: '屠龙果', py: 'tlg', aliases: ['抗龙果'], group: '实战回复与抗性树果', effectSummary: '受到龙属性克制招式时伤害减半一次', resistBerryType: '龙' },
  { name: '刺耳果', py: 'ceg', aliases: ['抗恶果'], group: '实战回复与抗性树果', effectSummary: '受到恶属性克制招式时伤害减半一次', resistBerryType: '恶' },
  { name: '霹霹果', py: 'ppg', aliases: ['抗钢果'], group: '实战回复与抗性树果', effectSummary: '受到钢属性克制招式时伤害减半一次', resistBerryType: '钢' },
  { name: '洛玫果', py: 'lmg', aliases: ['抗妖果'], group: '实战回复与抗性树果', effectSummary: '受到妖精属性克制招式时伤害减半一次', resistBerryType: '妖精' },
  { name: '灯浆果', py: 'djg', aliases: ['抗普果'], group: '实战回复与抗性树果', effectSummary: '受到一般属性招式攻击时伤害减半一次', resistBerryType: '一般' },

  // ==================== 5. 18 属性 1.2× 强化装（含对应石板别名，18 项） ====================
  { name: '丝绸围巾', py: 'scwj', aliases: ['净空石板'], group: '18属性1.2×强化装', effectSummary: '一般属性招式威力 ×1.2', boostType: '一般', multiplier: 1.2 },
  { name: '木炭', py: 'mt', aliases: ['火球石板'], group: '18属性1.2×强化装', effectSummary: '火属性招式威力 ×1.2（与火球石板同效）', boostType: '火', multiplier: 1.2 },
  { name: '神秘水滴', py: 'smsd', aliases: ['水滴石板', '海潮薰香'], group: '18属性1.2×强化装', effectSummary: '水属性招式威力 ×1.2（与水滴石板同效）', boostType: '水', multiplier: 1.2 },
  { name: '磁铁', py: 'ct', aliases: ['雷电石板'], group: '18属性1.2×强化装', effectSummary: '电属性招式威力 ×1.2（与雷电石板同效）', boostType: '电', multiplier: 1.2 },
  { name: '奇迹种子', py: 'qjzz', aliases: ['碧绿石板'], group: '18属性1.2×强化装', effectSummary: '草属性招式威力 ×1.2（与碧绿石板同效）', boostType: '草', multiplier: 1.2 },
  { name: '不融冰', py: 'brb', aliases: ['冰柱石板'], group: '18属性1.2×强化装', effectSummary: '冰属性招式威力 ×1.2（与冰柱石板同效）', boostType: '冰', multiplier: 1.2 },
  { name: '黑带', py: 'hd', aliases: ['拳头石板'], group: '18属性1.2×强化装', effectSummary: '格斗属性招式威力 ×1.2（与拳头石板同效）', boostType: '格斗', multiplier: 1.2 },
  { name: '毒针', py: 'dz', aliases: ['剧毒石板'], group: '18属性1.2×强化装', effectSummary: '毒属性招式威力 ×1.2（与剧毒石板同效）', boostType: '毒', multiplier: 1.2 },
  { name: '柔软沙子', py: 'rrsz', aliases: ['大地石板'], group: '18属性1.2×强化装', effectSummary: '地面属性招式威力 ×1.2（与大地石板同效）', boostType: '地面', multiplier: 1.2 },
  { name: '锐利鸟嘴', py: 'rlnz', aliases: ['蓝天石板'], group: '18属性1.2×强化装', effectSummary: '飞行属性招式威力 ×1.2（与蓝天石板同效）', boostType: '飞行', multiplier: 1.2 },
  { name: '弯曲的汤匙', py: 'wqdtc', aliases: ['神奇石板'], group: '18属性1.2×强化装', effectSummary: '超能力属性招式威力 ×1.2（与神奇石板同效）', boostType: '超能', multiplier: 1.2 },
  { name: '银粉', py: 'yf', aliases: ['玉虫石板'], group: '18属性1.2×强化装', effectSummary: '虫属性招式威力 ×1.2（与玉虫石板同效）', boostType: '虫', multiplier: 1.2 },
  { name: '硬石头', py: 'yst', aliases: ['岩石石板'], group: '18属性1.2×强化装', effectSummary: '岩石属性招式威力 ×1.2（与岩石石板同效）', boostType: '岩石', multiplier: 1.2 },
  { name: '诅咒之符', py: 'zzzf', aliases: ['妖怪石板'], group: '18属性1.2×强化装', effectSummary: '幽灵属性招式威力 ×1.2（与妖怪石板同效）', boostType: '幽灵', multiplier: 1.2 },
  { name: '龙之牙', py: 'lzy', aliases: ['龙之石板'], group: '18属性1.2×强化装', effectSummary: '龙属性招式威力 ×1.2（与龙之石板同效）', boostType: '龙', multiplier: 1.2 },
  { name: '黑色眼镜', py: 'hsyj', aliases: ['恶颜石板'], group: '18属性1.2×强化装', effectSummary: '恶属性招式威力 ×1.2（与恶颜石板同效）', boostType: '恶', multiplier: 1.2 },
  { name: '金属膜', py: 'jsm', aliases: ['钢铁石板'], group: '18属性1.2×强化装', effectSummary: '钢属性招式威力 ×1.2（与钢铁石板同效）', boostType: '钢', multiplier: 1.2 },
  { name: '妖精之羽', py: 'yjzy', aliases: ['妖精石板'], group: '18属性1.2×强化装', effectSummary: '妖精属性招式威力 ×1.2（与妖精石板同效）', boostType: '妖精', multiplier: 1.2 },

  // ==================== 6. 专属绑定道具（14 项） ====================
  { name: '水井面具', py: 'sjmj', group: '专属绑定道具', effectSummary: '厄诡椪水井形态绑定：草+水属性、储水特性、全招式威力 ×1.2', multiplier: 1.2 },
  { name: '火灶面具', py: 'hzmj', group: '专属绑定道具', effectSummary: '厄诡椪火灶形态绑定：草+火属性、破格特性、全招式威力 ×1.2', multiplier: 1.2 },
  { name: '础石面具', py: 'csmj', group: '专属绑定道具', effectSummary: '厄诡椪础石形态绑定：草+岩属性、结实特性、全招式威力 ×1.2', multiplier: 1.2 },
  { name: '腐朽的剑', py: 'fxdj', group: '专属绑定道具', effectSummary: '苍响切换剑之王形态（妖精+钢，巨兽斩）绑定道具', multiplier: 1.1 },
  { name: '腐朽的盾', py: 'fxdd', group: '专属绑定道具', effectSummary: '藏玛然特切换盾之王形态（格斗+钢，巨兽弹）绑定道具' },
  { name: '心之水滴', py: 'xzsd', aliases: ['灵魂之露'], group: '专属绑定道具', effectSummary: '拉帝欧斯/拉帝亚斯携带时超能与龙属性招式威力 ×1.2', multiplier: 1.2 },
  { name: '大白金宝玉', py: 'dbjby', group: '专属绑定道具', effectSummary: '骑拉帝纳起源形态绑定：幽灵与龙属性招式威力 ×1.2', multiplier: 1.2 },
  { name: '大金刚宝玉', py: 'djgby', group: '专属绑定道具', effectSummary: '帝牙卢卡起源形态绑定：钢与龙属性招式威力 ×1.2', multiplier: 1.2 },
  { name: '大白玉宝玉', py: 'dbyby', group: '专属绑定道具', effectSummary: '帕路奇亚起源形态绑定：水与龙属性招式威力 ×1.2', multiplier: 1.2 },
  { name: '白金宝珠', py: 'bjbz', group: '专属绑定道具', effectSummary: '骑拉帝纳携带时幽灵与龙属性招式威力 ×1.2', multiplier: 1.2 },
  { name: '金刚宝珠', py: 'jgbz', group: '专属绑定道具', effectSummary: '帝牙卢卡携带时钢与龙属性招式威力 ×1.2', multiplier: 1.2 },
  { name: '白玉宝珠', py: 'bybz', group: '专属绑定道具', effectSummary: '帕路奇亚携带时水与龙属性招式威力 ×1.2', multiplier: 1.2 },
  { name: '电珠', py: 'dz', aliases: ['电气球'], group: '专属绑定道具', effectSummary: '皮卡丘专属：携带时物攻与特攻均翻倍 ×2.0', multiplier: 2.0 },
  { name: '百变金属', py: 'bbjs', group: '专属绑定道具', effectSummary: '百变怪未变身前物防翻倍', multiplier: 1.0 },
];

export const HELD_ITEM_MAP = new Map<string, HeldItemSpec>();
for (const it of SV_HELD_ITEMS) {
  HELD_ITEM_MAP.set(it.name, it);
  if (it.aliases) {
    for (const al of it.aliases) {
      if (!HELD_ITEM_MAP.has(al)) {
        HELD_ITEM_MAP.set(al, it);
      }
    }
  }
}

/**
 * 支持简体中文模糊 + 拼音首字母简拼 + 常用俗称搜索携带道具（如 qjst / 拳套 -> 拳击手套）
 */
export function searchHeldItems(rawQuery: string, limit = 8): HeldItemSpec[] {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return [];
  const scored: { item: HeldItemSpec; score: number }[] = [];

  for (const it of SV_HELD_ITEMS) {
    const zh = it.name.toLowerCase();
    const py = it.py.toLowerCase();
    const aliases = (it.aliases ?? []).map((a) => a.toLowerCase());
    let score = 0;

    if (zh === q || py === q || aliases.includes(q)) {
      score = 100;
    } else if (zh.startsWith(q)) {
      score = 90 - Math.min(zh.length, 8);
    } else if (py.startsWith(q)) {
      score = 84 - Math.min(py.length, 8);
    } else if (aliases.some((a) => a.includes(q))) {
      score = 78;
    } else if (zh.includes(q)) {
      score = 72 - zh.indexOf(q);
    } else if (it.effectSummary.toLowerCase().includes(q)) {
      score = 45;
    }

    if (score > 0) {
      scored.push({ item: it, score });
    }
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit).map((s) => s.item);
}

/** 第九世代全部受「拳击手套」与「铁拳」加成的拳类招式 */
export const PUNCHING_MOVES = new Set([
  '吸收拳',
  '愤怒之拳',
  '雷电拳',
  '火焰拳',
  '冰冻拳',
  '子弹拳',
  '音速拳',
  '暗冥强击',
  '水流连打',
  '爆裂拳',
  '真气拳',
  '增强拳',
  '暗影拳',
  '喷射拳',
  '彗星拳',
  '臂锤',
  '冰锤',
  '百万吨重拳',
  '连续拳',
  '迷昏拳',
  '钢拳双击',
  '等离子闪电拳',
  '疾风迅雷拳',
]);

const MULTI_STRIKE_DICE_MOVES = [
  '冰锥',
  '岩石爆击',
  '种子机关枪',
  '鳞射',
  '骨棒乱打',
  '飞水手里剑',
  '水手里剑',
  '飞针',
  '猛推',
];

const SOUND_MOVES = [
  '金属音',
  '刺耳声',
  '闪焰高歌',
  '巨声',
  '虫鸣',
  '爆音波',
  '破音',
  '大声咆哮',
  '魅诱之声',
  '魂舞烈音爆',
  '泡沫咏叹调',
  '灭亡之歌',
];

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

const NFE_EVIOLITE_USERS = new Set([
  '吉利蛋',
  '多边兽2',
  '多边兽Ⅱ',
  '皮皮',
  '彷徨夜灵',
  '劈斩司令',
  '驹刀小兵',
  '火暴猴',
  '铝钢龙',
  '飞天螳螂',
  '天蝎',
  '熊宝宝',
  '电击兽',
  '鸭嘴火兽',
  '钻角犀兽',
  '海刺龙',
  '奇鲁莉安',
  '哥德小童',
  '双倍多多冰',
  '顽皮熊猫',
  '黑眼鳄',
  '索财灵',
]);

export function hasPunchingMoveInSet(pokemon: RosterPokemon): boolean {
  return pokemon.moves.some((mv) =>
    Array.from(PUNCHING_MOVES).some((pm) => mv.includes(pm))
  );
}

/**
 * 判断携带「拳击手套」是否使其主力拳招免受接触类反伤惩罚
 */
export function hasPunchingMoveProtectedByGlove(pokemon: RosterPokemon): boolean {
  const rawItem = pokemon.item || '';
  if (!rawItem.includes('拳击手套') && !rawItem.includes('拳套')) return false;
  return hasPunchingMoveInSet(pokemon);
}

/**
 * 计算携带道具在太晶坑中的真实加成、续航修正与配招冲突警告
 */
export function evaluateRaidItemImpact(
  pokemon: RosterPokemon,
  context: {
    teraType: PokemonType;
    starLevel: '6star' | '5star' | '34star' | '45star';
    hasSleep: boolean;
    hasBreakingSwipe: boolean;
    hasHighSpa: boolean;
    hasClearSmog: boolean;
    hasContactPunish?: boolean;
    isNullifySensitiveAbility?: boolean;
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
  const cleanAbility = pokemon.ability.split(/[（(→]/)[0].trim();
  const hasNaturalHeal = DRAIN_OR_HEAL_MOVES.some((m) => movesStr.includes(m));
  const hasPunchMove = hasPunchingMoveInSet(pokemon);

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

  // 1. 续航评估（贝壳之铃 / 大树根 / 文柚果 / 生命宝珠）
  if (rawItem.includes('贝壳之铃')) {
    scoreDelta += context.starLevel === '6star' ? 9 : 4;
  } else if (rawItem.includes('大树根') && hasNaturalHeal) {
    scoreDelta += context.starLevel === '6star' ? 10 : 5;
    reasons.push('大树根吸血回复×1.3');
  } else if (rawItem.includes('文柚果') && movesStr.includes('腹鼓')) {
    scoreDelta += 8;
    reasons.push('腹鼓瞬吃文柚果回血');
  } else if (spec?.sustain === 'recoil') {
    if (context.starLevel === '6star' && !hasNaturalHeal && cleanAbility !== '强行' && cleanAbility !== '魔法防守') {
      scoreDelta -= 14;
      warnings.push(
        '携带「生命宝珠」每次攻击自扣10%HP且无吸血招，6★坑易暴毙，建议换贝壳之铃'
      );
    } else {
      scoreDelta += 8;
      reasons.push('生命宝珠×1.3增伤');
    }
  }

  // 2. 拳击手套（拳类招式×1.1 + 非接触保护免反伤！）
  if (spec?.protectsPunchContact || rawItem.includes('拳击手套')) {
    if (hasPunchMove) {
      if (context.hasContactPunish) {
        scoreDelta += 18;
        reasons.push('拳击手套免接触反伤+拳招×1.1');
      } else if (cleanAbility === '铁拳') {
        scoreDelta += 4;
        warnings.push('提示：铁拳(×1.2)与拳击手套威力不叠加，但依然保留拳招免接触保护');
      } else {
        scoreDelta += 8;
        reasons.push('拳击手套拳招×1.1且免接触');
      }
    } else {
      scoreDelta -= 6;
      warnings.push('道具提示：当前配招不含拳类招式，「拳击手套」加成未生效');
    }
  }

  // 3. 机变骰子（2~5次多段招式保底 4~5 连击）
  if (spec?.boostsMultiStrike || rawItem.includes('机变骰子')) {
    if (MULTI_STRIKE_DICE_MOVES.some((m) => movesStr.includes(m))) {
      scoreDelta += 14;
      reasons.push('机变骰子保底4~5连击');
    } else if (movesStr.includes('鼠数儿')) {
      warnings.push('道具建议：一家鼠「鼠数儿」携带「广角镜」(99%单段命中)期望高于机变骰子');
    }
  }

  // 4. 特性护具（免疫太晶坑 Boss 清我方强化回合的特性失效！）
  if (spec?.protectsAbility || rawItem.includes('特性护具')) {
    if (context.isNullifySensitiveAbility || context.hasClearSmog) {
      scoreDelta += 12;
      reasons.push('特性护具防Boss清特性失效');
    } else {
      scoreDelta += 5;
    }
  }

  // 5. 节拍器连点加成
  if (rawItem.includes('节拍器') && (hasNaturalHeal || context.hasClearSmog)) {
    if (
      movesStr.includes('吸取之吻') ||
      movesStr.includes('悔念剑') ||
      movesStr.includes('吸收拳') ||
      movesStr.includes('抛物面充电')
    ) {
      scoreDelta += 14;
      reasons.push('节拍器+吸血招连点最高2.0×增伤');
    } else {
      scoreDelta += 10;
      reasons.push('节拍器连点最高2.0×增伤');
    }
  }

  // 6. 讲究系列锁招与强化招冲突检测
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

  // 7. 突击背心与变化招冲突检测 + 特防加成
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

  // 8. 进化奇石（未最终进化双防×1.5）
  if (rawItem.includes('进化奇石')) {
    const cleanName = pokemon.nameZh.replace(/^闪光|^最强/, '').trim();
    if (NFE_EVIOLITE_USERS.has(cleanName) || pokemon.role === 'dedicated_support') {
      scoreDelta += 12;
      reasons.push('进化奇石双防×1.5');
    } else {
      scoreDelta -= 8;
      warnings.push(`道具提示：「${cleanName}」为最终进化形态，「进化奇石」不会生效`);
    }
  }

  // 9. 火焰宝珠 / 剧毒宝珠（毅力 / 毒疗联动与误带拦截）
  if (rawItem.includes('火焰宝珠')) {
    if (
      cleanAbility === '毅力' ||
      cleanAbility === '神奇鳞片' ||
      cleanAbility === '飞毛腿' ||
      cleanAbility === '热暴走'
    ) {
      scoreDelta += 15;
      reasons.push(`火焰宝珠激活${cleanAbility}`);
    } else {
      scoreDelta -= 16;
      warnings.push('道具风险：非毅力/飞毛腿特性携带「火焰宝珠」会导致自身灼伤物攻减半');
    }
  } else if (rawItem.includes('剧毒宝珠')) {
    if (cleanAbility === '毒疗' || cleanAbility === '毒暴走' || cleanAbility === '毅力') {
      scoreDelta += 15;
      reasons.push(`剧毒宝珠激活${cleanAbility}`);
    } else {
      scoreDelta -= 18;
      warnings.push('道具风险：非毒疗/毅力特性携带「剧毒宝珠」会导致每回合剧毒重伤');
    }
  }

  // 10. 防尘护目镜 / 木子果 / 零余果 / 清净坠饰 / 隐密斗篷 / 焦点镜 / 广角镜 / 光之黏土 / 爽喉喷雾
  if (spec?.immunesPowder && context.hasSleep) {
    scoreDelta += 18;
    reasons.push('防尘护目镜免孢子/催眠粉');
  } else if ((rawItem.includes('木子果') || rawItem.includes('零余果')) && context.hasSleep) {
    scoreDelta += 8;
    reasons.push(`${primaryItemName}解催眠一次`);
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
    (rawItem.includes('焦点镜') || rawItem.includes('锐利之爪')) &&
    movesStr.includes('聚气')
  ) {
    scoreDelta += 16;
    reasons.push(`聚气+${primaryItemName}100%必暴击`);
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
    (movesStr.includes('反射壁') || movesStr.includes('光墙') || movesStr.includes('极光幕'))
  ) {
    scoreDelta += 12;
    reasons.push('光之黏土8回合双墙');
  }
  if (
    rawItem.includes('爽喉喷雾') &&
    SOUND_MOVES.some((sm) => movesStr.includes(sm))
  ) {
    scoreDelta += 10;
    reasons.push('声音招触发爽喉喷雾+1特攻');
  }

  // 11. 18 属性 1.2× 增伤道具与面具 ×1.2 加成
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
  } else if (
    (rawItem.includes('力量头带') && pokemon.damageClass === 'physical') ||
    (rawItem.includes('博识眼镜') && pokemon.damageClass === 'special')
  ) {
    scoreDelta += 5;
  }

  // 12. 黑色污泥开非毒太晶反伤防坑警告
  if (rawItem.includes('黑色污泥') && pokemon.teraType !== '毒') {
    scoreDelta -= 12;
    warnings.push(
      `道具防坑：携带「黑色污泥」开启太晶${pokemon.teraType}后，每回合会反扣自身 1/8 HP！`
    );
  }

  return { scoreDelta, reasons, warnings };
}
