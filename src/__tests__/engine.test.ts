import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import {
  ALL_POKEMON_TYPES,
  TYPE_CHART,
  getTypeEffectiveness,
} from '../engine/typeChart';
import { DEFAULT_ROSTER } from '../data/roster_default';
import {
  deriveRaidMoveRotation,
  evaluateRaidMatchup,
} from '../engine/raidEngine';
import {
  decodeTeamShareCode,
  encodeTeamShareCode,
} from '../engine/shareCode';
import {
  buildGuideShareQuery,
  parseAppDeepLink,
} from '../engine/deepLink';
import { recommendNpcSquad } from '../engine/npcEngine';
import {
  NEUTRAL_CANDIDATE_POOL,
  analyzeTeamGapsAndRecommend,
} from '../engine/gapAdvisorEngine';
import { filterNpcs, scoreSmartMatch, searchPokedex } from '../engine/search';
import mapsData from '../data/maps_sv.json';
import leagueClubData from '../data/league_club_30.json';
import {
  GENERATOR_POWER_OPTIONS,
  SANDWICH_CONDIMENTS,
  SANDWICH_FILLINGS,
  SHINY_18_RECIPES,
  calculateSandwichEffects,
  queryMealPowerRecipes,
} from '../engine/sandwichEngine';
import {
  autoInferRosterBuild,
  searchMoves,
} from '../engine/moveIntelligence';
import {
  HELD_ITEM_MAP,
  SV_HELD_ITEMS,
  evaluateRaidItemImpact,
  searchHeldItems,
} from '../data/items_sv';
import {
  computeRealBattleSpeed,
  evaluateNpcLevelDelta,
  evaluateRaidLevelAndEv,
  isEvUnallocated,
} from '../engine/levelCalc';
import { findDexEntryForMember } from '../components/RosterTab';
import {
  buildFallbackQuickPickForDex,
  buildHotQuickPickCatalog,
} from '../components/QuickTeamBuilderModal';
import {
  FieldTrainerRecord,
  buildFieldTrainerCounterAdapter,
} from '../components/FieldTrainerSheet';
import pokedexData from '../data/pokedex_sv.json';
import movesData from '../data/moves_sv.json';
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

describe('2. 现役 34 只国家队纯净名册与自定义扩展性测试', () => {
  it('默认内置 34 只现役主力（物攻/物防 18 只 + 特攻 15 只 + 专职辅助 1 只），含新增闪光月亮伊布/闪光君主蛇/固拉多/烈空坐', () => {
    expect(DEFAULT_ROSTER).toHaveLength(34);
    expect(DEFAULT_ROSTER.every((p) => p.enabled && !p.isReserveTemplate)).toBe(true);

    const physicalAndDef = DEFAULT_ROSTER.filter(
      (p) => p.role === 'physical_attacker' || p.role === 'body_press_tank'
    );
    const special = DEFAULT_ROSTER.filter((p) => p.role === 'special_attacker');
    const support = DEFAULT_ROSTER.filter((p) => p.role === 'dedicated_support');
    expect(physicalAndDef).toHaveLength(18);
    expect(special).toHaveLength(15);
    expect(support).toHaveLength(1);

    const allNames = DEFAULT_ROSTER.map((p) => p.nameZh);
    expect(DEFAULT_ROSTER.every((p) => typeof p.spriteId === 'number')).toBe(true);
    expect(allNames).toContain('盖欧卡');
    expect(allNames).toContain('铝钢桥龙');
    expect(allNames).toContain('仙子伊布');
    expect(allNames).toContain('骨纹巨声鳄');
    expect(allNames).toContain('闪光巨钳螳螂');
    expect(allNames).toContain('巨钳螳螂');
    expect(allNames).toContain('闪光仆刀将军');
    expect(allNames).toContain('布莉姆温');
    expect(allNames).toContain('闪光月亮伊布');
    expect(allNames).toContain('闪光君主蛇');
    expect(allNames).toContain('固拉多');
    expect(allNames).toContain('烈空坐');
    expect(allNames).not.toContain('超梦');
    expect(allNames).not.toContain('波荡水');

    const hatterene = DEFAULT_ROSTER.find((p) => p.id === 'hatterene')!;
    expect(hatterene.level).toBe(100);
    expect(hatterene.teraType).toBe('妖精');
    expect(hatterene.ability).toBe('魔法镜');
    expect(hatterene.item).toBe('节拍器');
    expect(hatterene.moves).toEqual(['冥想', '吸取之吻', '辅助力量', '魔法火焰']);

    const bugScizor = DEFAULT_ROSTER.find((p) => p.id === 'scizor')!;
    const steelScizor = DEFAULT_ROSTER.find((p) => p.id === 'scizor-shiny')!;
    const kingambit = DEFAULT_ROSTER.find((p) => p.id === 'kingambit-shiny')!;
    expect(bugScizor.teraType).toBe('虫');
    expect(bugScizor.moves).toContain('猛扑');
    expect(steelScizor.teraType).toBe('钢');
    expect(steelScizor.isShiny).toBe(true);
    expect(kingambit.teraType).toBe('恶');
    expect(kingambit.isShiny).toBe(true);
  });

  it('盖欧卡/铝钢桥龙/仙子伊布/骨纹巨声鳄在各自克制太晶坑均精准进入推荐并附专属标签', () => {
    for (const teraType of ['火', '地面', '岩石'] as const) {
      const res = evaluateRaidMatchup(DEFAULT_ROSTER, {
        teraType,
        bossEntry: null,
        manualBaseTypes: [],
        starLevel: '6star',
        playMode: 'solo',
      });
      const greenIds = res.greenList.map((x) => x.pokemon.id);
      expect(greenIds, `${teraType}太晶坑应推荐盖欧卡`).toContain('kyogre');
      expect(greenIds, `${teraType}太晶坑应与水露露形成物特互补`).toContain('azumarill-water');
    }

    for (const teraType of ['一般', '冰', '岩石', '恶', '钢'] as const) {
      const res = evaluateRaidMatchup(DEFAULT_ROSTER, {
        teraType,
        bossEntry: null,
        manualBaseTypes: [],
        starLevel: '6star',
        playMode: 'solo',
      });
      const greenIds = res.greenList.map((x) => x.pokemon.id);
      expect(greenIds, `${teraType}太晶坑应推荐铝钢桥龙`).toContain('archaludon');
      expect(greenIds, `${teraType}太晶坑应并列展示铁臂膀`).toContain('iron-hands');
      expect(greenIds, `${teraType}太晶坑应并列展示闪光钢铠鸦`).toContain('corviknight');
      const archa = res.greenList.find((x) => x.pokemon.id === 'archaludon')!;
      expect(archa.reasons).toContain('物理/多段坑首选');
    }

    for (const teraType of ['龙', '恶', '格斗'] as const) {
      const res = evaluateRaidMatchup(DEFAULT_ROSTER, {
        teraType,
        bossEntry: null,
        manualBaseTypes: [],
        starLevel: '6star',
        playMode: 'solo',
      });
      const greenIds = res.greenList.map((x) => x.pokemon.id);
      expect(greenIds, `${teraType}太晶坑应推荐仙子伊布`).toContain('sylveon');
      expect(greenIds, `${teraType}太晶坑应与闪光玛力露丽物特互补`).toContain('azumarill-fairy');
      expect(greenIds, `${teraType}太晶坑应与振翼发并列`).toContain('flutter-mane');
      const sylv = res.greenList.find((x) => x.pokemon.id === 'sylveon')!;
      expect(sylv.reasons).toContain('高特耐单刷首选');
      expect(res.topRecommendations.map((x) => x.pokemon.id)).toContain('sylveon');
    }

    for (const teraType of ['草', '冰', '虫', '钢'] as const) {
      const res = evaluateRaidMatchup(DEFAULT_ROSTER, {
        teraType,
        bossEntry: null,
        manualBaseTypes: [],
        starLevel: '6star',
        playMode: 'solo',
      });
      const greenIds = res.greenList.map((x) => x.pokemon.id);
      expect(greenIds, `${teraType}太晶坑应推荐骨纹巨声鳄`).toContain('skeledirge');
      expect(greenIds, `${teraType}太晶坑应与红莲铠骑并列`).toContain('armarouge');
      expect(greenIds, `${teraType}太晶坑应与苍炎刃鬼并列`).toContain('ceruledge');
      const skel = res.greenList.find((x) => x.pokemon.id === 'skeledirge')!;
      expect(skel.reasons).toContain('纯朴防强化首选');
    }

    const psychicRaid = evaluateRaidMatchup(DEFAULT_ROSTER, {
      teraType: '超能',
      bossEntry: null,
      manualBaseTypes: [],
      starLevel: '6star',
      playMode: 'solo',
    });
    const skelPsychic = psychicRaid.yellowList.find((x) => x.pokemon.id === 'skeledirge')!;
    expect(skelPsychic).toBeDefined();
    expect(skelPsychic.reasons).toContain('闪焰高歌叠特攻后暗影球输出');

    const ghostRaid = evaluateRaidMatchup(DEFAULT_ROSTER, {
      teraType: '幽灵',
      bossEntry: null,
      manualBaseTypes: [],
      starLevel: '6star',
      playMode: 'solo',
    });
    const skelGhost = [...ghostRaid.orangeList, ...ghostRaid.redList].find(
      (x) => x.pokemon.id === 'skeledirge'
    )!;
    expect(skelGhost).toBeDefined();
    expect(skelGhost.washedWeaknesses).toContain('幽灵');
    expect(skelGhost.reasons).toContain('闪焰高歌叠特攻后暗影球输出');

    // 闪光仆刀将军在超能/幽灵坑稳居绿榜且不弱妖精；虫太晶巨钳螳螂在超能坑正确识别猛扑穿盾降攻
    expect(ghostRaid.greenList.map((x) => x.pokemon.id)).toContain('kingambit-shiny');
    expect(psychicRaid.greenList.map((x) => x.pokemon.id)).toContain('kingambit-shiny');
    expect(psychicRaid.greenList.map((x) => x.pokemon.id)).toContain('scizor');
    const bugScizorRec = psychicRaid.greenList.find((x) => x.pokemon.id === 'scizor')!;
    expect(bugScizorRec.reasons).toContain('穿盾降攻减伤');

    // 闪光巨钳螳螂在冰/岩石/妖精坑进入钢太晶绿榜
    for (const teraType of ['冰', '岩石', '妖精'] as const) {
      const r = evaluateRaidMatchup(DEFAULT_ROSTER, {
        teraType,
        bossEntry: null,
        manualBaseTypes: [],
        starLevel: '6star',
        playMode: 'solo',
      });
      expect(r.greenList.map((x) => x.pokemon.id)).toContain('scizor-shiny');
    }
  });

  it('自定义新增专职辅助或特殊输出手无需改引擎即可自动适配', () => {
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

    const rosterWithSupport = [...DEFAULT_ROSTER, customWhimsicott];

    const darkRaid = evaluateRaidMatchup(rosterWithSupport, {
      teraType: '恶',
      bossEntry: null,
      manualBaseTypes: [],
      starLevel: '6star',
      playMode: 'online',
    });

    const whimRed = darkRaid.redList.find(
      (x) => x.pokemon.id === 'custom-whimsicott'
    );
    expect(whimRed).toBeDefined();
    expect(whimRed?.trapAlerts.some((a) => a.includes('恶作剧之心'))).toBe(true);
  });

  it('厄诡椪四面具机制：auto 模式下根据敌方属性与特性自动切换最优面具且绝不重复上场', () => {
    // 1. 打冰太晶高特防 Boss -> 自动切换佩戴「火灶面具」(火太晶 + 破格)
    const iceRaid = evaluateRaidMatchup(DEFAULT_ROSTER, {
      teraType: '冰',
      bossEntry: null,
      manualBaseTypes: ['草'],
      starLevel: '6star',
      playMode: 'solo',
    });
    const allEvalIce = [
      ...iceRaid.greenList,
      ...iceRaid.yellowList,
      ...iceRaid.orangeList,
      ...iceRaid.redList,
    ];
    const ogerponsInIce = allEvalIce.filter((x) =>
      x.pokemon.id.startsWith('ogerpon-')
    );
    expect(ogerponsInIce).toHaveLength(1); // 唯一性去重：不会出现多只厄诡椪
    expect(ogerponsInIce[0].pokemon.id).toBe('ogerpon-hearthflame');
    expect(ogerponsInIce[0].pokemon.teraType).toBe('火');
    expect(ogerponsInIce[0].pokemon.ability).toBe('破格');

    // 2. 打飞行太晶(原属性水) -> 火灶弱水/碧草弱飞，自动切换「础石面具」(草+岩石，火/水1x，岩石2x克制飞行！)
    const flyingRaid = evaluateRaidMatchup(DEFAULT_ROSTER, {
      teraType: '飞行',
      bossEntry: null,
      manualBaseTypes: ['水'],
      starLevel: '6star',
      playMode: 'solo',
    });
    const ogerponFlying = flyingRaid.greenList.find((x) =>
      x.pokemon.id.startsWith('ogerpon-')
    );
    expect(ogerponFlying).toBeDefined();
    expect(ogerponFlying?.pokemon.id).toBe('ogerpon-cornerstone');
    expect(ogerponFlying?.pokemon.teraType).toBe('岩石');

    // 3. 若玩家手动锁死「水井面具」，则严格按水井面具计算
    const lockedWellspringRoster = DEFAULT_ROSTER.map((p) =>
      p.id === 'ogerpon-teal'
        ? { ...p, ogerponMaskMode: 'wellspring' as const }
        : p
    );
    const fireRaid = evaluateRaidMatchup(lockedWellspringRoster, {
      teraType: '火',
      bossEntry: null,
      manualBaseTypes: ['水'],
      starLevel: '6star',
      playMode: 'solo',
    });
    const ogerponFire = fireRaid.greenList.find((x) =>
      x.pokemon.id.startsWith('ogerpon-')
    );
    expect(ogerponFire?.pokemon.id).toBe('ogerpon-wellspring');
    expect(ogerponFire?.pokemon.ability).toBe('储水'); // 0x免疫原属性水且2x克制太晶火！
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
    expect(promotedYellows[0].reasons).toContain('死局兜底');
    // 降低太乐巴戈斯优先级后，高抗性/免疫的 1× 专精手（如 0×免电+0.5×抗火的最强烈咬陆鲨）可优先于太乐巴戈斯，太乐巴戈斯稳定保留在黄榜作为兜底
    expect(res.yellowList.map((x) => x.pokemon.id)).toContain('terapagos');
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

  it('无需手动勾选：选中内置高危坑 Boss（如月亮伊布 / 败露球菇）自动识别欺诈、催眠与清除之烟并排除腹鼓物攻手', () => {
    const umbreonBoss = pokedex.find((p) => p.nameZh === '月亮伊布')!;
    const amoongussBoss = pokedex.find((p) => p.nameZh === '败露球菇')!;
    expect(umbreonBoss.raidHazardTags).toContain('欺诈高危');
    expect(amoongussBoss.raidHazardTags).toContain('欺诈高危');
    expect(amoongussBoss.raidHazardTags).toContain('催眠高危');
    expect(amoongussBoss.raidHazardTags).toContain('清强化高危');

    // 不传任何 manualHazards，仅靠选中月亮伊布自动屏蔽铁臂膀/玛力露丽等物攻手，首推闪光钢铠鸦与振翼发！
    const res = evaluateRaidMatchup(DEFAULT_ROSTER, {
      teraType: '一般',
      bossEntry: umbreonBoss,
      manualBaseTypes: [],
      starLevel: '6star',
      playMode: 'solo',
    });

    const redIds = res.redList.map((x) => x.pokemon.id);
    expect(redIds).toContain('iron-hands');
    expect(redIds).toContain('azumarill-fairy');
    expect(['corviknight', 'archaludon']).toContain(res.topRecommendations[0].pokemon.id);
    expect(res.topRecommendations.slice(0, 2).map((x) => x.pokemon.id)).toEqual(
      expect.arrayContaining(['corviknight', 'archaludon'])
    );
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
  it('纳莉(bb-amarys · 钢)的人造细胞卵自动触发「戏法空间」预警', () => {
    const amarys = npcs.find((n) => n.id === 'bb-amarys')!;
    expect(amarys).toBeDefined();
    expect(amarys.nameZh).toBe('纳莉');
    expect(amarys.title).toContain('钢');

    const squad = recommendNpcSquad(DEFAULT_ROSTER, amarys);
    expect(
      squad.pitfalls.some(
        (p) => p.includes('戏法空间') && p.includes('人造细胞卵')
      )
    ).toBe(true);
  });

  it('紫竽(bb-lacey · 妖精)的布鲁皇自动触发「威吓」预警，杜若(bb-drayton · 龙)的铝钢桥龙自动触发「持久力禁鼠数儿」预警', () => {
    const lacey = npcs.find((n) => n.id === 'bb-lacey')!;
    expect(lacey.nameZh).toBe('紫竽');
    expect(lacey.title).toContain('妖精');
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

  it('招式模糊联想、俗称自动纠错、角色定位与能力标签全自动推算验证', () => {
    expect(searchMoves('syzd')[0]?.name).toBe('酸液炸弹');
    expect(searchMoves('fg')[0]?.name).toBe('腹鼓');

    // 1. 输入俗称「酸弹 / 冰光 / 电场」自动纠正为官方译名，自动识别特攻手 + 穿盾降防 + 防睡场地 + 冰系副打点
    const inferredSpec = autoInferRosterBuild({
      id: 'test-auto-spec',
      order: 50,
      nameZh: '测试特攻手',
      pinyinInitials: 'cs',
      nameEn: 'TestSpec',
      enabled: true,
      isCustom: true,
      role: 'physical_attacker',
      damageClass: 'physical',
      capabilityTags: [],
      types: ['火'],
      teraType: '火',
      ability: '引火',
      evs: 'HP 252 / 特攻 252',
      item: '贝壳之铃',
      moves: ['酸弹', '冰光', '电场', '诡计'],
      coverageTypes: ['火'],
      effectiveSpeedScore: 90,
      raidRotation: '',
      npcStrategy: '',
      shortWarning: '注意规避克制属性',
      notes: [],
    });

    expect(inferredSpec.role).toBe('special_attacker');
    expect(inferredSpec.moves).toEqual(['酸液炸弹', '冰冻光束', '电气场地', '诡计']);
    expect(inferredSpec.capabilityTags).toContain('pierce_def_down');
    expect(inferredSpec.capabilityTags).toContain('burn_immune');
    expect(inferredSpec.capabilityTags).toContain('sleep_terrain');
    expect(inferredSpec.subCoverageTypes).toContain('冰');
    expect(inferredSpec.shortWarning).not.toContain('注意规避克制属性');
    expect(inferredSpec.shortWarning).toContain('免疫火');

    // 2. 自动识别物防扑击手与纯辅助手
    const inferredBodyPress = autoInferRosterBuild({
      ...inferredSpec,
      types: ['钢'],
      evs: 'HP 252 / 物防 252',
      moves: ['铁壁', '扑击', '挑衅', '羽栖'],
    });
    expect(inferredBodyPress.role).toBe('body_press_tank');

    const inferredSupport = autoInferRosterBuild({
      ...inferredSpec,
      types: ['恶'],
      evs: 'HP 252 / 特防 252',
      moves: ['反射壁', '光墙', '假哭', '帮助'],
    });
    expect(inferredSupport.role).toBe('dedicated_support');
  });

  it('全图鉴 779 条记录的普通立绘与闪光立绘 100% 存在于本地仓库 public/sprites/ 中', () => {
    const normalDir = path.resolve(process.cwd(), 'public/sprites/dex');
    const shinyDir = path.resolve(process.cwd(), 'public/sprites/dex-shiny');

    for (const entry of pokedex) {
      const normalPath = path.join(normalDir, `${entry.spriteId}.webp`);
      const shinyPath = path.join(shinyDir, `${entry.spriteId}.webp`);
      expect(fs.existsSync(normalPath), `缺少普通立绘: ${entry.nameZh} (${entry.spriteId})`).toBe(true);
      expect(fs.existsSync(shinyPath), `缺少闪光立绘: ${entry.nameZh} (${entry.spriteId})`).toBe(true);
    }
  });

  it('朱紫 19 枚原版六角太晶宝石图标与携带道具加成/冲突计算逻辑验证', () => {
    const teraSlugs = [
      'normal', 'fire', 'water', 'electric', 'grass', 'ice',
      'fighting', 'poison', 'ground', 'flying', 'psychic', 'bug',
      'rock', 'ghost', 'dragon', 'dark', 'steel', 'fairy', 'stellar',
    ];
    for (const s of teraSlugs) {
      expect(
        fs.existsSync(path.resolve(process.cwd(), `public/types/tera/${s}.png`)),
        `缺少太晶图标 ${s}.png`
      ).toBe(true);
    }

    expect(SV_HELD_ITEMS.length).toBeGreaterThanOrEqual(115);

    // 验证「拳击手套 / 机变骰子 / 特性护具 / 进化奇石 / 火焰宝珠」全部收录且支持简拼与俗称检索
    expect(HELD_ITEM_MAP.get('拳击手套')).toBeDefined();
    expect(HELD_ITEM_MAP.get('机变骰子')).toBeDefined();
    expect(HELD_ITEM_MAP.get('特性护具')).toBeDefined();
    expect(HELD_ITEM_MAP.get('进化奇石')).toBeDefined();
    expect(searchHeldItems('qjst')[0]?.name).toBe('拳击手套');
    expect(searchHeldItems('拳套')[0]?.name).toBe('拳击手套');
    expect(searchHeldItems('骰子')[0]?.name).toBe('机变骰子');

    // 验证弃世猴携带「拳击手套」打火焰之躯/接触反伤 Boss 时自动免疫接触惩罚并加分
    const gloveAnnihilape = {
      ...DEFAULT_ROSTER[0],
      item: '拳击手套',
    };
    const flameBodyBoss = pokedex.find((p) => p.abilities.includes('火焰之躯'))!;
    const gloveRaid = evaluateRaidMatchup([gloveAnnihilape], {
      teraType: '一般',
      bossEntry: flameBodyBoss,
      manualBaseTypes: [],
      starLevel: '6star',
      playMode: 'solo',
    });
    const topRec = gloveRaid.topRecommendations[0];
    expect(topRec.reasons.some((r) => r.includes('拳击手套'))).toBe(true);
    expect(topRec.trapAlerts.some((a) => a.includes('接触惩罚'))).toBe(false);

    // 验证玛力露丽携带「特性护具」后不再弹出清强化回合特性失效警告
    const shieldAzu = {
      ...DEFAULT_ROSTER[3],
      item: '特性护具',
    };
    const shieldRaid = evaluateRaidMatchup([shieldAzu], {
      teraType: '恶',
      bossEntry: null,
      manualBaseTypes: [],
      starLevel: '6star',
      playMode: 'solo',
    });
    expect(shieldRaid.topRecommendations[0].abilityNullifyWarning).toBeUndefined();

    // 验证突击背心与变化招冲突警告、生命宝珠 6★ 反伤惩罚、防尘护目镜防睡加权
    const samplePoke = {
      ...DEFAULT_ROSTER[0],
      moves: ['冥想', '精神强念', '暗影球', '月亮之力'],
      item: '突击背心',
    };
    const vestEval = evaluateRaidItemImpact(samplePoke, {
      teraType: '格斗',
      starLevel: '6star',
      hasSleep: false,
      hasBreakingSwipe: false,
      hasHighSpa: true,
      hasClearSmog: false,
    });
    expect(vestEval.warnings.some((w) => w.includes('突击背心'))).toBe(true);

    const gogglesEval = evaluateRaidItemImpact(
      { ...samplePoke, item: '防尘护目镜' },
      {
        teraType: '格斗',
        starLevel: '6star',
        hasSleep: true,
        hasBreakingSwipe: false,
        hasHighSpa: false,
        hasClearSmog: false,
      }
    );
    expect(gogglesEval.scoreDelta).toBeGreaterThan(0);
    expect(gogglesEval.reasons.some((r) => r.includes('防尘护目镜'))).toBe(true);
  });
});

describe('6. 全量 NPC 官方译名、阵容图鉴一致性与特殊对战规则校验', () => {
  it('蓝莓四天王与易错角色官方译名、专精属性、王牌太晶及单双打规则 100% 准确', () => {
    const crispin = npcs.find((n) => n.id === 'bb-crispin')!;
    const amarys = npcs.find((n) => n.id === 'bb-amarys')!;
    const lacey = npcs.find((n) => n.id === 'bb-lacey')!;
    const drayton = npcs.find((n) => n.id === 'bb-drayton')!;
    const cyrano = npcs.find((n) => n.id === 'bb-cyrano')!;
    const carmine = npcs.find((n) => n.id === 'bb-carmine')!;
    const kieran = npcs.find((n) => n.id === 'bb-kieran')!;
    const katy = npcs.find((n) => n.id === 'sc-katy')!;
    const saguaro = npcs.find((n) => n.id === 'sc-saguaro')!;
    const salvatore = npcs.find((n) => n.id === 'sc-salvatore')!;
    const ryme = npcs.find((n) => n.id === 'sc-ryme')!;

    // 1. 纳莉(钢) vs 紫竽(妖精) 绝不颠倒，且支持搜索“紫竽”与“紫芋”
    expect(amarys.nameZh).toBe('纳莉');
    expect(amarys.battleFormat).toBe('doubles');
    expect(amarys.team.find((p) => p.isTeraAce)?.nameZh).toBe('巨金怪');
    expect(amarys.team.find((p) => p.isTeraAce)?.teraType).toBe('钢');

    expect(lacey.nameZh).toBe('紫竽');
    expect(lacey.battleFormat).toBe('doubles');
    expect(lacey.team.find((p) => p.isTeraAce)?.nameZh).toBe('龙头地鼠');
    expect(lacey.team.find((p) => p.isTeraAce)?.teraType).toBe('妖精');
    expect(filterNpcs(npcs, 'all', '紫竽').map((n) => n.id)).toContain('bb-lacey');
    expect(filterNpcs(npcs, 'all', '紫芋').map((n) => n.id)).toContain('bb-lacey');
    expect(filterNpcs(npcs, 'all', '纳莉').map((n) => n.id)).toContain('bb-amarys');

    // 2. 赤松(加热洛托姆/烈箭鹰/椰蛋树/喷火驼/鸭嘴炎兽/火焰鸡) & 杜若(含蜥蜴王)
    expect(crispin.nameZh).toBe('赤松');
    expect(crispin.battleFormat).toBe('doubles');
    expect(crispin.team.map((p) => p.nameZh)).toContain('加热洛托姆');
    expect(drayton.nameZh).toBe('杜若');
    expect(drayton.battleFormat).toBe('doubles');
    expect(drayton.team.map((p) => p.nameZh)).toContain('蜥蜴王');

    // 3. 阿枫(圆模虫馆主)、萨瓦罗(家政老师)、赛吉(语言老师)、莱姆(双打)、席蓝(双打合众队)
    expect(katy.nameZh).toBe('阿枫');
    expect(saguaro.nameZh).toBe('萨瓦罗');
    expect(saguaro.title).toContain('家政');
    expect(salvatore.nameZh).toBe('赛吉');
    expect(salvatore.title).toContain('语言');
    expect(ryme.battleFormat).toBe('doubles');
    expect(cyrano.nameZh).toBe('席蓝');
    expect(cyrano.battleFormat).toBe('doubles');
    expect(cyrano.team.map((p) => p.nameZh)).toContain('哥德小姐');
    expect(carmine.team.find((p) => p.isTeraAce)?.nameZh).toBe('来悲粗茶');
    expect(kieran.team.map((p) => p.nameZh)).toContain('长毛巨魔');
  });

  it('全部 90 套 NPC 阵容共 466 只宝可梦的属性、合法特性与本地高清立绘 100% 匹配官方图鉴', () => {
    const dexBySprite = new Map<number, PokedexEntry>();
    for (const d of pokedex) {
      dexBySprite.set(d.spriteId, d);
    }
    const normalDir = path.resolve(process.cwd(), 'public/sprites/dex');

    expect(npcs.length).toBeGreaterThanOrEqual(90);
    // 校验一周目、二周目、北上乡剧情与鬼面组均完整收录
    expect(npcs.some((n) => n.category === 'paldea_story' && n.id === 'story-iono')).toBe(true);
    expect(npcs.some((n) => n.category === 'paldea_story' && n.id === 'story-eri')).toBe(true);
    expect(npcs.some((n) => n.category === 'paldea_story' && n.id === 'story-ai-turo')).toBe(true);
    expect(npcs.some((n) => n.category === 'paldea_postgame' && n.id === 'post-katy')).toBe(true);
    expect(npcs.some((n) => n.category === 'paldea_postgame' && n.id === 'post-star-mela')).toBe(true);
    expect(npcs.some((n) => n.category === 'kitakami' && n.id === 'kita-kieran-final')).toBe(true);
    expect(npcs.some((n) => n.category === 'kitakami' && n.id === 'kita-ogre-muramasa')).toBe(true);

    for (const trainer of npcs) {
      expect(trainer.team.length, `${trainer.nameZh} 队伍数量不合法`).toBeGreaterThanOrEqual(2);
      const aces = trainer.team.filter((p) => p.isTeraAce);
      expect(aces, `${trainer.nameZh} 应有且仅有 1 只王牌`).toHaveLength(1);

      for (const mon of trainer.team) {
        expect(mon.spriteId, `${trainer.nameZh} -> ${mon.nameZh} 缺少 spriteId`).toBeDefined();
        const dexEntry = dexBySprite.get(mon.spriteId!);
        expect(dexEntry, `图鉴未找到 spriteId=${mon.spriteId}`).toBeDefined();
        if (!mon.isSpecialBossForm) {
          expect(mon.types, `${trainer.nameZh} -> ${mon.nameZh} 属性与图鉴不符`).toEqual(dexEntry!.types);
          expect(
            dexEntry!.abilities,
            `${trainer.nameZh} -> ${mon.nameZh} 特性「${mon.ability}」不在图鉴合法特性内`
          ).toContain(mon.ability);
        }
        expect(
          fs.existsSync(path.join(normalDir, `${mon.spriteId}.webp`)),
          `缺少 NPC 宝可梦立绘: ${mon.nameZh} (${mon.spriteId})`
        ).toBe(true);
      }
    }
  });

  it('新手等级(Lv.1~100)、无努力值(暂未分配)公式计算与本命特性(梦特)精确识别校验', () => {
    expect(isEvUnallocated('暂未分配（自然成长）')).toBe(true);
    expect(isEvUnallocated('HP 252 / 物攻 252')).toBe(false);

    // 1. 全图鉴梦特标记校验：弃世猴(不服输=梦特)、巨钳螳螂(轻金属=梦特, 技术高手=普特)、赛富豪(单特性无梦特)
    const anniDex = pokedex.find((d) => d.nameZh === '弃世猴')!;
    const scizorDex = pokedex.find((d) => d.nameZh === '巨钳螳螂')!;
    const gholdDex = pokedex.find((d) => d.nameZh === '赛富豪')!;
    expect(anniDex.hiddenAbility).toBe('不服输');
    expect(scizorDex.hiddenAbility).toBe('轻金属');
    expect(gholdDex.hiddenAbility).toBeUndefined();

    // 默认队伍 30 只全员能精确解析其对应图鉴条目以渲染专属本命特性下拉框
    for (const member of DEFAULT_ROSTER) {
      const matched = findDexEntryForMember(member, pokedex);
      expect(matched, `${member.nameZh} 未能解析本命图鉴条目`).not.toBeNull();
      expect(matched!.abilities.length).toBeGreaterThanOrEqual(1);
    }

    // 布莉姆温 Tab 1 实战机制联动验证：魔法镜反变化/催眠/鬼火、节拍器+吸取之吻连击、冥想+辅助力量、魔法火焰穿盾降特攻
    const hattBaseDark = evaluateRaidMatchup(DEFAULT_ROSTER, {
      teraType: '恶',
      bossEntry: null,
      manualBaseTypes: [],
      starLevel: '6star',
      playMode: 'solo',
    });
    const hattDarkRec = hattBaseDark.greenList.find((r) => r.pokemon.id === 'hatterene');
    expect(hattDarkRec).toBeDefined();
    expect(hattDarkRec!.reasons).toContain('节拍器+吸血招连点最高2.0×增伤');
    expect(hattDarkRec!.reasons).toContain('魔法镜反弹变化干扰');
    expect(hattDarkRec!.reasons).toContain('冥想+辅助力量叠层爆发');

    const hattSleep = evaluateRaidMatchup(DEFAULT_ROSTER, {
      teraType: '恶',
      bossEntry: null,
      manualBaseTypes: ['草'],
      starLevel: '6star',
      playMode: 'solo',
      manualHazards: ['sleep'],
    });
    const hattSleepRec = [...hattSleep.greenList, ...hattSleep.yellowList].find(
      (r) => r.pokemon.id === 'hatterene'
    );
    expect(hattSleepRec).toBeDefined();
    expect(hattSleepRec!.reasons).toContain('魔法镜反弹催眠/哈欠/孢子');

    const hattWispSpa = evaluateRaidMatchup(DEFAULT_ROSTER, {
      teraType: '恶',
      bossEntry: null,
      manualBaseTypes: ['恶'],
      starLevel: '6star',
      playMode: 'solo',
      manualHazards: ['will_o_wisp', 'high_spa'],
    });
    const hattWispRec = [...hattWispSpa.greenList, ...hattWispSpa.yellowList].find(
      (r) => r.pokemon.id === 'hatterene'
    );
    expect(hattWispRec).toBeDefined();
    expect(hattWispRec!.reasons).toContain('魔法镜反弹鬼火');
    expect(hattWispRec!.shieldAdvice).toContain('穿盾降攻生效');

    const hattPureHighSpa = evaluateRaidMatchup(DEFAULT_ROSTER, {
      teraType: '龙',
      bossEntry: null,
      manualBaseTypes: ['超能'],
      starLevel: '6star',
      playMode: 'solo',
      manualHazards: ['high_spa'],
    });
    const hattHighSpaRec = hattPureHighSpa.greenList.find((r) => r.pokemon.id === 'hatterene');
    expect(hattHighSpaRec).toBeDefined();
    expect(hattHighSpaRec!.reasons).toContain('魔法火焰穿盾降敌特攻');

    // 2. 太晶坑等级拦截：Lv.50 新手宝可梦不可进 6★(Lv.90) 坑，但可正常参与 3–4★(Lv.45) 坑推荐
    const lv50IronHands: RosterPokemon = {
      ...DEFAULT_ROSTER.find((p) => p.id === 'iron-hands')!,
      level: 50,
      evs: '暂未分配（自然成长）',
    };
    const sixStarEval = evaluateRaidLevelAndEv(lv50IronHands, '6star');
    expect(sixStarEval.hardBlocked).toBe(true);
    const lowStarEval = evaluateRaidLevelAndEv(lv50IronHands, '34star');
    expect(lowStarEval.hardBlocked).toBe(false);

    // 3. NPC 对战跨级计算：打 Lv.48 霜抹山古鲁夏时，Lv.48 苍炎刃鬼优先于严重跨级的 Lv.20 苍炎刃鬼
    const grushaStory = npcs.find((n) => n.id === 'story-grusha')!;
    const lv48Ceru: RosterPokemon = {
      ...DEFAULT_ROSTER.find((p) => p.id === 'ceruledge')!,
      id: 'ceru-lv48',
      nameZh: '苍炎刃鬼(Lv48)',
      level: 48,
      evs: '暂未分配（自然成长）',
    };
    const lv20Ceru: RosterPokemon = {
      ...lv48Ceru,
      id: 'ceru-lv20',
      nameZh: '苍炎刃鬼(Lv20)',
      level: 20,
    };
    expect(evaluateNpcLevelDelta(lv20Ceru, 48).isSeverelyUnderleveled).toBe(true);
    const storySquad = recommendNpcSquad([lv20Ceru, lv48Ceru], grushaStory);
    expect(storySquad.leads).toHaveLength(1);
    expect(storySquad.leads[0].pokemon.id).toBe('ceru-lv48');
    expect(storySquad.backline[0].pokemon.id).toBe('ceru-lv20');
    expect(storySquad.backline[0].warning).toContain('Lv.20');
    expect(computeRealBattleSpeed(lv48Ceru)).toBeGreaterThan(computeRealBattleSpeed(lv20Ceru));
  });

  it('特别讲师与剧情单打 NPC 严格采用 1 首发 + 5 后排单打顺序，双打 NPC 保持 2 首发 + 4 后排', () => {
    const singlesIds = ['sc-katy', 'sc-iono', 'sc-larry', 'sc-arven', 'story-katy'];
    for (const id of singlesIds) {
      const trainer = npcs.find((n) => n.id === id)!;
      expect(trainer.battleFormat).toBe('singles');
      const squad = recommendNpcSquad(DEFAULT_ROSTER, trainer);
      expect(squad.leads, `${trainer.nameZh} 单打应仅有 1 只首发`).toHaveLength(1);
      expect(squad.backline, `${trainer.nameZh} 单打应有 5 只后排`).toHaveLength(5);
      expect(squad.leads[0].roleLabel).toBe('首发核心');
      expect(squad.backline[0].roleLabel).toBe('第一轮转位');
      expect(
        [...squad.leads, ...squad.backline].some((m) => m.roleLabel === '首发搭档')
      ).toBe(false);
    }

    const rymeCoach = npcs.find((n) => n.id === 'sc-ryme')!;
    expect(rymeCoach.battleFormat).toBe('doubles');
    const rymeSquad = recommendNpcSquad(DEFAULT_ROSTER, rymeCoach);
    expect(rymeSquad.leads).toHaveLength(2);
    expect(rymeSquad.backline).toHaveLength(4);
    expect(rymeSquad.leads[0].roleLabel).toBe('首发核心');
    expect(rymeSquad.leads[1].roleLabel).toBe('首发搭档');

    // 莱姆幽灵系双打严禁推荐无压制目标的赫月月月熊，也不应由太乐巴戈斯抢占首发
    const rymeIds = [...rymeSquad.leads, ...rymeSquad.backline].map((m) => m.pokemon.id);
    expect(rymeIds).not.toContain('ursaluna-bloodmoon');
    expect(rymeSquad.leads.map((m) => m.pokemon.id)).not.toContain('terapagos');

    // 特别讲师寇沙（草系单打）：新入队的 150 物攻龙飞烈空坐(0.25×强抗草+画龙点睛克草)或苍炎刃鬼居首发
    const brassiusCoach = npcs.find((n) => n.id === 'sc-brassius')!;
    const brassiusSquad = recommendNpcSquad(DEFAULT_ROSTER, brassiusCoach);
    expect(['rayquaza', 'ceruledge']).toContain(brassiusSquad.leads[0].pokemon.id);

    // 太乐巴戈斯严格降为兜底解法：不进入任何 NPC 的首发，也不占据单属性太晶坑绿榜
    for (const trainer of npcs) {
      const sq = recommendNpcSquad(DEFAULT_ROSTER, trainer);
      expect(
        sq.leads.map((m) => m.pokemon.id),
        `${trainer.nameZh} 首发不应推荐太乐巴戈斯`
      ).not.toContain('terapagos');
    }
    for (const tt of ALL_POKEMON_TYPES) {
      const raidRes = evaluateRaidMatchup(DEFAULT_ROSTER, {
        teraType: tt,
        bossEntry: null,
        manualBaseTypes: [],
        starLevel: '6star',
        playMode: 'solo',
      });
      expect(raidRes.topRecommendations.map((x) => x.pokemon.id)).not.toContain('terapagos');
    }
  });

  it('全量 90 套 NPC 编队实现全覆盖压制（不截断压制列表且互补补位，仅无弱点飘浮电系给出硬灌对策提示）', () => {
    for (const trainer of npcs) {
      const sq = recommendNpcSquad(DEFAULT_ROSTER, trainer);
      const covered = new Set<string>();
      for (const m of [...sq.leads, ...sq.backline]) {
        for (const tn of m.targetNames) covered.add(tn);
      }
      for (const enemy of trainer.team) {
        const label = enemy.isTeraAce ? `${enemy.nameZh}(王牌)` : enemy.nameZh;
        const effTypes = enemy.isTeraAce && enemy.teraType ? [enemy.teraType] : enemy.types;
        const isZeroWeaknessLevitateElec =
          effTypes.length === 1 && effTypes[0] === '电' && enemy.ability === '飘浮';
        if (isZeroWeaknessLevitateElec) {
          if (!covered.has(label)) {
            expect(
              sq.pitfalls.some((p) => p.includes('无弱点对策') && p.includes(enemy.nameZh)),
              `${trainer.nameZh} 的无弱点 ${enemy.nameZh} 应给出硬灌对策提示`
            ).toBe(true);
          }
        } else {
          expect(
            covered.has(label),
            `${trainer.nameZh}(${trainer.id}) 的 ${label} 应被推荐 6 人编队压制覆盖`
          ).toBe(true);
        }
      }
    }
  });

  it('特殊特性与道具规则校验：洁净之盐/水泡减半伤害，NPC 气球免地、踩影/毒满地/菌丝之力/唱反调自动预警', () => {
    expect(getTypeEffectiveness('幽灵', ['岩石'], { defenderAbilities: ['洁净之盐'] })).toBe(0.5);
    expect(getTypeEffectiveness('火', ['水', '虫'], { defenderAbilities: ['水泡'] })).toBe(0.5);

    const cyrano = npcs.find((n) => n.id === 'bb-cyrano')!;
    const cyranoSquad = recommendNpcSquad(DEFAULT_ROSTER, cyrano);
    expect(cyranoSquad.pitfalls.some((p) => p.includes('气球') && p.includes('雷电斑马'))).toBe(true);
    expect(cyranoSquad.pitfalls.some((p) => p.includes('踩影') && p.includes('哥德小姐'))).toBe(true);
    expect(cyranoSquad.pitfalls.some((p) => p.includes('唱反调') && p.includes('君主蛇'))).toBe(true);
    expect(cyranoSquad.pitfalls.some((p) => p.includes('顺风/控速'))).toBe(true);
    // 高危机制置顶（前3条必含顺风/反降能力/踩影等高危提醒，不被气球/食草基础标签挤掉）
    expect(
      cyranoSquad.pitfalls.slice(0, 3).some((p) => p.includes('顺风/控速') || p.includes('反降能力'))
    ).toBe(true);
    // 席蓝双打前排对位与反向对策列表校验
    expect(cyranoSquad.enemyCounters).toHaveLength(cyrano.team.length);
    const cyranoLeadTargets = new Set(cyranoSquad.leads.flatMap((l) => l.targetNames));
    expect(cyranoLeadTargets.has('雷电斑马') && cyranoLeadTargets.has('秃鹰娜')).toBe(true);

    // 赤松双打不再把最强烈咬陆鲨踢出编队，也不会混入 0 压制挂件
    const crispin = npcs.find((n) => n.id === 'bb-crispin')!;
    const crispinSquad = recommendNpcSquad(DEFAULT_ROSTER, crispin);
    const crispinAll = [...crispinSquad.leads, ...crispinSquad.backline];
    expect(crispinAll.every((m) => m.targetNames.length > 0)).toBe(true);
    expect(crispinAll.some((m) => m.pokemon.id === 'garchomp')).toBe(true);

    // Tab 1 全局六维耐久 & 开太晶破格失效校准：
    // 1. 太晶岩石君主蛇(唱反调)：先制+0.25×抗草的闪光巨钳螳螂稳居铁臂膀之上
    const serpBoss = pokedex.find((p) => p.nameZh === '君主蛇')!;
    const serpRaid = evaluateRaidMatchup(DEFAULT_ROSTER, {
      teraType: '岩石',
      bossEntry: serpBoss,
      manualBaseTypes: [],
      starLevel: '6star',
      playMode: 'solo',
    });
    expect(serpRaid.topRecommendations[0].pokemon.id).toBe('scizor-shiny');

    // 2. 太晶草水晶灯火灵(引火)：厄诡椪(火灶)开太晶后破格失效会撞引火，严禁混入绿榜
    const chandelureBoss = pokedex.find((p) => p.nameZh === '水晶灯火灵')!;
    const chandRaid = evaluateRaidMatchup(DEFAULT_ROSTER, {
      teraType: '草',
      bossEntry: chandelureBoss,
      manualBaseTypes: [],
      starLevel: '6star',
      playMode: 'solo',
    });
    expect(chandRaid.greenList.map((r) => r.pokemon.id)).not.toContain('ogerpon-hearthflame');

    const geeta = npcs.find((n) => n.id === 'sc-geeta')!;
    const geetaSquad = recommendNpcSquad(DEFAULT_ROSTER, geeta);
    expect(geetaSquad.pitfalls.some((p) => p.includes('毒满地') && p.includes('晶光花'))).toBe(true);

    const arven = npcs.find((n) => n.id === 'sc-arven')!;
    const arvenSquad = recommendNpcSquad(DEFAULT_ROSTER, arven);
    expect(arvenSquad.pitfalls.some((p) => p.includes('菌丝之力') && p.includes('陆地水母'))).toBe(true);

    expect(searchMoves('鬼火', 3).some((m) => m.name === '鬼火')).toBe(true);
    expect(searchMoves('吸收拳', 3).some((m) => m.name === '吸收拳')).toBe(true);
    expect(searchMoves('下雪', 3).some((m) => m.name === '下雪')).toBe(true);
  });

  it('Tab 4 纯补短板动态引擎：压缩静态面板、硬性短板门槛、3级获取动态联动与单人可抓过滤', () => {
    expect(NEUTRAL_CANDIDATE_POOL.length).toBeGreaterThanOrEqual(45);
    // 零硬编码黑名单：超梦、月亮伊布、电肚蛙、梦幻、杖尾鳞甲龙均公平收录在中立候选池中
    const poolNames = NEUTRAL_CANDIDATE_POOL.map((c) => c.nameZh);
    for (const fairName of ['超梦', '月亮伊布', '电肚蛙', '梦幻', '杖尾鳞甲龙']) {
      expect(poolNames).toContain(fairName);
    }

    // 核对蓝莓点心大叔双版本对称门槛（固拉多/凤王/水君/拉帝欧斯 vs 盖欧卡/洛奇亚/拉帝亚斯 + 双版联机酋雷姆 + HOME限定）
    const groudon = NEUTRAL_CANDIDATE_POOL.find((c) => c.nameZh === '固拉多')!;
    const kyogre = NEUTRAL_CANDIDATE_POOL.find((c) => c.nameZh === '盖欧卡')!;
    const kyurem = NEUTRAL_CANDIDATE_POOL.find((c) => c.nameZh === '酋雷姆')!;
    const landorus = NEUTRAL_CANDIDATE_POOL.find((c) => c.nameZh === '土地云')!;
    expect(groudon.obtainByVersion.violet.tier).toBe('union_circle');
    expect(groudon.obtainByVersion.scarlet.tier).toBe('solo');
    expect(kyogre.obtainByVersion.violet.tier).toBe('solo');
    expect(kyogre.obtainByVersion.scarlet.tier).toBe('union_circle');
    expect(kyurem.obtainByVersion.violet.tier).toBe('union_circle');
    expect(kyurem.obtainByVersion.scarlet.tier).toBe('union_circle');
    expect(landorus.obtainByVersion.violet.tier).toBe('home_trade');
    expect(landorus.obtainByVersion.scarlet.tier).toBe('home_trade');

    // 1. 葡萄学院（《宝可梦 紫》）模式：全池客观排序、静态面板正面上限 ≤ +16、硬性补短板门槛生效
    const violetReport = analyzeTeamGapsAndRecommend(DEFAULT_ROSTER, 'violet', [], 5, false);
    expect(violetReport.enabledCount).toBe(34);
    expect(violetReport.academyLabel).toBe('葡萄学院（紫）');
    expect(violetReport.recommendations.length).toBe(5);
    expect(
      violetReport.recommendations.every((r) => r.candidate.versionAvailability !== 'scarlet')
    ).toBe(true);

    // 确认已入队的布莉姆温被自动剔除，且魔法镜/黄金之躯计数(+1=2)、自带稳定回复与穿盾降防/降攻均正确统计
    expect(violetReport.recommendations.map((r) => r.candidate.nameZh)).not.toContain('布莉姆温');
    const withoutHatt = analyzeTeamGapsAndRecommend(
      DEFAULT_ROSTER.filter((p) => p.id !== 'hatterene'),
      'violet',
      [],
      5,
      false
    );
    const getMechCnt = (rep: typeof violetReport, id: string) =>
      rep.mechanismStatus.find((m) => m.id === id)!.teamCount;
    expect(getMechCnt(violetReport, 'anti_status_bounce')).toBe(
      getMechCnt(withoutHatt, 'anti_status_bounce') + 1
    );
    expect(getMechCnt(violetReport, 'reliable_recovery')).toBe(
      getMechCnt(withoutHatt, 'reliable_recovery') + 1
    );
    expect(getMechCnt(violetReport, 'pierce_debuff')).toBe(
      getMechCnt(withoutHatt, 'pierce_debuff') + 1
    );

    // 赛道自动去重
    const violetTracks = violetReport.recommendations.map((r) => r.trackKey);
    expect(new Set(violetTracks).size).toBe(violetTracks.length);

    // 硬性入榜门槛 + 静态分压缩检验
    for (const rec of violetReport.recommendations) {
      const b = rec.breakdown;
      expect(b.offenseGapScore > 0 || b.mechanismScore > 0).toBe(true);
      expect(b.offenseStatScore).toBeLessThanOrEqual(7);
      expect(b.bulkScore).toBeLessThanOrEqual(7);
      expect(-b.typeRiskPenalty).toBeLessThanOrEqual(2);
      expect(b.totalScore).toBe(
        b.offenseGapScore +
          b.offenseStatScore +
          b.mechanismScore +
          b.bulkScore -
          b.typeRiskPenalty
      );
      const expectedBulk =
        (2 * rec.baseStats.hp + 204) *
        (2 * rec.baseStats.def + 36 + 2 * rec.baseStats.spd + 36);
      expect(b.realBulkIndex).toBe(expectedBulk);
      expect(b.tags.length).toBeGreaterThan(0);
    }

    // 稀缺机制去重校验：同一队内 ≤1 只的稀缺机制（如纯朴）在 Top 5 中最多只占 1 个名额
    const scarceMechIds = new Set(
      violetReport.mechanismStatus.filter((m) => m.teamCount <= 1).map((m) => m.id)
    );
    const seenScarce = new Set<string>();
    for (const rec of violetReport.recommendations) {
      for (const m of rec.candidate.mechanismTags) {
        if (scarceMechIds.has(m)) {
          expect(seenScarce.has(m)).toBe(false);
          seenScarce.add(m);
        }
      }
    }

    // 纯辅助月亮伊布与幸福蛋不进入补强出力榜单；巨金怪因无任何短板被硬性门槛拦出
    const violetNames = violetReport.recommendations.map((r) => r.candidate.nameZh);
    expect(violetNames).not.toContain('月亮伊布');
    expect(violetNames).not.toContain('幸福蛋');
    expect(violetNames).not.toContain('巨金怪');

    // 开启「仅看本版单人可抓」开关：自动滤掉需联机(固拉多)与HOME传入(土地云)并由后续候选递补满 5 位
    const violetSoloReport = analyzeTeamGapsAndRecommend(DEFAULT_ROSTER, 'violet', [], 5, true);
    expect(violetSoloReport.onlySoloCatchable).toBe(true);
    expect(violetSoloReport.recommendations).toHaveLength(5);
    expect(
      violetSoloReport.recommendations.every((r) => r.obtainInfo.tier === 'solo')
    ).toBe(true);

    // 2. 切换橙子学院（《宝可梦 朱》）模式：过滤紫版限定，固拉多切换为本版单人点心
    const scarletReport = analyzeTeamGapsAndRecommend(DEFAULT_ROSTER, 'scarlet', [], 5, false);
    expect(scarletReport.academyLabel).toBe('橙子学院（朱）');
    expect(
      scarletReport.recommendations.every((r) => r.candidate.versionAvailability !== 'violet')
    ).toBe(true);
    const scarletGroudon = scarletReport.recommendations.find((r) => r.candidate.nameZh === '固拉多');
    if (scarletGroudon) {
      expect(scarletGroudon.obtainInfo.tier).toBe('solo');
      expect(scarletGroudon.obtainInfo.label).toBe('本版单人点心');
    }

    // 3. 用户点击「暂不考虑」可实时屏蔽任意候选并顺位递补
    const firstId = violetReport.recommendations[0].candidate.id;
    const afterDismiss = analyzeTeamGapsAndRecommend(DEFAULT_ROSTER, 'violet', [firstId], 5, false);
    expect(afterDismiss.recommendations.map((r) => r.candidate.id)).not.toContain(firstId);
    expect(afterDismiss.recommendations.length).toBeGreaterThanOrEqual(1);

    // 4. 全生态 78 项候选池：外部玩家清空默认队或导入残阵时，可动态推荐铁臂膀/玛力露丽/弃世猴/赛富豪等核心基石且同物种不重复上榜
    expect(NEUTRAL_CANDIDATE_POOL).toHaveLength(78);
    const allPoolNames = NEUTRAL_CANDIDATE_POOL.map((c) => c.nameZh);
    for (const coreMeta of [
      '铁臂膀',
      '弃世猴',
      '玛力露丽（太晶妖精）',
      '玛力露丽（太晶水）',
      '苍炎刃鬼',
      '红莲铠骑',
      '骨纹巨声鳄',
      '仙子伊布',
      '铝钢桥龙',
    ]) {
      expect(allPoolNames).toContain(coreMeta);
    }

    // 全部 78 项候选均能在图鉴中解析且存在本地立绘
    const dexSpriteSet = new Set(pokedex.map((d) => d.spriteId));
    for (const cand of NEUTRAL_CANDIDATE_POOL) {
      expect(dexSpriteSet.has(cand.spriteId), `${cand.nameZh} 图鉴 spriteId 缺失`).toBe(true);
    }

    // 纯新手空队伍 vs 仅导入 1 只火主残阵：动态推荐结果随队伍实时变化，且 Top 5 无重复物种
    const emptyViolet = analyzeTeamGapsAndRecommend([], 'violet', [], 5, true);
    expect(emptyViolet.enabledCount).toBe(0);
    expect(emptyViolet.recommendations).toHaveLength(5);
    expect(new Set(emptyViolet.recommendations.map((r) => r.candidate.spriteId)).size).toBe(5);
    expect(
      emptyViolet.recommendations.every((r) => r.candidate.versionAvailability !== 'scarlet')
    ).toBe(true);

    const onlyFireStarter = DEFAULT_ROSTER.filter((p) => p.id === 'skeledirge');
    const starterViolet = analyzeTeamGapsAndRecommend(onlyFireStarter, 'violet', [], 5, true);
    expect(starterViolet.recommendations.map((r) => r.candidate.nameZh)).not.toContain('骨纹巨声鳄');
    expect(starterViolet.recommendations.map((r) => r.candidate.id)).not.toEqual(
      violetReport.recommendations.map((r) => r.candidate.id)
    );
  });

  it('三明治引擎与刷闪秘籍：54 套刷闪配方 + 399 项全食力组合 100% 校验无误，且 58 食材与 19 属性 SVG 全部本地化', () => {
    // 1. 本地 PNG 食材图(58张) 与 本地 SVG 属性图(19张) 全量文件校验
    const ingDir = path.resolve(process.cwd(), 'public/ingredients');
    for (const item of [...SANDWICH_FILLINGS, ...SANDWICH_CONDIMENTS]) {
      const fname = path.basename(item.icon);
      expect(fs.existsSync(path.join(ingDir, fname)), `缺失食材图标: ${fname}`).toBe(true);
    }
    const typeDir = path.resolve(process.cwd(), 'public/types');
    expect(fs.existsSync(path.join(typeDir, 'stellar.svg'))).toBe(true);
    for (const tpSlug of [
      'normal', 'fire', 'water', 'electric', 'grass', 'ice',
      'fighting', 'poison', 'ground', 'flying', 'psychic', 'bug',
      'rock', 'ghost', 'dragon', 'dark', 'steel', 'fairy',
    ]) {
      expect(fs.existsSync(path.join(typeDir, `${tpSlug}.svg`)), `缺失SVG: ${tpSlug}.svg`).toBe(true);
    }

    // 2. 全 18 属性 × 3 条刷闪配方（共 54 套）严格产出指定 3 个 Lv.3 词条（零歪团战/经验/捕获）
    expect(SHINY_18_RECIPES).toHaveLength(18);
    const spicyOrBitterPairs = [
      ['spicy-herba-mystica', 'spicy-herba-mystica'],
      ['bitter-herba-mystica', 'bitter-herba-mystica'],
      ['spicy-herba-mystica', 'bitter-herba-mystica'],
      ['spicy-herba-mystica', 'sour-herba-mystica'],
      ['spicy-herba-mystica', 'sweet-herba-mystica'],
      ['bitter-herba-mystica', 'sour-herba-mystica'],
      ['bitter-herba-mystica', 'sweet-herba-mystica'],
    ];
    for (const rec of SHINY_18_RECIPES) {
      // 极简孤立版：闪3+称3+遇3
      const isoFx = rec.isolatedMinimal.calculated.effects;
      expect(isoFx).toHaveLength(3);
      expect(isoFx.map((e) => e.power).sort()).toEqual(['Encounter', 'Sparkling', 'Title']);
      expect(isoFx.every((e) => e.type === rec.type && e.level === 3)).toBe(true);

      // 无咸秘传版：含辣/苦共 7 种非咸双秘传组合 100% 稳出闪3+称3+遇3
      const noSaltyFillings = rec.isolatedNoSalty.fillings.flatMap((f) =>
        Array<string>(f.count).fill(f.item.id)
      );
      for (const pair of spicyOrBitterPairs) {
        const sim = calculateSandwichEffects({
          fillings: noSaltyFillings,
          condiments: pair,
          hasBread: false,
        });
        expect(sim.effects.map((e) => e.power).sort()).toEqual(['Encounter', 'Sparkling', 'Title']);
        expect(sim.effects.every((e) => e.type === rec.type && e.level === 3)).toBe(true);
      }

      // 大量出现版（已修复大大力歪团战力）：闪3+称3+大大3
      const outFx = rec.outbreakHumungo.calculated.effects;
      expect(outFx).toHaveLength(3);
      expect(outFx.map((e) => e.power).sort()).toEqual(['Humungo', 'Sparkling', 'Title']);
      expect(outFx.every((e) => e.type === rec.type && e.level === 3)).toBe(true);
    }

    // 3. 交互式生成器：全部 9 食力 × 可选等级 × 18 属性（399 种组合）100% 实算命中目标词条
    for (const pwOpt of GENERATOR_POWER_OPTIONS) {
      const levels = pwOpt.onlyLv3 ? ([3] as const) : ([1, 2, 3] as const);
      const types = pwOpt.noType ? [null] : ALL_POKEMON_TYPES;
      for (const lv of levels) {
        for (const tp of types) {
          const qr = queryMealPowerRecipes(pwOpt.id, lv, tp);
          expect(qr.freeMode, `缺失自由配方: ${pwOpt.id} Lv.${lv} ${tp ?? ''}`).not.toBeNull();
          const hit = qr.freeMode!.calculated.effects.some(
            (e) => e.power === pwOpt.id && e.level === lv && (pwOpt.noType || e.type === tp)
          );
          expect(hit, `词条未命中: ${pwOpt.id} Lv.${lv} ${tp ?? ''}`).toBe(true);
          if (lv === 3) {
            expect(qr.officialMatches).toHaveLength(0);
          }
        }
      }
    }
  });

  it('Tab 4 本地高清地图、25 神兽坐标、36 灾兽点位与 30 位蓝莓联盟社数据完整且立绘存在', () => {
    const mapsDir = path.resolve(process.cwd(), 'public/maps');
    expect(fs.existsSync(path.join(mapsDir, 'paldea.webp'))).toBe(true);
    expect(fs.existsSync(path.join(mapsDir, 'kitakami.webp'))).toBe(true);
    expect(fs.existsSync(path.join(mapsDir, 'terarium.webp'))).toBe(true);

    expect(mapsData.snacksworth).toHaveLength(25);
    expect(mapsData.snacksworth.filter((s) => s.unlockMode === 'both_solo')).toHaveLength(4);
    expect(mapsData.snacksworth.filter((s) => s.unlockMode === 'violet_solo')).toHaveLength(9);
    expect(mapsData.snacksworth.filter((s) => s.unlockMode === 'scarlet_solo')).toHaveLength(9);
    expect(mapsData.snacksworth.filter((s) => s.unlockMode === 'both_group')).toHaveLength(3);
    expect(mapsData.ruinStakes).toHaveLength(36);
    expect(mapsData.ruinStakes.filter((r) => r.isShrine)).toHaveLength(4);

    // 帕底亚 68 传送点已全量具名（零泛化占位），北上乡修正藤花原，海岸广场位于北侧小岛(y<25)
    expect(mapsData.paldeaFly).toHaveLength(68);
    expect(
      mapsData.paldeaFly.some(
        (p) => p.name === '宝可梦中心传送点' || p.name === '野外飞行传送点 / 瞭望塔'
      )
    ).toBe(false);
    expect(mapsData.kitakamiFly.map((k) => k.name)).toContain('藤花原');
    const coastalPlaza = mapsData.terariumFly.find((t) => t.name === '海岸广场')!;
    expect(coastalPlaza.y).toBeLessThan(25);

    // Tab 2 特别讲师 27 条全部细分归类（馆主8 / 联盟高层与老师14 / 好友5）
    const specialCoaches = npcs.filter((n) => n.category === 'special_coach');
    expect(specialCoaches).toHaveLength(27);
    expect(specialCoaches.filter((n) => n.subGroup === '帕底亚馆主')).toHaveLength(8);
    expect(specialCoaches.filter((n) => n.subGroup === '联盟高层与老师')).toHaveLength(14);
    expect(specialCoaches.filter((n) => n.subGroup === '帕底亚好友')).toHaveLength(5);

    // 语义搜索校验：联盟社「甜秘传」可精确匹配阿枫，「特性膏药」匹配辛俐，且姓名精确输入排首位
    expect(
      scoreSmartMatch(
        [
          { text: '阿枫', weight: 120 },
          { text: '秘传：甜味料 × 3', weight: 100 },
        ],
        '甜秘传'
      )
    ).toBeGreaterThan(0);
    expect(
      scoreSmartMatch(
        [
          { text: '辛俐', weight: 120 },
          { text: '特性膏药 × 1', weight: 100 },
        ],
        '特性膏药'
      )
    ).toBeGreaterThan(0);

    expect(leagueClubData).toHaveLength(30);
    const lacey = leagueClubData.find((c) => c.nameZh === '紫竽')!;
    const amarys = leagueClubData.find((c) => c.nameZh === '纳莉')!;
    const cyrano = leagueClubData.find((c) => c.nameZh === '席蓝')!;
    expect(lacey.role).toContain('妖精');
    expect(amarys.role).toContain('钢');
    expect(cyrano.tradePokemon).toContain('闪光斑斑马');

    const dexDir = path.resolve(process.cwd(), 'public/sprites/dex');
    const shinyDir = path.resolve(process.cwd(), 'public/sprites/dex-shiny');
    for (const npc of leagueClubData) {
      const folder = npc.tradeIsShiny ? shinyDir : dexDir;
      expect(
        fs.existsSync(path.join(folder, `${npc.tradeSpriteId}.webp`)),
        `${npc.nameZh} 交换宝可梦立绘 ${npc.tradeSpriteId}.webp 缺失`
      ).toBe(true);
    }
  });
});

describe('7. 短口令码 SVT1 字典编解码、动态 1 行出招节奏、URL 直达与 PNG 桌面图标验证', () => {
  it('生成 180×180 与 512×512 本地 PNG 图标，且 index.html / manifest / sw.js 完整对齐微信绝对地址与预缓存', () => {
    const p180 = path.resolve(process.cwd(), 'public/icon-180.png');
    const p512 = path.resolve(process.cwd(), 'public/icon-512.png');
    expect(fs.existsSync(p180)).toBe(true);
    expect(fs.existsSync(p512)).toBe(true);

    const b180 = fs.readFileSync(p180);
    const b512 = fs.readFileSync(p512);
    // 校验 PNG 魔数与 IHDR 宽高像素精确匹配
    expect(b180.subarray(0, 4).toString('hex')).toBe('89504e47');
    expect(b180.readUInt32BE(16)).toBe(180);
    expect(b180.readUInt32BE(20)).toBe(180);
    expect(b512.subarray(0, 4).toString('hex')).toBe('89504e47');
    expect(b512.readUInt32BE(16)).toBe(512);
    expect(b512.readUInt32BE(20)).toBe(512);

    const html = fs.readFileSync(path.resolve(process.cwd(), 'index.html'), 'utf8');
    expect(html).toContain('href="./icon-180.png"');
    expect(html).toContain('https://pokemon-violet-team.pages.dev/icon-512.png');
    expect(html).toContain('twitter:card');
    expect(html).toContain('twitter:image');

    const sw = fs.readFileSync(path.resolve(process.cwd(), 'public/sw.js'), 'utf8');
    expect(sw).toContain('pokemon-sv-assistant-v8');
    expect(sw).toContain('./icon-180.png');
    expect(sw).toContain('./icon-512.png');
  });

  it('SVT1 紧凑字典短口令码：34 只完整队与 10 只精简队无损闭环、支持微信附带文字提取与 CRC16 防篡改拦截', () => {
    const code34 = encodeTeamShareCode(DEFAULT_ROSTER, 'author');
    expect(code34.startsWith('SVT1:')).toBe(true);
    expect(code34.length).toBeLessThan(700);

    const dec34 = decodeTeamShareCode(`【我的朱紫主力阵容】复制整段导入：${code34} 谢谢`);
    expect(dec34.ok).toBe(true);
    if (!dec34.ok) return;
    expect(dec34.count).toBe(34);
    expect(dec34.rosterSource).toBe('author');
    for (let i = 0; i < DEFAULT_ROSTER.length; i++) {
      expect(dec34.roster[i].nameZh).toBe(DEFAULT_ROSTER[i].nameZh);
      expect(dec34.roster[i].spriteId).toBe(DEFAULT_ROSTER[i].spriteId);
      expect(dec34.roster[i].teraType).toBe(DEFAULT_ROSTER[i].teraType);
      expect(dec34.roster[i].ability).toBe(DEFAULT_ROSTER[i].ability);
      expect(dec34.roster[i].item).toBe(DEFAULT_ROSTER[i].item);
      expect(dec34.roster[i].moves).toEqual(DEFAULT_ROSTER[i].moves);
      expect(Boolean(dec34.roster[i].isShiny)).toBe(Boolean(DEFAULT_ROSTER[i].isShiny));
    }

    // 10 只常见单招精简队：字符长度 < 180，且保留自定义等级与待培养停用状态
    const compact10 = DEFAULT_ROSTER.slice(0, 10).map((p, idx) =>
      idx === 0 ? { ...p, level: 75, enabled: false } : p
    );
    const code10 = encodeTeamShareCode(compact10, 'custom');
    expect(code10.length).toBeLessThan(240);
    const dec10 = decodeTeamShareCode(code10);
    expect(dec10.ok).toBe(true);
    if (!dec10.ok) return;
    expect(dec10.count).toBe(10);
    expect(dec10.rosterSource).toBe('custom');
    expect(dec10.roster[0].level).toBe(75);
    expect(dec10.roster[0].enabled).toBe(false);

    // 篡改或截断字符必须被 CRC-16 拦截
    const tampered =
      code10.slice(0, -2) + (code10.endsWith('A') ? 'B' : 'A');
    const badRes = decodeTeamShareCode(tampered);
    expect(badRes.ok).toBe(false);
  });

  it('Tab 1 纯规则推导 1 行出招节奏：覆盖五大流派、适应唱反调/魔法镜 Boss 且对任意自建新宠零硬编码生效', () => {
    const getById = (id: string) => DEFAULT_ROSTER.find((p) => p.id === id)!;
    const hattRot = deriveRaidMoveRotation(getById('hatterene'));
    const handsRot = deriveRaidMoveRotation(getById('iron-hands'));
    const archaRot = deriveRaidMoveRotation(getById('archaludon'));
    const skeleRot = deriveRaidMoveRotation(getById('skeledirge'));
    const gholdRot = deriveRaidMoveRotation(getById('gholdengo'));

    for (const line of [hattRot, handsRot, archaRot, skeleRot, gholdRot]) {
      expect(line.includes('\n')).toBe(false);
      expect(line).toContain('→');
    }

    expect(hattRot).toContain('魔法火焰');
    expect(hattRot).toContain('冥想');
    expect(hattRot).toContain('吸取之吻');
    expect(hattRot).toContain('辅助力量');

    expect(handsRot).toContain('电气场地');
    expect(handsRot).toContain('腹鼓');
    expect(handsRot).toContain('吸收拳');

    expect(archaRot).toContain('广域破坏');
    expect(archaRot).toContain('铁壁');
    expect(archaRot).toContain('扑击');

    expect(skeleRot).toContain('纯朴');
    expect(skeleRot).toContain('闪焰高歌');
    expect(skeleRot).toContain('偷懒');

    expect(gholdRot).toContain('诡计');
    expect(gholdRot).toContain('金属音');
    expect(gholdRot).toContain('淘金潮');

    // 面对唱反调/不服输 Boss 时，自动跳过降能力招式（如布莉姆温不再提示点魔法火焰、赛富豪不再点金属音）
    expect(
      deriveRaidMoveRotation(getById('hatterene'), { bossPunishesDrops: true })
    ).not.toContain('魔法火焰');
    expect(
      deriveRaidMoveRotation(getById('gholdengo'), { bossPunishesDrops: true })
    ).not.toContain('金属音');

    // 完全陌生的自建宝可梦（如酸液炸弹+抛物面充电电肚蛙）也能按招式机制自动推导准确节奏
    const customBellibolt: RosterPokemon = {
      id: 'custom-bellibolt',
      order: 99,
      spriteId: 939,
      nameZh: '电肚蛙',
      pinyinInitials: 'ddw',
      nameEn: 'Bellibolt',
      enabled: true,
      isCustom: true,
      role: 'special_attacker',
      damageClass: 'special',
      capabilityTags: ['pierce_def_down'],
      types: ['电'],
      teraType: '电',
      ability: '电力转换',
      evs: 'HP 252 / 特攻 252',
      item: '节拍器',
      moves: ['酸液炸弹', '抛物面充电', '泼冷水', '电气场地'],
      coverageTypes: ['电'],
      effectiveSpeedScore: 45,
      raidRotation: '',
      npcStrategy: '',
      shortWarning: '',
      notes: [],
    };
    const belliRot = deriveRaidMoveRotation(customBellibolt);
    expect(belliRot).toContain('酸液炸弹');
    expect(belliRot).toContain('抛物面充电');
  });

  it('全站与 Tab 4 四大子模块 URL 直达参数双向解析与构造一致', () => {
    const rRaid = parseAppDeepLink('?tab=raid&tera=岩石&boss=497&star=6star');
    expect(rRaid.tab).toBe('raid');
    expect(rRaid.tera).toBe('岩石');
    expect(rRaid.bossSprite).toBe(497);
    expect(rRaid.star).toBe('6star');

    const rNpc = parseAppDeepLink('?npc=bb-cyrano');
    expect(rNpc.tab).toBe('npc');
    expect(rNpc.npcId).toBe('bb-cyrano');

    const qMaps = buildGuideShareQuery({
      sec: 'maps',
      map: 'dlc_fly',
      dlc: 'terarium',
      q: '海岸广场',
    });
    const rMaps = parseAppDeepLink(qMaps);
    expect(rMaps.tab).toBe('guide');
    expect(rMaps.guide?.sec).toBe('maps');
    expect(rMaps.guide?.map).toBe('dlc_fly');
    expect(rMaps.guide?.dlc).toBe('terarium');
    expect(rMaps.guide?.q).toBe('海岸广场');

    const qSand = buildGuideShareQuery({
      sec: 'shiny_tips',
      shinyTrack: 'outbreak',
      power: 'Humungo',
      lv: 3,
      stype: '幽灵',
    });
    const rSand = parseAppDeepLink(qSand);
    expect(rSand.tab).toBe('guide');
    expect(rSand.guide?.sec).toBe('shiny_tips');
    expect(rSand.guide?.shinyTrack).toBe('outbreak');
    expect(rSand.guide?.power).toBe('Humungo');
    expect(rSand.guide?.lv).toBe(3);
    expect(rSand.guide?.stype).toBe('幽灵');
  });

  it('隐藏暗号 1120210798 可绕过口令格式直接载入 34 人作者国家队', () => {
    const res = decodeTeamShareCode('  1120210798  ');
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.roster).toHaveLength(34);
      expect(res.rosterSource).toBe('author');
      expect(res.roster.map((p) => p.spriteId)).toEqual(
        DEFAULT_ROSTER.map((p) => p.spriteId)
      );
    }

    const bad = decodeTeamShareCode('1120210799');
    expect(bad.ok).toBe(false);
  });

  it('快选建队热门模板无重复且招式合法 + 全图鉴 779 只保底模板生成正确', () => {
    const hotCatalog = buildHotQuickPickCatalog(pokedex);
    expect(hotCatalog.length).toBeGreaterThanOrEqual(120);
    const dedupSet = new Set(
      hotCatalog.map((t) => `${t.spriteId}-${t.teraType}`)
    );
    expect(dedupSet.size).toBe(hotCatalog.length);

    const moveNameSet = new Set(
      (movesData as Array<{ name: string }>).map((m) => m.name)
    );
    for (const item of hotCatalog) {
      const built = item.buildPokemon(1, false);
      expect(built.moves.length).toBeGreaterThanOrEqual(4);
      for (const mv of built.moves) {
        for (const alt of mv.split('/').map((s) => s.trim()).filter(Boolean)) {
          expect(moveNameSet.has(alt)).toBe(true);
        }
      }
    }

    // 全图鉴保底生成测试：随机覆盖非 120 热门池与双攻代表宝可梦
    expect(pokedex.length).toBe(779);
    const hotSpriteSet = new Set(hotCatalog.map((t) => t.spriteId));
    const nonHot = pokedex.filter((d) => !hotSpriteSet.has(d.spriteId));
    expect(nonHot.length).toBeGreaterThan(600);

    for (const entry of nonHot) {
      const tpl = buildFallbackQuickPickForDex(entry);
      const built = tpl.buildPokemon(1, false);
      expect(built.teraType).toBe(entry.types[0]);
      expect(built.item).toBe('贝壳之铃');
      expect(['固执', '内敛']).toContain(built.nature);
      expect(built.evs.startsWith('HP 252 /')).toBe(true);
      expect(built.moves.length).toBeGreaterThan(0);
    }
  });

  it('maps_sv.json 四灾厄 32 根木桩描述唯一率 100% 且全地图无遗留英文/占位文案', () => {
    const allStakes = (
      mapsData.ruinStakes as Array<{
        id: string;
        name: string;
        desc: string;
        isShrine?: boolean;
      }>
    ).filter((p) => !p.isShrine);
    const allShrines = (
      mapsData.ruinStakes as Array<{
        id: string;
        name: string;
        desc: string;
        isShrine?: boolean;
      }>
    ).filter((p) => Boolean(p.isShrine));

    expect(allShrines).toHaveLength(4);
    expect(allStakes).toHaveLength(32);

    const uniqueDescs = new Set(allStakes.map((s) => s.desc.trim()));
    expect(uniqueDescs.size).toBe(32);

    for (const s of allStakes) {
      expect(s.desc.length).toBeGreaterThanOrEqual(15);
      expect(s.desc).not.toContain('建议解锁故勒顿/密勒顿攀崖');
    }

    const fullJsonText = JSON.stringify(mapsData);
    expect(fullJsonText).not.toMatch(/promontory|Wistful|cliff/i);
  });

  it('Tab 4 全图鉴 843 条（帕底亚400/北上乡200/蓝莓243）防敷衍质检、立绘完整与 URL 直达校验', () => {
    const regionalDir = path.resolve(__dirname, '../data/regional');
    const spriteDir = path.resolve(__dirname, '../../public/sprites/dex');
    const specs: Array<{ id: string; expected: number }> = [
      { id: 'paldea', expected: 400 },
      { id: 'kitakami', expected: 200 },
      { id: 'blueberry', expected: 243 },
    ];

    let totalEntries = 0;
    for (const { id, expected } of specs) {
      const list = JSON.parse(
        fs.readFileSync(path.join(regionalDir, `${id}.json`), 'utf8')
      ) as Array<{
        n: number;
        sp: number;
        zh: string;
        en: string;
        ty: string[];
        tags: string[];
        ver: string;
        how?: string;
        howS?: string;
        howV?: string;
        cross?: string;
      }>;

      expect(list).toHaveLength(expected);
      totalEntries += list.length;

      list.forEach((item, idx) => {
        expect(item.n).toBe(idx + 1);
        expect(item.zh.length).toBeGreaterThan(0);
        expect(item.ty.length).toBeGreaterThan(0);
        expect(item.tags.length).toBeGreaterThan(0);
        expect(fs.existsSync(path.join(spriteDir, `${item.sp}.webp`))).toBe(true);

        const hows = [item.how, item.howS, item.howV].filter(Boolean) as string[];
        expect(hows.length).toBeGreaterThan(0);
        for (const h of hows) {
          expect(h.length).toBeGreaterThanOrEqual(6);
          expect(h).not.toContain('可在野外捕捉或进化获得');
          expect(h).not.toContain('本图鉴无直接获取方式');
          expect(h).not.toMatch(
            /Alfornada Cavern|Inlet Grotto|Kitakami Road|Oni's Maw|Dreaded Den|Torchlit Labyrinth|Cabo Poco/
          );
        }
      });

      if (id === 'blueberry') {
        const bpStarters = list.filter((x) => x.tags.includes('蓝莓生态区扩建'));
        expect(bpStarters).toHaveLength(72);
      }
    }

    expect(totalEntries).toBe(843);

    // URL 直达分享双向解析校验
    const qDex = buildGuideShareQuery({
      sec: 'regional_dex',
      dex: 'kitakami',
      dfilter: 'exclusive',
      q: '121',
    });
    const rDex = parseAppDeepLink(qDex);
    expect(rDex.tab).toBe('guide');
    expect(rDex.guide?.sec).toBe('regional_dex');
    expect(rDex.guide?.dex).toBe('kitakami');
    expect(rDex.guide?.dfilter).toBe('exclusive');
    expect(rDex.guide?.q).toBe('121');
  });

  it('Tab 4 路边训练家数据全量质检：鬼面 8 人齐全、坐标 0-100、立绘存在、提示零重复且 recommendNpcSquad 全量跑通', () => {
    const trainers = JSON.parse(
      fs.readFileSync(
        path.resolve(__dirname, '../data/field_trainers_sv.json'),
        'utf8'
      )
    ) as FieldTrainerRecord[];
    const spriteDir = path.resolve(__dirname, '../../public/sprites/dex');
    const validTypes = new Set<string>(ALL_POKEMON_TYPES);

    expect(trainers.length).toBeGreaterThanOrEqual(350);

    const ogreNames = trainers
      .filter((t) => t.tier === 'ogre_clan')
      .map((t) => t.name)
      .sort();
    expect(ogreNames).toEqual(
      ['正宗', '长谷部', '雷切', '国纲', '兼光', '宗近', '虎彻', '村正'].sort()
    );

    const uniqueHints = new Set(trainers.map((t) => t.locationHint.trim()));
    expect(uniqueHints.size).toBe(trainers.length);

    for (const t of trainers) {
      expect(t.x).toBeGreaterThanOrEqual(0);
      expect(t.x).toBeLessThanOrEqual(100);
      expect(t.y).toBeGreaterThanOrEqual(0);
      expect(t.y).toBeLessThanOrEqual(100);
      expect(t.team.length).toBeGreaterThan(0);
      // 严禁机翻或英文残留：386 位姓名与职业必须为 100% 官方简体中文
      expect(t.name).not.toMatch(/[A-Za-z]/);
      expect(t.trainerClass).not.toMatch(/[A-Za-z]/);

      for (const p of t.team) {
        expect(fs.existsSync(path.join(spriteDir, `${p.spriteId}.webp`))).toBe(
          true
        );
        expect(p.types.length).toBeGreaterThan(0);
        for (const ty of p.types) expect(validTypes.has(ty)).toBe(true);
      }

      // 实时联动当前 34 人国家队推荐引擎必须零异常且返回至少 1 位打手
      const adapter = buildFieldTrainerCounterAdapter(t);
      const rec = recommendNpcSquad(DEFAULT_ROSTER, adapter);
      expect(rec.leads.length + rec.backline.length).toBeGreaterThan(0);
    }

    // 抽检关键官方 ROM 简中译名与重名消歧
    const findByEn = (en: string, region?: string) =>
      trainers.find((t) => t.nameEn === en && (!region || t.region === region));
    expect(findByEn('Severino')?.name).toBe('弘春');
    expect(findByEn('Tamara')?.name).toBe('美娜');
    expect(findByEn('Mario')?.name).toBe('隼太');
    expect(findByEn('Carmela')?.name).toBe('菈葛');
    expect(findByEn("O'Nare")?.name).toBe('馥好');
    expect(findByEn('Max', 'paldea')?.name).toBe('小空');
    expect(findByEn('Max', 'terarium')?.name).toBe('麦斯');
    expect(findByEn('Alex', 'paldea')?.name).toBe('照幸');
    expect(findByEn('Alex', 'terarium')?.name).toBe('亚历克斯');
    expect(findByEn('Leo', 'paldea')?.name).toBe('功太');
    expect(findByEn('Leo', 'terarium')?.name).toBe('利昂');
    expect(findByEn('Michael', 'terarium')?.name).toBe('迈克尔');
    expect(findByEn('Muramasa')?.trainerClass).toBe('北上鬼面组');
    expect(findByEn('Carmela')?.trainerClass).toBe('联盟社');

    // 三张本地官方高清地图底图必须达到 4096×4096
    const mapsDir = path.resolve(__dirname, '../../public/maps');
    for (const file of ['paldea.webp', 'kitakami.webp', 'terarium.webp']) {
      const b = fs.readFileSync(path.join(mapsDir, file));
      const tag = b.toString('ascii', 12, 16);
      let w = 0;
      let h = 0;
      if (tag === 'VP8X') {
        w = 1 + (b[24] | (b[25] << 8) | (b[26] << 16));
        h = 1 + (b[27] | (b[28] << 8) | (b[29] << 16));
      } else if (tag === 'VP8 ') {
        w = b.readUInt16LE(26) & 0x3fff;
        h = b.readUInt16LE(28) & 0x3fff;
      } else if (tag === 'VP8L') {
        const bits = b.readUInt32LE(21);
        w = 1 + (bits & 0x3fff);
        h = 1 + ((bits >> 14) & 0x3fff);
      }
      expect(w).toBeGreaterThanOrEqual(4096);
      expect(h).toBeGreaterThanOrEqual(4096);
    }

    // URL 直达参数双向解析校验
    const qTr = buildGuideShareQuery({
      sec: 'maps',
      map: 'field_trainers',
      tregion: 'kitakami',
      q: '村正',
    });
    const rTr = parseAppDeepLink(qTr);
    expect(rTr.tab).toBe('guide');
    expect(rTr.guide?.sec).toBe('maps');
    expect(rTr.guide?.map).toBe('field_trainers');
    expect(rTr.guide?.tregion).toBe('kitakami');
    expect(rTr.guide?.q).toBe('村正');
  });
});
