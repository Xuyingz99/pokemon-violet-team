import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const pokedex = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/pokedex_sv.json'), 'utf8'));

const bySpriteId = new Map();
for (const entry of pokedex) {
  bySpriteId.set(entry.spriteId, entry);
}

/**
 * 严格根据图鉴 spriteId 构造并校验 NPC 宝可梦数据：
 * 1. 自动继承图鉴官方中文名与官方属性（杜绝手写属性错乱）
 * 2. 校验特性必须存在于该宝可梦图鉴合法特性列表中
 * 3. 校验本地高清立绘文件必须存在
 */
function mon(spriteId, level, ability, opts = {}) {
  const entry = bySpriteId.get(spriteId);
  if (!entry) {
    throw new Error(`Pokedex entry not found for spriteId=${spriteId}`);
  }
  if (!entry.abilities.includes(ability)) {
    throw new Error(
      `Invalid ability "${ability}" for ${entry.nameZh} (spriteId=${spriteId}). Allowed: ${entry.abilities.join(', ')}`
    );
  }
  const spritePath = path.join(ROOT, 'public/sprites/dex', `${spriteId}.webp`);
  if (!fs.existsSync(spritePath)) {
    throw new Error(`Missing sprite file: ${spritePath}`);
  }

  const res = {
    nameZh: opts.nameZh || entry.nameZh,
    spriteId,
    level,
    types: entry.types,
    ability,
  };
  if (opts.teraType) res.teraType = opts.teraType;
  if (opts.isTeraAce) res.isTeraAce = true;
  if (opts.item) res.item = opts.item;
  if (opts.hazardTags && opts.hazardTags.length > 0) res.hazardTags = opts.hazardTags;
  if (opts.note) res.note = opts.note;
  return res;
}

const NPCS = [
  // ==================== 1. 蓝莓联盟四天王（全员双打 Doubles） ====================
  {
    id: 'bb-crispin',
    nameZh: '赤松',
    pinyinInitials: 'cs',
    title: '蓝莓联盟四天王 · 火',
    category: 'bb_elite4',
    battleFormat: 'doubles',
    levelRange: 'Lv.82–84 (初战77–79)',
    summary: '晴天双打火系队：烈箭鹰与鸭嘴炎兽手动开大晴天且均具火焰之躯，加热洛托姆飘浮免地+凸凸头盔，王牌加速太晶火火焰鸡。',
    team: [
      mon(10008, 82, '飘浮', {
        item: '凸凸头盔',
        hazardTags: ['飘浮', '粗糙皮肤/铁刺'],
        note: '飘浮免地+凸凸头盔反伤，鬼火/过热/十万伏特/祸不单行',
      }),
      mon(663, 82, '火焰之躯', {
        item: '气势披带',
        hazardTags: ['气势披带', '火焰之躯', '天气手'],
        note: '气势披带开大晴天，火焰之躯严禁一家鼠点鼠数儿',
      }),
      mon(103, 83, '收获', {
        item: '文柚果',
        note: '借晴天瞬发日光束+寄生种子+精神冲击，收获循环吃果',
      }),
      mon(323, 83, '坚硬岩石', {
        item: '达人带',
        note: '4倍弱水（坚硬岩石减伤1/4），热风AOE+大地之力',
      }),
      mon(467, 83, '火焰之躯', {
        item: '千香果',
        hazardTags: ['火焰之躯', '天气手'],
        note: '千香果减半首段水伤，大晴天+热风+十万伏特反制水系',
      }),
      mon(257, 84, '加速', {
        teraType: '火',
        isTeraAce: true,
        item: '突击背心',
        note: '太晶火王牌，每回合加速提速，妒火+真气弹+尖石攻击+暗影爪',
      }),
    ],
  },
  {
    id: 'bb-amarys',
    nameZh: '纳莉',
    pinyinInitials: 'nl',
    title: '蓝莓联盟四天王 · 钢',
    category: 'bb_elite4',
    battleFormat: 'doubles',
    levelRange: 'Lv.83–85 (初战78–80)',
    summary: '峡谷广场钢系重装+戏法空间队：盔甲鸟结实凸凸头盔撒钉，阿罗拉三地鼠气势披带，人造细胞卵开启戏法空间掩护太晶钢巨金怪。',
    team: [
      mon(227, 83, '结实', {
        item: '凸凸头盔',
        hazardTags: ['结实', '粗糙皮肤/铁刺'],
        note: '结实+凸凸头盔严禁鼠数儿，隐形岩+扑击+吹飞',
      }),
      mon(10106, 83, '卷发', {
        item: '气势披带',
        hazardTags: ['气势披带'],
        note: '卷发受接触降我方速度，气势披带+地震/突袭/铁头',
      }),
      mon(212, 84, '技术高手', {
        item: '巧可果',
        note: '巧可果减半首段火系4倍伤害，技术高手子弹拳先制',
      }),
      mon(579, 84, '魔法防守', {
        item: '吃剩的东西',
        hazardTags: ['戏法空间'],
        note: '核心空间手！首回合优先集火秒杀或挑衅防其开戏法空间',
      }),
      mon(395, 84, '激流', {
        item: '神秘水滴',
        note: '水炮+冰冻光束+加农光炮+打草结反抓火/地打手',
      }),
      mon(376, 85, '恒净之躯', {
        teraType: '钢',
        isTeraAce: true,
        item: '达人带',
        note: '太晶钢王牌，恒净之躯免疫降防降攻，硬压+冰冻拳+意念头槌+劈瓦',
      }),
    ],
  },
  {
    id: 'bb-lacey',
    nameZh: '紫竽',
    aliases: ['紫芋'],
    pinyinInitials: 'zy',
    title: '蓝莓联盟四天王 · 妖精',
    category: 'bb_elite4',
    battleFormat: 'doubles',
    levelRange: 'Lv.83–85 (初战78–80)',
    summary: '海岸广场妖精双打队：恶作剧之心风妖精先手顺风+光墙，布鲁皇威吓，压轴王牌为破格太晶妖精龙头地鼠，专抓毒/钢盲点。',
    team: [
      mon(547, 83, '恶作剧之心', {
        item: '气势披带',
        hazardTags: ['气势披带', '空间/控速'],
        note: '恶作剧之心先制顺风+光墙，4倍弱毒',
      }),
      mon(210, 83, '威吓', {
        item: '达人带',
        hazardTags: ['威吓'],
        note: '出场威吓降双人物攻，嬉闹+火焰拳/冰冻拳/跺脚补盲',
      }),
      mon(730, 84, '湿润之声', {
        item: '爽喉喷雾',
        note: '湿润之声巨声变水系AOE并触发爽喉喷雾+1特攻',
      }),
      mon(10165, 84, '速击', {
        item: '文柚果',
        note: '速击概率先手，带喷射火焰专烧我方钢系打手',
      }),
      mon(869, 84, '甜幕', {
        item: '吃剩的东西',
        note: '甜幕防全队睡眠，装饰直接给身旁王牌+2双攻',
      }),
      mon(530, 85, '破格', {
        teraType: '妖精',
        isTeraAce: true,
        item: '突击背心',
        note: '太晶妖精王牌！十万马力+铁头反杀毒/火/钢打手，水露露/铁头壳稳解',
      }),
    ],
  },
  {
    id: 'bb-drayton',
    nameZh: '杜若',
    pinyinInitials: 'dr',
    title: '蓝莓联盟四天王 · 龙',
    category: 'bb_elite4',
    battleFormat: 'doubles',
    levelRange: 'Lv.83–85 (初战78–80)',
    summary: '极地广场龙系双打队：快龙多重鳞片顺风+沙漠蜻蜓飘浮广域破坏，刺龙王求雨助推王牌持久力铝钢桥龙瞬发电光束。',
    team: [
      mon(149, 83, '多重鳞片', {
        item: '番荔果',
        hazardTags: ['多重鳞片', '空间/控速'],
        note: '满血多鳞减半+番荔果抗冰，顺风+神速+冰旋+雷电拳',
      }),
      mon(330, 83, '飘浮', {
        item: '生命宝珠',
        hazardTags: ['飘浮'],
        note: '飘浮免地，广域破坏AOE降物攻+地震',
      }),
      mon(612, 84, '破格', {
        item: '气势披带',
        hazardTags: ['气势披带'],
        note: '气势披带+龙之舞，破格地震+铁头反抓妖精',
      }),
      mon(254, 84, '轻装', {
        item: '弱点保险',
        note: '龙声鼓舞给龙系队友提升暴击率，消耗道具后轻装翻倍速度',
      }),
      mon(230, 84, '悠游自如', {
        item: '达人带',
        hazardTags: ['天气手'],
        note: '手动求雨翻倍速度并助推铝钢桥龙，仅弱龙与妖精',
      }),
      mon(1018, 85, '持久力', {
        teraType: '龙',
        isTeraAce: true,
        item: '突击背心',
        hazardTags: ['持久力'],
        note: '太晶龙王牌，持久力挨打叠物防+借雨天瞬发电光束，严禁一家鼠鼠数儿！',
      }),
    ],
  },

  // ==================== 2. 蓝莓核心角色（全员双打 Doubles） ====================
  {
    id: 'bb-kieran',
    nameZh: '乌栗',
    pinyinInitials: 'wl',
    title: '蓝莓联盟冠军 · 联盟社再战',
    category: 'bb_core',
    battleFormat: 'doubles',
    levelRange: 'Lv.85–87 (冠军战80–82)',
    summary: '标准VGC雨天双打强队：蚊香蛙皇降雨+快龙必中暴风打雷，长毛巨魔先制开双墙，咆哮虎威吓击掌奇袭，压轴太晶格斗蜜集大蛇。',
    team: [
      mon(186, 85, '降雨', {
        item: '烛木果',
        hazardTags: ['天气手'],
        note: '出场降雨+帮助增伤，烛木果减半首段电系克制伤害',
      }),
      mon(149, 85, '多重鳞片', {
        item: '达人带',
        hazardTags: ['多重鳞片'],
        note: '雨天必中暴风+必中打雷+广域破坏+神速',
      }),
      mon(861, 86, '恶作剧之心', {
        item: '气势披带',
        hazardTags: ['气势披带'],
        note: '恶作剧之心先制反射壁+光墙，灵魂冲击降特攻+突袭',
      }),
      mon(474, 86, '适应力', {
        item: '生命宝珠',
        note: '适应力2倍本系+生命宝珠破坏光线单点核爆',
      }),
      mon(727, 86, '威吓', {
        item: '文柚果',
        hazardTags: ['威吓'],
        note: '出场威吓+击掌奇袭拍停首回合，劈瓦可碎墙',
      }),
      mon(1019, 87, '甘露之蜜', {
        teraType: '格斗',
        isTeraAce: true,
        item: '突击背心',
        note: '太晶格斗王牌！出场降我方闪避，反复无常光束+太晶爆发，振翼发免疫格斗稳杀',
      }),
    ],
  },
  {
    id: 'bb-carmine',
    nameZh: '丹瑜',
    pinyinInitials: 'dy',
    title: '北上乡学姐 · 联盟社再战',
    category: 'bb_core',
    battleFormat: 'doubles',
    levelRange: 'Lv.82–83',
    summary: '双威吓（大狼犬+头巾混混）配合气势披带莫鲁贝可控场，王牌来悲粗茶出场款待回队友HP并放刷茶炮AOE。',
    team: [
      mon(262, 82, '威吓', {
        hazardTags: ['威吓'],
        note: '出场威吓+愤怒门牙折半血量+哈欠+突袭',
      }),
      mon(733, 82, '强行', {
        note: '鸟嘴加农炮蓄力回合若受接触攻击会令我方烧伤',
      }),
      mon(877, 82, '饱了又饿', {
        item: '气势披带',
        hazardTags: ['气势披带', '空间/控速'],
        note: '气势披带+电磁波控速，气场轮每回合电/恶属性交替',
      }),
      mon(38, 82, '引火', {
        hazardTags: ['引火'],
        note: '引火免火，鬼火+定身法干扰',
      }),
      mon(560, 82, '威吓', {
        hazardTags: ['威吓'],
        note: '第2只威吓手，4倍弱妖精，健美+劈瓦+冰冻拳',
      }),
      mon(1013, 83, '款待', {
        teraType: '草',
        isTeraAce: true,
        item: '巧可果',
        note: '太晶草王牌，出场款待回队友血量，巧可果抗火，刷茶炮AOE吸血烧伤',
      }),
    ],
  },
  {
    id: 'bb-cyrano',
    nameZh: '席蓝',
    aliases: ['席蓝校长'],
    pinyinInitials: 'xl,xlxz',
    title: '蓝莓学园校长 · 隐藏最终战',
    category: 'bb_core',
    battleFormat: 'doubles',
    levelRange: 'Lv.86–87',
    summary: '交换满10名特别讲师后解锁的合众全明星双打隐藏Boss！气球食草雷电斑马+踩影哥德小姐锁场，压轴唱反调太晶岩石君主蛇！',
    team: [
      mon(523, 86, '食草', {
        item: '气球',
        hazardTags: ['食草'],
        note: '食草免草+气球未破前免地面！重踏降速+豁命电击',
      }),
      mon(630, 86, '防尘', {
        item: '文柚果',
        hazardTags: ['空间/控速'],
        note: '顺风控速+大声咆哮AOE降特攻+剧毒',
      }),
      mon(576, 86, '踩影', {
        item: '零余果',
        note: '踩影禁止我方非幽灵宝可梦换人！冥想+睡觉秒醒+辅助力量',
      }),
      mon(500, 87, '舍身', {
        item: '生命宝珠',
        note: '舍身+生命宝珠闪焰冲锋/双刃头槌极高爆发，带突袭',
      }),
      mon(503, 87, '激流', {
        item: '突击背心',
        note: '圣剑+水流喷射+直冲钻+十字剪',
      }),
      mon(497, 87, '唱反调', {
        teraType: '岩石',
        isTeraAce: true,
        item: '吃剩的东西',
        note: '太晶岩石王牌！唱反调飞叶风暴越打特攻越高，太晶爆发反杀火/冰/飞，严禁降其能力！',
      }),
    ],
  },

  // ==================== 3. 联盟社 23 位特别讲师 ====================
  {
    id: 'sc-katy',
    nameZh: '阿枫',
    pinyinInitials: 'af',
    title: '特别讲师 · 圆模道馆馆主(虫)',
    category: 'special_coach',
    battleFormat: 'singles',
    levelRange: 'Lv.80–81',
    summary: '操陷蛛黏黏网毒菱开局，佛烈托斯结实，滴蛛霸水泡减半火伤，王牌太晶虫圈圈熊。',
    team: [
      mon(918, 80, '不眠', { note: '黏黏网降速+毒菱+丝线阱' }),
      mon(214, 80, '虫之预感', { note: '超级角击+岩石爆击' }),
      mon(205, 80, '结实', { hazardTags: ['结实'], note: '结实保命，4倍弱火' }),
      mon(920, 80, '虫之预感', { note: '迎头一击+突袭+挑衅' }),
      mon(752, 81, '水泡', { note: '水泡特性令火伤减半且水招威力翻倍！用飞行/电/岩石克制' }),
      mon(217, 81, '毅力', {
        teraType: '虫',
        isTeraAce: true,
        note: '太晶虫王牌，带十万马力+嬉闹+咬碎补盲，苍炎刃鬼/钢铠鸦稳吃',
      }),
    ],
  },
  {
    id: 'sc-brassius',
    nameZh: '寇沙',
    pinyinInitials: 'ks',
    title: '特别讲师 · 深钵道馆馆主(草)',
    category: 'special_coach',
    battleFormat: 'singles',
    levelRange: 'Lv.80–81',
    summary: '斗笠菇蘑菇孢子催眠+甜冷美后女王的威严封锁先制招，王牌结实太晶草树才怪带双刃头槌反扑火/飞。',
    team: [
      mon(286, 80, '孢子', { note: '蘑菇孢子催眠+音速拳，赛富豪/厄诡椪完封' }),
      mon(930, 80, '掉出种子', { note: '挨打自动铺青草场地，吸取力量降物攻回血' }),
      mon(45, 80, '孢子', { note: '麻痹粉+污泥炸弹+月亮之力' }),
      mon(763, 80, '女王的威严', { note: '女王的威严封锁子弹拳等一切先制招，三旋击补盲' }),
      mon(549, 80, '我行我素', { note: '蝶舞+花瓣舞强化' }),
      mon(185, 81, '结实', {
        teraType: '草',
        isTeraAce: true,
        hazardTags: ['结实'],
        note: '太晶草王牌，结实防秒杀且带双刃头槌反击火/飞，钢系/毒系最稳',
      }),
    ],
  },
  {
    id: 'sc-iono',
    nameZh: '奇树',
    pinyinInitials: 'qs',
    title: '特别讲师 · 酿光道馆馆主(电)',
    category: 'special_coach',
    battleFormat: 'singles',
    levelRange: 'Lv.80–81',
    summary: '高干扰电系队：顽皮雷弹雨天打雷+欺诈，电击魔兽电气引擎免电，王牌飘浮太晶电梦妖魔实现零弱点！',
    team: [
      mon(941, 80, '风力发电', { hazardTags: ['空间/控速'], note: '顺风+暴风+放电' }),
      mon(101, 80, '静电', { hazardTags: ['静电'], note: '欺诈反制物攻手，求雨+打雷+电气场地' }),
      mon(939, 80, '电力转换', { note: '挨打充电翻倍电伤，酸液炸弹+水之波动' }),
      mon(405, 80, '威吓', { hazardTags: ['威吓'], note: '威吓降物攻+冰冻牙补盲' }),
      mon(466, 80, '电气引擎', { hazardTags: ['避雷针/蓄电'], note: '电气引擎免电，冰冻拳抓地面系' }),
      mon(429, 81, '飘浮', {
        teraType: '电',
        isTeraAce: true,
        hazardTags: ['飘浮'],
        note: '太晶电+飘浮=零弱点！地面招0×无效，直接用高特攻1×本系强拆',
      }),
    ],
  },
  {
    id: 'sc-kofu',
    nameZh: '海岱',
    pinyinInitials: 'hd',
    title: '特别讲师 · 玻瓶道馆馆主(水)',
    category: 'special_coach',
    battleFormat: 'singles',
    levelRange: 'Lv.80–81',
    summary: '大嘴鸥降雨水系猛攻队，无蓄电/储水干扰，密勒顿与碧草/水井厄诡椪全程克制。',
    team: [
      mon(279, 80, '降雨', { hazardTags: ['天气手'], note: '开局降雨+必中暴风/暴风雪，4倍弱电' }),
      mon(976, 80, '破格', { note: '破格水流喷射+精神利刃' }),
      mon(160, 80, '强行', { note: '强行水流裂破+冰冻拳+地震' }),
      mon(961, 80, '黏滑', { note: '三连钻+突袭' }),
      mon(693, 80, '超级发射器', { note: '波动招式威力×1.5（水之波动/恶之波动/波导弹）' }),
      mon(740, 81, '铁拳', {
        teraType: '水',
        isTeraAce: true,
        note: '太晶水王牌，蟹钳锤+冰锤+近身战，密勒顿/铁臂膀瞬秒',
      }),
    ],
  },
  {
    id: 'sc-larry',
    nameZh: '青木',
    pinyinInitials: 'qm',
    title: '特别讲师 · 锦汇馆主 & 四天王(普/飞)',
    category: 'special_coach',
    battleFormat: 'singles',
    levelRange: 'Lv.82–83',
    summary: '一般与飞行混编队：双威吓（肯泰罗+姆克鹰），缠红鹤胆量格斗招可打穿幽灵系，铁臂膀与闪光钢铠鸦优势巨大。',
    team: [
      mon(916, 82, '贪吃鬼', { note: '泰山压顶麻痹+嬉闹+铁头' }),
      mon(128, 82, '威吓', { hazardTags: ['威吓'], note: '威吓+怒牛+地震+尖石攻击' }),
      mon(982, 82, '天恩', { note: '大蛇瞪眼麻痹+直冲钻' }),
      mon(334, 82, '自然回复', { note: '月亮之力+喷射火焰+冰冻光束' }),
      mon(973, 82, '胆量', { note: '胆量特性近身战可命中幽灵系！切勿盲上幽灵挡格斗' }),
      mon(398, 83, '威吓', {
        teraType: '一般',
        isTeraAce: true,
        hazardTags: ['威吓'],
        note: '太晶一般王牌，硬撑+勇鸟猛攻+近身战，闪光钢铠鸦/铁臂膀完克',
      }),
    ],
  },
  {
    id: 'sc-ryme',
    nameZh: '莱姆',
    pinyinInitials: 'lm',
    title: '特别讲师 · 冰柜道馆馆主(幽灵)',
    category: 'special_coach',
    battleFormat: 'doubles',
    levelRange: 'Lv.80–81',
    summary: '特别讲师中唯一的双打馆主！诅咒娃娃冰冻之风控速+谜拟丘画皮+泥偶巨人无防守爆裂拳，一击流武道熊师与赛富豪领衔速推。',
    team: [
      mon(354, 80, '不眠', { hazardTags: ['空间/控速'], note: '冰冻之风AOE降速+突袭+影子偷袭' }),
      mon(778, 80, '画皮', { note: '画皮免首击直伤，剑舞+嬉闹' }),
      mon(623, 80, '无防守', { note: '无防守100%必中爆裂拳混乱！优先先手秒杀' }),
      mon(442, 80, '压迫感', { note: '仅弱妖精，鬼火+突袭+分担痛楚' }),
      mon(972, 80, '拨沙', { note: '潜灵奇袭+嬉闹+咬碎' }),
      mon(10184, 81, '庞克摇滚', {
        nameZh: '颤弦蝾螈',
        teraType: '幽灵',
        isTeraAce: true,
        note: '太晶幽灵王牌，庞克摇滚破音+爆音波双AOE，一击流武道熊师一拳秒',
      }),
    ],
  },
  {
    id: 'sc-tulip',
    nameZh: '莉普',
    pinyinInitials: 'lp',
    title: '特别讲师 · 焙固道馆馆主(超能)',
    category: 'special_coach',
    battleFormat: 'singles',
    levelRange: 'Lv.80–81',
    summary: '奇麒麟铺精神场地+广域战力且尾甲封锁先制招，超能艳鸵流光冲激降特防，赛富豪与一击流武道熊师轮转横扫。',
    team: [
      mon(981, 80, '尾甲', { note: '尾甲封锁先制招，开启精神场地+广域战力' }),
      mon(282, 80, '同步', { note: '广域战力+魔法闪耀+魔法火焰' }),
      mon(956, 80, '跟风', { note: '流光冲激必降2级特防，跟风复制我方能力提升！' }),
      mon(475, 80, '不屈之心', { note: '精神利刃+近身战+叶刃' }),
      mon(655, 80, '猛火', { note: '喷射火焰+热沙大地反抓钢系' }),
      mon(671, 81, '花幕', {
        teraType: '超能',
        isTeraAce: true,
        note: '太晶超能王牌，高特防冥想+月亮之力，赛富豪淘金潮/暗影球通吃',
      }),
    ],
  },
  {
    id: 'sc-grusha',
    nameZh: '古鲁夏',
    pinyinInitials: 'glx',
    title: '特别讲师 · 霜抹山道馆馆主(冰)',
    category: 'special_coach',
    battleFormat: 'singles',
    levelRange: 'Lv.80–81',
    summary: '阿罗拉九尾降雪+极光幕减伤开局，冷冻干燥反制水系，苍炎刃鬼、红莲铠骑、赛富豪、铁臂膀全面碾压。',
    team: [
      mon(10104, 80, '降雪', { hazardTags: ['天气手'], note: '出场降雪开极光幕，冷冻干燥2倍克水系！' }),
      mon(614, 80, '雪隐', { note: '冰柱坠击+地震+水流喷射' }),
      mon(873, 80, '鳞粉', { note: '4倍弱火/岩石，蝶舞+暴风雪' }),
      mon(975, 80, '厚脂肪', { note: '厚脂肪减半火/冰伤，冰旋+地震+水流裂破' }),
      mon(461, 80, '压迫感', { note: '4倍弱格斗，高速冰柱坠击+暗袭要害' }),
      mon(334, 81, '自然回复', {
        teraType: '冰',
        isTeraAce: true,
        note: '太晶冰王牌，冰冻光束+月亮之力+暴风，钢/火/格斗/岩石稳解',
      }),
    ],
  },
  {
    id: 'sc-rika',
    nameZh: '辛俐',
    pinyinInitials: 'xl',
    title: '特别讲师 · 帕底亚四天王(地面)',
    category: 'special_coach',
    battleFormat: 'singles',
    levelRange: 'Lv.82–83',
    summary: '沙暴地面队：顿甲结实，王牌太晶地面土王具储水特性免水，戟脊龙与厄诡椪(碧草/水井)推队最快。',
    team: [
      mon(51, 82, '沙隐', { hazardTags: ['天气手'], note: '高速沙暴+地震+突袭' }),
      mon(340, 82, '迟钝', { note: '4倍弱草，隐形岩+冰冻光束' }),
      mon(323, 82, '熔岩铠甲', { note: '4倍弱水，哈欠催眠+喷烟反烧草/冰系' }),
      mon(389, 82, '硬壳盔甲', { note: '4倍弱冰，地震+种子炸弹+铁头' }),
      mon(232, 82, '结实', { hazardTags: ['结实'], note: '结实保命+地震+尖石攻击' }),
      mon(980, 83, '储水', {
        teraType: '地面',
        isTeraAce: true,
        hazardTags: ['储水/引水'],
        note: '太晶地面王牌，储水免水！用戟脊龙/铁头壳/碧草厄诡椪击杀',
      }),
    ],
  },
  {
    id: 'sc-poppy',
    nameZh: '波琵',
    pinyinInitials: 'bp',
    title: '特别讲师 · 帕底亚四天王(钢)',
    category: 'special_coach',
    battleFormat: 'singles',
    levelRange: 'Lv.82–83',
    summary: '重装多结实钢队：护城龙结实+金属爆炸反伤，青铜钟飘浮免地，王牌破格巨锻匠无视引火特性！',
    team: [
      mon(879, 82, '强行', { note: '隐形岩+十万马力+重磅冲撞' }),
      mon(411, 82, '结实', { hazardTags: ['结实'], note: '结实+金属爆炸1.5倍反伤秒人！先蹭破结实再斩杀' }),
      mon(437, 82, '飘浮', { hazardTags: ['飘浮'], note: '飘浮免地，用火/幽灵/恶系击破' }),
      mon(462, 82, '结实', { hazardTags: ['结实'], note: '4倍弱地，结实+光墙+放电' }),
      mon(823, 82, '压迫感', { note: '铁壁+扑击' }),
      mon(959, 83, '破格', {
        teraType: '钢',
        isTeraAce: true,
        note: '太晶钢王牌，巨力锤威力160，火系/地面系一击带走',
      }),
    ],
  },
  {
    id: 'sc-hassel',
    nameZh: '八朔',
    pinyinInitials: 'bs',
    title: '特别讲师 · 帕底亚四天王(龙)',
    category: 'special_coach',
    battleFormat: 'singles',
    levelRange: 'Lv.82–83',
    summary: '高爆发纯龙军团：铝钢龙隐形岩，双斧战龙破格铁头，振翼发、闪光玛力露丽与戟脊龙全程优势。',
    team: [
      mon(884, 82, '坚毅', { note: '首发撒隐形岩+流星群+十万伏特' }),
      mon(715, 82, '穿透', { note: '穿透无视光墙，愤怒门牙折半HP+爆音波' }),
      mon(612, 82, '破格', { note: '广域破坏+铁头反抓妖精' }),
      mon(691, 82, '毒刺', { hazardTags: ['粗糙皮肤/铁刺'], note: '污泥炸弹克纯妖精，但打振翼发仅1倍' }),
      mon(149, 82, '精神力', { note: '4倍弱冰，神速+地震' }),
      mon(998, 83, '热交换', {
        teraType: '龙',
        isTeraAce: true,
        note: '太晶龙王牌，热交换吃火加攻！带铁头+地震，玛力露丽/铁臂膀稳吃',
      }),
    ],
  },
  {
    id: 'sc-geeta',
    nameZh: '也慈',
    pinyinInitials: 'yc',
    title: '特别讲师 · 帕底亚首席冠军',
    category: 'special_coach',
    battleFormat: 'singles',
    levelRange: 'Lv.84–85',
    summary: '蓝盘重排完全体！晶光花改任首发撒毒钉，布里卡隆防弹免球弹招，压轴大将仆刀将军开太晶飞行免地！',
    team: [
      mon(970, 84, '毒满地', { note: '首发！务必用赛富豪/铁头壳等特攻招秒杀，物理攻击会触发满地毒菱' }),
      mon(956, 84, '跟风', { note: '流光冲激降2级特防+守住' }),
      mon(652, 84, '防弹', { note: '防弹免疫暗影球/酸液炸弹/污泥炸弹！用火/超能/飞行/妖精打' }),
      mon(713, 84, '我行我素', { note: '极高物防但特防仅46，特攻手一发秒' }),
      mon(887, 84, '恒净之躯', { note: '142极速龙箭+突袭+暗影球' }),
      mon(983, 85, '大将', {
        teraType: '飞行',
        isTeraAce: true,
        note: '压轴大将+50%全伤且开太晶飞行免地面/格斗弱点！密勒顿闪电猛冲一招秒',
      }),
    ],
  },
  {
    id: 'sc-clavell',
    nameZh: '克拉韦尔(选水主·假面喵线)',
    pinyinInitials: 'klwe',
    title: '特别讲师 · 学园校长(主角选润水鸭线)',
    category: 'special_coach',
    battleFormat: 'singles',
    levelRange: 'Lv.80–81',
    summary: '智挥猩戏法空间+欺诈开局，暴雪王极光幕，怖思壶破壳，压轴太晶草魔幻假面喵。',
    team: [
      mon(765, 80, '精神力', { hazardTags: ['戏法空间'], note: '戏法空间+欺诈！一击流武道熊师首回合秒杀最稳' }),
      mon(460, 80, '降雪', { hazardTags: ['天气手'], note: '4倍弱火，出场下雪开极光幕' }),
      mon(855, 80, '碎裂铠甲', { note: '破壳强化+吸取力量回血' }),
      mon(130, 80, '威吓', { hazardTags: ['威吓'], note: '4倍弱电，龙之舞+攀瀑' }),
      mon(229, 80, '引火', { hazardTags: ['引火'], note: '引火免火，突袭+大字爆炎' }),
      mon(908, 81, '茂盛', {
        teraType: '草',
        isTeraAce: true,
        note: '太晶草王牌，千变万花必中暴击，苍炎刃鬼/红莲铠骑完封',
      }),
    ],
  },
  {
    id: 'sc-clavell-skele',
    nameZh: '克拉韦尔(选草主·巨声鳄线)',
    pinyinInitials: 'klwe',
    title: '特别讲师 · 学园校长(主角选新叶喵线)',
    category: 'special_coach',
    battleFormat: 'singles',
    levelRange: 'Lv.80–81',
    summary: '智挥猩戏法空间+败露球菇蘑菇孢子双控场，压轴太晶火骨纹巨声鳄闪焰高歌滚雪球。',
    team: [
      mon(765, 80, '精神力', { hazardTags: ['戏法空间'], note: '戏法空间+欺诈' }),
      mon(460, 80, '降雪', { hazardTags: ['天气手'], note: '4倍弱火，极光幕减伤' }),
      mon(855, 80, '碎裂铠甲', { note: '破壳+暗影球' }),
      mon(591, 80, '孢子', { hazardTags: ['粗糙皮肤/铁刺'], note: '蘑菇孢子催眠+接触触发孢子异常' }),
      mon(130, 80, '威吓', { hazardTags: ['威吓'], note: '4倍弱电，威吓轮转' }),
      mon(911, 81, '猛火', {
        teraType: '火',
        isTeraAce: true,
        note: '太晶火王牌，闪焰高歌每发+1特攻，水露露/最强烈咬陆鲨克制',
      }),
    ],
  },
  {
    id: 'sc-clavell-quaq',
    nameZh: '克拉韦尔(选火主·浪舞鸭线)',
    pinyinInitials: 'klwe',
    title: '特别讲师 · 学园校长(主角选呆火鳄线)',
    category: 'special_coach',
    battleFormat: 'singles',
    levelRange: 'Lv.80–81',
    summary: '智挥猩戏法空间+黑鲁加引火+败露球菇催眠，压轴太晶水狂欢浪舞鸭流水旋舞提速。',
    team: [
      mon(765, 80, '精神力', { hazardTags: ['戏法空间'], note: '戏法空间+欺诈' }),
      mon(460, 80, '降雪', { hazardTags: ['天气手'], note: '4倍弱火，极光幕减伤' }),
      mon(855, 80, '碎裂铠甲', { note: '破壳+辅助力量' }),
      mon(229, 80, '引火', { hazardTags: ['引火'], note: '引火免火' }),
      mon(591, 80, '孢子', { hazardTags: ['粗糙皮肤/铁刺'], note: '蘑菇孢子催眠，赛富豪/密勒顿免疫' }),
      mon(914, 81, '激流', {
        teraType: '水',
        isTeraAce: true,
        note: '太晶水王牌，流水旋舞提速，密勒顿/碧草厄诡椪秒杀',
      }),
    ],
  },
  {
    id: 'sc-jacq',
    nameZh: '吉尼亚',
    pinyinInitials: 'jny',
    title: '特别讲师 · 生物老师',
    category: 'special_coach',
    battleFormat: 'singles',
    levelRange: 'Lv.80–81',
    summary: '吞食兽污泥浆反制吸血招+重泥挽马持久力禁鼠数儿，王牌尾甲太晶超能奇麒麟封锁先制招。',
    team: [
      mon(71, 80, '叶绿素', { hazardTags: ['天气手'], note: '大晴天+气象球+吸取力量' }),
      mon(59, 80, '威吓', { hazardTags: ['威吓'], note: '威吓+神速+闪焰冲锋+近身战' }),
      mon(317, 80, '污泥浆', { note: '污泥浆令吸收拳/木角/吸取之吻反扣我方HP！请用直伤招击杀' }),
      mon(750, 80, '持久力', { hazardTags: ['持久力'], note: '持久力挨打叠物防，严禁鼠数儿' }),
      mon(10165, 80, '速击', { note: '伽勒尔呆壳兽，速击先手+冲浪+臂贝武器' }),
      mon(981, 81, '尾甲', {
        teraType: '超能',
        isTeraAce: true,
        note: '太晶超能王牌，尾甲封锁先制招，一击流武道熊师暗冥强击瞬秒',
      }),
    ],
  },
  {
    id: 'sc-raifort',
    nameZh: '蕾荷',
    pinyinInitials: 'lh',
    title: '特别讲师 · 历史老师',
    category: 'special_coach',
    battleFormat: 'singles',
    levelRange: 'Lv.80–81',
    summary: '首发索罗亚克幻觉伪装成耿鬼，乌贼王唱反调蛮力越打越强，王牌太晶幽灵耿鬼。',
    team: [
      mon(571, 80, '幻觉', { note: '首发伪装成队尾耿鬼！看破幻觉勿用超能招空大，用妖精/虫/格斗秒' }),
      mon(336, 80, '蜕皮', { note: '大蛇瞪眼麻痹+垃圾射击' }),
      mon(326, 80, '厚脂肪', { note: '厚脂肪减半火/冰，大地之力+力量宝石' }),
      mon(687, 80, '唱反调', { note: '4倍弱虫！唱反调蛮力自加攻防，严禁对其使用降能力招' }),
      mon(212, 80, '技术高手', { note: '4倍弱火，技术高手子弹拳' }),
      mon(94, 81, '咒术之躯', {
        teraType: '幽灵',
        isTeraAce: true,
        note: '真身压轴太晶幽灵耿鬼！暗影球+污泥炸弹+魔法闪耀，赛富豪/恶熊秒杀',
      }),
    ],
  },
  {
    id: 'sc-tyme',
    nameZh: '泰姆',
    pinyinInitials: 'tm',
    title: '特别讲师 · 数学老师(前岩石馆主)',
    category: 'special_coach',
    battleFormat: 'singles',
    levelRange: 'Lv.80–81',
    summary: '纯岩石硬派阵容：劈斧螳螂首发岩斧撒隐形岩，巨炭山蒸汽机，王牌洁净之盐太晶岩石盐石巨灵。',
    team: [
      mon(900, 80, '锋锐', { note: '首发岩斧直接铺隐形岩' }),
      mon(10152, 80, '硬爪', { note: '黄昏鬃岩狼人，冲岩先制+近身战' }),
      mon(834, 80, '强壮之颚', { note: '4倍弱草，紧咬不放锁换人' }),
      mon(874, 80, '能量点', { note: '极高物防但特防仅20，特攻摸一下即碎' }),
      mon(839, 80, '蒸汽机', { note: '4倍弱水/地面，吃水/火招不死会触发蒸汽机速度+6' }),
      mon(934, 81, '洁净之盐', {
        teraType: '岩石',
        isTeraAce: true,
        note: '太晶岩石王牌，洁净之盐免疫异常且幽灵伤害减半，铁臂膀/赛富豪/水露露完克',
      }),
    ],
  },
  {
    id: 'sc-salvatore',
    nameZh: '赛吉',
    pinyinInitials: 'sj',
    title: '特别讲师 · 语言老师',
    category: 'special_coach',
    battleFormat: 'singles',
    levelRange: 'Lv.80–81',
    summary: '多属性技巧队：哥德小姐好胜反制降能力，乌鸦头头顺风，阿罗拉穿山王冰钢双属性，王牌太晶电雷丘带冲浪真气弹。',
    team: [
      mon(576, 80, '好胜', { note: '好胜特性严禁降能力招，反射壁+精神强念' }),
      mon(430, 80, '超幸运', { hazardTags: ['空间/控速'], note: '顺风+高暴击突袭+热风' }),
      mon(53, 80, '技术高手', { note: '击掌奇袭蹭血+大声咆哮降特攻' }),
      mon(770, 80, '遇水凝固', { note: '大地之力+暗影球+终极吸取' }),
      mon(10102, 80, '雪隐', { note: '阿罗拉穿山王，4倍弱火与格斗' }),
      mon(26, 81, '静电', {
        teraType: '电',
        isTeraAce: true,
        hazardTags: ['静电'],
        note: '太晶电王牌，静电麻痹接触招，带冲浪+打草结反抓地面系！用赫月/密勒顿稳吃',
      }),
    ],
  },
  {
    id: 'sc-dendra',
    nameZh: '凰檗',
    pinyinInitials: 'hb',
    title: '特别讲师 · 对战学老师(格斗)',
    category: 'special_coach',
    battleFormat: 'singles',
    levelRange: 'Lv.80–81',
    summary: '全物理格斗队：水火双帕底亚肯泰罗双威吓轮转，战舞郎技术高手先制连打，振翼发、铁头壳、桃歹郎天克全队。',
    team: [
      mon(237, 80, '技术高手', { note: '击掌奇袭+子弹拳+音速拳+三旋击（小心子弹拳蹭振翼发）' }),
      mon(10251, 80, '威吓', { hazardTags: ['威吓'], note: '火炽种肯泰罗，威吓+火系怒牛碎墙' }),
      mon(10252, 80, '威吓', { hazardTags: ['威吓'], note: '水澜种肯泰罗，威吓+水系怒牛+水流喷射' }),
      mon(308, 80, '瑜伽之力', { note: '物攻翻倍，下压踢+子弹拳+冰冻拳' }),
      mon(701, 80, '柔软', { note: '飞身重压（格斗+飞行复合属性伤害）' }),
      mon(297, 81, '厚脂肪', {
        teraType: '格斗',
        isTeraAce: true,
        note: '太晶格斗王牌，厚脂肪减半火/冰，近身战+重磅冲撞，振翼发/铁头壳瞬秒',
      }),
    ],
  },
  {
    id: 'sc-saguaro',
    nameZh: '萨瓦罗',
    pinyinInitials: 'swl',
    title: '特别讲师 · 家政老师',
    category: 'special_coach',
    battleFormat: 'singles',
    levelRange: 'Lv.80–81',
    summary: '高耐久消耗队：帕奇利兹愤怒门牙+蹭蹭脸颊麻痹，保姆曼波开光墙，黏美龙食草免草，王牌太晶妖精布莉姆温。',
    team: [
      mon(417, 80, '逃跑', { note: '愤怒门牙折半HP+蹭蹭脸颊100%麻痹+圆瞳' }),
      mon(594, 80, '湿润之躯', { note: '光墙减半我方特攻伤害，高HP物理盾' }),
      mon(869, 80, '甜幕', { note: '魔法闪耀+圆瞳降物攻' }),
      mon(416, 80, '压迫感', { note: '4倍弱岩石，攻击指令+力量宝石' }),
      mon(706, 80, '食草', { hazardTags: ['食草'], note: '食草免草！带喷射火焰+强力鞭打' }),
      mon(858, 81, '治愈之心', {
        teraType: '妖精',
        isTeraAce: true,
        note: '太晶妖精王牌（特性为治愈之心非魔法镜），赛富豪/巨钳螳螂一击秒杀',
      }),
    ],
  },
  {
    id: 'sc-miriam',
    nameZh: '米莫莎',
    pinyinInitials: 'mms',
    title: '特别讲师 · 保健室校医',
    category: 'special_coach',
    battleFormat: 'singles',
    levelRange: 'Lv.80–81',
    summary: '异常干扰联防队：啪嚓海胆避雷针免电+撒菱，麻麻鳗鱼王飘浮免地，王牌太晶毒超坏星碉堡消耗。',
    team: [
      mon(97, 80, '不眠', { note: '催眠术+反射壁+吸收拳' }),
      mon(871, 80, '避雷针', { hazardTags: ['避雷针/蓄电'], note: '避雷针免电！撒菱+突袭' }),
      mon(154, 80, '茂盛', { note: '寄生种子+替身+扑击' }),
      mon(362, 80, '精神力', { note: '冷冻干燥+地震+冰砾' }),
      mon(604, 80, '飘浮', { hazardTags: ['飘浮'], note: '飘浮免地零弱点，盘蜷+豁命电击' }),
      mon(748, 81, '不仁不义', {
        teraType: '毒',
        isTeraAce: true,
        note: '太晶毒王牌，碉堡接触中毒触发不仁不义100%暴击！用铁头壳/赛富豪特攻无接触秒杀',
      }),
    ],
  },
  {
    id: 'sc-nemona',
    nameZh: '妮莫(选草主·浪舞鸭线)',
    pinyinInitials: 'nm',
    title: '特别讲师 · 冠军劲敌(主角选新叶喵线)',
    category: 'special_coach',
    battleFormat: 'singles',
    levelRange: 'Lv.86–87',
    summary: '全特别讲师最高等级！鬃岩狼人撒钉，杖尾鳞甲龙防弹，巴布土拨蓄电，王牌狂欢浪舞鸭改开太晶格斗！',
    team: [
      mon(745, 86, '拨沙', { note: '首发隐形岩+冲岩+直冲钻' }),
      mon(784, 86, '隔音', { note: '4倍弱妖精，魂舞烈音爆全能力+1（隔音免疫金属音/刺耳声！）' }),
      mon(724, 86, '茂盛', { note: '缝影锁换人+突袭+叶刃' }),
      mon(743, 86, '鳞粉', { note: '高速月亮之力+虫鸣' }),
      mon(923, 86, '蓄电', { hazardTags: ['避雷针/蓄电'], note: '蓄电免电！电击双冲+冰冻拳+音速拳' }),
      mon(914, 87, '激流', {
        teraType: '格斗',
        isTeraAce: true,
        note: '太晶格斗王牌（蓝盘升级为副属性太晶）！振翼发/铁头壳直接秒杀',
      }),
    ],
  },
  {
    id: 'sc-nemona-meow',
    nameZh: '妮莫(选火主·假面喵线)',
    pinyinInitials: 'nm',
    title: '特别讲师 · 冠军劲敌(主角选呆火鳄线)',
    category: 'special_coach',
    battleFormat: 'singles',
    levelRange: 'Lv.86–87',
    summary: '蓝盘满配劲敌：新增烈焰猴与好胜美纳斯，巴布土拨蓄电免电，王牌魔幻假面喵改开太晶恶免疫超能！',
    team: [
      mon(745, 86, '拨沙', { note: '首发隐形岩+冲岩' }),
      mon(784, 86, '隔音', { note: '4倍弱妖精，魂舞烈音爆强化' }),
      mon(392, 86, '猛火', { note: '近身战+闪焰冲锋+音速拳+尖石攻击' }),
      mon(350, 86, '好胜', { note: '好胜特性严禁降能力招，冲浪+冰冻光束+吸取之吻' }),
      mon(923, 86, '蓄电', { hazardTags: ['避雷针/蓄电'], note: '蓄电免电！电击双冲高伤' }),
      mon(908, 87, '茂盛', {
        teraType: '恶',
        isTeraAce: true,
        note: '太晶恶王牌！千变万花必中暴击+雷电拳+嬉闹，振翼发/玛力露丽/铁臂膀瞬秒',
      }),
    ],
  },
  {
    id: 'sc-nemona-skele',
    nameZh: '妮莫(选水主·巨声鳄线)',
    pinyinInitials: 'nm',
    title: '特别讲师 · 冠军劲敌(主角选润水鸭线)',
    category: 'special_coach',
    battleFormat: 'singles',
    levelRange: 'Lv.86–87',
    summary: '蓝盘满配劲敌：新增甲贺忍蛙与黑夜魔灵，巴布土拨蓄电免电，王牌骨纹巨声鳄改开太晶幽灵！',
    team: [
      mon(745, 86, '拨沙', { note: '首发隐形岩+冲岩' }),
      mon(784, 86, '隔音', { note: '4倍弱妖精，魂舞烈音爆强化' }),
      mon(658, 86, '激流', { note: '飞水手里剑先制+恶之波动+冰冻光束+打草结' }),
      mon(477, 86, '压迫感', { note: '影子偷袭+地震+冰冻拳+雷电拳' }),
      mon(923, 86, '蓄电', { hazardTags: ['避雷针/蓄电'], note: '蓄电免电！电击双冲高伤' }),
      mon(911, 87, '猛火', {
        teraType: '幽灵',
        isTeraAce: true,
        note: '太晶幽灵王牌！闪焰高歌叠特攻+大地之力，一击流武道熊师暗冥强击秒杀',
      }),
    ],
  },
  {
    id: 'sc-arven',
    nameZh: '派帕',
    pinyinInitials: 'pp',
    title: '特别讲师 · 秘传料理搭档',
    category: 'special_coach',
    battleFormat: 'singles',
    levelRange: 'Lv.82–83',
    summary: '陆地水母菌丝之力后手无视黄金之躯强行催眠！刺甲贝连续攻击开光墙，压轴威吓太晶恶獒教父。',
    team: [
      mon(820, 82, '颊囊', { note: '种子机关枪+泰山压顶+地震' }),
      mon(91, 82, '连续攻击', { note: '光墙减半特攻+冰锥/岩石爆击5连击，物防180但特防极脆' }),
      mon(952, 82, '叶绿素', { note: '大字爆炎+能量球' }),
      mon(949, 82, '菌丝之力', { note: '菌丝之力蘑菇孢子可无视赛富豪黄金之躯催眠！用厄诡椪/密勒顿免疫' }),
      mon(934, 82, '洁净之盐', { note: '隐形岩+扑击+地震，洁净之盐幽灵伤害减半' }),
      mon(943, 83, '威吓', {
        teraType: '恶',
        isTeraAce: true,
        hazardTags: ['威吓'],
        note: '太晶恶王牌，威吓+咬碎+火焰牙+嬉闹，铁臂膀/玛力露丽稳吃',
      }),
    ],
  },
  {
    id: 'sc-penny',
    nameZh: '牡丹',
    pinyinInitials: 'md',
    title: '特别讲师 · 天星队仙后(伊布队)',
    category: 'special_coach',
    battleFormat: 'singles',
    levelRange: 'Lv.84–85',
    summary: '全员携带先制圆瞳降物攻！水伊布储水免水、火伊布引火免火（注：雷伊布为飞毛腿非蓄电），赛富豪与铁头壳特攻无视圆瞳平推。',
    team: [
      mon(197, 84, '同步', { note: '高双防圆瞳+恶之波动+精神强念' }),
      mon(134, 84, '储水', { hazardTags: ['储水/引水'], note: '储水免水，水炮+极光束' }),
      mon(135, 84, '飞毛腿', { note: '130高速打雷+圆瞳（特性为飞毛腿）' }),
      mon(136, 84, '引火', { hazardTags: ['引火'], note: '引火免火，闪焰冲锋+火焰旋涡' }),
      mon(470, 84, '叶子防守', { note: '130物防叶刃+十字剪' }),
      mon(700, 85, '迷人之躯', {
        teraType: '妖精',
        isTeraAce: true,
        note: '太晶妖精王牌，迷人之躯接触概率着迷，赛富豪淘金潮一发秒杀',
      }),
    ],
  },

  // ==================== 4. 学院最强大赛（含蓝盘通关强化版 & 本体阶段版） ====================
  {
    id: 'ace-geeta',
    nameZh: '也慈(大赛·蓝盘强化)',
    pinyinInitials: 'yc',
    title: '学院最强大赛 · 首席冠军(蓝盘通关后)',
    category: 'academy_ace',
    battleFormat: 'singles',
    levelRange: 'Lv.84–85',
    summary: '蓝之圆盘通关后学院最强大赛压轴强敌：首发晶光花毒满地，布里卡隆防弹，大将仆刀将军开太晶飞行。',
    team: [
      mon(970, 84, '毒满地', { note: '特攻招秒杀可避免触发毒满地铺毒菱' }),
      mon(956, 84, '跟风', { note: '流光冲激+守住' }),
      mon(652, 84, '防弹', { note: '防弹免疫暗影球/酸液炸弹/污泥炸弹' }),
      mon(713, 84, '我行我素', { note: '高物防低特防，特攻一击秒' }),
      mon(887, 84, '恒净之躯', { note: '高速龙箭+突袭' }),
      mon(983, 85, '大将', {
        teraType: '飞行',
        isTeraAce: true,
        note: '太晶飞行大将，密勒顿闪电猛冲一击秒杀',
      }),
    ],
  },
  {
    id: 'ace-geeta-base',
    nameZh: '也慈(大赛·本体阶段)',
    pinyinInitials: 'yc',
    title: '学院最强大赛 · 首席冠军(蓝盘通关前)',
    category: 'academy_ace',
    battleFormat: 'singles',
    levelRange: 'Lv.69–70',
    summary: '未通关蓝之圆盘时的原版大赛阵容：超能艳鸵首发，坐骑山羊食草，仆刀将军中途登场，晶光花压轴太晶岩石。',
    team: [
      mon(956, 69, '跟风', { note: '首发流光冲激+反射壁' }),
      mon(673, 69, '食草', { hazardTags: ['食草'], note: '食草免草，木角+嬉闹' }),
      mon(976, 69, '破格', { note: '破格水流喷射+精神利刃' }),
      mon(713, 69, '我行我素', { note: '雪崩+扑击+地震' }),
      mon(983, 69, '大将', { note: '恶/钢本系，4倍弱格斗' }),
      mon(970, 70, '毒满地', {
        teraType: '岩石',
        isTeraAce: true,
        note: '太晶岩石压轴王牌，赛富豪淘金潮直接秒杀',
      }),
    ],
  },
  {
    id: 'ace-nemona',
    nameZh: '妮莫(大赛·蓝盘强化)',
    pinyinInitials: 'nm',
    title: '学院最强大赛 · 冠军劲敌(蓝盘通关后)',
    category: 'academy_ace',
    battleFormat: 'singles',
    levelRange: 'Lv.86–87',
    summary: '蓝盘通关后大赛最高等级劲敌（此处以选草主·太晶格斗浪舞鸭线为例；选火/水主对应上表特别讲师妮莫阵容）。',
    team: [
      mon(745, 86, '拨沙', { note: '隐形岩+冲岩开局' }),
      mon(784, 86, '隔音', { note: '4倍弱妖精，魂舞烈音爆' }),
      mon(724, 86, '茂盛', { note: '缝影+叶刃+突袭' }),
      mon(743, 86, '鳞粉', { note: '月亮之力+虫鸣' }),
      mon(923, 86, '蓄电', { hazardTags: ['避雷针/蓄电'], note: '蓄电免电！切振翼发/赫月处理' }),
      mon(914, 87, '激流', {
        teraType: '格斗',
        isTeraAce: true,
        note: '太晶格斗王牌（若选火主则为太晶恶假面喵，选水主则为太晶鬼巨声鳄）',
      }),
    ],
  },
  {
    id: 'ace-nemona-base',
    nameZh: '妮莫(大赛·本体阶段)',
    pinyinInitials: 'nm',
    title: '学院最强大赛 · 冠军劲敌(蓝盘通关前)',
    category: 'academy_ace',
    battleFormat: 'singles',
    levelRange: 'Lv.71–72',
    summary: '未通关蓝之圆盘时的原版大赛阵容：含食草黏美龙、食土拖拖蚓与蓄电巴布土拨三大属性免疫！',
    team: [
      mon(745, 71, '拨沙', { note: '首发隐形岩+冲岩' }),
      mon(706, 71, '食草', { hazardTags: ['食草'], note: '食草免草！龙之波动+冰冻光束+污泥炸弹' }),
      mon(982, 71, '天恩', { note: '盘蜷+直冲钻' }),
      mon(968, 71, '食土', { hazardTags: ['飘浮'], note: '食土特性免地面并回血！用火/格斗特攻秒杀' }),
      mon(923, 71, '蓄电', { hazardTags: ['避雷针/蓄电'], note: '蓄电免电！电击双冲+近身战' }),
      mon(914, 72, '激流', {
        teraType: '水',
        isTeraAce: true,
        note: '原版太晶水王牌（若选火主为太晶草假面喵，选水主为太晶火巨声鳄）',
      }),
    ],
  },
  {
    id: 'ace-penny',
    nameZh: '牡丹(学院最强大赛)',
    pinyinInitials: 'md',
    title: '学院最强大赛 · 仙后伊布队',
    category: 'academy_ace',
    battleFormat: 'singles',
    levelRange: 'Lv.84–85 (本体69–70)',
    summary: '大赛经典刷钱阵容：六伊布（恶/水/电/火/草/妖精）无结实无气势披带，特攻核心赛富豪/铁头壳无视圆瞳连推。',
    team: [
      mon(197, 84, '同步', { note: '圆瞳降物攻，推荐特攻或格斗打穿' }),
      mon(134, 84, '储水', { hazardTags: ['储水/引水'], note: '储水免水' }),
      mon(135, 84, '飞毛腿', { note: '高速打雷+圆瞳' }),
      mon(136, 84, '引火', { hazardTags: ['引火'], note: '引火免火' }),
      mon(470, 84, '叶子防守', { note: '叶伊布（高物防草系，非冰伊布）' }),
      mon(700, 85, '迷人之躯', {
        teraType: '妖精',
        isTeraAce: true,
        note: '太晶妖精王牌，赛富豪/巨钳螳螂/铁头壳克制',
      }),
    ],
  },
  {
    id: 'ace-arven',
    nameZh: '派帕(学院最强大赛)',
    pinyinInitials: 'pp',
    title: '学院最强大赛 · 帕底亚伙伴',
    category: 'academy_ace',
    battleFormat: 'singles',
    levelRange: 'Lv.82–83 (本体67–68)',
    summary: '注意陆地水母菌丝之力催眠与刺甲贝开光墙，铁臂膀+厄诡椪+赛富豪稳健速通。',
    team: [
      mon(820, 82, '颊囊', { note: '藏饱栗鼠，高HP物理盾' }),
      mon(91, 82, '连续攻击', { note: '光墙+连续攻击冰锥，特防极低' }),
      mon(952, 82, '叶绿素', { note: '大字爆炎+能量球' }),
      mon(949, 82, '菌丝之力', { note: '菌丝之力蘑菇孢子警告，4倍弱冰' }),
      mon(934, 82, '洁净之盐', { note: '洁净之盐幽灵减半，扑击+隐形岩' }),
      mon(943, 83, '威吓', {
        teraType: '恶',
        isTeraAce: true,
        hazardTags: ['威吓'],
        note: '太晶恶王牌，铁臂膀/振翼发/玛力露丽轻松收割',
      }),
    ],
  },
];

// 全局完整性校验
for (const trainer of NPCS) {
  if (trainer.team.length !== 6) {
    throw new Error(`${trainer.id} team length is ${trainer.team.length}, expected 6`);
  }
  const aces = trainer.team.filter((p) => p.isTeraAce);
  if (aces.length !== 1 || !aces[0].teraType) {
    throw new Error(`${trainer.id} must have exactly 1 Tera Ace with teraType`);
  }
}

const outPath = path.join(ROOT, 'src/data/npcs_sv.json');
fs.writeFileSync(outPath, JSON.stringify(NPCS, null, 2) + '\n', 'utf8');
console.log(`Successfully generated & verified ${NPCS.length} trainers (${NPCS.length * 6} Pokemon) into src/data/npcs_sv.json!`);
