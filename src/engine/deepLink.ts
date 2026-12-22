import { PokemonType, RaidStarLevel } from '../types/pokemon';
import { ALL_POKEMON_TYPES } from './typeChart';
import { GENERATOR_POWER_OPTIONS, GeneratorPowerId } from './sandwichEngine';

export type ActiveTabId = 'raid' | 'npc' | 'roster' | 'guide';
export type GuideSectionId =
  | 'advisor'
  | 'maps'
  | 'league_club'
  | 'shiny_tips'
  | 'regional_dex';
export type RegionalDexId = 'paldea' | 'kitakami' | 'blueberry';
export type RegionalDexFilterId = 'all' | 'exclusive' | 'special';
export type MapTopicId =
  | 'paldea_fly'
  | 'dlc_fly'
  | 'snacksworth'
  | 'ruin_stakes'
  | 'field_trainers';
export type DlcRegionId = 'kitakami' | 'terarium';
export type TrainerRegionId = 'paldea' | 'kitakami' | 'terarium';
export type RuinGroupId = 'wochien' | 'chienpao' | 'tinglu' | 'chiyu';
export type ClubGroupId =
  | 'all'
  | 'blueberry'
  | 'gym'
  | 'league_staff'
  | 'friends';
export type ShinyTrackId = 'isolated' | 'outbreak';

export interface GuideDeepLinkState {
  sec: GuideSectionId;
  solo?: boolean;
  map?: MapTopicId;
  dlc?: DlcRegionId;
  tregion?: TrainerRegionId;
  ruin?: RuinGroupId;
  clubGroup?: ClubGroupId;
  shinyTrack?: ShinyTrackId;
  power?: GeneratorPowerId;
  lv?: 1 | 2 | 3;
  stype?: PokemonType;
  dex?: RegionalDexId;
  dfilter?: RegionalDexFilterId;
  q?: string;
}

export interface AppDeepLinkRoute {
  tab: ActiveTabId;
  tera?: PokemonType;
  bossSprite?: number;
  star?: RaidStarLevel;
  npcId?: string;
  guide?: GuideDeepLinkState;
}

const VALID_GUIDE_SECS = new Set<GuideSectionId>([
  'advisor',
  'maps',
  'league_club',
  'shiny_tips',
  'regional_dex',
]);
const VALID_REGIONAL_DEX = new Set<RegionalDexId>([
  'paldea',
  'kitakami',
  'blueberry',
]);
const VALID_DEX_FILTERS = new Set<RegionalDexFilterId>([
  'all',
  'exclusive',
  'special',
]);
const VALID_MAP_TOPICS = new Set<MapTopicId>([
  'paldea_fly',
  'dlc_fly',
  'snacksworth',
  'ruin_stakes',
  'field_trainers',
]);
const VALID_DLC_REGIONS = new Set<DlcRegionId>(['kitakami', 'terarium']);
const VALID_TRAINER_REGIONS = new Set<TrainerRegionId>([
  'paldea',
  'kitakami',
  'terarium',
]);
const VALID_RUIN_GROUPS = new Set<RuinGroupId>([
  'wochien',
  'chienpao',
  'tinglu',
  'chiyu',
]);
const VALID_CLUB_GROUPS = new Set<ClubGroupId>([
  'all',
  'blueberry',
  'gym',
  'league_staff',
  'friends',
]);
const VALID_POWERS = new Set<string>(
  GENERATOR_POWER_OPTIONS.map((p) => p.id)
);

function isPokemonType(val: string | null): val is PokemonType {
  return Boolean(val && (ALL_POKEMON_TYPES as string[]).includes(val));
}

/**
 * 解析全站 URL 直达参数（Tab 1 太晶坑 / Tab 2 NPC / Tab 4 四大子模块）
 */
export function parseAppDeepLink(searchStr: string): AppDeepLinkRoute {
  try {
    const params = new URLSearchParams(
      searchStr.startsWith('?') ? searchStr : `?${searchStr}`
    );
    const rawTab = params.get('tab');
    const npcId = params.get('npc') ?? undefined;
    const rawSec = params.get('sec');
    const rawMap = params.get('map');
    const rawPower = params.get('power');
    const rawTrack = params.get('track');
    const rawDex = params.get('dex');

    const hasGuideSignal = Boolean(
      rawSec || rawMap || rawPower || rawTrack || rawDex
    );

    let tab: ActiveTabId = 'raid';
    if (
      rawTab === 'raid' ||
      rawTab === 'npc' ||
      rawTab === 'roster' ||
      rawTab === 'guide'
    ) {
      tab = rawTab;
    } else if (hasGuideSignal) {
      tab = 'guide';
    } else if (npcId) {
      tab = 'npc';
    }

    const rawTera = params.get('tera');
    const tera = isPokemonType(rawTera) ? rawTera : undefined;
    const rawBoss = params.get('boss');
    const bossNum = rawBoss ? Number(rawBoss) : NaN;
    const bossSprite =
      Number.isFinite(bossNum) && bossNum > 0 ? bossNum : undefined;
    const rawStar = params.get('star');
    const star: RaidStarLevel | undefined =
      rawStar === '6star' || rawStar === '5star' || rawStar === '34star'
        ? rawStar
        : undefined;

    let guide: GuideDeepLinkState | undefined;
    if (tab === 'guide' || hasGuideSignal) {
      let sec: GuideSectionId = 'advisor';
      if (rawSec && VALID_GUIDE_SECS.has(rawSec as GuideSectionId)) {
        sec = rawSec as GuideSectionId;
      } else if (rawMap) {
        sec = 'maps';
      } else if (rawPower || rawTrack) {
        sec = 'shiny_tips';
      } else if (rawDex) {
        sec = 'regional_dex';
      }

      const map =
        rawMap && VALID_MAP_TOPICS.has(rawMap as MapTopicId)
          ? (rawMap as MapTopicId)
          : undefined;
      const rawDlc = params.get('dlc');
      const dlc =
        rawDlc && VALID_DLC_REGIONS.has(rawDlc as DlcRegionId)
          ? (rawDlc as DlcRegionId)
          : undefined;
      const rawTreg = params.get('tregion');
      const tregion =
        rawTreg && VALID_TRAINER_REGIONS.has(rawTreg as TrainerRegionId)
          ? (rawTreg as TrainerRegionId)
          : undefined;
      const rawRuin = params.get('ruin');
      const ruin =
        rawRuin && VALID_RUIN_GROUPS.has(rawRuin as RuinGroupId)
          ? (rawRuin as RuinGroupId)
          : undefined;

      const rawGroup = params.get('group');
      const clubGroup =
        rawGroup && VALID_CLUB_GROUPS.has(rawGroup as ClubGroupId)
          ? (rawGroup as ClubGroupId)
          : undefined;

      const shinyTrack: ShinyTrackId | undefined =
        rawTrack === 'isolated' || rawTrack === 'outbreak'
          ? rawTrack
          : undefined;
      const power =
        rawPower && VALID_POWERS.has(rawPower)
          ? (rawPower as GeneratorPowerId)
          : undefined;
      const rawLv = Number(params.get('lv'));
      const lv: 1 | 2 | 3 | undefined =
        rawLv === 1 || rawLv === 2 || rawLv === 3 ? rawLv : undefined;
      const rawStype = params.get('stype');
      const stype = isPokemonType(rawStype) ? rawStype : undefined;
      const dex =
        rawDex && VALID_REGIONAL_DEX.has(rawDex as RegionalDexId)
          ? (rawDex as RegionalDexId)
          : undefined;
      const rawDfilter = params.get('dfilter');
      const dfilter =
        rawDfilter && VALID_DEX_FILTERS.has(rawDfilter as RegionalDexFilterId)
          ? (rawDfilter as RegionalDexFilterId)
          : undefined;
      const rawQ = (params.get('q') ?? '').trim();

      guide = {
        sec,
        solo: params.get('solo') === '1',
        map,
        dlc,
        tregion,
        ruin,
        clubGroup,
        shinyTrack,
        power,
        lv,
        stype,
        dex,
        dfilter,
        q: rawQ || undefined,
      };
    }

    return { tab, tera, bossSprite, star, npcId, guide };
  } catch {
    return { tab: 'raid' };
  }
}

/**
 * 构建 Tab 4 当前子功能状态的精简直达参数串（如 ?tab=guide&sec=maps&map=snacksworth）
 */
export function buildGuideShareQuery(state: GuideDeepLinkState): string {
  const params = new URLSearchParams();
  params.set('tab', 'guide');
  params.set('sec', state.sec);

  if (state.sec === 'advisor') {
    if (state.solo) params.set('solo', '1');
  } else if (state.sec === 'maps') {
    if (state.map && state.map !== 'paldea_fly') params.set('map', state.map);
    if (state.map === 'dlc_fly' && state.dlc && state.dlc !== 'kitakami') {
      params.set('dlc', state.dlc);
    }
    if (
      state.map === 'field_trainers' &&
      state.tregion &&
      state.tregion !== 'paldea'
    ) {
      params.set('tregion', state.tregion);
    }
    if (state.map === 'ruin_stakes' && state.ruin) {
      params.set('ruin', state.ruin);
    }
    if (state.q?.trim()) params.set('q', state.q.trim());
  } else if (state.sec === 'league_club') {
    if (state.clubGroup && state.clubGroup !== 'all') {
      params.set('group', state.clubGroup);
    }
    if (state.q?.trim()) params.set('q', state.q.trim());
  } else if (state.sec === 'shiny_tips') {
    if (state.shinyTrack && state.shinyTrack !== 'isolated') {
      params.set('track', state.shinyTrack);
    }
    if (state.power) params.set('power', state.power);
    if (state.lv) params.set('lv', String(state.lv));
    if (state.stype && state.power !== 'Egg') params.set('stype', state.stype);
    if (state.q?.trim()) params.set('q', state.q.trim());
  } else if (state.sec === 'regional_dex') {
    if (state.dex && state.dex !== 'paldea') params.set('dex', state.dex);
    if (state.dfilter && state.dfilter !== 'all') {
      params.set('dfilter', state.dfilter);
    }
    if (state.q?.trim()) params.set('q', state.q.trim());
  }

  return `?${params.toString()}`;
}
