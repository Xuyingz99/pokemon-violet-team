import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  EyeOff,
  Filter,
  Gift,
  HeartHandshake,
  Map as MapIcon,
  Plus,
  RotateCcw,
  Search,
  Share2,
  Sparkles,
  TrendingUp,
  X,
} from 'lucide-react';
import { GameVersion, PokemonType, RosterPokemon } from '../types/pokemon';
import {
  DynamicReinforcementItem,
  analyzeTeamGapsAndRecommend,
} from '../engine/gapAdvisorEngine';
import {
  DlcRegionId,
  GuideDeepLinkState,
  MapTopicId,
  RegionalDexFilterId,
  RegionalDexId,
  RuinGroupId,
  TrainerRegionId,
  buildGuideShareQuery,
} from '../engine/deepLink';
import { GeneratorPowerId } from '../engine/sandwichEngine';
import { scoreSmartMatch } from '../engine/search';
import leagueClubData from '../data/league_club_30.json';
import { InteractiveMapViewer } from './InteractiveMapViewer';
import { PokemonAvatar } from './PokemonAvatar';
import { RegionalDexStudio } from './RegionalDexStudio';
import { SandwichStudio } from './SandwichStudio';
import { TypeBadge } from './TypeBadge';

type GuideSection =
  | 'advisor'
  | 'maps'
  | 'league_club'
  | 'shiny_tips'
  | 'regional_dex';
type ClubGroupFilter = 'all' | 'blueberry' | 'gym' | 'league_staff' | 'friends';

interface LeagueClubNpcEntry {
  id: string;
  nameZh: string;
  group: 'blueberry' | 'gym' | 'league_staff' | 'friends';
  groupLabel: string;
  role: string;
  unlockCondition: string;
  firstWinGift: string;
  repeatReward: string;
  tradePokemon: string;
  tradeSpriteId: number;
  tradeIsShiny?: boolean;
  easterEggPartners: string[];
  note: string;
  pinyinInitials?: string;
}

const LEAGUE_CLUB_NPCS = leagueClubData as LeagueClubNpcEntry[];
const CLUB_BY_ID = new Map(LEAGUE_CLUB_NPCS.map((n) => [n.id, n]));

interface GuideTabProps {
  roster: RosterPokemon[];
  gameVersion: GameVersion;
  dismissedAdvisorIds: string[];
  initialRoute?: GuideDeepLinkState;
  onDismissAdvisor: (id: string) => void;
  onResetDismissedAdvisor: () => void;
  onAddAdvisorCandidate: (rec: DynamicReinforcementItem) => void;
}

export const GuideTab: React.FC<GuideTabProps> = ({
  roster,
  gameVersion,
  dismissedAdvisorIds,
  initialRoute,
  onDismissAdvisor,
  onResetDismissedAdvisor,
  onAddAdvisorCandidate,
}) => {
  const startSection: GuideSection = initialRoute?.sec ?? 'advisor';
  const [section, setSection] = useState<GuideSection>(startSection);
  const [visitedSections, setVisitedSections] = useState<Set<GuideSection>>(
    () => new Set<GuideSection>([startSection])
  );
  const [sectionQueries, setSectionQueries] = useState<{
    maps: string;
    league_club: string;
    shiny_tips: string;
    regional_dex: string;
  }>(() => ({
    maps: startSection === 'maps' ? initialRoute?.q ?? '' : '',
    league_club: startSection === 'league_club' ? initialRoute?.q ?? '' : '',
    shiny_tips: startSection === 'shiny_tips' ? initialRoute?.q ?? '' : '',
    regional_dex: startSection === 'regional_dex' ? initialRoute?.q ?? '' : '',
  }));
  const [clubGroup, setClubGroup] = useState<ClubGroupFilter>(
    initialRoute?.clubGroup ?? 'all'
  );
  const [highlightedNpcId, setHighlightedNpcId] = useState<string | null>(null);
  const [onlySoloCatchable, setOnlySoloCatchable] = useState(
    Boolean(initialRoute?.solo)
  );
  const [showGapDetails, setShowGapDetails] = useState(false);
  const [advisorToast, setAdvisorToast] = useState<string | null>(null);
  const [linkCopied, setLinkCopied] = useState(false);

  const [mapShareState, setMapShareState] = useState<{
    map: MapTopicId;
    dlc: DlcRegionId;
    tregion?: TrainerRegionId;
    ruin?: RuinGroupId;
  }>({
    map: initialRoute?.map ?? 'paldea_fly',
    dlc: initialRoute?.dlc ?? 'kitakami',
    tregion: initialRoute?.tregion ?? 'paldea',
    ruin: initialRoute?.ruin,
  });

  const [sandwichShareState, setSandwichShareState] = useState<{
    shinyTrack: 'isolated' | 'outbreak';
    power: GeneratorPowerId;
    lv: 1 | 2 | 3;
    stype: PokemonType;
  }>({
    shinyTrack: initialRoute?.shinyTrack ?? 'isolated',
    power: initialRoute?.power ?? 'Encounter',
    lv: initialRoute?.lv ?? 2,
    stype: initialRoute?.stype ?? '超能',
  });

  const [regionalDexShareState, setRegionalDexShareState] = useState<{
    dex: RegionalDexId;
    dfilter: RegionalDexFilterId;
  }>({
    dex: initialRoute?.dex ?? 'paldea',
    dfilter: initialRoute?.dfilter ?? 'all',
  });

  const handleCopyGuideLink = async () => {
    const queryStr = buildGuideShareQuery({
      sec: section,
      solo: onlySoloCatchable,
      map: mapShareState.map,
      dlc: mapShareState.dlc,
      tregion: mapShareState.tregion,
      ruin: mapShareState.ruin,
      clubGroup,
      shinyTrack: sandwichShareState.shinyTrack,
      power: sandwichShareState.power,
      lv: sandwichShareState.lv,
      stype: sandwichShareState.stype,
      dex: regionalDexShareState.dex,
      dfilter: regionalDexShareState.dfilter,
      q: section === 'advisor' ? undefined : sectionQueries[section],
    });
    const url = `${window.location.origin}${window.location.pathname}${queryStr}`;
    try {
      await navigator.clipboard.writeText(url);
      setLinkCopied(true);
      setTimeout(() => setLinkCopied(false), 1800);
    } catch {
      // Ignore clipboard fallback
    }
  };

  const activeQuery = section === 'advisor' ? '' : sectionQueries[section];
  const setActiveQuery = (nextVal: string) => {
    if (section === 'advisor') return;
    setSectionQueries((prev) => ({ ...prev, [section]: nextVal }));
  };

  const handleSelectSection = (nextSec: GuideSection) => {
    if (nextSec === section) return;
    setVisitedSections((prev) => {
      if (prev.has(nextSec)) return prev;
      const next = new Set(prev);
      next.add(nextSec);
      return next;
    });
    setSection(nextSec);
  };

  // 实时读取当前「我的队伍」数组 + 顶部学院版本 + 用户自主屏蔽列表 + 单人可抓开关，按纯补短板客观公式重算
  const gapReport = useMemo(
    () =>
      analyzeTeamGapsAndRecommend(
        roster,
        gameVersion,
        dismissedAdvisorIds,
        5,
        onlySoloCatchable
      ),
    [roster, gameVersion, dismissedAdvisorIds, onlySoloCatchable]
  );

  const clubQuery = sectionQueries.league_club.trim();

  const filteredClubNpcs = useMemo(() => {
    // 有搜索词时自动穿透当前分组限制，并在 30 人中按权重精确排序，确保名字/礼物/交换宠直出首位
    if (!clubQuery) {
      return LEAGUE_CLUB_NPCS.filter(
        (npc) => clubGroup === 'all' || npc.group === clubGroup
      );
    }

    const scored: { npc: LeagueClubNpcEntry; score: number }[] = [];
    for (const npc of LEAGUE_CLUB_NPCS) {
      const pyParts = (npc.pinyinInitials ?? '').split(',');
      const partnerNames = npc.easterEggPartners
        .map((pid) => CLUB_BY_ID.get(pid)?.nameZh ?? '')
        .join(' ');
      const score = scoreSmartMatch(
        [
          { text: npc.nameZh, weight: 120, pinyin: pyParts[0] },
          { text: npc.firstWinGift, weight: 100, pinyin: pyParts[1] },
          { text: npc.tradePokemon, weight: 95, pinyin: pyParts[2] },
          { text: npc.role, weight: 75, pinyin: pyParts[3] },
          {
            text: `${npc.groupLabel} ${npc.unlockCondition} ${npc.repeatReward}`,
            weight: 65,
          },
          { text: npc.note, weight: 50 },
          { text: partnerNames, weight: 25 },
        ],
        clubQuery
      );
      if (score > 0) scored.push({ npc, score });
    }

    scored.sort((a, b) => b.score - a.score);
    return scored.map((s) => s.npc);
  }, [clubGroup, clubQuery]);

  const highlightedPartnerIds = useMemo(() => {
    if (!highlightedNpcId) return new Set<string>();
    const npc = CLUB_BY_ID.get(highlightedNpcId);
    return new Set(npc ? [npc.id, ...npc.easterEggPartners] : []);
  }, [highlightedNpcId]);

  return (
    <div className="space-y-3 pb-6">
      {advisorToast && (
        <div className="fixed top-14 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-[var(--academy-primary)] text-white text-xs font-medium shadow-md">
          {advisorToast}
        </div>
      )}

      {/* 顶部快速攻略子模块导航 + 搜索 */}
      <section className="rotom-card p-3 space-y-2.5">
        <div className="grid grid-cols-5 gap-1">
          {[
            { id: 'advisor' as const, label: '动态补强', Icon: TrendingUp },
            { id: 'maps' as const, label: '高清地图', Icon: MapIcon },
            { id: 'league_club' as const, label: '联盟社', Icon: Gift },
            { id: 'shiny_tips' as const, label: '刷闪秘籍', Icon: Sparkles },
            { id: 'regional_dex' as const, label: '全图鉴', Icon: BookOpen },
          ].map(({ id, label, Icon }) => {
            const active = section === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => handleSelectSection(id)}
                className={`py-2 px-0.5 rounded-xl text-[10.5px] sm:text-[11px] font-semibold flex flex-col items-center justify-center gap-1 whitespace-nowrap transition ${
                  active
                    ? 'bg-[var(--academy-primary)] text-white shadow-sm'
                    : 'bg-slate-100/90 dark:bg-[#121524] text-slate-600 dark:text-slate-300'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>

        {section !== 'advisor' && (
          <div className="flex items-center gap-1.5">
            <div className="relative flex-1 min-w-0">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={activeQuery}
                onChange={(e) => setActiveQuery(e.target.value)}
                placeholder={
                  section === 'maps'
                    ? '搜索点位/神兽/训练家职业（如 改太晶 / 驯龙 / 商务人士 / 村正）...'
                    : section === 'league_club'
                      ? '搜索 30 位 NPC、甜秘传、特性膏药、交换宠（如 青木 / 甜秘传）...'
                      : section === 'regional_dex'
                        ? '搜索图鉴号(#138 / 036)、中文名或拼音（如 赛富豪 / sfh / 铝钢桥龙）...'
                        : '搜索刷闪属性、食材或秘传（如 幽灵 / 酪梨 / 豆腐）...'
                }
                className="w-full pl-9 pr-8 py-2 rounded-xl text-xs bg-slate-100/80 dark:bg-[#111422] border border-transparent focus:border-[var(--academy-primary)]/60 focus:bg-white dark:focus:bg-[#191d2e] focus:outline-none"
              />
              {activeQuery && (
                <button
                  type="button"
                  onClick={() => setActiveQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={handleCopyGuideLink}
              title="复制当前攻略子页直达链接"
              className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl text-[11px] font-medium bg-slate-100/85 dark:bg-[#111422] text-slate-600 dark:text-slate-300 hover:text-[var(--academy-text)] shrink-0 transition"
            >
              {linkCopied ? (
                <Check className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <Share2 className="w-3.5 h-3.5" />
              )}
              <span>{linkCopied ? '已复制' : '分享'}</span>
            </button>
          </div>
        )}
      </section>

      {/* ==================== 模块 1：队伍实时动态补强推荐引擎（保活切换不重置） ==================== */}
      {visitedSections.has('advisor') && (
        <div className={section === 'advisor' ? 'space-y-3' : 'hidden space-y-3'}>
          {/* 合并后的极简队伍体检摘要卡（18属性与机制明细默认折叠收起） */}
          <section className="rotom-card p-3 space-y-2">
            <div className="flex items-start justify-between gap-2">
              <div className="text-xs leading-relaxed">
                <span className="font-bold text-[var(--academy-text)]">
                  {gapReport.academyLabel}
                </span>
                <span className="mx-1.5 text-slate-300 dark:text-slate-600">｜</span>
                <span className="text-slate-600 dark:text-slate-300">
                  现役 {gapReport.enabledCount} 只 · 补强缺口：
                  <strong className="font-semibold text-slate-900 dark:text-white">
                    {gapReport.priorityGapLabels.length > 0
                      ? gapReport.priorityGapLabels.join(' · ')
                      : '核心赛道齐备'}
                  </strong>
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowGapDetails((v) => !v)}
                className="inline-flex items-center gap-0.5 text-[11px] font-medium text-[var(--academy-text)] shrink-0 px-1.5 py-0.5 rounded bg-[var(--academy-soft-bg)]"
              >
                <span>{showGapDetails ? '收起' : '明细'}</span>
                {showGapDetails ? (
                  <ChevronUp className="w-3 h-3" />
                ) : (
                  <ChevronDown className="w-3 h-3" />
                )}
              </button>
            </div>

            {showGapDetails && (
              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                  <div className="p-2 rounded-xl bg-slate-50/90 dark:bg-[#141728] border border-slate-200/70 dark:border-slate-800 space-y-1">
                    <div className="font-semibold text-slate-700 dark:text-slate-200">
                      物攻 / 扑击 0 覆盖
                    </div>
                    {gapReport.physicalZeroTypes.length === 0 ? (
                      <p className="text-emerald-600 dark:text-emerald-400">
                        全 18 属性已完整覆盖！
                      </p>
                    ) : (
                      <div className="flex flex-wrap gap-1">
                        {gapReport.physicalZeroTypes.map((t) => (
                          <TypeBadge key={t} type={t} size="xs" />
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="p-2 rounded-xl bg-slate-50/90 dark:bg-[#141728] border border-slate-200/70 dark:border-slate-800 space-y-1">
                    <div className="font-semibold text-slate-700 dark:text-slate-200">
                      特攻端 0 覆盖
                    </div>
                    {gapReport.specialZeroTypes.length === 0 ? (
                      <p className="text-emerald-600 dark:text-emerald-400">
                        全 18 属性已完整覆盖！
                      </p>
                    ) : (
                      <div className="flex flex-wrap gap-1">
                        {gapReport.specialZeroTypes.map((t) => (
                          <TypeBadge key={t} type={t} size="xs" />
                        ))}
                      </div>
                    )}
                    {gapReport.mitigatedTypes.length > 0 && (
                      <p className="text-[10px] text-slate-400 dark:text-slate-500">
                        注：{gapReport.mitigatedTypes.join('/')} 已有扑击或防降攻打手，权重自动折半
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap gap-1">
                  {gapReport.mechanismStatus.map((ms) => (
                    <span
                      key={ms.id}
                      className={`px-2 py-0.5 rounded-md text-[10px] font-medium border ${
                        ms.teamCount <= 1
                          ? 'bg-amber-50 dark:bg-amber-950/35 text-amber-800 dark:text-amber-300 border-amber-200/80 dark:border-amber-800/50'
                          : 'bg-slate-100/80 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 border-slate-200/70 dark:border-slate-700'
                      }`}
                    >
                      {ms.label}：{ms.teamCount}只
                    </span>
                  ))}
                </div>
              </div>
            )}
          </section>

          {/* 动态 Top 1-5 推荐卡片 */}
          <section className="space-y-2">
            <div className="flex items-center justify-between gap-2 px-1 flex-wrap">
              <h3 className="text-xs font-semibold text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                <span className="rotom-bar" />
                <span>纯补短板客观推荐 Top {gapReport.recommendations.length}</span>
              </h3>
              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  type="button"
                  onClick={() => setOnlySoloCatchable((v) => !v)}
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border transition ${
                    onlySoloCatchable
                      ? 'bg-[var(--academy-primary)] text-white border-transparent shadow-sm'
                      : 'bg-white/90 dark:bg-[#181b2e] text-slate-600 dark:text-slate-300 border-slate-200/80 dark:border-slate-700'
                  }`}
                  title="默认关闭以保持全池客观排名；开启后仅保留本版单机可捕捉的宝可梦并自动递补满 Top 5"
                >
                  <Filter className="w-2.5 h-2.5" />
                  <span>仅看本版单人可抓</span>
                </button>
                <button
                  type="button"
                  onClick={handleCopyGuideLink}
                  title="复制动态补强页直达链接"
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-white/90 dark:bg-[#181b2e] text-slate-600 dark:text-slate-300 border border-slate-200/80 dark:border-slate-700 hover:text-[var(--academy-text)]"
                >
                  {linkCopied ? (
                    <Check className="w-2.5 h-2.5 text-emerald-600" />
                  ) : (
                    <Share2 className="w-2.5 h-2.5" />
                  )}
                  <span>{linkCopied ? '已复制' : '分享'}</span>
                </button>
                {dismissedAdvisorIds.length > 0 && (
                  <button
                    type="button"
                    onClick={onResetDismissedAdvisor}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-slate-200/80 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-300/80"
                  >
                    <RotateCcw className="w-3 h-3" />
                    恢复已忽略({dismissedAdvisorIds.length})
                  </button>
                )}
              </div>
            </div>

            {gapReport.recommendations.length === 0 ? (
              <div className="rotom-card p-4 text-center space-y-2">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {onlySoloCatchable
                    ? '当前启用「仅看本版单人可抓」筛选下已无待补强候选，可关闭筛选查看需联机/HOME 补强项。'
                    : '当前队伍对 18 属性与 5 项稀缺机制均已无明显短板，或剩余候选已被暂不考虑。'}
                </p>
                <div className="flex items-center justify-center gap-2">
                  {onlySoloCatchable && (
                    <button
                      type="button"
                      onClick={() => setOnlySoloCatchable(false)}
                      className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-[var(--academy-soft-bg)] text-[var(--academy-text)] border border-[var(--academy-soft-border)]"
                    >
                      显示全部获取渠道
                    </button>
                  )}
                  <button
                  type="button"
                  onClick={handleCopyGuideLink}
                  title="复制动态补强页直达链接"
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-white/90 dark:bg-[#181b2e] text-slate-600 dark:text-slate-300 border border-slate-200/80 dark:border-slate-700 hover:text-[var(--academy-text)]"
                >
                  {linkCopied ? (
                    <Check className="w-2.5 h-2.5 text-emerald-600" />
                  ) : (
                    <Share2 className="w-2.5 h-2.5" />
                  )}
                  <span>{linkCopied ? '已复制' : '分享'}</span>
                </button>
                {dismissedAdvisorIds.length > 0 && (
                    <button
                      type="button"
                      onClick={onResetDismissedAdvisor}
                      className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200"
                    >
                      恢复已忽略 ({dismissedAdvisorIds.length})
                    </button>
                  )}
                </div>
              </div>
            ) : (
              gapReport.recommendations.map((rec, idx) => {
                const { candidate, obtainInfo, types, breakdown } = rec;
                const candCleanName = candidate.nameZh.replace(/（.*?）$/g, '');
                const existingInRoster = roster.find(
                  (r) =>
                    (r.spriteId && r.spriteId === candidate.spriteId && r.teraType === candidate.teraType) ||
                    r.nameZh.replace(/^闪光|^最强/, '') === candCleanName
                );
                const obtainBadgeCls =
                  obtainInfo.tier === 'solo'
                    ? 'bg-emerald-500/12 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300 border-emerald-500/30'
                    : obtainInfo.tier === 'union_circle'
                      ? 'bg-amber-500/15 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300 border-amber-500/35'
                      : 'bg-purple-500/12 text-purple-700 dark:bg-purple-500/20 dark:text-purple-300 border-purple-500/30';
                const obtainDotCls =
                  obtainInfo.tier === 'solo'
                    ? 'bg-emerald-500'
                    : obtainInfo.tier === 'union_circle'
                      ? 'bg-amber-500'
                      : 'bg-purple-500';
                return (
                  <div
                    key={candidate.id}
                    className="rotom-card p-3 space-y-2 border-l-[3.5px] border-l-[var(--academy-primary)]"
                  >
                    <div className="flex items-start gap-2.5">
                      <PokemonAvatar
                        spriteId={candidate.spriteId}
                        nameZh={candidate.nameZh}
                        accentType={candidate.teraType}
                        size="md"
                      />
                      <div className="flex-1 min-w-0 space-y-1">
                        <div className="flex items-center justify-between gap-1.5 flex-wrap">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-xs font-mono font-bold text-slate-400">
                              0{idx + 1}
                            </span>
                            <span className="font-bold text-sm text-slate-900 dark:text-white">
                              {candidate.nameZh}
                            </span>
                            {types.map((t) => (
                              <TypeBadge key={t} type={t} size="xs" />
                            ))}
                            <TypeBadge type={candidate.teraType} isTera size="xs" />
                          </div>

                          <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-[var(--academy-soft-bg)] text-[var(--academy-text)] border border-[var(--academy-soft-border)] shrink-0">
                            综合 {breakdown.totalScore} 分
                          </span>
                        </div>

                        {/* 随学院版本动态变化的 3 级获取门槛徽章 + 评分依据透明化标签 */}
                        <div className="flex flex-wrap gap-1 pt-0.5">
                          <span
                            className={`inline-flex items-center gap-1 px-1.5 py-[1px] rounded text-[10px] font-semibold border ${obtainBadgeCls}`}
                          >
                            <span className={`w-1.5 h-1.5 rounded-full ${obtainDotCls}`} />
                            <span>{obtainInfo.label}</span>
                          </span>
                          <span className="px-1.5 py-[1px] rounded text-[10px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                            {rec.trackLabel}
                          </span>
                          {breakdown.tags.map((t, tIdx) => (
                            <span
                              key={tIdx}
                              className={`px-1.5 py-[1px] rounded text-[10px] font-medium ${
                                t.kind === 'pos'
                                  ? 'bg-emerald-500/12 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300'
                                  : t.kind === 'neg'
                                    ? 'bg-rose-500/12 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300'
                                    : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                              }`}
                            >
                              {t.label}
                            </span>
                          ))}
                        </div>

                        {/* 精简推荐理由（最多保留 2 条关键原因，不与标签重复啰嗦） */}
                        <div className="space-y-0.5">
                          {rec.dynamicReasons.slice(0, 2).map((reason, rIdx) => (
                            <div
                              key={rIdx}
                              className="text-[11px] text-slate-600 dark:text-slate-300"
                            >
                              • {reason}
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* 紧凑两行培养方案 + 底部操作栏（＋入队默认待培养 / 暂不考虑） */}
                    <div className="px-2.5 py-2 rounded-xl bg-slate-50/90 dark:bg-[#141728] border border-slate-200/70 dark:border-slate-800 space-y-1.5 text-[11px]">
                      <div className="text-slate-600 dark:text-slate-300">
                        {candidate.ability} · {candidate.nature} · {candidate.evs} · {candidate.item}
                      </div>
                      <div className="flex items-center justify-between gap-2 flex-wrap pt-0.5">
                        <span className="font-medium text-slate-800 dark:text-slate-100">
                          配招：{candidate.moves.join(' · ')}
                        </span>
                        <div className="flex items-center gap-1.5 shrink-0 ml-auto">
                          {existingInRoster ? (
                            <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-emerald-500/10 text-emerald-700 dark:text-emerald-300">
                              <Check className="w-3 h-3" />
                              {existingInRoster.enabled ? '已在队' : '已在队(待培养)'}
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                onAddAdvisorCandidate(rec);
                                setAdvisorToast(
                                  `已将「${candidate.nameZh}」加入我的队伍（待培养）`
                                );
                                setTimeout(() => setAdvisorToast(null), 2600);
                              }}
                              className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-[var(--academy-primary)] text-white hover:opacity-90 active:scale-95 transition"
                              title="加入我的队伍（默认关闭停用、标为待培养，练好后再去队伍页开启）"
                            >
                              <Plus className="w-3 h-3" />
                              入队
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onDismissAdvisor(candidate.id)}
                            className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md text-[10px] font-medium bg-slate-200/75 dark:bg-slate-800 text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 transition"
                            title="将此宝可梦暂时从推荐中移除（可随时一键恢复）"
                          >
                            <EyeOff className="w-3 h-3" />
                            暂不考虑
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </section>
        </div>
      )}

      {/* ==================== 模块 2：视觉化高清交互地图指引（保活切换不重置） ==================== */}
      {visitedSections.has('maps') && (
        <div className={section === 'maps' ? 'block' : 'hidden'}>
          <InteractiveMapViewer
            searchQuery={sectionQueries.maps}
            gameVersion={gameVersion}
            roster={roster}
            initialTopic={initialRoute?.map}
            initialDlcRegion={initialRoute?.dlc}
            initialTrainerRegion={initialRoute?.tregion}
            initialRuinGroup={initialRoute?.ruin}
            onStateChange={setMapShareState}
          />
        </div>
      )}

      {/* ==================== 模块 3：蓝莓联盟社 30 位 NPC 互动奖励与彩蛋 ==================== */}
      {visitedSections.has('league_club') && (
        <div className={section === 'league_club' ? 'space-y-2.5' : 'hidden space-y-2.5'}>
          {/* 分组筛选 */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {[
              { id: 'all' as const, label: '全部(30)' },
              { id: 'blueberry' as const, label: '蓝莓学园(7)' },
              { id: 'gym' as const, label: '帕底亚馆主(8)' },
              { id: 'league_staff' as const, label: '联盟高层与老师(12)' },
              { id: 'friends' as const, label: '帕底亚好友(3)' },
            ].map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => {
                  setClubGroup(g.id);
                  if (clubQuery) {
                    setSectionQueries((prev) => ({ ...prev, league_club: '' }));
                  }
                }}
                className={`px-2.5 py-1 rounded-full text-xs font-medium whitespace-nowrap transition shrink-0 ${
                  !clubQuery && clubGroup === g.id
                    ? 'bg-[var(--academy-primary)] text-white'
                    : clubQuery && g.id === 'all'
                      ? 'bg-[var(--academy-primary)]/15 text-[var(--academy-text)] border border-[var(--academy-soft-border)]'
                      : 'bg-[#f2eee8] dark:bg-[#121524] text-slate-600 dark:text-slate-300'
                }`}
              >
                {g.label}
              </button>
            ))}
          </div>

          {highlightedNpcId && (
            <div className="flex items-center justify-between px-3 py-1.5 rounded-lg bg-sky-50 dark:bg-sky-950/40 border border-sky-200/80 dark:border-sky-800/60 text-xs text-sky-800 dark:text-sky-200">
              <span>
                已高亮「<strong>{CLUB_BY_ID.get(highlightedNpcId)?.nameZh}</strong>」及其双人彩蛋搭档
              </span>
              <button
                type="button"
                onClick={() => setHighlightedNpcId(null)}
                className="text-[11px] underline"
              >
                取消高亮
              </button>
            </div>
          )}

          {/* 30 位 NPC 卡片列表 */}
          <div className="space-y-2">
            {filteredClubNpcs.length === 0 ? (
              <div className="rotom-card p-5 text-center text-xs text-slate-500 dark:text-slate-400">
                未找到匹配的联盟社教员或礼物，试试「甜秘传 / 特性膏药 / 紫竽 / 青木」。
              </div>
            ) : (
              filteredClubNpcs.map((npc) => {
              const isHighlighted = highlightedPartnerIds.has(npc.id);
              const isFocus = highlightedNpcId === npc.id;
              return (
                <div
                  key={npc.id}
                  className={`rotom-card p-3 space-y-2 transition ${
                    isFocus
                      ? 'ring-2 ring-[var(--academy-primary)]'
                      : isHighlighted
                        ? 'ring-2 ring-sky-400 bg-sky-50/40 dark:bg-sky-950/20'
                        : ''
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    <PokemonAvatar
                      spriteId={npc.tradeSpriteId}
                      isShiny={Boolean(npc.tradeIsShiny)}
                      nameZh={npc.tradePokemon}
                      size="sm"
                    />
                    <div className="flex-1 min-w-0 space-y-0.5">
                      <div className="flex items-center justify-between gap-1.5 flex-wrap">
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold text-sm text-slate-900 dark:text-white">
                            {npc.nameZh}
                          </span>
                          <span className="text-[11px] text-[var(--academy-text)] dark:text-sky-300 font-medium">
                            {npc.role}
                          </span>
                        </div>
                        <span className="px-1.5 py-0.5 rounded text-[10px] bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
                          {npc.groupLabel}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        解锁：{npc.unlockCondition}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-1 text-[11px] bg-slate-50/90 dark:bg-[#141728] p-2 rounded-lg">
                    <div>
                      <strong className="text-slate-700 dark:text-slate-200">初胜礼：</strong>
                      <span className="text-amber-700 dark:text-amber-300 font-semibold">
                        {npc.firstWinGift}
                      </span>
                    </div>
                    <div>
                      <strong className="text-slate-700 dark:text-slate-200">再战奖：</strong>
                      <span className="text-slate-600 dark:text-slate-300">{npc.repeatReward}</span>
                    </div>
                    <div>
                      <strong className="text-slate-700 dark:text-slate-200">免费交换：</strong>
                      <span className="text-emerald-700 dark:text-emerald-300 font-semibold">
                        {npc.tradePokemon}
                      </span>
                    </div>
                  </div>

                  {/* 双人彩蛋搭档点击高亮 */}
                  {npc.easterEggPartners.length > 0 && (
                    <div className="flex items-center flex-wrap gap-1 pt-0.5">
                      <span className="inline-flex items-center gap-0.5 text-[10px] text-slate-400 mr-0.5">
                        <HeartHandshake className="w-3 h-3 text-sky-500" />
                        彩蛋搭档：
                      </span>
                      {npc.easterEggPartners.map((pid) => {
                        const partner = CLUB_BY_ID.get(pid);
                        if (!partner) return null;
                        const activeP = highlightedNpcId === pid;
                        return (
                          <button
                            key={pid}
                            type="button"
                            onClick={() => {
                              setHighlightedNpcId(activeP ? null : pid);
                              setClubGroup('all');
                            }}
                            className={`px-1.5 py-[1px] rounded text-[10px] font-medium transition ${
                              activeP
                                ? 'bg-sky-600 text-white'
                                : 'bg-sky-500/10 text-sky-700 dark:text-sky-300 hover:bg-sky-500/20'
                            }`}
                          >
                            {partner.nameZh}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                    {npc.note}
                  </p>
                </div>
              );
            })
            )}
          </div>
        </div>
      )}

      {/* ==================== 模块 4：18 属性刷闪菜谱 + 交互式全食力三明治生成器 ==================== */}
      {visitedSections.has('shiny_tips') && (
        <div className={section === 'shiny_tips' ? 'block' : 'hidden'}>
          <SandwichStudio
            searchQuery={sectionQueries.shiny_tips}
            initialShinyTrack={initialRoute?.shinyTrack}
            initialPower={initialRoute?.power}
            initialLevel={initialRoute?.lv}
            initialType={initialRoute?.stype}
            onStateChange={setSandwichShareState}
          />
        </div>
      )}

      {/* ==================== 模块 5：帕底亚 400 + 北上乡 200 + 蓝莓 243 全图鉴 ==================== */}
      {visitedSections.has('regional_dex') && (
        <div className={section === 'regional_dex' ? 'block' : 'hidden'}>
          <RegionalDexStudio
            gameVersion={gameVersion}
            searchQuery={sectionQueries.regional_dex}
            initialDex={initialRoute?.dex}
            initialFilter={initialRoute?.dfilter}
            onStateChange={setRegionalDexShareState}
          />
        </div>
      )}
    </div>
  );
};
