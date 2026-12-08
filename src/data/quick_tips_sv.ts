import { PokemonType } from '../types/pokemon';

export interface SandwichRecipe {
  type: PokemonType;
  /** 18 属性标准核心主食材（严格按游戏内实装食材名，无幻觉食材） */
  mainIngredient: string;
  /** 大量出现（闪耀3 + 称号3 + 大大力3）：1 份主食材 + 2 颗秘传（辣 + 任意非甜酸） */
  outbreakRecipe: string;
  /** 孤立刷闪极简版（默认推荐）：1 份对应主食材 + 2 颗咸秘传调味料（摆盘最稳不塌盘） */
  isolatedMinimalRecipe: string;
  /** 孤立刷闪无咸秘传通用版（折叠备选）：黄瓜×1 + 腌黄瓜×1 + 主食材×3 + 任意 2 秘传（避开甜+酸） */
  isolatedNoSaltyRecipe: string;
}

export const SHINY_PICNIC_RULES: { title: string; detail: string }[] = [
  {
    title: '铁律 1：先关闭「自动写入记录」',
    detail: '进入游戏设置将「自动写入记录」设为关闭，防止做完料理后误覆盖存档导致秘传调味料白白消耗。',
  },
  {
    title: '铁律 2：开野餐做料理前手动存档',
    detail: '到达刷闪点位（大量出现打倒 60 只提示「所剩无几」后），先手动存档，再开野餐做闪耀力 Lv.3 三明治。',
  },
  {
    title: '铁律 3：30 分钟不出闪直接强退重来',
    detail: '料理效果持续 30 分钟；若到期未出闪，直接按 Home 键关闭游戏重启读档，100% 不亏秘传调味料！',
  },
  {
    title: '丢顶层面包技巧（防塌方掉食材）',
    detail: '放完所有主食材后，把最后一片「顶层面包」直接移到盘子外面丢掉，不会影响任何食力效果且绝不会把堆好的食材压飞！',
  },
];

const RAW_18_INGREDIENTS: { type: PokemonType; ingredient: string }[] = [
  { type: '一般', ingredient: '豆腐' },
  { type: '火', ingredient: '红甜椒' },
  { type: '水', ingredient: '黄瓜' },
  { type: '电', ingredient: '黄甜椒' },
  { type: '草', ingredient: '生菜' },
  { type: '冰', ingredient: '毛崖蟹棒' },
  { type: '格斗', ingredient: '腌黄瓜' },
  { type: '毒', ingredient: '青椒' },
  { type: '地面', ingredient: '火腿片' },
  { type: '飞行', ingredient: '生火腿' },
  { type: '超能', ingredient: '洋葱' },
  { type: '虫', ingredient: '小番茄' },
  { type: '岩石', ingredient: '培根' },
  { type: '幽灵', ingredient: '红洋葱' },
  { type: '龙', ingredient: '酪梨' },
  { type: '恶', ingredient: '烟熏鱼片' },
  { type: '钢', ingredient: '汉堡排' },
  { type: '妖精', ingredient: '番茄片' },
];

export const SHINY_SANDWICH_RECIPES: SandwichRecipe[] = RAW_18_INGREDIENTS.map(
  ({ type, ingredient }) => ({
    type,
    mainIngredient: ingredient,
    outbreakRecipe: `${ingredient} ×1 ＋ 秘传调味料 ×2（推荐辣＋任意非甜酸）`,
    isolatedMinimalRecipe: `${ingredient} ×1 ＋ 咸秘传 ×2`,
    isolatedNoSaltyRecipe:
      ingredient === '黄瓜'
        ? '黄瓜 ×4 ＋ 腌黄瓜 ×1 ＋ 任意 2 秘传（避开甜+酸）'
        : ingredient === '腌黄瓜'
          ? '黄瓜 ×1 ＋ 腌黄瓜 ×4 ＋ 任意 2 秘传（避开甜+酸）'
          : `黄瓜 ×1 ＋ 腌黄瓜 ×1 ＋ ${ingredient} ×3 ＋ 任意 2 秘传（避开甜+酸）`,
  })
);

export const LETS_GO_SPEED_TIERS: {
  tier: string;
  pokemon: string;
  spriteId: number;
  note: string;
}[] = [
  {
    tier: 'T0',
    pokemon: '噗隆隆（未进化！）',
    spriteId: 965,
    note: '地面最快清怪机！千万不要进化成普隆隆姆（进化后移速变慢），平地大量出现与跑图清怪天花板。',
  },
  {
    tier: 'T0',
    pokemon: '拉帝欧斯 / 拉帝亚斯',
    spriteId: 381,
    note: '全地形滞空极速飞行！无视水面与小坡卡地形，水陆两栖刷闪清怪并列 T0。',
  },
  {
    tier: 'T1',
    pokemon: '赛富豪',
    spriteId: 1000,
    note: '踩冲浪板高速滑行，水面与陆地均可顺滑清怪，且本身就是满级主力。',
  },
  {
    tier: 'T1',
    pokemon: '烈箭鹰',
    spriteId: 663,
    note: '高速飞行兼顾「火焰之躯」孵蛋，自带烟雾球跑图最省心。',
  },
  {
    tier: 'T1',
    pokemon: '苍炎刃鬼',
    spriteId: 937,
    note: '陆地冲刺极快、攻击前后摇短，现役国家队随手拿来 R 键清怪极顺手。',
  },
];

export const UTILITY_BREEDING_TIPS: { title: string; tag: string; detail: string }[] = [
  {
    title: '避坑：蓝莓同步器（L+R）会直接误杀闪光！',
    tag: '极高危避坑',
    detail: '普通 R 键 Let\'s Go 遇到闪光宝可梦会自动停手拒绝攻击；但蓝莓学园的「同步器（L+R 附身模式）」下攻击不会识别闪光，会直接把野生闪光打死！刷闪严禁开同步器清怪。',
  },
  {
    title: '复活草快速压低亲密度（刷低亲密/防触发友好度动画）',
    tag: '养成细节',
    detail: '在桌台市/酿光市「吉利蛋蛋」购买苦味草药（复活草 / 万能粉 / 精力根），喂食可快速降低亲密度；也可用于不想触发高亲密度多余动画的对战工具宠。',
  },
  {
    title: '孵蛋清怪一体机：烈箭鹰（火焰之躯 + 烟雾球）',
    tag: '工具宠配置',
    detail: '特性「火焰之躯」放队首使蛋步数减半；携带「烟雾球」遇到野生小怪（如踩影/高速怪）100% 必定逃跑，兼顾快速 R 键清怪。',
  },
  {
    title: '大量出现 60 杀保底机制',
    tag: '刷闪概率',
    detail: '单个大量出现点位用 R 键打倒 60 只（看到「数量所剩无几」后多补 5–10 只防漏数），配合闪耀护符 + 闪耀力 Lv.3，出闪概率高达约 1 / 512，之后只需开野餐收野餐反复刷新即可，无需再打怪。',
  },
];
