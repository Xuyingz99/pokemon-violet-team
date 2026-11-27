import React, { useMemo, useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  HelpCircle,
  Search,
  ShieldAlert,
  Sparkles,
  Swords,
  X,
  Zap,
} from 'lucide-react';
import {
  BossManualHazard,
  PokedexEntry,
  PokemonType,
  RaidPlayMode,
  RaidRecommendationItem,
  RaidStarLevel,
  RosterPokemon,
  RosterRole,
} from '../types/pokemon';
import { ALL_POKEMON_TYPES } from '../engine/typeChart';
import { searchPokedex } from '../engine/search';
import { evaluateRaidMatchup } from '../engine/raidEngine';
import { TYPE_STYLE_MAP, TypeBadge } from './TypeBadge';

interface RaidTabProps {
  roster: RosterPokemon[];
  pokedex: PokedexEntry[];
}

const MANUAL_HAZARD_OPTIONS: { id: BossManualHazard; label: string; emoji: string }[] = [
  { id: 'foul_play', label: '欺诈(反物攻)', emoji: '🃏' },
  { id: 'sleep', label: '孢子/催眠/哈欠', emoji: '💤' },
  { id: 'clear_smog', label: '黑雾/清除之烟', emoji: '💨' },
  { id: 'weather_conflict', label: '晴雨沙暴冲突', emoji: '🌦️' },
  { id: 'will_o_wisp', label: '会鬼火', emoji: '🔥' },
  { id: 'breaking_swipe', label: '威吓/广域破坏', emoji: '📉' },
  { id: 'contact_punish', label: '反伤/持久力', emoji: '🌵' },
  { id: 'high_atk', label: '高物攻', emoji: '⚔️' },
  { id: 'high_spa', label: '高特攻', emoji: '🔮' },
];

const ROLE_BADGE_META: Record<RosterRole, { label: string; cls: string }> = {
  physical_attacker: {
    label: '物攻输出',
    cls: 'bg-orange-100 text-orange-700 dark:bg-orange-950 dark:text-orange-300',
  },
  special_attacker: {
    label: '特攻输出',
    cls: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300',
  },
  body_press_tank: {
    label: '物防扑击',
    cls: 'bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-300',
  },
  dedicated_support: {
    label: '专职辅助',
    cls: 'bg-pink-100 text-pink-700 dark:bg-pink-950 dark:text-pink-300',
  },
};

export const RaidTab: React.FC<RaidTabProps> = ({ roster, pokedex }) => {
  const [teraType, setTeraType] = useState<PokemonType>('格斗');
  const [starLevel, setStarLevel] = useState<RaidStarLevel>('6star');
  const [playMode, setPlayMode] = useState<RaidPlayMode>('solo');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedBoss, setSelectedBoss] = useState<PokedexEntry | null>(null);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [manualBaseTypes, setManualBaseTypes] = useState<PokemonType[]>([]);
  const [showManualTypePicker, setShowManualTypePicker] = useState(false);
  const [manualHazards, setManualHazards] = useState<BossManualHazard[]>([]);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [showMoreSafe, setShowMoreSafe] = useState(false);
  const [showAllRed, setShowAllRed] = useState(false);
  const [showEnvTips, setShowEnvTips] = useState(false);

  const suggestions = useMemo(
    () => searchPokedex(pokedex, searchQuery, 10),
    [pokedex, searchQuery]
  );

  const result = useMemo(
    () =>
      evaluateRaidMatchup(roster, {
        teraType,
        bossEntry: selectedBoss,
        manualBaseTypes,
        starLevel,
        playMode,
        manualHazards,
      }),
    [roster, teraType, selectedBoss, manualBaseTypes, starLevel, playMode, manualHazards]
  );

  // 未被提拔进 topRecommendations 的剩余绿榜/黄榜备选
  const topIds = useMemo(
    () => new Set(result.topRecommendations.map((x) => x.pokemon.id)),
    [result.topRecommendations]
  );
  const extraSafeBackups = useMemo(
    () =>
      [...result.greenList, ...result.yellowList].filter(
        (x) => !topIds.has(x.pokemon.id)
      ),
    [result.greenList, result.yellowList, topIds]
  );

  const toggleHazard = (h: BossManualHazard) => {
    setManualHazards((prev) =>
      prev.includes(h) ? prev.filter((x) => x !== h) : [...prev, h]
    );
  };

  const toggleManualBaseType = (t: PokemonType) => {
    setManualBaseTypes((prev) => {
      if (prev.includes(t)) return prev.filter((x) => x !== t);
      if (prev.length >= 2) return [prev[1], t];
      return [...prev, t];
    });
  };

  const handleSelectBoss = (entry: PokedexEntry) => {
    setSelectedBoss(entry);
    setSearchQuery('');
    setIsDropdownOpen(false);
    setManualBaseTypes([]);
  };

  const renderRecCard = (item: RaidRecommendationItem, rank?: number) => {
    const { pokemon } = item;
    const isExpanded = expandedId === pokemon.id;
    const roleMeta = ROLE_BADGE_META[pokemon.role] ?? ROLE_BADGE_META.physical_attacker;

    const borderCls =
      item.tier === 'green'
        ? 'border-emerald-500/80 bg-white dark:bg-slate-900 shadow-sm'
        : item.tier === 'yellow'
          ? 'border-amber-400/85 bg-amber-50/40 dark:bg-slate-900 shadow-sm'
          : 'border-orange-500/90 bg-orange-50/50 dark:bg-slate-900 shadow-sm';

    const rankBadgeCls =
      item.tier === 'green'
        ? rank === 1
          ? 'bg-emerald-600 text-white'
          : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/70 dark:text-emerald-200'
        : item.tier === 'yellow'
          ? 'bg-amber-500 text-slate-950'
          : 'bg-orange-600 text-white';

    return (
      <div
        key={pokemon.id}
        className={`rounded-xl border transition-all overflow-hidden ${borderCls}`}
      >
        <button
          type="button"
          onClick={() => setExpandedId(isExpanded ? null : pokemon.id)}
          className="w-full text-left p-3 focus:outline-none active:bg-slate-50 dark:active:bg-slate-800/60"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center flex-wrap gap-1.5 min-w-0">
              {rank !== undefined && (
                <span
                  className={`inline-flex items-center justify-center w-5 h-5 rounded-full text-xs font-extrabold ${rankBadgeCls}`}
                >
                  {rank}
                </span>
              )}
              <span className="font-extrabold text-base text-slate-900 dark:text-white truncate">
                {pokemon.nameZh}
              </span>
              <TypeBadge type={pokemon.teraType} isTera size="xs" />
              <span className={`px-1.5 py-0.5 rounded text-[11px] font-semibold ${roleMeta.cls}`}>
                {roleMeta.label}
              </span>

              {/* 三级降级状态标签 */}
              {item.promotedFallback === 'deadlock_yellow' && (
                <span className="px-1.5 py-0.5 rounded text-[10px] font-extrabold bg-amber-400 text-slate-950">
                  🟡 死局兜底
                </span>
              )}
              {item.promotedFallback === 'extreme_orange' && (
                <span className="px-1.5 py-0.5 rounded text-[10px] font-extrabold bg-orange-600 text-white">
                  🟠 极端强打
                </span>
              )}
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <span className="text-amber-500 text-xs tracking-tighter font-bold">
                {'★'.repeat(item.stars)}
              </span>
              {isExpanded ? (
                <ChevronUp className="w-4 h-4 text-slate-400" />
              ) : (
                <ChevronDown className="w-4 h-4 text-slate-400" />
              )}
            </div>
          </div>

          {/* 🟠 橙榜保命高亮横幅 */}
          {item.survivalBanner && (
            <div className="mt-2 px-2 py-1.5 rounded-lg bg-orange-100 dark:bg-orange-950/70 border border-orange-300 dark:border-orange-700 text-[11px] font-extrabold text-orange-900 dark:text-orange-200">
              {item.survivalBanner}
            </div>
          )}

          {/* 🚨 红色特性/招式陷阱警告 */}
          {item.trapAlerts.length > 0 && (
            <div className="mt-1.5 space-y-1">
              {item.trapAlerts.slice(0, 2).map((alert, idx) => (
                <div
                  key={idx}
                  className="px-2 py-1 rounded-md bg-rose-100/90 dark:bg-rose-950/70 border border-rose-300 dark:border-rose-800 text-[11px] font-bold text-rose-800 dark:text-rose-200"
                >
                  {alert}
                </div>
              ))}
            </div>
          )}

          {/* 推荐理由胶囊 */}
          <div className="mt-1.5 flex flex-wrap gap-1">
            {item.reasons.map((r, i) => (
              <span
                key={i}
                className={`inline-block px-1.5 py-0.5 rounded text-[11px] font-medium ${
                  item.tier === 'green'
                    ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-800/60'
                    : item.tier === 'yellow'
                      ? 'bg-amber-100/90 text-amber-900 dark:bg-amber-950/60 dark:text-amber-200 border border-amber-300/60 dark:border-amber-800/50'
                      : 'bg-orange-100/90 text-orange-900 dark:bg-orange-950/60 dark:text-orange-200'
                }`}
              >
                {r}
              </span>
            ))}
          </div>

          {/* 一句话避坑提示 */}
          <div className="mt-1.5 flex items-start gap-1 text-xs text-slate-600 dark:text-slate-300">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />
            <span className="line-clamp-2">
              {item.cautionNotes[0] ?? pokemon.shortWarning}
            </span>
          </div>
        </button>

        {/* 手风琴展开详情 */}
        {isExpanded && (
          <div className="px-3 pb-3 pt-2 border-t border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 space-y-2.5 text-xs">
            {item.abilityNullifyWarning && (
              <div className="p-2 rounded-lg bg-amber-100/90 dark:bg-amber-950/70 border border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-200 flex items-start gap-1.5">
                <Zap className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
                <span className="font-medium leading-relaxed">
                  {item.abilityNullifyWarning}
                </span>
              </div>
            )}

            {item.cautionNotes.length > 0 && (
              <div className="space-y-1">
                {item.cautionNotes.map((cn, idx) => (
                  <div
                    key={idx}
                    className="p-1.5 rounded bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border border-amber-200/70 dark:border-amber-800/50 font-medium"
                  >
                    {cn}
                  </div>
                ))}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-slate-600 dark:text-slate-300">
              <span>
                <strong className="text-slate-800 dark:text-slate-100">原属性：</strong>
                {pokemon.types.join('/')}
              </span>
              <span>
                <strong className="text-slate-800 dark:text-slate-100">特性：</strong>
                {pokemon.ability}
              </span>
              <span>
                <strong className="text-slate-800 dark:text-slate-100">道具：</strong>
                {pokemon.item}
              </span>
              <span>
                <strong className="text-slate-800 dark:text-slate-100">努力值：</strong>
                {pokemon.evs}
              </span>
            </div>

            <div>
              <div className="font-bold text-slate-700 dark:text-slate-200 mb-1">
                核心 4 配招：
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {pokemon.moves.map((mv, idx) => (
                  <div
                    key={idx}
                    className="px-2 py-1.5 rounded-md bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-semibold text-slate-800 dark:text-slate-100 truncate"
                  >
                    {idx + 1}. {mv}
                  </div>
                ))}
              </div>
            </div>

            <div className="p-2 rounded-lg bg-purple-50/90 dark:bg-purple-950/40 border border-purple-200/70 dark:border-purple-800/50 text-purple-950 dark:text-purple-200">
              <div className="font-bold mb-0.5 flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
                <span>标准出招节奏</span>
              </div>
              <p className="leading-relaxed">{pokemon.raidRotation}</p>
            </div>

            <div className="text-slate-600 dark:text-slate-400">
              <strong className="text-slate-800 dark:text-slate-200">破盾机制：</strong>
              {item.shieldAdvice}
            </div>

            <ul className="list-disc list-inside space-y-0.5 text-slate-600 dark:text-slate-400">
              {pokemon.notes.map((n, idx) => (
                <li key={idx} className="leading-relaxed">
                  {n}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    );
  };

  const bossDef = selectedBoss?.baseStats.def ?? 0;
  const bossSpd = selectedBoss?.baseStats.spd ?? 0;
  const defRatio =
    bossDef + bossSpd > 0 ? Math.round((bossDef / (bossDef + bossSpd)) * 100) : 50;

  const hasDeadlockFallback = result.topRecommendations.some(
    (x) => x.promotedFallback !== undefined
  );

  return (
    <div className="space-y-3 pb-6">
      {/* 顶部紧凑控制面板 */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3 shadow-sm space-y-2.5">
        {/* 第一行：星级 + 单刷/联机小开关 */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg flex-1">
            <button
              type="button"
              onClick={() => setStarLevel('6star')}
              className={`flex-1 py-1.5 px-2 rounded-md text-xs font-bold transition ${
                starLevel === '6star'
                  ? 'bg-purple-700 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              6★ 高难坑
            </button>
            <button
              type="button"
              onClick={() => setStarLevel('45star')}
              className={`flex-1 py-1.5 px-2 rounded-md text-xs font-bold transition ${
                starLevel === '45star'
                  ? 'bg-purple-700 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              4–5★ 速刷
            </button>
          </div>

          <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg flex-1">
            <button
              type="button"
              onClick={() => setPlayMode('solo')}
              className={`flex-1 py-1.5 px-2 rounded-md text-xs font-bold transition ${
                playMode === 'solo'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              单刷兜底
            </button>
            <button
              type="button"
              onClick={() => setPlayMode('online')}
              className={`flex-1 py-1.5 px-2 rounded-md text-xs font-bold transition ${
                playMode === 'online'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              联机快攻
            </button>
          </div>
        </div>

        {/* 第二行：18 属性彩色太晶图标网格 */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
              1. 点选 Boss 太晶属性：
            </span>
            <TypeBadge type={teraType} isTera size="xs" />
          </div>
          <div className="grid grid-cols-6 gap-1.5">
            {ALL_POKEMON_TYPES.map((t) => {
              const st = TYPE_STYLE_MAP[t];
              const active = teraType === t;
              return (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTeraType(t)}
                  className={`min-h-[38px] rounded-lg flex flex-col items-center justify-center text-xs font-extrabold transition active:scale-95 ${
                    active
                      ? `${st.bg} ${st.text} ring-2 ring-offset-1 ring-purple-500 dark:ring-offset-slate-900 shadow-md scale-[1.03]`
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  <span className="text-[11px] leading-none mb-0.5">{st.icon}</span>
                  <span className="leading-none">{t}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 第三行：Boss 搜索框 + 手选原属性 */}
        <div className="relative">
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onFocus={() => setIsDropdownOpen(true)}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setIsDropdownOpen(true);
                }}
                placeholder="2. 搜 Boss 中文或简拼 (如 洛托姆 / 土王 / txw)..."
                className="w-full pl-9 pr-8 py-2 rounded-xl text-sm bg-slate-100 dark:bg-slate-800 border border-transparent focus:border-purple-500 focus:bg-white dark:focus:bg-slate-900 focus:outline-none placeholder:text-slate-400"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {!selectedBoss && (
              <button
                type="button"
                onClick={() => setShowManualTypePicker(!showManualTypePicker)}
                className={`px-2.5 py-2 rounded-xl text-xs font-bold shrink-0 border transition ${
                  manualBaseTypes.length > 0 || showManualTypePicker
                    ? 'bg-purple-50 border-purple-400 text-purple-700 dark:bg-purple-950/60 dark:border-purple-700 dark:text-purple-300'
                    : 'bg-slate-100 border-transparent text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                {manualBaseTypes.length > 0
                  ? `原:${manualBaseTypes.join('/')}`
                  : '手选原属性'}
              </button>
            )}
          </div>

          {isDropdownOpen && searchQuery.trim().length > 0 && (
            <div className="absolute z-30 left-0 right-0 mt-1 max-h-64 overflow-y-auto rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-xl divide-y divide-slate-100 dark:divide-slate-800">
              {suggestions.length === 0 ? (
                <div className="p-3 text-xs text-center text-slate-400">
                  未找到匹配宝可梦，可直接点击右侧「手选原属性」
                </div>
              ) : (
                suggestions.map((entry) => (
                  <button
                    key={entry.id}
                    type="button"
                    onClick={() => handleSelectBoss(entry)}
                    className="w-full px-3 py-2.5 text-left flex items-center justify-between hover:bg-purple-50 dark:hover:bg-slate-800 active:bg-purple-100"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-[11px] font-mono text-slate-400">
                        #{entry.dexNum}
                      </span>
                      <span className="font-bold text-sm text-slate-800 dark:text-slate-100 truncate">
                        {entry.nameZh}
                      </span>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {entry.types.map((t) => (
                        <TypeBadge key={t} type={t} size="xs" />
                      ))}
                    </div>
                  </button>
                ))
              )}
            </div>
          )}
        </div>

        {/* 已选 Boss 详情卡片 */}
        {selectedBoss && (
          <div className="p-2.5 rounded-xl bg-purple-50/70 dark:bg-slate-800/80 border border-purple-200/80 dark:border-slate-700 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="font-extrabold text-sm text-slate-900 dark:text-white">
                  Boss：{selectedBoss.nameZh}
                </span>
                {selectedBoss.types.map((t) => (
                  <TypeBadge key={t} type={t} size="xs" />
                ))}
              </div>
              <button
                type="button"
                onClick={() => setSelectedBoss(null)}
                className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-md text-xs font-semibold bg-slate-200/80 dark:bg-slate-700 text-slate-700 dark:text-slate-200"
              >
                <X className="w-3.5 h-3.5" />
                清除
              </button>
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-[11px] font-semibold">
                <span className="text-orange-700 dark:text-orange-300">
                  物防 {bossDef}（物攻 {selectedBoss.baseStats.atk}）
                </span>
                <span className="text-indigo-700 dark:text-indigo-300">
                  （特攻 {selectedBoss.baseStats.spa}）特防 {bossSpd}
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-indigo-200 dark:bg-indigo-950 overflow-hidden flex">
                <div
                  style={{ width: `${defRatio}%` }}
                  className="bg-orange-500 h-full transition-all"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1 text-[11px]">
              <span className="text-slate-500 dark:text-slate-400">可能特性：</span>
              {selectedBoss.abilities.map((ab) => (
                <span
                  key={ab}
                  className="px-1.5 py-0.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-medium"
                >
                  {ab}
                </span>
              ))}
              {selectedBoss.raidHazardTags?.map((tag) => (
                <span
                  key={tag}
                  className="px-1.5 py-0.5 rounded bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-300 font-bold"
                >
                  ⚠️ {tag}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* 手选 Boss 原属性区 */}
        {!selectedBoss && showManualTypePicker && (
          <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-slate-600 dark:text-slate-300">
                点选 Boss 原属性（最多 2 个，模拟 3 本系复合打击面）：
              </span>
              {manualBaseTypes.length > 0 && (
                <button
                  type="button"
                  onClick={() => setManualBaseTypes([])}
                  className="text-rose-500 font-semibold"
                >
                  清空
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-1">
              {ALL_POKEMON_TYPES.map((t) => {
                const selected = manualBaseTypes.includes(t);
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() => toggleManualBaseType(t)}
                    className={`px-2 py-1 rounded-md text-xs font-bold transition ${
                      selected
                        ? 'bg-purple-600 text-white'
                        : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {t}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* 第四行：V2 扩展极端干扰快捷筛选 Tag */}
        <div>
          <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-1">
            3. Boss 常见高危干扰快捷勾选（点击重排）：
          </div>
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {MANUAL_HAZARD_OPTIONS.map((opt) => {
              const active = manualHazards.includes(opt.id);
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => toggleHazard(opt.id)}
                  className={`px-2.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap border transition shrink-0 ${
                    active
                      ? 'bg-amber-500 text-slate-950 border-amber-500 font-extrabold shadow-sm'
                      : 'bg-slate-50 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {opt.emoji} {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* 🚨 全局 Boss 隐藏特性 / 反制机制强警示横幅 */}
      {result.globalTrapBanners.length > 0 && (
        <section className="rounded-xl border border-rose-400 dark:border-rose-700 bg-rose-50 dark:bg-rose-950/50 p-3 space-y-1.5 shadow-sm">
          <div className="text-xs font-extrabold text-rose-700 dark:text-rose-300 flex items-center gap-1">
            <AlertOctagon className="w-4 h-4 shrink-0" />
            <span>高危特性 / 招式陷阱拦截预警</span>
          </div>
          {result.globalTrapBanners.map((banner, i) => (
            <p
              key={i}
              className="text-xs text-rose-900 dark:text-rose-200 leading-relaxed font-medium"
            >
              {banner}
            </p>
          ))}
        </section>
      )}

      {/* 防御倾向一句话提示 */}
      <div className="px-3 py-1.5 rounded-xl bg-indigo-50/90 dark:bg-indigo-950/40 border border-indigo-200/60 dark:border-indigo-900/50 text-xs font-semibold text-indigo-900 dark:text-indigo-200 flex items-center gap-1.5">
        <Swords className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" />
        <span className="truncate">{result.bossDefenseHint}</span>
      </div>

      {/* 主推荐区：绿榜完美解 + 3级死局自动降级兜底 */}
      <section className="space-y-2">
        <div className="flex items-center justify-between px-0.5">
          <h2 className="text-sm font-extrabold text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4" />
            <span>
              {hasDeadlockFallback
                ? `推荐打手（含多属性死局自动降级兜底）`
                : `绿榜完美解（Top ${result.topRecommendations.length} · 点击展开配招）`}
            </span>
          </h2>
        </div>

        <div className="space-y-2">
          {result.topRecommendations.map((item, idx) => renderRecCard(item, idx + 1))}
        </div>
      </section>

      {/* 🟡 更多零弱点安全备选（折叠抽屉） */}
      {extraSafeBackups.length > 0 && (
        <section className="rounded-xl border border-amber-300/70 dark:border-amber-800/60 bg-amber-50/40 dark:bg-slate-900/50 overflow-hidden">
          <button
            type="button"
            onClick={() => setShowMoreSafe(!showMoreSafe)}
            className="w-full px-3 py-2 flex items-center justify-between text-xs font-bold text-amber-800 dark:text-amber-300"
          >
            <span>🟡 更多零弱点备选（{extraSafeBackups.length} 只对全本系 ≤1× 安全）</span>
            {showMoreSafe ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
          {showMoreSafe && (
            <div className="p-2.5 pt-0 space-y-2">
              {extraSafeBackups.map((item) => renderRecCard(item))}
            </div>
          )}
        </section>
      )}

      {/* 🔴 红榜严禁上场 */}
      <section className="rounded-xl border border-rose-300/80 dark:border-rose-900/70 bg-rose-50/70 dark:bg-rose-950/25 p-3 space-y-2">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-extrabold text-rose-700 dark:text-rose-400 flex items-center gap-1">
            <ShieldAlert className="w-4 h-4" />
            <span>红榜严禁首发（{result.redList.length} 只被克制 / 陷阱封锁）</span>
          </h2>
          {result.redList.length > 8 && (
            <button
              type="button"
              onClick={() => setShowAllRed(!showAllRed)}
              className="text-[11px] font-bold text-rose-600 dark:text-rose-400"
            >
              {showAllRed ? '收起' : `展开全部(${result.redList.length})`}
            </button>
          )}
        </div>

        {result.redList.length === 0 ? (
          <p className="text-xs text-slate-500">当前属性组合下无队员触发红榜排除。</p>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {(showAllRed ? result.redList : result.redList.slice(0, 8)).map((item) => (
              <span
                key={item.pokemon.id}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-800/80 text-rose-800 dark:text-rose-300 shadow-sm"
              >
                <strong className="font-extrabold">{item.pokemon.nameZh}</strong>
                <span className="text-rose-600/90 dark:text-rose-400">
                  {item.redReasons.join(' · ')}
                </span>
              </span>
            ))}
          </div>
        )}
      </section>

      {/* 环境与应援规则提示 */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <button
          type="button"
          onClick={() => setShowEnvTips(!showEnvTips)}
          className="w-full px-3 py-2.5 flex items-center justify-between text-xs font-bold text-slate-600 dark:text-slate-300"
        >
          <span className="flex items-center gap-1.5">
            <HelpCircle className="w-4 h-4 text-purple-500" />
            太晶坑三级降级兜底 & 破盾应援铁律
          </span>
          {showEnvTips ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>
        {showEnvTips && (
          <ul className="px-3 pb-3 text-xs text-slate-600 dark:text-slate-400 space-y-1.5 border-t border-slate-100 dark:border-slate-800 pt-2">
            <li>• <strong>三级兜底机制</strong>：🟢绿榜(全本系≤1×且2×克制) → 🟡黄榜(全本系≤1×，星晶2×或1×本系站撸) → 🟠橙榜(仅当绿+黄不足3只时触发，优先推荐开太晶可洗掉弱点的强打手)。</li>
            {result.environmentTips.map((tip, i) => (
              <li key={i}>• {tip}</li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
};
