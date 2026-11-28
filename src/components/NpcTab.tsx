import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ChevronDown,
  ChevronUp,
  Search,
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
import { TypeBadge } from './TypeBadge';
import { PokemonAvatar } from './PokemonAvatar';

interface NpcTabProps {
  roster: RosterPokemon[];
  npcs: NpcTrainer[];
}

const CATEGORY_TABS: { id: 'all' | NpcCategory; label: string }[] = [
  { id: 'all', label: '全部' },
  { id: 'bb_elite4', label: '蓝莓四天王' },
  { id: 'special_coach', label: '特别讲师(23)' },
  { id: 'bb_core', label: '蓝莓角色' },
  { id: 'academy_ace', label: '学院大赛' },
];

export const NpcTab: React.FC<NpcTabProps> = ({ roster, npcs }) => {
  const [category, setCategory] = useState<'all' | NpcCategory>('bb_elite4');
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string>('bb-drayton');
  const [formatOverride, setFormatOverride] = useState<'doubles' | 'singles' | null>(
    null
  );
  const [expandedMemberId, setExpandedMemberId] = useState<string | null>(null);

  const filteredNpcs = useMemo(
    () => filterNpcs(npcs, category, query),
    [npcs, category, query]
  );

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

    return (
      <div
        key={pokemon.id}
        className={`rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#191d26] overflow-hidden transition ${
          isLead ? 'border-l-[3px] border-l-emerald-600/80 dark:border-l-emerald-500/80' : ''
        }`}
      >
        <button
          type="button"
          onClick={() => setExpandedMemberId(expanded ? null : pokemon.id)}
          className="w-full p-3 text-left focus:outline-none"
        >
          <div className="flex items-start gap-2.5">
            <PokemonAvatar
              rosterId={pokemon.id}
              spriteId={pokemon.spriteId}
              isShiny={pokemon.isShiny}
              nameZh={pokemon.nameZh}
              accentType={pokemon.teraType}
              size="sm"
            />
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-1.5">
                <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                  <span
                    className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                      isLead
                        ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                        : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                    }`}
                  >
                    {rec.roleLabel}
                  </span>
                  <span className="font-bold text-sm text-slate-900 dark:text-slate-100 truncate">
                    {pokemon.nameZh}
                  </span>
                  <TypeBadge type={pokemon.teraType} isTera size="xs" />
                </div>
                {expanded ? (
                  <ChevronUp className="w-4 h-4 text-slate-400 shrink-0" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                )}
              </div>

              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                {rec.actionPlan}
              </p>

              {rec.warning && (
                <div className="mt-1.5 px-2 py-1 rounded bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200/70 dark:border-amber-800/50 text-[11px] text-amber-900 dark:text-amber-200">
                  {rec.warning}
                </div>
              )}
            </div>
          </div>
        </button>

        {expanded && (
          <div className="px-3 pb-3 pt-2 border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-[#151820] text-xs space-y-1.5">
            <div className="flex flex-wrap gap-x-3 gap-y-1 text-slate-500 dark:text-slate-400">
              <span>特性：{pokemon.ability}</span>
              <span>道具：{pokemon.item}</span>
              <span>努力值：{pokemon.evs}</span>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {pokemon.moves.map((m, idx) => (
                <div
                  key={idx}
                  className="px-2 py-1 rounded bg-white dark:bg-[#1d222d] border border-slate-200/80 dark:border-slate-700/70 font-medium text-slate-800 dark:text-slate-200 truncate"
                >
                  {idx + 1}. {m}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-3 pb-6">
      {/* 顶部筛选与搜索 */}
      <section className="rounded-2xl bg-white dark:bg-[#191d26] border border-slate-200/80 dark:border-slate-800 p-3.5 shadow-[0_1px_3px_rgba(0,0,0,0.03)] space-y-2.5">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {CATEGORY_TABS.map((tab) => {
            const active = category === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setCategory(tab.id);
                  setFormatOverride(null);
                }}
                className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition shrink-0 ${
                  active
                    ? 'bg-[#5c50b6] text-white dark:bg-indigo-500 dark:text-white shadow-sm'
                    : 'bg-slate-100 dark:bg-[#12151c] text-slate-600 dark:text-slate-400'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜索训练家姓名、简拼或敌方宝可梦 (如 紫芋 / dr)..."
            className="w-full pl-9 pr-8 py-2 rounded-xl text-sm bg-slate-100/90 dark:bg-[#12151c] border border-transparent focus:border-slate-400 dark:focus:border-slate-600 focus:bg-white dark:focus:bg-[#191d26] focus:outline-none"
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
                    ? 'bg-[#f3f1ff] text-[#4b3fa6] border-[#aba1f0] dark:bg-[#252042] dark:text-indigo-200 dark:border-indigo-500/70'
                    : 'bg-slate-50 dark:bg-[#14171f] border-slate-200/80 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                <div className="flex items-center gap-1.5">
                  <span className="font-semibold text-xs">{npc.nameZh}</span>
                  <span className="text-[10px] opacity-75">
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
          {/* 训练家信息卡（葡萄学院柔和紫灰横幅 + 精灵球底纹） */}
          <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#f4f1ff] via-white to-[#edf4ff] dark:from-[#221d3a] dark:via-[#191d28] dark:to-[#182236] border border-indigo-200/70 dark:border-indigo-900/50 p-3.5 space-y-1.5">
            <svg
              viewBox="0 0 100 100"
              className="absolute -right-4 -bottom-6 w-24 h-24 text-indigo-500/[0.06] dark:text-indigo-300/[0.06] pointer-events-none"
              fill="none"
              stroke="currentColor"
              strokeWidth="7"
            >
              <circle cx="50" cy="50" r="40" />
              <line x1="10" y1="50" x2="90" y2="50" />
              <circle cx="50" cy="50" r="13" />
            </svg>
            <div className="relative z-10 flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  {activeTrainer.nameZh}
                </h2>
                <span className="text-xs text-[#594eb3] dark:text-indigo-300 font-medium">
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
                  className="px-2 py-0.5 rounded-md text-xs font-medium bg-white/80 dark:bg-slate-800/80 text-[#4f44a6] dark:text-indigo-200 border border-indigo-200/80 dark:border-indigo-800/60"
                >
                  {effectiveFormat === 'doubles' ? '双打规则' : '单打规则'}
                </button>
              </div>
            </div>
            <p className="relative z-10 text-xs text-slate-600 dark:text-slate-300 leading-relaxed pt-1 border-t border-indigo-100/80 dark:border-slate-800">
              {activeTrainer.summary}
            </p>
          </section>

          {/* 专属对战注意清单 */}
          {squad.pitfalls.length > 0 && (
            <section className="rounded-xl border border-amber-200/80 dark:border-amber-900/50 bg-amber-50/50 dark:bg-amber-950/20 p-3 space-y-1.5">
              <h3 className="text-xs font-semibold text-amber-900 dark:text-amber-200 flex items-center gap-1.5">
                <AlertCircle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                <span>对战注意事项</span>
              </h3>
              <ul className="space-y-1 text-xs text-amber-900/90 dark:text-amber-200/90">
                {squad.pitfalls.map((p, idx) => (
                  <li key={idx} className="leading-relaxed">
                    • {p}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* 推荐 2 首发 + 4 后排 */}
          <section className="space-y-2">
            <div className="flex items-center justify-between px-1">
              <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                推荐配队（2 首发 + 4 后排）
              </h3>
              <span className="text-[11px] text-slate-400">点击展开配招</span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 px-1">
              {squad.tacticalSummary}
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {squad.leads.map((rec) => renderSquadCard(rec, true))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-0.5">
              {squad.backline.map((rec) => renderSquadCard(rec, false))}
            </div>
          </section>

          {/* 对方 6 只阵容 */}
          <section className="space-y-2">
            <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1.5 px-1">
              <Users className="w-3.5 h-3.5" />
              <span>对方 6 只阵容明细</span>
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {activeTrainer.team.map((enemy, idx) => (
                <div
                  key={idx}
                  className={`rounded-xl p-3 border text-xs flex items-start gap-2.5 ${
                    enemy.isTeraAce
                      ? 'border-slate-400 dark:border-slate-600 bg-white dark:bg-[#191d26]'
                      : 'border-slate-200/80 dark:border-slate-800 bg-white/90 dark:bg-[#191d26]/90'
                  }`}
                >
                  <PokemonAvatar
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
                        <span className="text-[11px] font-mono text-slate-400">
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

                    {enemy.note && (
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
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
