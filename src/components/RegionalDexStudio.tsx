import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRightLeft,
  Compass,
  Loader2,
  Sparkles,
} from 'lucide-react';
import { GameVersion, PokemonType } from '../types/pokemon';
import { RegionalDexFilterId, RegionalDexId } from '../engine/deepLink';
import { scoreSmartMatch } from '../engine/search';
import { PokemonAvatar } from './PokemonAvatar';
import { TypeBadge } from './TypeBadge';

export interface RegionalDexEntry {
  n: number;
  id: number;
  sp: number;
  zh: string;
  en: string;
  py: string;
  ty: PokemonType[];
  tags: string[];
  ver: 'both' | 'S' | 'V';
  how?: string;
  howS?: string;
  howV?: string;
  swap?: 'S' | 'V';
  home?: 'dlc' | 'event';
  cross?: string;
  crossS?: string;
  crossV?: string;
  evFrom?: string;
  evFromSp?: number;
  evMethod?: string;
}

const REGION_META: Array<{
  id: RegionalDexId;
  label: string;
  count: number;
  short: string;
}> = [
  { id: 'paldea', label: '帕底亚图鉴', count: 400, short: '帕底亚 400' },
  { id: 'kitakami', label: '北上乡图鉴', count: 200, short: '北上乡 200' },
  { id: 'blueberry', label: '蓝莓图鉴', count: 243, short: '蓝莓 243' },
];

const DEX_CACHE = new Map<RegionalDexId, RegionalDexEntry[]>();

async function loadRegionalDex(id: RegionalDexId): Promise<RegionalDexEntry[]> {
  const cached = DEX_CACHE.get(id);
  if (cached) return cached;
  let mod: { default: RegionalDexEntry[] };
  if (id === 'paldea') {
    mod = (await import('../data/regional/paldea.json')) as unknown as {
      default: RegionalDexEntry[];
    };
  } else if (id === 'kitakami') {
    mod = (await import('../data/regional/kitakami.json')) as unknown as {
      default: RegionalDexEntry[];
    };
  } else {
    mod = (await import('../data/regional/blueberry.json')) as unknown as {
      default: RegionalDexEntry[];
    };
  }
  DEX_CACHE.set(id, mod.default);
  return mod.default;
}

function getTagStyle(tag: string): string {
  switch (tag) {
    case '朱版限定':
      return 'bg-orange-500/15 text-orange-700 dark:text-orange-300 border-orange-500/25';
    case '紫版限定':
      return 'bg-purple-500/15 text-purple-700 dark:text-purple-300 border-purple-500/25';
    case '蓝莓生态区扩建':
      return 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/25';
    case '特殊进化':
      return 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/25';
    case '升级进化':
      return 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/25';
    case '通信交换':
      return 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/25';
    case '剧情定点':
      return 'bg-fuchsia-500/15 text-fuchsia-700 dark:text-fuchsia-300 border-fuchsia-500/25';
    case '活动/HOME':
      return 'bg-violet-500/15 text-violet-700 dark:text-violet-300 border-violet-500/25';
    default:
      return 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/20';
  }
}

interface RegionalDexStudioProps {
  gameVersion: GameVersion;
  searchQuery: string;
  initialDex?: RegionalDexId;
  initialFilter?: RegionalDexFilterId;
  onStateChange?: (state: {
    dex: RegionalDexId;
    dfilter: RegionalDexFilterId;
  }) => void;
}

const PAGE_SIZE = 60;

export const RegionalDexStudio: React.FC<RegionalDexStudioProps> = ({
  gameVersion,
  searchQuery,
  initialDex,
  initialFilter,
  onStateChange,
}) => {
  const [dexId, setDexId] = useState<RegionalDexId>(initialDex ?? 'paldea');
  const [filterMode, setFilterMode] = useState<RegionalDexFilterId>(
    initialFilter ?? 'all'
  );
  const [entries, setEntries] = useState<RegionalDexEntry[]>(
    () => DEX_CACHE.get(initialDex ?? 'paldea') ?? []
  );
  const [loading, setLoading] = useState<boolean>(
    () => !DEX_CACHE.has(initialDex ?? 'paldea')
  );
  const [error, setError] = useState<string | null>(null);
  const [visibleCount, setVisibleCount] = useState<number>(PAGE_SIZE);

  useEffect(() => {
    onStateChange?.({ dex: dexId, dfilter: filterMode });
  }, [dexId, filterMode, onStateChange]);

  useEffect(() => {
    let cancelled = false;
    const cached = DEX_CACHE.get(dexId);
    if (cached) {
      setEntries(cached);
      setLoading(false);
      setError(null);
      setVisibleCount(PAGE_SIZE);
      return;
    }
    setLoading(true);
    setError(null);
    loadRegionalDex(dexId)
      .then((data) => {
        if (cancelled) return;
        setEntries(data);
        setLoading(false);
        setVisibleCount(PAGE_SIZE);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : '加载图鉴数据失败');
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [dexId]);

  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [filterMode, searchQuery]);

  const isViolet = gameVersion === 'violet';
  const verCode: 'V' | 'S' = isViolet ? 'V' : 'S';
  const verLabel = isViolet ? '紫版' : '朱版';

  const stats = useMemo(() => {
    let needTradeCount = 0;
    let specialCount = 0;
    for (const item of entries) {
      const needTrade =
        (verCode === 'V' && item.ver === 'S') ||
        (verCode === 'S' && item.ver === 'V') ||
        item.tags.includes('通信交换');
      if (needTrade) needTradeCount++;
      const activeCross = verCode === 'V' ? (item.crossV ?? item.cross) : (item.crossS ?? item.cross);
      if (
        activeCross ||
        item.tags.includes('特殊进化') ||
        item.tags.includes('蓝莓生态区扩建') ||
        item.tags.includes('活动/HOME')
      ) {
        specialCount++;
      }
    }
    return { needTradeCount, specialCount };
  }, [entries, verCode]);

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim();
    const numMatch = q.match(/^#?0*(\d{1,3})$/);
    const exactNum = numMatch ? Number(numMatch[1]) : null;

    const base = entries.filter((item) => {
      if (filterMode === 'all') return true;
      if (filterMode === 'exclusive') {
        const needTrade =
          (verCode === 'V' && item.ver === 'S') ||
          (verCode === 'S' && item.ver === 'V');
        return needTrade || item.ver !== 'both' || item.tags.includes('通信交换');
      }
      const activeCross =
        verCode === 'V' ? (item.crossV ?? item.cross) : (item.crossS ?? item.cross);
      return Boolean(
        activeCross ||
          item.tags.includes('特殊进化') ||
          item.tags.includes('蓝莓生态区扩建') ||
          item.tags.includes('活动/HOME')
      );
    });

    if (!q) return base;

    const scored: Array<{ item: RegionalDexEntry; score: number }> = [];
    for (const item of base) {
      const numStr = String(item.n).padStart(3, '0');
      if (exactNum !== null) {
        if (item.n === exactNum) {
          scored.push({ item, score: 1000 });
          continue;
        }
        if (numStr.includes(String(exactNum))) {
          scored.push({ item, score: 300 });
          continue;
        }
      }
      const activeHow =
        verCode === 'V' ? (item.howV ?? item.how ?? '') : (item.howS ?? item.how ?? '');
      const activeCross =
        verCode === 'V' ? (item.crossV ?? item.cross ?? '') : (item.crossS ?? item.cross ?? '');
      const score = scoreSmartMatch(
        [
          { text: item.zh, weight: 120, pinyin: item.py },
          { text: `#${numStr}`, weight: 110 },
          { text: item.en, weight: 85 },
          { text: item.tags.join(' '), weight: 55 },
          { text: `${activeHow} ${activeCross}`, weight: 35 },
        ],
        q
      );
      if (score > 0) scored.push({ item, score });
    }
    scored.sort((a, b) => b.score - a.score || a.item.n - b.item.n);
    return scored.map((s) => s.item);
  }, [entries, filterMode, searchQuery, verCode]);

  const displayed = searchQuery.trim()
    ? filteredEntries
    : filteredEntries.slice(0, visibleCount);
  const hasMore = !searchQuery.trim() && filteredEntries.length > visibleCount;

  return (
    <div className="space-y-3">
      {/* 顶部：三本区域图鉴切换 + 快捷筛选 */}
      <section className="rotom-card p-3 space-y-2.5">
        <div className="grid grid-cols-3 gap-1.5">
          {REGION_META.map((r) => {
            const active = dexId === r.id;
            return (
              <button
                key={r.id}
                type="button"
                onClick={() => setDexId(r.id)}
                className={`py-2 px-2 rounded-xl text-[11px] font-semibold transition flex items-center justify-center gap-1 ${
                  active
                    ? 'bg-[var(--academy-primary)] text-white shadow-sm'
                    : 'bg-slate-100/90 dark:bg-[#121524] text-slate-600 dark:text-slate-300'
                }`}
              >
                <span>{r.short}</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: 'all' as const, label: `全部 (${entries.length || REGION_META.find((r) => r.id === dexId)?.count})` },
              {
                id: 'exclusive' as const,
                label: `${verLabel}限定·需交换 (${stats.needTradeCount})`,
              },
              {
                id: 'special' as const,
                label: `跨图/扩建/特殊进化 (${stats.specialCount})`,
              },
            ].map((f) => {
              const active = filterMode === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setFilterMode(f.id)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-medium transition ${
                    active
                      ? 'bg-[var(--academy-primary)]/15 text-[var(--academy-text)] border border-[var(--academy-primary)]/40'
                      : 'bg-slate-100 dark:bg-[#121524] text-slate-600 dark:text-slate-300 border border-transparent'
                  }`}
                >
                  {f.label}
                </button>
              );
            })}
          </div>
          <span className="text-[10.5px] text-slate-400">
            已联动：{isViolet ? '葡萄学院·紫' : '橙子学院·朱'} · 命中{' '}
            {filteredEntries.length} 条
          </span>
        </div>
      </section>

      {/* 加载态 / 错态 / 列表 */}
      {loading ? (
        <div className="rotom-card p-8 flex flex-col items-center justify-center gap-2 text-xs text-slate-500">
          <Loader2 className="w-5 h-5 animate-spin text-[var(--academy-primary)]" />
          <span>正在按需加载图鉴数据...</span>
        </div>
      ) : error ? (
        <div className="rotom-card p-6 text-center text-xs text-rose-500">
          加载失败：{error}
        </div>
      ) : displayed.length === 0 ? (
        <div className="rotom-card p-6 text-center text-xs text-slate-400">
          当前筛选与搜索条件下未找到匹配的图鉴条目，可清空关键词或切换其他区域图鉴试试。
        </div>
      ) : (
        <div className="space-y-2">
          {displayed.map((item) => {
            const numLabel = `#${String(item.n).padStart(3, '0')}`;
            const activeHow =
              verCode === 'V'
                ? (item.howV ?? item.how ?? '')
                : (item.howS ?? item.how ?? '');
            const activeCross =
              verCode === 'V'
                ? (item.crossV ?? item.cross)
                : (item.crossS ?? item.cross);
            const blockedInCurrentVersion =
              (verCode === 'V' && item.ver === 'S') ||
              (verCode === 'S' && item.ver === 'V');
            const exclusiveInCurrentVersion =
              (verCode === 'V' && item.ver === 'V') ||
              (verCode === 'S' && item.ver === 'S');
            const isBpExpand = item.tags.includes('蓝莓生态区扩建');

            return (
              <article
                key={`${dexId}-${item.n}`}
                className={`rotom-card p-3 space-y-2 ${
                  blockedInCurrentVersion
                    ? 'border-rose-300/70 dark:border-rose-500/35'
                    : ''
                }`}
              >
                <div className="flex items-start gap-2.5">
                  <div className="shrink-0">
                    <PokemonAvatar
                      spriteId={item.sp}
                      nameZh={item.zh}
                      accentType={item.ty[0]}
                      size="md"
                    />
                  </div>
                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono text-[11px] font-bold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-[#121524] text-slate-600 dark:text-slate-300">
                        {numLabel}
                      </span>
                      <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">
                        {item.zh}
                      </h3>
                      <span className="text-[11px] text-slate-400 truncate">
                        {item.en}
                      </span>
                      <div className="flex items-center gap-1 ml-auto">
                        {item.ty.map((t) => (
                          <TypeBadge key={t} type={t} size="xs" />
                        ))}
                      </div>
                    </div>

                    {/* 获取方式标签 + 版本联动高亮 */}
                    <div className="flex flex-wrap items-center gap-1">
                      {blockedInCurrentVersion && (
                        <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-rose-600 text-white">
                          <ArrowRightLeft className="w-2.5 h-2.5" />
                          本版不可直抓·需交换
                        </span>
                      )}
                      {exclusiveInCurrentVersion && (
                        <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-emerald-600/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
                          {verLabel}本版限定·可直抓
                        </span>
                      )}
                      {item.tags.map((tag) => (
                        <span
                          key={tag}
                          className={`px-1.5 py-0.5 rounded-md text-[10px] font-medium border ${getTagStyle(tag)}`}
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                {/* 当前地图具体获取攻略 */}
                <p className="text-[11.5px] leading-relaxed text-slate-700 dark:text-slate-200 bg-slate-50/90 dark:bg-[#111422] rounded-xl px-2.5 py-2">
                  {activeHow}
                </p>

                {/* 跨地图 / 3000 BP 扩建特别高亮条 */}
                {activeCross && (
                  <div
                    className={`flex items-start gap-1.5 rounded-xl px-2.5 py-1.5 text-[11px] leading-relaxed border ${
                      isBpExpand
                        ? 'bg-indigo-50/90 dark:bg-indigo-950/30 text-indigo-800 dark:text-indigo-200 border-indigo-200/80 dark:border-indigo-500/30'
                        : 'bg-amber-50/90 dark:bg-amber-950/30 text-amber-900 dark:text-amber-200 border-amber-200/80 dark:border-amber-500/30'
                    }`}
                  >
                    {isBpExpand ? (
                      <Sparkles className="w-3.5 h-3.5 shrink-0 mt-0.5 text-indigo-500" />
                    ) : (
                      <Compass className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-600" />
                    )}
                    <span>
                      <strong className="font-semibold">
                        {isBpExpand ? '蓝莓 3000 BP 生态扩建：' : '跨地图获取提示：'}
                      </strong>
                      {activeCross}
                    </span>
                  </div>
                )}

                {blockedInCurrentVersion && item.home === 'event' && (
                  <div className="flex items-center gap-1 text-[10.5px] text-rose-600 dark:text-rose-300">
                    <AlertTriangle className="w-3 h-3 shrink-0" />
                    <span>需通过活动复刻或 Pokémon HOME 传入</span>
                  </div>
                )}
              </article>
            );
          })}

          {hasMore && (
            <button
              type="button"
              onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}
              className="w-full py-2.5 rounded-xl text-xs font-semibold bg-slate-100 hover:bg-slate-200/80 dark:bg-[#161a2c] dark:hover:bg-[#1d2238] text-slate-700 dark:text-slate-200 transition"
            >
              加载更多（已显示 {displayed.length} / {filteredEntries.length}）
            </button>
          )}
        </div>
      )}
    </div>
  );
};
