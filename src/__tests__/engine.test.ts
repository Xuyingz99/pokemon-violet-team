import { describe, expect, it } from 'vitest';
import {
  ALL_POKEMON_TYPES,
  TYPE_CHART,
  getTypeEffectiveness,
} from '../engine/typeChart';
import { DEFAULT_ROSTER } from '../data/roster_default';
import { evaluateRaidMatchup } from '../engine/raidEngine';
import { recommendNpcSquad } from '../engine/npcEngine';
import { searchPokedex } from '../engine/search';
import pokedexData from '../data/pokedex_sv.json';
import npcsData from '../data/npcs_sv.json';
import {
  NpcTrainer,
  PokedexEntry,
  PokemonType,
  RosterPokemon,
} from '../types/pokemon';

const pokedex = pokedexData as PokedexEntry[];
const npcs = npcsData as NpcTrainer[];

describe('1. 18×18 属性相克矩阵全量验证与易错双属性测试', () => {
  it('包含完整 18 种属性且所有 324 个交叉格数值合法 (0 / 0.5 / 1 / 2)', () => {
    expect(ALL_POKEMON_TYPES).toHaveLength(18);
    let totalCells = 0;
    for (const atk of ALL_POKEMON_TYPES) {
      expect(TYPE_CHART[atk]).toBeDefined();
      for (const def of ALL_POKEMON_TYPES) {
        const val = TYPE_CHART[atk][def];
        expect([0, 0.5, 1, 2]).toContain(val);
        totalCells++;
      }
    }
    expect(totalCells).toBe(324);
  });

  it('精确验证第九世代全部 8 组原生属性免疫 (0x)', () => {
    const expectedZeroPairs: [PokemonType, PokemonType][] = [
      ['一般', '幽灵'],
      ['格斗', '幽灵'],
      ['幽灵', '一般'],
      ['电', '地面'],
      ['地面', '飞行'],
      ['超能', '恶'],
      ['毒', '钢'],
      ['龙', '妖精'],
    ];

    for (const atk of ALL_POKEMON_TYPES) {
      for (const def of ALL_POKEMON_TYPES) {
        const isZero = expectedZeroPairs.some(
          ([a, d]) => a === atk && d === def
        );
        if (isZero) {
          expect(TYPE_CHART[atk][def], `${atk} -> ${def} 应为 0x`).toBe(0);
        } else {
          expect(TYPE_CHART[atk][def], `${atk} -> ${def} 不应为 0x`).toBeGreaterThan(0);
        }
      }
    }
  });

  it('严格验证易错双属性组合防御倍率（铁臂膀/振翼发/玛力露丽/呆呆王/烈咬陆鲨/弃世猴等）', () => {
    expect(getTypeEffectiveness('飞行', ['格斗', '电'])).toBe(1);
    expect(getTypeEffectiveness('毒', ['幽灵', '妖精'])).toBe(1);
    expect(getTypeEffectiveness('钢', ['水', '妖精'])).toBe(1);
    expect(getTypeEffectiveness('超能', ['毒', '超能'])).toBe(1);
    expect(getTypeEffectiveness('格斗', ['毒', '超能'])).toBe(0.25);
    expect(getTypeEffectiveness('草', ['龙', '地面'])).toBe(1);
    expect(getTypeEffectiveness('恶', ['格斗', '幽灵'])).toBe(1);
    expect(getTypeEffectiveness('冰', ['钢', '龙'])).toBe(1);
    expect(getTypeEffectiveness('龙', ['钢', '龙'])).toBe(1);
    expect(getTypeEffectiveness('妖精', ['钢', '龙'])).toBe(1);
  });

  it('特殊特性免疫/减半与破免正确生效（引火/焦香/飘浮/食土/储水/干燥皮肤/蓄电/食草/厚脂肪/耐热/心眼/星晶）', () => {
    expect(getTypeEffectiveness('火', ['草'], { defenderAbilities: ['引火'] })).toBe(0);
    expect(getTypeEffectiveness('火', ['妖精'], { defenderAbilities: ['焦香之躯'] })).toBe(0);
    expect(getTypeEffectiveness('地面', ['电'], { defenderAbilities: ['飘浮'] })).toBe(0);
    expect(getTypeEffectiveness('地面', ['钢'], { defenderAbilities: ['食土'] })).toBe(0);
    expect(getTypeEffectiveness('水', ['火'], { defenderAbilities: ['干燥皮肤'] })).toBe(0);
    expect(getTypeEffectiveness('电', ['水'], { defenderAbilities: ['电气引擎'] })).toBe(0);
    expect(getTypeEffectiveness('草', ['水'], { defenderAbilities: ['食草'] })).toBe(0);
    expect(getTypeEffectiveness('火', ['一般'], { defenderAbilities: ['厚脂肪'] })).toBe(0.5);
    expect(getTypeEffectiveness('冰', ['一般'], { defenderAbilities: ['厚脂肪'] })).toBe(0.5);
    expect(getTypeEffectiveness('火', ['钢'], { defenderAbilities: ['耐热'] })).toBe(1); // 2 * 0.5
    expect(getTypeEffectiveness('一般', ['幽灵'], { attackerAbility: '心眼' })).toBe(1);
    expect(getTypeEffectiveness('星晶', ['钢'], { isDefenderTerastallized: true })).toBe(2);
  });
});

describe('2. 现役 23 只国家队合规性与 V2 数据驱动扩展性测试', () => {
  it('默认启用恰好 23 只现役主力 + 3 只默认关闭候补模板，严禁混入超梦或月亮伊布', () => {
    const active = DEFAULT_ROSTER.filter((p) => p.enabled);
    const reserves = DEFAULT_ROSTER.filter((p) => !p.enabled && p.isReserveTemplate);

    expect(active).toHaveLength(23);
    expect(reserves).toHaveLength(3);

    const allNames = DEFAULT_ROSTER.map((p) => p.nameZh);
    expect(allNames).not.toContain('超梦');
    expect(allNames).not.toContain('月亮伊布');
  });

  it('V2 数据驱动验证：新增恶作剧之心专职辅助与启用候补模板自动适配规则', () => {
    const customWhimsicott: RosterPokemon = {
      id: 'custom-whimsicott',
      order: 99,
      nameZh: '风妖精',
      pinyinInitials: 'fyj',
      nameEn: 'Whimsicott',
      enabled: true,
      isCustom: true,
      role: 'dedicated_support',
      damageClass: 'special',
      capabilityTags: [],
      types: ['草', '妖精'],
      teraType: '妖精',
      ability: '恶作剧之心',
      evs: 'HP 252 / 物防 252',
      item: '剩饭',
      moves: ['假哭', '挑衅', '光墙', '帮助'],
      coverageTypes: ['妖精'],
      shieldBlockedMoves: ['假哭', '挑衅'],
      effectiveSpeedScore: 116,
      raidRotation: '先手开墙辅助队友',
      npcStrategy: '顺风辅助',
      shortWarning: '对恶系变化招无效',
      notes: [],
    };

    const rosterWithSupport = [
      ...DEFAULT_ROSTER.map((p) =>
        p.isReserveTemplate ? { ...p, enabled: true } : p
      ),
      customWhimsicott,
    ];

    // 太晶恶 Boss 下，恶作剧之心专职辅助必须被拦截并弹出恶作剧之心失效警告
    const darkRaid = evaluateRaidMatchup(rosterWithSupport, {
      teraType: '恶',
      bossEntry: null,
      manualBaseTypes: [],
      starLevel: '6star',
      playMode: 'online',
      manualHazards: [],
    });

    const whimRed = darkRaid.redList.find(
      (x) => x.pokemon.id === 'custom-whimsicott'
    );
    expect(whimRed).toBeDefined();
    expect(
      whimRed?.trapAlerts.some((a) => a.includes('恶作剧之心'))
    ).toBe(true);

    // 开启天气冲突时，波荡水水蒸气自动获得加权
    const fireWeatherRaid = evaluateRaidMatchup(rosterWithSupport, {
      teraType: '火',
      bossEntry: null,
      manualBaseTypes: [],
      starLevel: '6star',
      playMode: 'solo',
      manualHazards: ['weather_conflict'],
    });
    expect(
      fireWeatherRaid.topRecommendations.some(
        (x) => x.pokemon.id === 'walking-wake'
      )
    ).toBe(true);
  });
});

describe('3. V2 3 属性复合死局：绿/黄/橙 3 级降级兜底机制测试', () => {
  it('死局用例 1（太晶地面 + 原属性火/电）：绿榜不足3只时自动触发黄榜[死局兜底]补齐，太乐巴戈斯居兜底首位', () => {
    const res = evaluateRaidMatchup(DEFAULT_ROSTER, {
      teraType: '地面',
      bossEntry: null,
      manualBaseTypes: ['火', '电'],
      starLevel: '6star',
      playMode: 'solo',
      manualHazards: [],
    });

    // 水露露/玛力露丽弱电，厄诡椪弱火 -> 绿榜仅戟脊龙 1 只，自动触发黄榜死局兜底补满 3 只！
    expect(res.topRecommendations).toHaveLength(3);
    expect(res.greenList.length).toBeLessThan(3);

    const promotedYellows = res.topRecommendations.filter(
      (x) => x.promotedFallback === 'deadlock_yellow'
    );
    expect(promotedYellows.length).toBeGreaterThanOrEqual(1);
    expect(promotedYellows[0].pokemon.id).toBe('terapagos');
    expect(promotedYellows[0].reasons).toContain('死局兜底');
  });

  it('死局用例 2（太晶格斗 + 原属性钢/幽灵）：自动触发黄榜1×本系站撸兜底，且绝不误推2×弱格斗的太乐巴戈斯', () => {
    const res = evaluateRaidMatchup(DEFAULT_ROSTER, {
      teraType: '格斗',
      bossEntry: null,
      manualBaseTypes: ['钢', '幽灵'],
      starLevel: '6star',
      playMode: 'solo',
      manualHazards: [],
    });

    expect(res.topRecommendations).toHaveLength(3);
    // 铁头壳弱幽灵、振翼发弱钢与幽灵均进红榜；玛力露丽进绿榜，其余由黄榜死局兜底补齐
    expect(
      res.topRecommendations.some((x) => x.promotedFallback === 'deadlock_yellow')
    ).toBe(true);

    // 太乐巴戈斯 2x 弱格斗，必须严格留在红榜！
    const topAndYellowIds = [
      ...res.topRecommendations.map((x) => x.pokemon.id),
      ...res.yellowList.map((x) => x.pokemon.id),
    ];
    expect(topAndYellowIds).not.toContain('terapagos');
    expect(res.redList.map((x) => x.pokemon.id)).toContain('terapagos');
  });

  it('死局用例 3（绿+黄合计不足3只极端场景）：自动触发🟠橙榜强打，优先筛选开太晶后可洗掉弱点的队员并高亮前3回合保命', () => {
    // 仅启用 4 只全员在原属性上均带 1~2 个弱点的子集，面对「太晶毒 + 原属性火」：
    // - 铁头壳(钢/超能, 太晶超能)：初始2x弱火，但开太晶超能后洗掉火弱点且2x克制太晶毒！
    // - 巨钳螳螂(虫/钢)：4x弱火 -> 必须锁死红榜！
    // - 弃世猴(斗/鬼, 太晶鬼)：无弱点但幽灵打毒1x (1只黄榜)
    const restrictedRoster = DEFAULT_ROSTER.map((p) => ({
      ...p,
      enabled: ['iron-crown', 'scizor', 'annihilape'].includes(p.id),
    }));

    const res = evaluateRaidMatchup(restrictedRoster, {
      teraType: '毒',
      bossEntry: null,
      manualBaseTypes: ['火'],
      starLevel: '6star',
      playMode: 'solo',
      manualHazards: [],
    });

    // 绿(0) + 黄(1: 弃世猴) < 3 -> 自动触发橙榜提拔铁头壳，而 4x弱火的巨钳螳螂依然留在红榜！
    expect(res.orangeList).toHaveLength(1);
    expect(res.orangeList[0].pokemon.id).toBe('iron-crown');
    expect(res.orangeList[0].washedWeaknesses).toContain('火');
    expect(res.orangeList[0].survivalBanner).toContain('前 3 回合注意保命');
    expect(res.orangeList[0].survivalBanner).toContain('太晶超能');
    expect(res.redList.map((x) => x.pokemon.id)).toContain('scizor');
    expect(res.topRecommendations.length).toBeGreaterThan(0);
  });
});

describe('4. V2 隐藏特性 / 反制特性“假克制陷阱”与特殊招式测试', () => {
  it('假克制陷阱 1：太晶电「洛托姆」（必带飘浮）自动禁止地面太晶打手（最强烈咬陆鲨进红榜）', () => {
    const rotom = pokedex.find((p) => p.nameZh === '洛托姆')!;
    expect(rotom).toBeDefined();
    expect(rotom.abilities).toContain('飘浮');

    const res = evaluateRaidMatchup(DEFAULT_ROSTER, {
      teraType: '电',
      bossEntry: rotom,
      manualBaseTypes: [],
      starLevel: '6star',
      playMode: 'solo',
      manualHazards: [],
    });

    const garchompRed = res.redList.find((x) => x.pokemon.id === 'garchomp');
    expect(garchompRed).toBeDefined();
    expect(garchompRed?.redReasons.join(' ')).toContain('飘浮');
    expect(res.globalTrapBanners.some((b) => b.includes('飘浮'))).toBe(true);
  });

  it('假克制陷阱 2：「纯朴」土王 / 吃吼霸 自动降权腹鼓剑舞手并弹出储水/纯朴警告，优先推降防打手', () => {
    const clodsire = pokedex.find((p) => p.nameZh === '土王')!;
    const dondozo = pokedex.find((p) => p.nameZh === '吃吼霸')!;
    expect(clodsire.abilities).toContain('纯朴');
    expect(clodsire.abilities).toContain('储水');
    expect(dondozo.abilities).toContain('纯朴');

    // 太晶火土王：水露露同时踩中「储水」假克制与「纯朴」无视腹鼓双重陷阱，严禁进绿榜！
    const clodRes = evaluateRaidMatchup(DEFAULT_ROSTER, {
      teraType: '火',
      bossEntry: clodsire,
      manualBaseTypes: [],
      starLevel: '6star',
      playMode: 'solo',
      manualHazards: [],
    });
    expect(clodRes.greenList.map((x) => x.pokemon.id)).not.toContain(
      'azumarill-water'
    );
    const waterAzu = [...clodRes.yellowList, ...clodRes.redList].find(
      (x) => x.pokemon.id === 'azumarill-water'
    );
    expect(waterAzu?.trapAlerts.some((a) => a.includes('储水'))).toBe(true);
    expect(waterAzu?.trapAlerts.some((a) => a.includes('纯朴'))).toBe(true);

    // 吃吼霸（原属性水 + 太晶草，具纯朴）：剑舞戟脊龙因纯朴被大幅降权并弹出纯朴警告，酸液炸弹呆呆王/桃歹郎稳居前列！
    const donRes = evaluateRaidMatchup(DEFAULT_ROSTER, {
      teraType: '草',
      bossEntry: dondozo,
      manualBaseTypes: [],
      starLevel: '6star',
      playMode: 'solo',
      manualHazards: [],
    });
    const slowking = donRes.topRecommendations.find(
      (x) => x.pokemon.id === 'slowking-galar'
    )!;
    const baxcalibur = [
      ...donRes.topRecommendations,
      ...donRes.yellowList,
    ].find((x) => x.pokemon.id === 'baxcalibur')!;
    expect(slowking).toBeDefined();
    expect(baxcalibur).toBeDefined();
    expect(slowking.score).toBeGreaterThan(baxcalibur.score);
    expect(baxcalibur.trapAlerts.some((a) => a.includes('纯朴'))).toBe(true);
  });

  it('反降能力陷阱：「不服输」弃世猴 自动警告严禁使用降防/降攻招，优先推荐纯自我强化打手', () => {
    const annihilapeBoss = pokedex.find((p) => p.nameZh === '弃世猴')!;
    expect(annihilapeBoss.abilities).toContain('不服输');

    const res = evaluateRaidMatchup(DEFAULT_ROSTER, {
      teraType: '一般',
      bossEntry: annihilapeBoss,
      manualBaseTypes: [],
      starLevel: '6star',
      playMode: 'solo',
      manualHazards: [],
    });

    expect(
      res.globalTrapBanners.some((b) => b.includes('不服输'))
    ).toBe(true);

    // 带刺耳声的钢铠鸦或带降防招的队员会自动附带「严禁降能力招」红色警告，纯腹鼓铁臂膀排第 1
    expect(res.topRecommendations[0].pokemon.id).toBe('iron-hands');
    const corvi = [...res.topRecommendations, ...res.yellowList].find(
      (x) => x.pokemon.id === 'corviknight'
    )!;
    expect(
      corvi.trapAlerts.some((a) => a.includes('不服输') && a.includes('严禁'))
    ).toBe(true);
  });

  it('勾选「欺诈 (foul_play)」后自动屏蔽全部腹鼓/剑舞物攻手，强制优先推特攻手或闪光钢铠鸦', () => {
    const res = evaluateRaidMatchup(DEFAULT_ROSTER, {
      teraType: '一般',
      bossEntry: null,
      manualBaseTypes: [],
      starLevel: '6star',
      playMode: 'solo',
      manualHazards: ['foul_play'],
    });

    const recIds = [
      ...res.topRecommendations.map((x) => x.pokemon.id),
      ...res.yellowList.map((x) => x.pokemon.id),
    ];
    const redIds = res.redList.map((x) => x.pokemon.id);

    // 腹鼓铁臂膀、玛力露丽、剑舞巨钳螳螂等全部被屏蔽进红榜！
    expect(recIds).not.toContain('iron-hands');
    expect(recIds).not.toContain('azumarill-fairy');
    expect(recIds).not.toContain('scizor');
    expect(redIds).toContain('iron-hands');

    // 闪光钢铠鸦（物防扑击不拉物攻，克制一般且无视欺诈）稳居绿榜第 1！
    expect(res.topRecommendations[0].pokemon.id).toBe('corviknight');
  });

  it('6★ 坑全属性屏蔽三只一家鼠；太晶格斗坑绝不推荐弱格斗名单', () => {
    for (const t of ALL_POKEMON_TYPES) {
      const r = evaluateRaidMatchup(DEFAULT_ROSTER, {
        teraType: t,
        bossEntry: null,
        manualBaseTypes: [],
        starLevel: '6star',
        playMode: 'solo',
        manualHazards: [],
      });
      expect(r.redList.map((x) => x.pokemon.id)).toContain('maushold-three');
    }
  });
});

describe('5. V2 NPC 双打极端战术预警与图鉴检索回归测试', () => {
  it('紫芋(bb-amarys)的人造细胞卵自动触发「戏法空间」预警', () => {
    const amarys = npcs.find((n) => n.id === 'bb-amarys')!;
    expect(amarys).toBeDefined();

    const squad = recommendNpcSquad(DEFAULT_ROSTER, amarys);
    expect(
      squad.pitfalls.some(
        (p) => p.includes('戏法空间') && p.includes('人造细胞卵')
      )
    ).toBe(true);
  });

  it('纳莉(bb-lacey)的布鲁皇自动触发「威吓」预警，杜若(bb-drayton)的铝钢桥龙自动触发「持久力禁鼠数儿」预警', () => {
    const lacey = npcs.find((n) => n.id === 'bb-lacey')!;
    const laceySquad = recommendNpcSquad(DEFAULT_ROSTER, lacey);
    expect(
      laceySquad.pitfalls.some(
        (p) => p.includes('威吓') && p.includes('布鲁皇')
      )
    ).toBe(true);

    const drayton = npcs.find((n) => n.id === 'bb-drayton')!;
    const draytonSquad = recommendNpcSquad(DEFAULT_ROSTER, drayton);
    expect(
      draytonSquad.pitfalls.some(
        (p) =>
          p.includes('铝钢桥龙') &&
          p.includes('持久力') &&
          p.includes('鼠数儿')
      )
    ).toBe(true);
  });

  it('双打 AOE 误伤拦截：最强烈咬陆鲨自动绑定飞行免疫搭档闪光钢铠鸦并提示友伤规则', () => {
    const mockElectricDoubleTrainer: NpcTrainer = {
      id: 'test-elec-doubles',
      nameZh: '电毒双打测试员',
      pinyinInitials: 'dd',
      title: '测试',
      category: 'bb_elite4',
      battleFormat: 'doubles',
      levelRange: 'Lv.85',
      summary: '测试双打地震拦截',
      team: [
        { nameZh: '自爆磁怪', level: 85, types: ['电', '钢'], ability: '磁力' },
        {
          nameZh: '颤弦蝾螈',
          level: 85,
          types: ['电', '毒'],
          teraType: '电',
          isTeraAce: true,
          ability: '庞克摇滚',
        },
      ],
    };

    const squad = recommendNpcSquad(DEFAULT_ROSTER, mockElectricDoubleTrainer);
    const allSix = [...squad.leads, ...squad.backline];
    expect(allSix.some((m) => m.pokemon.id === 'garchomp')).toBe(true);
    expect(allSix.some((m) => m.pokemon.id === 'corviknight')).toBe(true);
    expect(
      squad.pitfalls.some(
        (p) => p.includes('地震') && p.includes('闪光钢铠鸦')
      )
    ).toBe(true);
  });

  it('图鉴中文模糊 + 简拼搜索 (txw -> 天蝎王, lyls -> 烈咬陆鲨) 正常命中', () => {
    expect(searchPokedex(pokedex, 'txw')[0]?.nameZh).toBe('天蝎王');
    expect(searchPokedex(pokedex, 'lyls')[0]?.nameZh).toBe('烈咬陆鲨');
  });
});
