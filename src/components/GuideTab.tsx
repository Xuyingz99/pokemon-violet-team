import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Compass,
  EyeOff,
  Gift,
  HeartHandshake,
  Map as MapIcon,
  RotateCcw,
  Search,
  Sparkles,
  TrendingUp,
  X,
} from 'lucide-react';
import { GameVersion, RosterPokemon } from '../types/pokemon';
import { analyzeTeamGapsAndRecommend } from '../engine/gapAdvisorEngine';
import leagueClubData from '../data/league_club_30.json';
import {
  LETS_GO_SPEED_TIERS,
  SHINY_PICNIC_RULES,
  SHINY_SANDWICH_RECIPES,
  UTILITY_BREEDING_TIPS,
} from '../data/quick_tips_sv';
import { InteractiveMapViewer } from './InteractiveMapViewer';
import { PokemonAvatar } from './PokemonAvatar';
import { TypeBadge } from './TypeBadge';

type GuideSection = 'advisor' | 'maps' | 'league_club' | 'shiny_tips';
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
}

const LEAGUE_CLUB_NPCS = leagueClubData as LeagueClubNpcEntry[];
const CLUB_BY_ID = new Map(LEAGUE_CLUB_NPCS.map((n) => [n.id, n]));

interface GuideTabProps {
  roster: RosterPokemon[];
  gameVersion: GameVersion;
  dismissedAdvisorIds: string[];
  onDismissAdvisor: (id: string) => void;
  onResetDismissedAdvisor: () => void;
}

export const GuideTab: React.FC<GuideTabProps> = ({
  roster,
  gameVersion,
  dismissedAdvisorIds,
  onDismissAdvisor,
  onResetDismissedAdvisor,
}) => {
  const [section, setSection] = useState<GuideSection>('advisor');
  const [query, setQuery] = useState('');
  const [clubGroup, setClubGroup] = useState<ClubGroupFilter>('all');
  const [highlightedNpcId, setHighlightedNpcId] = useState<string | null>(null);
  const [sandwichMode, setSandwichMode] = useState<'isolated' | 'outbreak'>('isolated');
  const [showNoSaltyFallback, setShowNoSaltyFallback] = useState(false);

  // 实时读取当前「我的队伍」数组 + 顶部学院版本 + 用户自主屏蔽列表，按纯客观公式重算
  const gapReport = useMemo(
    () => analyzeTeamGapsAndRecommend(roster, gameVersion, dismissedAdvisorIds, 5),
    [roster, gameVersion, dismissedAdvisorIds]
  );

  const q = query.trim().toLowerCase();

  const filteredClubNpcs = useMemo(() => {
    return LEAGUE_CLUB_NPCS.filter((npc) => {
      if (clubGroup !== 'all' && npc.group !== clubGroup) return false;
      if (!q) return true;
      const partnerNames = npc.easterEggPartners
        .map((pid) => CLUB_BY_ID.get(pid)?.nameZh ?? '')
        .join(' ');
      return `${npc.nameZh} ${npc.role} ${npc.firstWinGift} ${npc.tradePokemon} ${npc.note} ${partnerNames}`
        .toLowerCase()
        .includes(q);
    });
  }, [clubGroup, q]);

  const filteredSandwiches = useMemo(() => {
    if (!q) return SHINY_SANDWICH_RECIPES;
    return SHINY_SANDWICH_RECIPES.filter((r) =>
      `${r.type} ${r.mainIngredient} ${r.outbreakRecipe} ${r.isolatedMinimalRecipe} ${r.isolatedNoSaltyRecipe}`
        .toLowerCase()
        .includes(q)
    );
  }, [q]);

  const highlightedPartnerIds = useMemo(() => {
    if (!highlightedNpcId) return new Set<string>();
    const npc = CLUB_BY_ID.get(highlightedNpcId);
    return new Set(npc ? [npc.id, ...npc.easterEggPartners] : []);
  }, [highlightedNpcId]);

  return (
    <div className="space-y-3 pb-6">
      {/* 顶部快速攻略子模块导航 + 全局搜索 */}
      <section className="rotom-card p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
            <span className="rotom-bar" />
            <span>快速攻略 · 地图 · 联盟社 · 动态补强</span>
          </h2>
        </div>

        <div className="grid grid-cols-4 gap-1.5">
          {[
            { id: 'advisor' as const, label: '动态补强', Icon: TrendingUp },
            { id: 'maps' as const, label: '高清地图', Icon: MapIcon },
            { id: 'league_club' as const, label: '联盟社30人', Icon: Gift },
            { id: 'shiny_tips' as const, label: '刷闪秘籍', Icon: Sparkles },
          ].map(({ id, label, Icon }) => {
            const active = section === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setSection(id)}
                className={`py-2 px-1 rounded-xl text-[11px] font-semibold flex flex-col items-center justify-center gap-1 transition ${
                  active
                    ? 'bg-[var(--academy-primary)] text-white shadow-sm'
                    : 'bg-[#f2eee8] dark:bg-[#121524] text-slate-600 dark:text-slate-300'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>

        {section !== 'advisor' && (
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                section === 'maps'
                  ? '搜索地图点位/神兽/功能店（如 盖欧卡 / 改太晶 / 蜜汁苹果）...'
                  : section === 'league_club'
                    ? '搜索 30 位 NPC、秘传调味料、搭档奖章宝可梦（如 青木 / 紫竽 / 闪光）...'
                    : '搜索刷闪属性三明治或食材（如 幽灵 / 妖精 / 龙 / 同步器）...'
              }
              className="w-full pl-9 pr-8 py-2 rounded-xl text-xs bg-[#f3f0ea] dark:bg-[#111422] border border-transparent focus:border-sky-500/60 focus:bg-white dark:focus:bg-[#191d2e] focus:outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        )}
      </section>

      {/* ==================== 模块 1：队伍实时动态补强推荐引擎 ==================== */}
      {section === 'advisor' && (
        <div className="space-y-3">
          {/* 顶部「当前队伍体检摘要」状态条（切换葡萄/橙子学院或增删队伍时实时更新） */}
          <section className="rounded-xl px-3.5 py-2.5 bg-gradient-to-r from-[#fff3e8] via-white to-[#eef8ff] dark:from-[#231f42] dark:via-[#181b2e] dark:to-[#132238] border border-[var(--academy-soft-border)] dark:border-sky-500/30 text-xs leading-relaxed shadow-sm">
            <span className="font-bold text-[var(--academy-text)] dark:text-sky-300">
              当前版本：{gapReport.academyLabel}
            </span>
            <span className="mx-1.5 text-slate-300 dark:text-slate-600">｜</span>
            <span className="text-slate-700 dark:text-slate-200">
              优先补强缺口：
              <strong className="font-semibold text-slate-900 dark:text-white">
                {gapReport.priorityGapLabels.length > 0
                  ? gapReport.priorityGapLabels.join(' · ')
                  : '核心赛道已全部齐备'}
              </strong>
            </span>
          </section>

          {/* 实时缺口雷达面板（纯客观统计） */}
          <section className="rotom-card p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                <Compass className="w-4 h-4 text-[var(--academy-primary)]" />
                <span>客观规则实时诊断（现役启用 {gapReport.enabledCount} 只）</span>
              </div>
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 font-medium">
                {gameVersion === 'violet'
                  ? '已过滤朱版限定 · 零黑名单'
                  : '已过滤紫版限定 · 零黑名单'}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
              <div className="p-2.5 rounded-xl bg-slate-50/90 dark:bg-[#141728] border border-slate-200/70 dark:border-slate-800 space-y-1">
                <div className="font-semibold text-slate-700 dark:text-slate-200">
                  物攻 / 防御结算 0 覆盖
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

              <div className="p-2.5 rounded-xl bg-slate-50/90 dark:bg-[#141728] border border-slate-200/70 dark:border-slate-800 space-y-1">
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
                    注：{gapReport.mitigatedTypes.join('/')} 已有扑击或防降攻打手，另一端缺口权重自动折半
                  </p>
                )}
              </div>
            </div>

            <div className="space-y-1">
              <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                5 项客观机制现役覆盖数：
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
          </section>

          {/* 动态 Top 1-5 推荐卡片 */}
          <section className="space-y-2">
            <div className="flex items-center justify-between gap-2 px-1 flex-wrap">
              <h3 className="text-xs font-semibold text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                <span className="rotom-bar" />
                <span>纯客观公式推荐 Top {gapReport.recommendations.length}</span>
              </h3>
              <div className="flex items-center gap-2">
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

            {gapReport.recommendations.map((rec, idx) => {
              const { candidate, types, baseStats, breakdown } = rec;
              return (
                <div
                  key={candidate.id}
                  className="rotom-card p-3.5 space-y-2 border-l-[3.5px] border-l-[var(--academy-primary)]"
                >
                  <div className="flex items-start gap-3">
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

                        <div className="flex items-center gap-1.5">
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-[var(--academy-soft-bg)] text-[var(--academy-text)] border border-[var(--academy-soft-border)]">
                            综合 {breakdown.totalScore} 分
                          </span>
                          <button
                            type="button"
                            onClick={() => onDismissAdvisor(candidate.id)}
                            className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 transition"
                            title="将此宝可梦暂时从推荐中移除（可随时一键恢复）"
                          >
                            <EyeOff className="w-3 h-3" />
                            暂不考虑
                          </button>
                        </div>
                      </div>

                      {/* 评分依据透明化标签 */}
                      <div className="flex flex-wrap gap-1 pt-0.5">
                        <span className="px-1.5 py-[1px] rounded text-[10px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                          {candidate.obtainTag}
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

                      {/* 动态推荐理由 */}
                      <div className="space-y-0.5 pt-0.5">
                        {rec.dynamicReasons.map((reason, rIdx) => (
                          <div
                            key={rIdx}
                            className="text-[11px] font-medium text-slate-700 dark:text-slate-200"
                          >
                            • {reason}
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* 完整官方种族值与实战培养方案 */}
                  <div className="p-2.5 rounded-xl bg-slate-50/90 dark:bg-[#141728] border border-slate-200/70 dark:border-slate-800 space-y-1 text-[11px]">
                    <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
                      种族值：HP {baseStats.hp} / 物攻 {baseStats.atk} / 物防 {baseStats.def} / 特攻 {baseStats.spa} / 特防 {baseStats.spd} / 速度 {baseStats.spe}
                    </div>
                    <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-slate-600 dark:text-slate-300">
                      <span><strong>推荐太晶：</strong>太晶{candidate.teraType}</span>
                      <span><strong>特性：</strong>{candidate.ability}</span>
                      <span><strong>性格：</strong>{candidate.nature}</span>
                    </div>
                    <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-slate-600 dark:text-slate-300">
                      <span><strong>努力值：</strong>{candidate.evs}</span>
                      <span><strong>道具：</strong>{candidate.item}</span>
                    </div>
                    <div className="text-slate-800 dark:text-slate-100 font-medium pt-0.5">
                      配招：{candidate.moves.join(' · ')}
                    </div>
                  </div>
                </div>
              );
            })}
          </section>
        </div>
      )}

      {/* ==================== 模块 2：视觉化高清交互地图指引 ==================== */}
      {section === 'maps' && <InteractiveMapViewer searchQuery={query} />}

      {/* ==================== 模块 3：蓝莓联盟社 30 位 NPC 互动奖励与彩蛋 ==================== */}
      {section === 'league_club' && (
        <div className="space-y-2.5">
          {/* 席蓝特例 & 规则提示横幅 */}
          <section className="rounded-xl border border-amber-200/80 dark:border-amber-800/50 bg-amber-50/60 dark:bg-amber-950/25 p-3 text-xs text-amber-900 dark:text-amber-200 space-y-1">
            <div className="font-semibold">
              联盟社互动通用规则（30 位全员带「搭档奖章」交换）
            </div>
            <p className="text-[11px] leading-relaxed">
              普通教员：第 1 次打赢送专属礼物 → 第 2 次+对战给「金珠×3 或 营养饮料×2」→ 第 3 次纯对话免费交换搭档奖章宝可梦。
              <strong> 席蓝校长特例</strong>：累计完成 10 次交换后花费 10 BP 邀请，第 1 次打赢直接送「彗星碎片×3」并立刻免费交换<strong>闪光斑斑马</strong>！
            </p>
          </section>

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
                onClick={() => setClubGroup(g.id)}
                className={`px-2.5 py-1 rounded-full text-xs font-medium whitespace-nowrap transition shrink-0 ${
                  clubGroup === g.id
                    ? 'bg-[var(--academy-primary)] text-white'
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
            {filteredClubNpcs.map((npc) => {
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
            })}
          </div>
        </div>
      )}

      {/* ==================== 模块 4：高频刷闪 & 养成秘籍速查卡 ==================== */}
      {section === 'shiny_tips' && (
        <div className="space-y-3">
          {/* 野餐刷闪铁律 */}
          <section className="rotom-card p-3.5 space-y-2">
            <h3 className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
              <span className="rotom-bar" />
              <span>野餐刷闪铁律 & 防塌方丢面包技巧</span>
            </h3>
            <div className="space-y-1.5">
              {SHINY_PICNIC_RULES.map((r) => (
                <div
                  key={r.title}
                  className="p-2.5 rounded-xl bg-slate-50/90 dark:bg-[#141728] border border-slate-200/70 dark:border-slate-800 space-y-0.5"
                >
                  <div className="text-xs font-semibold text-slate-900 dark:text-white">
                    {r.title}
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                    {r.detail}
                  </p>
                </div>
              ))}
            </div>
          </section>

          {/* 18 属性刷闪三明治速查表 */}
          <section className="rotom-card p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <h3 className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                <span className="rotom-bar" />
                <span>18 属性刷闪三明治配方</span>
              </h3>
              <div className="flex items-center bg-[#f2eee8] dark:bg-[#121524] p-0.5 rounded-lg text-[11px]">
                <button
                  type="button"
                  onClick={() => setSandwichMode('isolated')}
                  className={`px-2 py-1 rounded-md font-semibold transition ${
                    sandwichMode === 'isolated'
                      ? 'bg-white dark:bg-[#232741] text-[var(--academy-primary)] dark:text-sky-300 shadow-sm'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  孤立刷闪(闪+称+遭遇)
                </button>
                <button
                  type="button"
                  onClick={() => setSandwichMode('outbreak')}
                  className={`px-2 py-1 rounded-md font-semibold transition ${
                    sandwichMode === 'outbreak'
                      ? 'bg-white dark:bg-[#232741] text-[var(--academy-primary)] dark:text-sky-300 shadow-sm'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  大量出现(闪+称+大大)
                </button>
              </div>
            </div>

            {sandwichMode === 'isolated' ? (
              <div className="space-y-2">
                <div className="p-2.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/25 border border-emerald-200/80 dark:border-emerald-800/50 text-[11px] text-emerald-900 dark:text-emerald-200 leading-relaxed">
                  <strong>极简省事版（默认推荐）：</strong>仅需 <strong>1 份对应主食材 ＋ 2 颗咸秘传调味料</strong>，绝不塌盘且直出「闪耀力 Lv.3 + 称号力 Lv.3 + 遭遇力 Lv.3」。
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {filteredSandwiches.map((rec) => (
                    <div
                      key={rec.type}
                      className="p-2 rounded-xl bg-slate-50/90 dark:bg-[#141728] border border-slate-200/70 dark:border-slate-800 flex items-center gap-2"
                    >
                      <TypeBadge type={rec.type} size="xs" />
                      <div className="min-w-0 flex-1 text-[11px] font-medium text-slate-800 dark:text-slate-100">
                        {rec.isolatedMinimalRecipe}
                      </div>
                    </div>
                  ))}
                </div>

                {/* 轻量折叠开关：无咸秘传通用版 */}
                <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setShowNoSaltyFallback((v) => !v)}
                    className="w-full px-3 py-2 flex items-center justify-between text-[11px] font-semibold text-slate-600 dark:text-slate-300 bg-slate-50/70 dark:bg-[#141728]"
                  >
                    <span>无咸秘传通用版（咸秘传用完时展开查看）</span>
                    {showNoSaltyFallback ? (
                      <ChevronUp className="w-4 h-4 text-slate-400" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-slate-400" />
                    )}
                  </button>
                  {showNoSaltyFallback && (
                    <div className="p-2.5 space-y-2 bg-white/70 dark:bg-[#121524]">
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                        通用公式：<strong>黄瓜 ×1 ＋ 腌黄瓜 ×1 ＋ 对应主食材 ×3 ＋ 任意 2 颗秘传</strong>（避开「甜＋酸」组合，一般系主食材为「豆腐」）。
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                        {filteredSandwiches.map((rec) => (
                          <div
                            key={`${rec.type}-nosalty`}
                            className="p-2 rounded-lg bg-slate-50/90 dark:bg-[#161a2c] border border-slate-200/70 dark:border-slate-800 flex items-center gap-2"
                          >
                            <TypeBadge type={rec.type} size="xs" />
                            <div className="min-w-0 flex-1 text-[10px] text-slate-600 dark:text-slate-300 leading-snug">
                              {rec.isolatedNoSaltyRecipe}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  大量出现配方：先用 R 键打倒 60 只再野餐，用「对应主食材 ×1 ＋ 秘传 ×2（推荐辣＋任意非甜酸）」直出闪耀力 3 + 称号力 3 + 大大力 3。
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {filteredSandwiches.map((rec) => (
                    <div
                      key={rec.type}
                      className="p-2 rounded-xl bg-slate-50/90 dark:bg-[#141728] border border-slate-200/70 dark:border-slate-800 flex items-center gap-2"
                    >
                      <TypeBadge type={rec.type} size="xs" />
                      <div className="min-w-0 flex-1 text-[11px] text-slate-700 dark:text-slate-200 leading-snug">
                        {rec.outbreakRecipe}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>

          {/* Let's Go 移速榜 */}
          <section className="rotom-card p-3.5 space-y-2">
            <h3 className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
              <span className="rotom-bar" />
              <span>Let&apos;s Go 清怪移速梯度榜</span>
            </h3>
            <div className="space-y-1.5">
              {LETS_GO_SPEED_TIERS.map((item) => (
                <div
                  key={item.pokemon}
                  className="p-2 rounded-xl bg-slate-50/90 dark:bg-[#141728] border border-slate-200/70 dark:border-slate-800 flex items-center gap-2.5"
                >
                  <PokemonAvatar spriteId={item.spriteId} nameZh={item.pokemon} size="sm" />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`px-1.5 py-[1px] rounded text-[10px] font-bold ${
                          item.tier === 'T0'
                            ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                            : 'bg-sky-500/15 text-sky-700 dark:text-sky-300'
                        }`}
                      >
                        {item.tier}
                      </span>
                      <span className="text-xs font-bold text-slate-900 dark:text-white">
                        {item.pokemon}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                      {item.note}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* 同步器避坑与工具宠养成细节 */}
          <section className="rotom-card p-3.5 space-y-2">
            <h3 className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 text-rose-500" />
              <span>避坑提醒 & 工具宠养成细节</span>
            </h3>
            <div className="space-y-1.5">
              {UTILITY_BREEDING_TIPS.map((tip) => (
                <div
                  key={tip.title}
                  className={`p-2.5 rounded-xl border space-y-0.5 ${
                    tip.tag.includes('高危')
                      ? 'bg-rose-50/75 dark:bg-rose-950/30 border-rose-200/80 dark:border-rose-800/50'
                      : 'bg-slate-50/90 dark:bg-[#141728] border-slate-200/70 dark:border-slate-800'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-900 dark:text-white">
                      {tip.title}
                    </span>
                    <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-white/80 dark:bg-slate-800 text-slate-600 dark:text-slate-300 shrink-0">
                      {tip.tag}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                    {tip.detail}
                  </p>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
};
