import { PokemonType } from '../types/pokemon';

export interface SandwichRecipe {
  type: PokemonType;
  /** 大量出现（闪耀3 + 称号3 + 大大力3）：固定 1 份主食材 + 任意 2 种不冲突秘传（常用：辣+甜/酸/咸/苦，避开甜+酸） */
  outbreakIngredient: string;
  /** 孤立刷闪（闪耀3 + 称号3 + 遭遇力3）：通用 1 黄瓜 + 1 腌黄瓜 + 3 份对应主食材 + 2 份秘传（任意组合，注意避开特定冲突） */
  isolatedIngredient: string;
  /** 秘传调味料避坑说明 */
  herbaNote: string;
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

export const SHINY_SANDWICH_RECIPES: SandwichRecipe[] = [
  { type: '一般', outbreakIngredient: '豆腐 ×1', isolatedIngredient: '小番茄×1 + 洋葱×1 + 青椒×1 + 汉堡排×1 + 豆腐×2（或炸豆腐×2）', herbaNote: '孤立通用：黄瓜×1 + 腌黄瓜×1 + 炸豆腐×3 + 任意2秘传（避开甜+酸）' },
  { type: '火', outbreakIngredient: '红椒片 ×1', isolatedIngredient: '黄瓜×1 + 腌黄瓜×1 + 红椒片×3', herbaNote: '任意 2 秘传（避开甜+酸）；大量出现用 1 辣 + 1 任意非甜酸' },
  { type: '水', outbreakIngredient: '黄瓜片 ×1', isolatedIngredient: '黄瓜×1 + 腌黄瓜×1 + 黄瓜片×3（总计黄瓜×4）', herbaNote: '任意 2 秘传（避开甜+酸）' },
  { type: '电', outbreakIngredient: '黄椒片 ×1', isolatedIngredient: '黄瓜×1 + 腌黄瓜×1 + 黄椒片×3', herbaNote: '任意 2 秘传（避开甜+酸）' },
  { type: '草', outbreakIngredient: '生菜 ×1', isolatedIngredient: '黄瓜×1 + 腌黄瓜×1 + 生菜×3', herbaNote: '任意 2 秘传（避开甜+酸）' },
  { type: '冰', outbreakIngredient: '伪龙宝主食材：蟹肉棒 ×1', isolatedIngredient: '黄瓜×1 + 腌黄瓜×1 + 蟹肉棒×3', herbaNote: '任意 2 秘传（避开甜+酸）' },
  { type: '格斗', outbreakIngredient: '腌黄瓜 ×1', isolatedIngredient: '黄瓜×1 + 腌黄瓜×4', herbaNote: '任意 2 秘传（避开甜+酸）' },
  { type: '毒', outbreakIngredient: '青椒片 ×1', isolatedIngredient: '黄瓜×1 + 腌黄瓜×1 + 青椒片×3', herbaNote: '任意 2 秘传（避开甜+酸）' },
  { type: '地面', outbreakIngredient: '火腿片 ×1', isolatedIngredient: '黄瓜×1 + 腌黄瓜×1 + 火腿片×3', herbaNote: '任意 2 秘传（避开甜+酸）' },
  { type: '飞行', outbreakIngredient: '生火腿 ×1', isolatedIngredient: '黄瓜×1 + 腌黄瓜×1 + 生火腿×3', herbaNote: '任意 2 秘传（避开甜+酸）' },
  { type: '超能', outbreakIngredient: '洋葱片 ×1', isolatedIngredient: '黄瓜×1 + 腌黄瓜×1 + 洋葱片×3', herbaNote: '任意 2 秘传（避开甜+酸）' },
  { type: '虫', outbreakIngredient: '小番茄 ×1', isolatedIngredient: '黄瓜×1 + 腌黄瓜×1 + 小番茄×3', herbaNote: '任意 2 秘传（避开甜+酸）' },
  { type: '岩石', outbreakIngredient: '培根 ×1', isolatedIngredient: '黄瓜×1 + 腌黄瓜×1 + 培根×3', herbaNote: '任意 2 秘传（避开甜+酸）' },
  { type: '幽灵', outbreakIngredient: '紫洋葱 ×1', isolatedIngredient: '黄瓜×1 + 腌黄瓜×1 + 紫洋葱×3', herbaNote: '任意 2 秘传（避开甜+酸）' },
  { type: '龙', outbreakIngredient: '牛油果 ×1', isolatedIngredient: '黄瓜×1 + 腌黄瓜×1 + 牛油果×3', herbaNote: '任意 2 秘传（避开甜+酸）' },
  { type: '恶', outbreakIngredient: '烟熏鱼片 ×1', isolatedIngredient: '黄瓜×1 + 腌黄瓜×1 + 烟熏鱼片×3', herbaNote: '任意 2 秘传（避开甜+酸）' },
  { type: '钢', outbreakIngredient: '汉堡排 ×1', isolatedIngredient: '黄瓜×1 + 腌黄瓜×1 + 汉堡排×3', herbaNote: '任意 2 秘传（避开甜+酸，推荐咸+辣最稳）' },
  { type: '妖精', outbreakIngredient: '番茄片 ×1', isolatedIngredient: '黄瓜×1 + 腌黄瓜×1 + 番茄片×3', herbaNote: '任意 2 秘传（避开甜+酸）' },
];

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
