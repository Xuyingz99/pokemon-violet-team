import React, { useMemo, useState } from 'react';
import {
  AlertOctagon,
  ChevronDown,
  ChevronUp,
  Search,
  Sparkles,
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

interface NpcTabProps {
  roster: RosterPokemon[];
  npcs: NpcTrainer[];
}

const CATEGORY_TABS: { id: 'all' | NpcCategory; label: string }[] = [
  { id: 'all', label: '全部' },
  { id: 'bb_elite4', label: '蓝莓四天王' },
  { id: 'special_coach', label: '特别讲师(23)' },
  { id: 'bb_core', label: '蓝莓角色' },
  { id: 'academy_ace', label: '学院最强大赛' },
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
        className={`rounded-xl border overflow-hidden transition ${
          isLead
            ? 'border-emerald-500/80 bg-white dark:bg-slate-900 shadow-sm'
            : 'border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-slate-900/70'
        }`}
      >
        <button
          type="button"
          onClick={() => setExpandedMemberId(expanded ? null : pokemon.id)}
          className="w-full p-2.5 text-left focus:outline-none"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 flex-wrap min-w-0">
              <span
                className={`px-1.5 py-0.5 rounded text-[10px] font-extrabold ${
                  isLead
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                {rec.roleLabel}
              </span>
              <span className="font-extrabold text-sm text-slate-900 dark:text-white truncate">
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

          <p className="mt-1 text-xs text-slate-600 dark:text-slate-300 line-clamp-2">
            {rec.actionPlan}
          </p>

          {rec.warning && (
            <div className="mt-1.5 px-2 py-1 rounded bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-[11px] font-bold text-rose-700 dark:text-rose-300">
              ⚠️ {rec.warning}
            </div>
          )}
        </button>

        {expanded && (
          <div className="px-2.5 pb-2.5 pt-2 border-t border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 text-xs space-y-1.5">
            <div className="flex flex-wrap gap-x-3 gap-y-1 text-slate-600 dark:text-slate-300">
              <span>
                <strong>特性：</strong>
                {pokemon.ability}
              </span>
              <span>
                <strong>道具：</strong>
                {pokemon.item}
              </span>
              <span>
                <strong>努力值：</strong>
                {pokemon.evs}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-1">
              {pokemon.moves.map((m, idx) => (
                <div
                  key={idx}
                  className="px-2 py-1 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-semibold truncate"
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
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3 shadow-sm space-y-2.5">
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
                className={`px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition shrink-0 ${
                  active
                    ? 'bg-purple-700 text-white shadow-sm'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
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
            placeholder="搜 NPC 名 / 简拼 / 敌方宝可梦 (如 紫芋 / 杜若 / 人造细胞卵)..."
            className="w-full pl-9 pr-8 py-2 rounded-xl text-sm bg-slate-100 dark:bg-slate-800 border border-transparent focus:border-purple-500 focus:bg-white dark:focus:bg-slate-900 focus:outline-none"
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
                    ? 'bg-purple-50 dark:bg-purple-950/60 border-purple-500 text-purple-900 dark:text-purple-100 shadow-sm'
                    : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                }`}
              >
                <div className="flex items-center gap-1">
                  <span className="font-extrabold text-xs">{npc.nameZh}</span>
                  <span
                    className={`text-[10px] px-1 rounded font-bold ${
                      npc.battleFormat === 'doubles'
                        ? 'bg-amber-200/80 text-amber-900 dark:bg-amber-900/70 dark:text-amber-200'
                        : 'bg-sky-200/80 text-sky-900 dark:bg-sky-900/70 dark:text-sky-200'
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
          {/* 选中 NPC 信息头 */}
          <section className="rounded-2xl bg-gradient-to-br from-purple-900 via-indigo-900 to-slate-900 text-white p-3.5 shadow-md space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-lg font-extrabold">{activeTrainer.nameZh}</h2>
                  <button
                    type="button"
                    onClick={() =>
                      setFormatOverride(
                        effectiveFormat === 'doubles' ? 'singles' : 'doubles'
                      )
                    }
                    title="点击可切换单打/双打模拟规则"
                    className="px-2 py-0.5 rounded-full text-xs font-extrabold bg-white/15 hover:bg-white/25 border border-white/25 transition"
                  >
                    {effectiveFormat === 'doubles' ? '⚔️ 双打模式' : '🤺 单打模式'}
                  </button>
                  <span className="text-xs text-purple-200 font-mono">
                    {activeTrainer.levelRange}
                  </span>
                </div>
                <p className="text-xs text-purple-200 mt-0.5">{activeTrainer.title}</p>
              </div>
            </div>
            <p className="text-xs text-slate-200 leading-relaxed pt-1 border-t border-white/10">
              {activeTrainer.summary}
            </p>
          </section>

          {/* 专属避坑清单（含戏法空间/威吓/持久力/双打友伤AOE拦截） */}
          {squad.pitfalls.length > 0 && (
            <section className="rounded-xl border border-rose-300 dark:border-rose-800/80 bg-rose-50/90 dark:bg-rose-950/30 p-3 space-y-1.5">
              <h3 className="text-xs font-extrabold text-rose-700 dark:text-rose-300 flex items-center gap-1.5">
                <AlertOctagon className="w-4 h-4 shrink-0" />
                <span>战术预警 & 专属避坑清单（开打必看）</span>
              </h3>
              <ul className="space-y-1.5 text-xs text-rose-900 dark:text-rose-200">
                {squad.pitfalls.map((p, idx) => (
                  <li key={idx} className="leading-relaxed">
                    {p}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* 推荐 2 首发 + 4 后排 */}
          <section className="space-y-2">
            <div className="flex items-center justify-between px-0.5">
              <h3 className="text-sm font-extrabold text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
                <Sparkles className="w-4 h-4" />
                <span>推荐「2 首发 ＋ 4 后排」国家队方案</span>
              </h3>
              <span className="text-[11px] text-slate-400">点击卡片看配招</span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400 px-0.5">
              {squad.tacticalSummary}
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {squad.leads.map((rec) => renderSquadCard(rec, true))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
              {squad.backline.map((rec) => renderSquadCard(rec, false))}
            </div>
          </section>

          {/* 敌方完整 6 只阵容卡片 */}
          <section className="space-y-2">
            <h3 className="text-sm font-extrabold text-slate-800 dark:text-slate-200 flex items-center gap-1.5 px-0.5">
              <Users className="w-4 h-4 text-purple-600 dark:text-purple-400" />
              <span>对方完整 6 只阵容与危险标注</span>
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {activeTrainer.team.map((enemy, idx) => (
                <div
                  key={idx}
                  className={`rounded-xl p-2.5 border text-xs space-y-1.5 ${
                    enemy.isTeraAce
                      ? 'border-purple-500 bg-purple-50/60 dark:bg-purple-950/30 shadow-sm'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 flex-wrap">
                    <div className="flex items-center gap-1.5">
                      <span className="font-extrabold text-sm text-slate-900 dark:text-white">
                        {enemy.nameZh}
                      </span>
                      <span className="text-[11px] font-mono text-slate-500">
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

                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-300">
                    <span>特性：{enemy.ability}</span>
                    {enemy.item && <span>· 道具：{enemy.item}</span>}
                  </div>

                  {enemy.hazardTags && enemy.hazardTags.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {enemy.hazardTags.map((ht) => (
                        <span
                          key={ht}
                          className={`px-1.5 py-0.5 rounded font-bold text-[10px] ${
                            ht === '戏法空间'
                              ? 'bg-fuchsia-200 dark:bg-fuchsia-950 text-fuchsia-900 dark:text-fuchsia-200'
                              : 'bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-300'
                          }`}
                        >
                          {ht === '戏法空间' ? '🌀 戏法空间' : `⚠️ ${ht}`}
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
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  );
};
