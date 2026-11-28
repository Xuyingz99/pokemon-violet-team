import { OgerponMaskMode, PokemonType, RosterPokemon } from '../types/pokemon';

export interface OgerponMaskSpec {
  key: Exclude<OgerponMaskMode, 'auto'>;
  shortLabel: string;
  fullName: string;
  spriteKey: string;
  spriteId: number;
  types: PokemonType[];
  teraType: PokemonType;
  ability: string;
  item: string;
  coverageTypes: PokemonType[];
  raidRotation: string;
  npcStrategy: string;
  shortWarning: string;
  notes: string[];
}

export const OGERPON_MASKS: Record<
  Exclude<OgerponMaskMode, 'auto'>,
  OgerponMaskSpec
> = {
  teal: {
    key: 'teal',
    shortLabel: '碧草面具',
    fullName: '厄诡椪(碧草)',
    spriteKey: 'ogerpon-teal',
    spriteId: 1017,
    types: ['草'],
    teraType: '草',
    ability: '不服输',
    item: '贝壳之铃',
    coverageTypes: ['草'],
    raidRotation:
      '不装面具道具改带贝壳之铃 → 剑舞强化 → 木角/草系棘藤棒高暴击边打边回满血 → 开草太晶(速度+1)贯通水/地/岩坑。',
    npcStrategy:
      '110高速纯草核心，免疫蘑菇孢子/催眠粉，不服输反制敌方威吓降攻。',
    shortWarning: '草系免孢子催眠粉，唯一可携带贝壳之铃的面具形态',
    notes: [
      '碧草形态无需携带面具道具，可合法携带贝壳之铃获得最强续航',
      '太晶前特性「不服输」反制威吓与降能力；开草太晶后变「面影辉映」提升 1 级速度',
      '草属性天然免疫蘑菇孢子、催眠粉、愤怒粉',
    ],
  },
  wellspring: {
    key: 'wellspring',
    shortLabel: '水井面具',
    fullName: '厄诡椪(水井)',
    spriteKey: 'ogerpon-wellspring',
    spriteId: 10273,
    types: ['草', '水'],
    teraType: '水',
    ability: '储水',
    item: '水井面具',
    coverageTypes: ['水', '草'],
    raidRotation:
      '战前携带「水井面具」(全招式威力×1.2) → 剑舞强化 → 水系棘藤棒主攻、掉血用木角吸取续航 → 开水太晶(特防+1)强拆火/地/岩坑。',
    npcStrategy:
      '草+水优秀联防且免疫水系与粉末招，水系棘藤棒+木角双本打击面极广。',
    shortWarning: '绑定水井面具无贝壳之铃，需靠木角回血；开太晶后失去储水变特防+1',
    notes: [
      '水井面具使自身全部招式威力 ×1.2，且棘藤棒变为水属性（100威力高暴击）',
      '太晶前特性「储水」完全免疫水系并回血；注意开启水太晶后会变为「面影辉映」+1 特防（不再免水）',
      '草+水抵消了水弱草、草弱火/冰的弱点（火/冰打草水均为 1× 等倍！仅弱毒/飞/虫）',
    ],
  },
  hearthflame: {
    key: 'hearthflame',
    shortLabel: '火灶面具',
    fullName: '厄诡椪(火灶)',
    spriteKey: 'ogerpon-hearthflame',
    spriteId: 10274,
    types: ['草', '火'],
    teraType: '火',
    ability: '破格',
    item: '火灶面具',
    coverageTypes: ['火', '草'],
    raidRotation:
      '战前携带「火灶面具」(全招式威力×1.2) → 剑舞强化 → 火系棘藤棒爆发、残血用木角吸血 → 开火太晶瞬间额外再+1级物攻秒杀草/冰/钢/虫坑！',
    npcStrategy:
      '破格无视敌方引火/飘浮/纯朴/结实/多重鳞片/画皮！开火太晶自带+1物攻秒人核弹。',
    shortWarning: '破格无视敌方纯朴/厚脂肪/结实/引火；绑定面具需靠木角续航',
    notes: [
      '火灶面具全招式威力 ×1.2，棘藤棒变为火属性，且草+火自身免疫鬼火烧伤与孢子粉',
      '太晶前特性「破格」可直接无视 Boss 的纯朴、厚脂肪、耐热、引火、黄金之躯、结实与多重鳞片！',
      '开启火太晶后特性变为「面影辉映」直接提升 1 级物攻（注意开太晶后不再具破格，打纯朴/引火 Boss 可不开太晶站撸）',
    ],
  },
  cornerstone: {
    key: 'cornerstone',
    shortLabel: '础石面具',
    fullName: '厄诡椪(础石)',
    spriteKey: 'ogerpon-cornerstone',
    spriteId: 10275,
    types: ['草', '岩石'],
    teraType: '岩石',
    ability: '结实',
    item: '础石面具',
    coverageTypes: ['岩石', '草'],
    raidRotation:
      '战前携带「础石面具」(全招式威力×1.2) → 剑舞强化 → 100%命中岩石系棘藤棒主攻、木角回血 → 开岩石太晶(物防+1)击穿火/冰/飞/虫坑。',
    npcStrategy:
      '自带结实气势披带效果，100%命中岩石棘藤棒稳定狙杀飞行/火/冰主力。',
    shortWarning: '棘藤棒变100%命中岩石招；绑定面具需靠木角回血',
    notes: [
      '础石面具全招式威力 ×1.2，棘藤棒变为罕见的 100% 命中高暴击物理岩石招式',
      '草+岩石互相抵消了草弱火与岩石弱水/草（火/水/草打础石厄诡椪均为 1× 等倍！弱冰/斗/虫/钢）',
      '太晶前「结实」满血防秒杀；开岩石太晶后变「面影辉映」提升 1 级物防',
    ],
  },
};

/**
 * 将厄诡椪按指定面具生成完整实战形态对象
 */
export function materializeOgerponMask(
  baseOgerpon: RosterPokemon,
  maskKey: Exclude<OgerponMaskMode, 'auto'>
): RosterPokemon {
  const spec = OGERPON_MASKS[maskKey];
  const caps = [...(baseOgerpon.capabilityTags ?? [])];
  if (maskKey === 'hearthflame' && !caps.includes('burn_immune')) {
    caps.push('burn_immune');
  }
  return {
    ...baseOgerpon,
    id: maskKey === 'teal' ? baseOgerpon.id : `ogerpon-${maskKey}`,
    spriteId: spec.spriteId,
    nameZh: spec.fullName,
    types: spec.types,
    teraType: spec.teraType,
    ability: spec.ability,
    item: spec.item,
    coverageTypes: spec.coverageTypes,
    capabilityTags: caps,
    ogerponMaskMode: maskKey,
    raidRotation: spec.raidRotation,
    npcStrategy: spec.npcStrategy,
    shortWarning: spec.shortWarning,
    notes: spec.notes,
  };
}

/**
 * 展开队伍名单：若厄诡椪设为 auto（智能换面具），展开为 4 种面具候选供引擎评分后仅保留最高分的那 1 种面具！
 */
export function expandRosterForEvaluation(
  roster: RosterPokemon[]
): RosterPokemon[] {
  const expanded: RosterPokemon[] = [];
  for (const p of roster) {
    if (!p.enabled) continue;
    if (p.id === 'ogerpon-teal') {
      const mode = p.ogerponMaskMode ?? 'auto';
      if (mode === 'auto') {
        expanded.push(
          materializeOgerponMask(p, 'teal'),
          materializeOgerponMask(p, 'wellspring'),
          materializeOgerponMask(p, 'hearthflame'),
          materializeOgerponMask(p, 'cornerstone')
        );
      } else {
        expanded.push(materializeOgerponMask(p, mode));
      }
    } else {
      expanded.push(p);
    }
  }
  return expanded;
}

export function isOgerponVariantId(id: string): boolean {
  return id === 'ogerpon-teal' || id.startsWith('ogerpon-');
}
