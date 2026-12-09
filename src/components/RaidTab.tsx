import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  ChevronDown,
  ChevronUp,
  Info,
  Search,
  Share2,
  ShieldAlert,
  Star,
  X,
} from 'lucide-react';
import {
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
import { TYPE_META_MAP, TeraGemIcon, TypeBadge } from './TypeBadge';
import { PokemonAvatar } from './PokemonAvatar';

interface RaidTabProps {
  roster: RosterPokemon[];
  pokedex: PokedexEntry[];
  initialTera?: PokemonType | null;
  initialBossSprite?: number | null;
  initialStar?: RaidStarLevel | null;
}

const ROLE_LABELS: Record<RosterRole, string> = {
  physical_attacker: '物攻',
  special_attacker: '特攻',
  body_press_tank: '物防扑击',
  dedicated_support: '辅助',
};

export const RaidTab: React.FC<RaidTabProps> = ({
  roster,
  pokedex,
  initialTera,
  initialBossSprite,
  initialStar,
}) => {
  const [teraType, setTeraType] = useState<PokemonType>(
    initialTera ?? '格斗'
  );
  const [starLevel, setStarLevel] = useState<RaidStarLevel>(
    initialStar ?? '6star'
  );
  const [playMode, setPlayMode] = useState<RaidPlayMode>('solo');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedBoss, setSelectedBoss] = useState<PokedexEntry | null>(() =>
    initialBossSprite
      ? pokedex.find((p) => p.spriteId === initialBossSprite) ?? null
      : null
  );
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [manualBaseTypes, setManualBaseTypes] = useState<PokemonType[]>([]);
  const [showManualTypePicker, setShowManualTypePicker] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [showMoreSafe, setShowMoreSafe] = useState(false);
  const [showAllRed, setShowAllRed] = useState(false);
  const [showEnvTips, setShowEnvTips] = useState(false);
  const [showAllBanners, setShowAllBanners] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);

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
      }),
    [roster, teraType, selectedBoss, manualBaseTypes, starLevel, playMode]
  );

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
    const roleLabel = ROLE_LABELS[pokemon.role] ?? '输出';

    const leftBarCls =
      item.tier === 'green'
        ? 'border-l-[3px] border-l-emerald-600/80 dark:border-l-emerald-500/80'
        : item.tier === 'yellow'
          ? 'border-l-[3px] border-l-amber-500/80'
          : 'border-l-[3px] border-l-orange-500/80';

    return (
      <div
        key={pokemon.id}
        className={`rotom-card transition overflow-hidden ${leftBarCls}`}
      >
        <button
          type="button"
          onClick={() => setExpandedId(isExpanded ? null : pokemon.id)}
          className="w-full text-left p-3.5 focus:outline-none active:bg-slate-50/70 dark:active:bg-slate-800/40"
        >
          <div className="flex items-start gap-3">
            <PokemonAvatar
              rosterId={pokemon.id}
              spriteId={pokemon.spriteId}
              isShiny={pokemon.isShiny}
              nameZh={pokemon.nameZh}
              accentType={pokemon.teraType}
              size="md"
            />

            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center flex-wrap gap-1.5 min-w-0">
                  {rank !== undefined && (
                    <span className="text-xs font-mono font-semibold text-slate-400 dark:text-slate-500">
                      0{rank}
                    </span>
                  )}
                  <span className="font-bold text-[15px] text-slate-900 dark:text-slate-100 truncate">
                    {pokemon.nameZh}
                  </span>
                  <span className="text-[11px] font-mono text-sky-600 dark:text-sky-400">
                    Lv.{pokemon.level ?? 100}
                  </span>
                  <TypeBadge type={pokemon.teraType} isTera size="xs" />
                  <span className="px-1.5 py-0.5 rounded text-[11px] font-medium bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                    {roleLabel}
                  </span>

                  {item.promotedFallback === 'deadlock_yellow' && (
                    <span className="px-1.5 py-0.5 rounded text-[11px] font-medium bg-amber-50 text-amber-800 border border-amber-200/80 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800/60">
                      死局兜底
                    </span>
                  )}
                  {item.promotedFallback === 'extreme_orange' && (
                    <span className="px-1.5 py-0.5 rounded text-[11px] font-medium bg-orange-50 text-orange-800 border border-orange-200/80 dark:bg-orange-950/40 dark:text-orange-300 dark:border-orange-800/60">
                      极端强打
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <div className="flex items-center text-amber-500/85">
                    {Array.from({ length: item.stars }).map((_, idx) => (
                      <Star
                        key={idx}
                        className="w-3 h-3 fill-current stroke-none"
                      />
                    ))}
                  </div>
                  {isExpanded ? (
                    <ChevronUp className="w-4 h-4 text-slate-400" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-slate-400" />
                  )}
                </div>
              </div>

              {/* 推荐依据 */}
              <div className="mt-1.5 flex flex-wrap gap-1">
                {item.reasons.map((r, i) => (
                  <span
                    key={i}
                    className="inline-block px-1.5 py-0.5 rounded text-[11px] bg-slate-100/90 text-slate-600 dark:bg-slate-800/80 dark:text-slate-300"
                  >
                    {r}
                  </span>
                ))}
              </div>

              {/* 橙榜保命提示 */}
              {item.survivalBanner && (
                <div className="mt-2 px-2.5 py-1.5 rounded-lg bg-orange-50/70 dark:bg-orange-950/30 border border-orange-200/70 dark:border-orange-800/50 text-[11px] text-orange-900 dark:text-orange-200">
                  {item.survivalBanner}
                </div>
              )}

              {/* 特性/招式风险提示 */}
              {item.trapAlerts.length > 0 && (
                <div className="mt-1.5 space-y-1">
                  {item.trapAlerts.slice(0, 2).map((alert, idx) => (
                    <div
                      key={idx}
                      className="px-2.5 py-1 rounded-lg bg-rose-50/70 dark:bg-rose-950/30 border border-rose-200/70 dark:border-rose-800/50 text-[11px] text-rose-800 dark:text-rose-200"
                    >
                      {alert}
                    </div>
                  ))}
                </div>
              )}

              {/* 简短注意事项（完整展示不截断） */}
              <div className="mt-1.5 flex items-start gap-1.5 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                <AlertCircle className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                <span>
                  {item.cautionNotes[0] ?? pokemon.shortWarning}
                </span>
              </div>
            </div>
          </div>
        </button>

        {/* 展开详情 */}
        {isExpanded && (
          <div className="px-3.5 pb-3.5 pt-2.5 border-t border-slate-100 dark:border-slate-800/80 bg-slate-50/50 dark:bg-[#151820] space-y-2.5 text-xs">
            {item.abilityNullifyWarning && (
              <div className="p-2.5 rounded-lg bg-amber-50/70 dark:bg-amber-950/25 border border-amber-200/70 dark:border-amber-800/50 text-amber-900 dark:text-amber-200 leading-relaxed">
                {item.abilityNullifyWarning}
              </div>
            )}

            {item.cautionNotes.length > 0 && (
              <div className="space-y-1">
                {item.cautionNotes.map((cn, idx) => (
                  <div
                    key={idx}
                    className="p-2 rounded-lg bg-slate-100/80 dark:bg-slate-800/60 text-slate-700 dark:text-slate-300"
                  >
                    {cn}
                  </div>
                ))}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-slate-500 dark:text-slate-400">
              <span>
                <strong className="font-medium text-slate-700 dark:text-slate-200">
                  原属性：
                </strong>
                {pokemon.types.join(' / ')}
              </span>
              <span>
                <strong className="font-medium text-slate-700 dark:text-slate-200">
                  特性：
                </strong>
                {pokemon.ability}
              </span>
              <span>
                <strong className="font-medium text-slate-700 dark:text-slate-200">
                  道具：
                </strong>
                {pokemon.item}
              </span>
              <span>
                <strong className="font-medium text-slate-700 dark:text-slate-200">
                  努力值：
                </strong>
                {pokemon.evs}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              {pokemon.moves.map((mv, idx) => (
                <div
                  key={idx}
                  className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#1d222d] border border-slate-200/80 dark:border-slate-700/70 font-medium text-slate-800 dark:text-slate-200 truncate"
                >
                  {idx + 1}. {mv}
                </div>
              ))}
            </div>

            <div className="p-2.5 rounded-lg bg-white dark:bg-[#1d222d] border border-slate-200/80 dark:border-slate-700/70 text-slate-700 dark:text-slate-300">
              <div className="font-semibold text-slate-900 dark:text-slate-100 mb-0.5">
                出招节奏
              </div>
              <p className="leading-relaxed">{pokemon.raidRotation}</p>
            </div>

            <div className="text-slate-500 dark:text-slate-400">
              <strong className="font-medium text-slate-700 dark:text-slate-200">
                破盾判定：
              </strong>
              {item.shieldAdvice}
            </div>

            <ul className="list-disc list-inside space-y-0.5 text-slate-500 dark:text-slate-400">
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

  return (
    <div className="space-y-3 pb-6">
      {/* 顶部洛托姆筛选区 */}
      <section className="rotom-card p-3.5 space-y-3">
        {/* 星级与单刷/联机切换（严格对应 6★Lv.90 / 5★Lv.75 / 3–4★Lv.45 内部等级） */}
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center bg-[#f2eee8] dark:bg-[#111423] p-0.5 rounded-lg flex-[1.35] min-w-[205px]">
            <button
              type="button"
              onClick={() => setStarLevel('6star')}
              className={`flex-1 py-1.5 px-1.5 rounded-md text-xs font-semibold transition whitespace-nowrap ${
                starLevel === '6star'
                  ? 'bg-white dark:bg-[#232741] text-[var(--academy-primary)] dark:text-sky-300 shadow-sm'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              6★
            </button>
            <button
              type="button"
              onClick={() => setStarLevel('5star')}
              className={`flex-1 py-1.5 px-1.5 rounded-md text-xs font-semibold transition whitespace-nowrap ${
                starLevel === '5star' || starLevel === '45star'
                  ? 'bg-white dark:bg-[#232741] text-[var(--academy-primary)] dark:text-sky-300 shadow-sm'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              5★
            </button>
            <button
              type="button"
              onClick={() => setStarLevel('34star')}
              className={`flex-1 py-1.5 px-1.5 rounded-md text-xs font-semibold transition whitespace-nowrap ${
                starLevel === '34star'
                  ? 'bg-white dark:bg-[#232741] text-[var(--academy-primary)] dark:text-sky-300 shadow-sm'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              3–4★
            </button>
          </div>

          <div className="flex items-center bg-[#f2eee8] dark:bg-[#111423] p-0.5 rounded-lg flex-1 min-w-[130px]">
            <button
              type="button"
              onClick={() => setPlayMode('solo')}
              className={`flex-1 py-1.5 px-2 rounded-md text-xs font-semibold transition whitespace-nowrap ${
                playMode === 'solo'
                  ? 'bg-white dark:bg-[#232741] text-[var(--academy-primary)] dark:text-sky-300 shadow-sm'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              单人
            </button>
            <button
              type="button"
              onClick={() => setPlayMode('online')}
              className={`flex-1 py-1.5 px-2 rounded-md text-xs font-semibold transition whitespace-nowrap ${
                playMode === 'online'
                  ? 'bg-white dark:bg-[#232741] text-[var(--academy-primary)] dark:text-sky-300 shadow-sm'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              联机
            </button>
          </div>
        </div>

        {/* 18 属性太晶选择网格（展示《宝可梦 朱／紫》游戏内原版六角太晶宝石图标） */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
              <span className="rotom-bar" />
              <span>Boss 太晶属性</span>
            </span>
            <TypeBadge type={teraType} isTera size="xs" />
          </div>
          <div className="grid grid-cols-6 gap-1.5">
            {ALL_POKEMON_TYPES.map((t) => {
              const active = teraType === t;
              const meta = TYPE_META_MAP[t];
              return (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTeraType(t)}
                  style={
                    active
                      ? {
                          borderColor: meta.dotColor,
                          boxShadow: `0 0 0 1px ${meta.dotColor}`,
                        }
                      : undefined
                  }
                  className={`min-h-[48px] rounded-xl flex flex-col items-center justify-center gap-0.5 text-xs border transition active:scale-95 ${
                    active
                      ? `${meta.pillCls} font-bold scale-[1.03]`
                      : 'bg-[#faf8f5] dark:bg-[#151422] text-slate-700 dark:text-slate-300 border-[#ebe5dc] dark:border-[#2a2740] hover:bg-[#f4f0ea] dark:hover:bg-[#1e1c30]'
                  }`}
                >
                  <TeraGemIcon type={t} size="md" />
                  <span className="leading-none text-[11px]">{t}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Boss 搜索框（选中后自动调取内置技能与特性攻略库推理） */}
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
                placeholder="搜索 Boss 名称或拼音首字母 (如 txw / 败露球菇)..."
                className="w-full pl-9 pr-8 py-2 rounded-xl text-sm bg-slate-100/90 dark:bg-[#12151c] border border-transparent focus:border-slate-400 dark:focus:border-slate-600 focus:bg-white dark:focus:bg-[#191d26] focus:outline-none placeholder:text-slate-400"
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
                className={`px-3 py-2 rounded-xl text-xs font-medium shrink-0 border transition ${
                  manualBaseTypes.length > 0 || showManualTypePicker
                    ? 'bg-slate-800 text-white border-slate-800 dark:bg-slate-200 dark:text-slate-900 dark:border-slate-200'
                    : 'bg-slate-100/90 border-transparent text-slate-600 dark:bg-[#12151c] dark:text-slate-300'
                }`}
              >
                {manualBaseTypes.length > 0
                  ? `原:${manualBaseTypes.join('/')}`
                  : '原属性'}
              </button>
            )}
          </div>

          {isDropdownOpen && searchQuery.trim().length > 0 && (
            <div className="absolute z-30 left-0 right-0 mt-1.5 max-h-64 overflow-y-auto rounded-xl bg-white dark:bg-[#191d26] border border-slate-200 dark:border-slate-700 shadow-lg divide-y divide-slate-100 dark:divide-slate-800">
              {suggestions.length === 0 ? (
                <div className="p-3 text-xs text-center text-slate-400">
                  未找到对应图鉴，可点击右侧「原属性」直接选择
                </div>
              ) : (
                suggestions.map((entry) => (
                  <button
                    key={entry.id}
                    type="button"
                    onClick={() => handleSelectBoss(entry)}
                    className="w-full px-3 py-2 text-left flex items-center justify-between hover:bg-slate-50 dark:hover:bg-slate-800/60"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <PokemonAvatar
                        spriteId={entry.spriteId}
                        nameZh={entry.nameZh}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <div className="font-semibold text-sm text-slate-800 dark:text-slate-100 truncate">
                          {entry.nameZh}
                        </div>
                        <div className="text-[11px] text-slate-400 font-mono">
                          #{entry.dexNum}
                        </div>
                      </div>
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

        {/* 已选 Boss 资料卡（自动展示种族防线与内置坑点危险词条） */}
        {selectedBoss && (
          <div className="p-3 rounded-xl bg-slate-50/90 dark:bg-[#14171f] border border-slate-200/80 dark:border-slate-800 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <PokemonAvatar
                  spriteId={selectedBoss.spriteId}
                  nameZh={selectedBoss.nameZh}
                  accentType={selectedBoss.types[0]}
                  size="md"
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="font-bold text-sm text-slate-900 dark:text-white">
                      {selectedBoss.nameZh}
                    </span>
                    {selectedBoss.types.map((t) => (
                      <TypeBadge key={t} type={t} size="xs" />
                    ))}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                    特性：{selectedBoss.abilities.join(' / ')}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedBoss(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-200/60 dark:hover:bg-slate-800"
                title="清除 Boss"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* 图鉴风柔和双防对比条 */}
            <div className="space-y-1">
              <div className="flex justify-between text-[11px] text-slate-500 dark:text-slate-400">
                <span>
                  物防 <strong className="text-[#b85a3a] dark:text-[#f0a084]">{bossDef}</strong> · 物攻 {selectedBoss.baseStats.atk}
                </span>
                <span>
                  特攻 {selectedBoss.baseStats.spa} · 特防 <strong className="text-[#4965b0] dark:text-[#9cb4f5]">{bossSpd}</strong>
                </span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-[#cdd8f6] dark:bg-[#2a3659] overflow-hidden flex">
                <div
                  style={{ width: `${defRatio}%` }}
                  className="bg-[#df8568] dark:bg-[#c96e53] h-full transition-all"
                />
              </div>
            </div>

            {selectedBoss.raidHazardTags && selectedBoss.raidHazardTags.length > 0 && (
              <div className="flex flex-wrap items-center gap-1 text-[11px]">
                <span className="text-slate-400">自动识别机制：</span>
                {selectedBoss.raidHazardTags.map((tag) => (
                  <span
                    key={tag}
                    className="px-1.5 py-0.5 rounded bg-amber-50/90 dark:bg-amber-950/40 border border-amber-200/70 dark:border-amber-800/50 text-amber-800 dark:text-amber-300 font-medium"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            )}
          </div>
        )}

        {/* 手选原属性面板 */}
        {!selectedBoss && showManualTypePicker && (
          <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-[#14171f] border border-slate-200/80 dark:border-slate-800 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-500 dark:text-slate-400">
                选择 Boss 原属性（最多 2 个）
              </span>
              {manualBaseTypes.length > 0 && (
                <button
                  type="button"
                  onClick={() => setManualBaseTypes([])}
                  className="text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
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
                    className={`px-2 py-1 rounded-md text-xs font-medium transition ${
                      selected
                        ? 'bg-slate-800 text-white dark:bg-slate-200 dark:text-slate-900'
                        : 'bg-white dark:bg-[#191d26] text-slate-600 dark:text-slate-300 border border-slate-200/80 dark:border-slate-700'
                    }`}
                  >
                    {t}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* Boss 机制预警横幅（仅在检出反制特性或高危技能时合并展示在 1 张紧凑提示卡内） */}
      {result.globalTrapBanners.length > 0 && (
        <section className="rounded-xl border border-amber-200/80 dark:border-amber-900/50 bg-amber-50/50 dark:bg-amber-950/20 p-3 space-y-1">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-900 dark:text-amber-200">
              <AlertCircle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
              <span>坑点与机制提示</span>
            </span>
            {result.globalTrapBanners.length > 2 && (
              <button
                type="button"
                onClick={() => setShowAllBanners((v) => !v)}
                className="text-[11px] font-semibold text-amber-800 dark:text-amber-300 underline underline-offset-2 shrink-0"
              >
                {showAllBanners
                  ? '收起'
                  : `展开全部(${result.globalTrapBanners.length})`}
              </button>
            )}
          </div>
          <ul className="space-y-0.5 text-xs text-amber-900 dark:text-amber-200 leading-relaxed">
            {(showAllBanners
              ? result.globalTrapBanners
              : result.globalTrapBanners.slice(0, 2)
            ).map((banner, i) => (
              <li key={i}>• {banner}</li>
            ))}
          </ul>
        </section>
      )}

      {/* 推荐出战列表 */}
      <section className="space-y-2">
        <div className="flex items-center justify-between gap-2 px-1">
          <h2 className="text-xs font-semibold text-slate-600 dark:text-slate-300 flex items-center gap-1.5 min-w-0">
            <span className="rotom-bar shrink-0" />
            <span className="truncate">推荐打手 · {result.bossDefenseHint}</span>
          </h2>
          <button
            type="button"
            onClick={async () => {
              const params = new URLSearchParams({
                tab: 'raid',
                tera: teraType,
                star: starLevel,
              });
              if (selectedBoss) params.set('boss', String(selectedBoss.spriteId));
              const url = `${window.location.origin}${window.location.pathname}?${params.toString()}`;
              try {
                await navigator.clipboard.writeText(url);
                setLinkCopied(true);
                setTimeout(() => setLinkCopied(false), 1800);
              } catch {
                // Ignore
              }
            }}
            title="复制当前太晶坑对策直达链接"
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-white/90 dark:bg-slate-800/90 text-slate-600 dark:text-slate-300 border border-slate-200/80 dark:border-slate-700 hover:text-[var(--academy-text)] shrink-0"
          >
            {linkCopied ? (
              <Check className="w-3 h-3 text-emerald-600" />
            ) : (
              <Share2 className="w-3 h-3" />
            )}
            <span>{linkCopied ? '已复制' : '分享'}</span>
          </button>
        </div>

        <div className="space-y-2">
          {result.topRecommendations.map((item, idx) => renderRecCard(item, idx + 1))}
        </div>
      </section>

      {/* 其余无弱点备选 */}
      {extraSafeBackups.length > 0 && (
        <section className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#191d26] overflow-hidden">
          <button
            type="button"
            onClick={() => setShowMoreSafe(!showMoreSafe)}
            className="w-full px-3.5 py-2.5 flex items-center justify-between text-xs font-medium text-slate-600 dark:text-slate-300"
          >
            <span>其余无弱点备选（{extraSafeBackups.length} 只）</span>
            {showMoreSafe ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
          {showMoreSafe && (
            <div className="p-2.5 pt-0 space-y-2">
              {extraSafeBackups.map((item) => renderRecCard(item))}
            </div>
          )}
        </section>
      )}

      {/* 避坑禁用列表 */}
      <section className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white/70 dark:bg-[#191d26]/70 p-3 space-y-2">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold text-slate-600 dark:text-slate-400 flex items-center gap-1.5">
            <ShieldAlert className="w-3.5 h-3.5 text-rose-500/80" />
            <span>不宜首发（{result.redList.length} 只受克制或机制限制）</span>
          </h2>
          {result.redList.length > 8 && (
            <button
              type="button"
              onClick={() => setShowAllRed(!showAllRed)}
              className="text-[11px] font-medium text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
            >
              {showAllRed ? '收起' : `查看全部(${result.redList.length})`}
            </button>
          )}
        </div>

        {result.redList.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {(showAllRed ? result.redList : result.redList.slice(0, 8)).map((item) => (
              <span
                key={item.pokemon.id}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] bg-slate-100/80 dark:bg-slate-800/70 text-slate-700 dark:text-slate-300"
              >
                <span className="font-semibold">{item.pokemon.nameZh}</span>
                <span className="text-rose-600/85 dark:text-rose-400/90">
                  {item.redReasons.join(' · ')}
                </span>
              </span>
            ))}
          </div>
        )}
      </section>

      {/* 机制速查备忘 */}
      <section className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#191d26] overflow-hidden">
        <button
          type="button"
          onClick={() => setShowEnvTips(!showEnvTips)}
          className="w-full px-3.5 py-2.5 flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400"
        >
          <span className="flex items-center gap-1.5">
            <Info className="w-3.5 h-3.5" />
            太晶战破盾与应援备忘
          </span>
          {showEnvTips ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>
        {showEnvTips && (
          <ul className="px-3.5 pb-3 text-xs text-slate-500 dark:text-slate-400 space-y-1.5 border-t border-slate-100 dark:border-slate-800 pt-2.5">
            {result.environmentTips.map((tip, i) => (
              <li key={i}>• {tip}</li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
};
