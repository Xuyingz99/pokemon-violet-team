import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  ChevronDown,
  ChevronUp,
  Crosshair,
  Search,
  Share2,
  Users,
  X,
} from 'lucide-react';
import {
  NpcCategory,
  NpcSquadMemberRec,
  NpcTrainer,
  RosterPokemon,
} from '../types/pokemon';
import { filterNpcs } from '../engine/search';
import { recommendNpcSquad } from '../engine/npcEngine';
import { HELD_ITEM_MAP } from '../data/items_sv';
import { TypeBadge } from './TypeBadge';
import { PokemonAvatar } from './PokemonAvatar';

interface NpcTabProps {
  roster: RosterPokemon[];
  npcs: NpcTrainer[];
  initialNpcId?: string | null;
}

type CategoryTabId = 'all' | 'blueberry' | NpcCategory;

const CATEGORY_TABS: { id: CategoryTabId; label: string }[] = [
  { id: 'all', label: '全部' },
  { id: 'special_coach', label: '特别讲师' },
  { id: 'blueberry', label: '蓝莓学院' },
  { id: 'kitakami', label: '北上乡剧情' },
  { id: 'academy_ace', label: '校园大赛' },
  { id: 'paldea_postgame', label: '二周目再战' },
  { id: 'paldea_story', label: '一周目主线' },
];

/** 章节细分标签：蓝莓学院下自动拆分「蓝莓四天王 / 蓝莓角色」 */
function getSubGroup(t: NpcTrainer): string | undefined {
  if (t.subGroup) return t.subGroup;
  if (t.category === 'bb_elite4') return '蓝莓四天王';
  if (t.category === 'bb_core') return '蓝莓角色';
  return undefined;
}

export const NpcTab: React.FC<NpcTabProps> = ({
  roster,
  npcs,
  initialNpcId,
}) => {
  const initialTrainer = initialNpcId
    ? npcs.find((n) => n.id === initialNpcId)
    : undefined;
  const initialCategory: CategoryTabId = initialTrainer
    ? initialTrainer.category === 'bb_core' || initialTrainer.category === 'bb_elite4'
      ? 'blueberry'
      : initialTrainer.category
    : 'special_coach';

  const [category, setCategory] = useState<CategoryTabId>(initialCategory);
  const [subGroupFilter, setSubGroupFilter] = useState<string>('all');
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string>(
    initialTrainer?.id ?? 'sc-katy'
  );
  const [formatOverride, setFormatOverride] = useState<'doubles' | 'singles' | null>(
    null
  );
  const [expandedMemberId, setExpandedMemberId] = useState<string | null>(null);
  const [showAllPitfalls, setShowAllPitfalls] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);

  const categoryAll = useMemo(
    () => filterNpcs(npcs, category, ''),
    [npcs, category]
  );

  const categoryFiltered = useMemo(
    () => filterNpcs(npcs, category, query),
    [npcs, category, query]
  );

  // 基于当前大类全量条目提取有序细分胶囊及人数（搜索时不闪烁消失）
  const availableSubGroups = useMemo(() => {
    if (category === 'all') return [];
    const counts = new Map<string, number>();
    for (const item of categoryAll) {
      const sg = getSubGroup(item);
      if (sg) counts.set(sg, (counts.get(sg) ?? 0) + 1);
    }
    return Array.from(counts.entries()).map(([label, count]) => ({
      label,
      count,
    }));
  }, [category, categoryAll]);

  const hasSearchQuery = query.trim().length > 0;

  // 有搜索词时在当前大类全分组内直出命中（避免先选了某细分导致跨组人物搜不到）
  const filteredNpcs = useMemo(() => {
    if (hasSearchQuery || subGroupFilter === 'all' || availableSubGroups.length <= 1) {
      return categoryFiltered;
    }
    return categoryFiltered.filter((n) => getSubGroup(n) === subGroupFilter);
  }, [categoryFiltered, subGroupFilter, availableSubGroups, hasSearchQuery]);

  const activeTrainer = useMemo(() => {
    const exact = filteredNpcs.find((n) => n.id === selectedId);
    if (exact) return exact;
    return filteredNpcs[0] ?? npcs[0];
  }, [filteredNpcs, selectedId, npcs]);

  const effectiveFormat = formatOverride ?? activeTrainer?.battleFormat ?? 'singles';

  const squad = useMemo(() => {
    if (!activeTrainer) return null;
    return recommendNpcSquad(roster, activeTrainer, effectiveFormat);
  }, [roster, activeTrainer, effectiveFormat]);

  const renderSquadCard = (rec: NpcSquadMemberRec, isLead: boolean) => {
    const { pokemon } = rec;
    const expanded = expandedMemberId === pokemon.id;
    const primaryItemName = pokemon.item.split(/[/（(]/)[0].trim();
    const itemSpec = HELD_ITEM_MAP.get(primaryItemName);

    return (
      <div
        key={pokemon.id}
        className={`rotom-card overflow-hidden transition ${
          isLead
            ? 'border-l-[3.5px] border-l-emerald-600/85 dark:border-l-emerald-400/85'
            : 'border-l-[3.5px] border-l-sky-500/60 dark:border-l-sky-400/50'
        }`}
      >
        {/* 卡片主体：完整展示压制目标、推荐原因与注意事项（绝不截断隐藏） */}
        <div className="p-3 space-y-2">
          <div className="flex items-start gap-2.5">
            <PokemonAvatar
              rosterId={pokemon.id}
              spriteId={pokemon.spriteId}
              isShiny={pokemon.isShiny}
              nameZh={pokemon.nameZh}
              accentType={pokemon.teraType}
              size="sm"
            />
            <div className="flex-1 min-w-0 space-y-1.5">
              <div className="flex items-center justify-between gap-1.5">
                <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                  <span
                    className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                      isLead
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/70 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/50'
                        : 'bg-sky-50/80 text-sky-700 border border-sky-200/60 dark:bg-sky-950/40 dark:text-sky-300 dark:border-sky-800/50'
                    }`}
                  >
                    {rec.roleLabel}
                  </span>
                  <span className="font-bold text-sm text-slate-900 dark:text-slate-100">
                    {pokemon.nameZh}
                  </span>
                  <span className="text-[11px] font-mono text-sky-600 dark:text-sky-400">
                    Lv.{pokemon.level ?? 100}
                  </span>
                  <TypeBadge type={pokemon.teraType} isTera size="xs" />
                </div>
              </div>

              {/* 1. 克制/压制目标胶囊组（清晰分行，一目了然） */}
              {rec.targetNames.length > 0 && (
                <div className="flex items-center flex-wrap gap-1 pt-0.5">
                  <span className="inline-flex items-center gap-0.5 text-[11px] font-medium text-slate-400 dark:text-slate-500 mr-0.5">
                    <Crosshair className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                    压制
                  </span>
                  {rec.targetNames.map((tName, idx) => (
                    <span
                      key={idx}
                      className={`px-1.5 py-[1px] rounded text-[11px] font-medium ${
                        tName.includes('王牌')
                          ? 'bg-[var(--academy-soft-bg)] text-[var(--academy-text)] border border-[var(--academy-soft-border)]'
                          : 'bg-slate-100/90 dark:bg-slate-800/90 text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      {tName}
                    </span>
                  ))}
                </div>
              )}

              {/* 2. 完整推荐依据与打法说明（不折叠、不截断） */}
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                {pokemon.npcStrategy}
              </p>

              {/* 3. 完整专属注意事项（不折叠、不截断） */}
              {rec.warning && (
                <div className="px-2.5 py-1.5 rounded-lg bg-amber-50/85 dark:bg-amber-950/35 border border-amber-200/75 dark:border-amber-800/60 text-[11px] text-amber-900 dark:text-amber-200 leading-relaxed flex items-start gap-1.5">
                  <AlertCircle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                  <span>{rec.warning}</span>
                </div>
              )}
            </div>
          </div>

          {/* 洛托姆风格配招展开/收起底栏 */}
          <button
            type="button"
            onClick={() => setExpandedMemberId(expanded ? null : pokemon.id)}
            className="w-full pt-1.5 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between text-[11px] font-medium text-slate-500 dark:text-slate-400 hover:text-[var(--academy-primary)] dark:hover:text-sky-300 transition focus:outline-none"
          >
            <span className="truncate">
              特性：{pokemon.ability} · 道具：{pokemon.item}
            </span>
            <span className="inline-flex items-center gap-0.5 shrink-0 ml-2 text-[var(--academy-text)] dark:text-sky-300">
              <span>{expanded ? '收起配招' : '查看配招'}</span>
              {expanded ? (
                <ChevronUp className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
            </span>
          </button>
        </div>

        {/* 展开：4 招式网格 + 努力值 + 道具实战说明 */}
        {expanded && (
          <div className="px-3 pb-3 pt-2 border-t border-slate-100 dark:border-slate-800 bg-[#faf8f4] dark:bg-[#131624] text-xs space-y-2">
            <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400">
              <span>原属性：{pokemon.types.join(' / ')}</span>
              <span>努力值：{pokemon.evs}</span>
            </div>

            {itemSpec && (
              <div className="px-2 py-1 rounded-md bg-sky-50/70 dark:bg-sky-950/30 border border-sky-200/60 dark:border-sky-800/50 text-[11px] text-sky-900 dark:text-sky-200">
                {itemSpec.name}：{itemSpec.effectSummary}
              </div>
            )}

            <div className="grid grid-cols-2 gap-1.5">
              {pokemon.moves.map((m, idx) => (
                <div
                  key={idx}
                  className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#1c2033] border border-slate-200/80 dark:border-slate-700/70 font-medium text-slate-800 dark:text-slate-200"
                >
                  <span className="text-[10px] font-mono text-sky-600 dark:text-sky-400 mr-1">
                    0{idx + 1}
                  </span>
                  {m}
                </div>
              ))}
            </div>

            {pokemon.shortWarning && (
              <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                要点：{pokemon.shortWarning}
              </p>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-3 pb-6">
      {/* 顶部洛托姆检索面板 */}
      <section className="rotom-card p-3.5 space-y-2.5">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {CATEGORY_TABS.map((tab) => {
            const active = category === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setCategory(tab.id);
                  setSubGroupFilter('all');
                  setFormatOverride(null);
                }}
                className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition shrink-0 ${
                  active
                    ? 'bg-[var(--academy-primary)] text-white shadow-sm'
                    : 'bg-[#f2eee8] dark:bg-[#121524] text-slate-600 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* 细分章节快捷筛选（如 道馆 / 天星队 / 联盟 / 鬼面组） */}
        {availableSubGroups.length > 1 && (
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            <button
              type="button"
              onClick={() => {
                setSubGroupFilter('all');
                setFormatOverride(null);
              }}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-medium whitespace-nowrap transition shrink-0 ${
                subGroupFilter === 'all'
                  ? 'bg-sky-600 text-white dark:bg-sky-500'
                  : 'bg-slate-100 dark:bg-[#15192b] text-slate-500 dark:text-slate-400'
              }`}
            >
              全部章节
            </button>
            {availableSubGroups.map(({ label, count }) => (
              <button
                key={label}
                type="button"
                onClick={() => {
                  setSubGroupFilter(label);
                  setFormatOverride(null);
                  if (query.trim()) setQuery('');
                }}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-medium whitespace-nowrap transition shrink-0 ${
                  !hasSearchQuery && subGroupFilter === label
                    ? 'bg-sky-600 text-white dark:bg-sky-500'
                    : 'bg-slate-100 dark:bg-[#15192b] text-slate-500 dark:text-slate-400'
                }`}
              >
                {label}({count})
              </button>
            ))}
          </div>
        )}

        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜索道馆/天星队/鬼面组/四天王或宝可梦 (如 奇树 / 枇杷 / 村正 / 纳莉)..."
            className="w-full pl-9 pr-8 py-2 rounded-xl text-sm bg-[#f3f0ea] dark:bg-[#111422] border border-transparent focus:border-sky-500/60 focus:bg-white dark:focus:bg-[#191d2e] focus:outline-none"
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

        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-0.5">
          {filteredNpcs.map((npc) => {
            const active = activeTrainer?.id === npc.id;
            return (
              <button
                key={npc.id}
                type="button"
                onClick={() => {
                  setSelectedId(npc.id);
                  setFormatOverride(null);
                }}
                className={`px-3 py-1.5 rounded-xl border text-left shrink-0 transition ${
                  active
                    ? 'bg-[var(--academy-soft-bg)] text-[var(--academy-text)] border-[var(--academy-soft-border)] font-semibold shadow-sm'
                    : 'bg-[#faf8f4] dark:bg-[#141728] border-[#eae3d9] dark:border-[#272b42] text-slate-700 dark:text-slate-300'
                }`}
              >
                <div className="flex items-center gap-1.5">
                  <span className="font-semibold text-xs">{npc.nameZh}</span>
                  <span
                    className={`text-[10px] px-1 py-[0.5px] rounded ${
                      npc.battleFormat === 'doubles'
                        ? 'bg-sky-500/10 text-sky-700 dark:text-sky-300'
                        : 'bg-slate-500/10 text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {npc.battleFormat === 'doubles' ? '双打' : '单打'}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {activeTrainer && squad && (
        <>
          {/* 训练家档案卡（洛托姆图鉴 HUD 横幅） */}
          <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#fff5eb] via-white to-[#eef8ff] dark:from-[#211d3a] dark:via-[#181a2c] dark:to-[#132236] border border-[#ebd3bf] dark:border-sky-500/25 p-3.5 space-y-1.5 shadow-sm">
            <svg
              viewBox="0 0 100 100"
              className="absolute -right-4 -bottom-6 w-24 h-24 text-[#d65630]/[0.06] dark:text-sky-400/[0.07] pointer-events-none"
              fill="none"
              stroke="currentColor"
              strokeWidth="7"
            >
              <circle cx="50" cy="50" r="40" />
              <line x1="10" y1="50" x2="90" y2="50" />
              <circle cx="50" cy="50" r="13" />
            </svg>
            <div className="relative z-10 flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="rotom-bar" />
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  {activeTrainer.nameZh}
                </h2>
                <span className="text-xs text-[var(--academy-text)] dark:text-sky-300 font-medium">
                  {activeTrainer.title}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                  {activeTrainer.levelRange}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setFormatOverride(
                      effectiveFormat === 'doubles' ? 'singles' : 'doubles'
                    )
                  }
                  className="px-2 py-0.5 rounded-md text-xs font-medium bg-white/90 dark:bg-slate-800/90 text-[var(--academy-text)] dark:text-sky-300 border border-[var(--academy-soft-border)] dark:border-sky-500/30"
                >
                  {effectiveFormat === 'doubles' ? '双打规则' : '单打规则'}
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    const url = `${window.location.origin}${window.location.pathname}?tab=npc&npc=${encodeURIComponent(activeTrainer.id)}`;
                    try {
                      await navigator.clipboard.writeText(url);
                      setLinkCopied(true);
                      setTimeout(() => setLinkCopied(false), 1800);
                    } catch {
                      // Ignore clipboard fallback
                    }
                  }}
                  title="复制该训练家对策直达链接"
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-white/90 dark:bg-slate-800/90 text-slate-600 dark:text-slate-300 border border-slate-200/80 dark:border-slate-700 hover:text-[var(--academy-text)]"
                >
                  {linkCopied ? (
                    <Check className="w-3 h-3 text-emerald-600" />
                  ) : (
                    <Share2 className="w-3 h-3" />
                  )}
                  <span>{linkCopied ? '已复制' : '分享'}</span>
                </button>
              </div>
            </div>
            <p className="relative z-10 text-xs text-slate-600 dark:text-slate-300 leading-relaxed pt-1.5 border-t border-[#f0dfd1]/80 dark:border-slate-800">
              {activeTrainer.summary}
            </p>
          </section>

          {/* 全局对战注意事项清单（默认展示高危前 3 条，其余一键展开） */}
          {squad.pitfalls.length > 0 && (
            <section className="rounded-xl border border-amber-200/85 dark:border-amber-800/55 bg-amber-50/60 dark:bg-amber-950/25 p-3 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-semibold text-amber-900 dark:text-amber-200 flex items-center gap-1.5">
                  <AlertCircle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                  <span>敌方关键机制与避坑提示</span>
                </h3>
                {squad.pitfalls.length > 3 && (
                  <button
                    type="button"
                    onClick={() => setShowAllPitfalls((v) => !v)}
                    className="text-[11px] font-semibold text-amber-800 dark:text-amber-300 underline underline-offset-2 shrink-0"
                  >
                    {showAllPitfalls
                      ? '收起'
                      : `展开全部(${squad.pitfalls.length})`}
                  </button>
                )}
              </div>
              <ul className="space-y-1 text-xs text-amber-900/90 dark:text-amber-200/90">
                {(showAllPitfalls ? squad.pitfalls : squad.pitfalls.slice(0, 3)).map(
                  (p, idx) => (
                    <li key={idx} className="leading-relaxed">
                      • {p}
                    </li>
                  )
                )}
              </ul>
            </section>
          )}

          {/* 推荐出战编队：单打 1 首发 + 5 后排 / 双打 2 首发 + 4 后排 */}
          <section className="space-y-2">
            <div className="flex items-center justify-between px-1">
              <h3 className="text-xs font-semibold text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                <span className="rotom-bar" />
                <span>
                  {effectiveFormat === 'doubles'
                    ? `推荐出战编队（${squad.leads.length} 首发 + ${squad.backline.length} 后排）`
                    : `推荐出战编队（${squad.leads.length} 首发 + ${squad.backline.length} 后排 · 单打顺序）`}
                </span>
              </h3>
              <span className="text-[11px] text-slate-400">点底部可展开 4 招式</span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 px-1 leading-relaxed">
              {squad.tacticalSummary}
            </p>

            <div className="grid grid-cols-1 gap-2">
              {squad.leads.map((rec) => renderSquadCard(rec, true))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-0.5">
              {squad.backline.map((rec) => renderSquadCard(rec, false))}
            </div>
          </section>

          {/* 对方阵容明细 */}
          <section className="space-y-2">
            <h3 className="text-xs font-semibold text-slate-600 dark:text-slate-300 flex items-center gap-1.5 px-1">
              <span className="rotom-bar" />
              <Users className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
              <span>敌方阵容档案（共 {activeTrainer.team.length} 只）</span>
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {activeTrainer.team.map((enemy, idx) => (
                <div
                  key={idx}
                  className={`rotom-card p-3 text-xs flex items-start gap-2.5 ${
                    enemy.isTeraAce
                      ? 'ring-1 ring-[var(--academy-primary)]/45 dark:ring-sky-400/45'
                      : ''
                  }`}
                >
                  <PokemonAvatar
                    spriteId={enemy.spriteId}
                    nameZh={enemy.nameZh}
                    accentType={enemy.teraType ?? enemy.types[0]}
                    size="sm"
                  />
                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex items-center justify-between gap-1 flex-wrap">
                      <div className="flex items-center gap-1.5">
                        <span className="font-bold text-sm text-slate-900 dark:text-slate-100">
                          {enemy.nameZh}
                        </span>
                        <span className="text-[11px] font-mono text-sky-600 dark:text-sky-400">
                          Lv.{enemy.level}
                        </span>
                      </div>
                      <div className="flex items-center gap-1">
                        {enemy.types.map((t) => (
                          <TypeBadge key={t} type={t} size="xs" />
                        ))}
                        {enemy.teraType && (
                          <TypeBadge type={enemy.teraType} isTera size="xs" />
                        )}
                      </div>
                    </div>

                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      特性：{enemy.ability}
                      {enemy.item ? ` · 道具：${enemy.item}` : ''}
                    </div>

                    {enemy.hazardTags && enemy.hazardTags.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {enemy.hazardTags.map((ht) => (
                          <span
                            key={ht}
                            className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-medium text-[10px]"
                          >
                            {ht}
                          </span>
                        ))}
                      </div>
                    )}

                    {squad.enemyCounters?.[idx] &&
                      squad.enemyCounters[idx].length > 0 && (
                        <div className="text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                          对策：{squad.enemyCounters[idx].join(' / ')}
                        </div>
                      )}

                    {enemy.note && (
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                        {enemy.note}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  );
};
