import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Maximize2,
  Minimize2,
  MapPin,
  RotateCcw,
  ZoomIn,
  ZoomOut,
  Sparkles,
  Navigation,
} from 'lucide-react';
import { GameVersion } from '../types/pokemon';
import { scoreSmartMatch } from '../engine/search';
import mapsData from '../data/maps_sv.json';
import { PokemonAvatar } from './PokemonAvatar';

type MapTopic = 'paldea_fly' | 'dlc_fly' | 'snacksworth' | 'ruin_stakes';
type DlcSubRegion = 'kitakami' | 'terarium';
type SnackUnlockMode = 'both_solo' | 'violet_solo' | 'scarlet_solo' | 'both_group';
type SnackFilter = 'all' | 'version_solo' | 'version_group';
type RuinGroup = 'wochien' | 'chienpao' | 'tinglu' | 'chiyu';

interface FlyPin {
  id: string;
  name: string;
  x: number;
  y: number;
  kind: 'hub' | 'town' | 'pc' | 'fly';
  tag: string;
  desc: string;
  pinyinInitials?: string;
}

interface SnackPin {
  id: string;
  name: string;
  spriteId: number;
  x: number;
  y: number;
  unlockMode: SnackUnlockMode;
  location: string;
  note: string;
  pinyinInitials?: string;
}

interface RuinPin {
  id: string;
  group: RuinGroup;
  groupTitle: string;
  color: string;
  isShrine: boolean;
  index: number;
  name: string;
  x: number;
  y: number;
  desc: string;
  pinyinInitials?: string;
}

interface AreaZeroLevel {
  station: string;
  depth: string;
  highlights: string;
}

interface MapsDataset {
  paldeaFly: FlyPin[];
  kitakamiFly: FlyPin[];
  terariumFly: FlyPin[];
  snacksworth: SnackPin[];
  ruinStakes: RuinPin[];
  areaZeroLevels: AreaZeroLevel[];
}

const DATA = mapsData as MapsDataset;

const RUIN_GROUP_META: { id: RuinGroup; label: string; color: string; bg: string }[] = [
  { id: 'wochien', label: '紫桩·古简蜗', color: '#9333ea', bg: 'bg-purple-500/15 text-purple-700 dark:text-purple-300 border-purple-400/40' },
  { id: 'chienpao', label: '黄桩·古剑豹', color: '#ca8a04', bg: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-400/40' },
  { id: 'tinglu', label: '绿桩·古鼎鹿', color: '#16a34a', bg: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-400/40' },
  { id: 'chiyu', label: '蓝桩·古玉鱼', color: '#2563eb', bg: 'bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-400/40' },
];

interface InteractiveMapViewerProps {
  searchQuery?: string;
  gameVersion?: GameVersion;
  initialTopic?: MapTopic;
  initialDlcRegion?: DlcSubRegion;
  initialRuinGroup?: RuinGroup;
  onStateChange?: (state: {
    map: MapTopic;
    dlc: DlcSubRegion;
    ruin?: RuinGroup;
  }) => void;
}

interface DisplayPin {
  id: string;
  x: number;
  y: number;
  label: string;
  shortLabel?: string;
  badgeText: string;
  shortBadge?: string;
  isVersionSolo?: boolean;
  desc: string;
  color: string;
  emphasis: boolean;
  spriteId?: number;
  extraMeta?: string;
}

export const InteractiveMapViewer: React.FC<InteractiveMapViewerProps> = ({
  searchQuery = '',
  gameVersion = 'violet',
  initialTopic,
  initialDlcRegion,
  initialRuinGroup,
  onStateChange,
}) => {
  const [topic, setTopic] = useState<MapTopic>(initialTopic ?? 'paldea_fly');
  const [dlcRegion, setDlcRegion] = useState<DlcSubRegion>(
    initialDlcRegion ?? 'kitakami'
  );
  const [snackFilter, setSnackFilter] = useState<SnackFilter>('all');
  const [activeRuinGroups, setActiveRuinGroups] = useState<RuinGroup[]>(() =>
    initialRuinGroup
      ? [initialRuinGroup]
      : ['wochien', 'chienpao', 'tinglu', 'chiyu']
  );

  useEffect(() => {
    onStateChange?.({
      map: topic,
      dlc: dlcRegion,
      ruin: activeRuinGroups.length === 1 ? activeRuinGroups[0] : undefined,
    });
  }, [topic, dlcRegion, activeRuinGroups, onStateChange]);
  const [showMinorFlyPins, setShowMinorFlyPins] = useState(true);
  const [selectedPinId, setSelectedPinId] = useState<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // 缩放与平移状态（支持手机双指捏合 + 按钮缩放 + 单指拖拽）
  const [scale, setScale] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const dragRef = useRef<{
    dragging: boolean;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    pinchStartDist: number | null;
    pinchStartScale: number;
  }>({
    dragging: false,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
    pinchStartDist: null,
    pinchStartScale: 1,
  });

  const q = searchQuery.trim().toLowerCase();

  const resetViewport = () => {
    setScale(1);
    setOffset({ x: 0, y: 0 });
  };

  const clampZoom = (next: number) => Math.max(1, Math.min(4, Number(next.toFixed(2))));

  const handleZoomBy = (delta: number) => {
    setScale((prev) => {
      const next = clampZoom(prev + delta);
      if (next <= 1) setOffset({ x: 0, y: 0 });
      return next;
    });
  };

  const focusPinOnMap = (pin: DisplayPin) => {
    setSelectedPinId(pin.id);
    // 自动适度放大并居中到目标点位
    const targetScale = Math.max(scale, 2.0);
    setScale(targetScale);
    const shiftX = (50 - pin.x) * 2.2 * (targetScale / 2);
    const shiftY = (50 - pin.y) * 2.2 * (targetScale / 2);
    setOffset({
      x: Math.max(-220, Math.min(220, shiftX)),
      y: Math.max(-220, Math.min(220, shiftY)),
    });
  };

  const mapSrc = useMemo(() => {
    if (topic === 'dlc_fly') {
      return dlcRegion === 'kitakami' ? './maps/kitakami.webp' : './maps/terarium.webp';
    }
    return './maps/paldea.webp';
  }, [topic, dlcRegion]);

  const pins: DisplayPin[] = useMemo(() => {
    const scoreFly = (p: FlyPin) => {
      const pyParts = (p.pinyinInitials ?? '').split(',');
      return scoreSmartMatch(
        [
          { text: p.name, weight: 100, pinyin: pyParts[0] },
          { text: p.tag, weight: 80, pinyin: pyParts[1] },
          { text: p.desc, weight: 55 },
        ],
        q
      );
    };

    if (topic === 'paldea_fly') {
      const matched = DATA.paldeaFly
        .filter((p) => Boolean(q) || showMinorFlyPins || p.kind === 'hub' || p.kind === 'town')
        .map((p) => ({ p, score: q ? scoreFly(p) : 1 }))
        .filter((item) => item.score > 0);
      if (q) matched.sort((a, b) => b.score - a.score);
      return matched.map(({ p }) => ({
        id: p.id,
        x: p.x,
        y: p.y,
        label: p.name,
        shortLabel:
          p.kind === 'hub' || p.kind === 'town' || p.kind === 'fly'
            ? p.name.split('（')[0]
            : p.name.split(' ')[0],
        badgeText: p.tag,
        desc: p.desc,
        color:
          p.kind === 'hub'
            ? '#e11d48'
            : p.kind === 'town'
              ? '#0284c7'
              : p.kind === 'pc'
                ? '#10b981'
                : '#ea580c',
        emphasis: p.kind === 'hub' || p.kind === 'town',
      }));
    }

    if (topic === 'dlc_fly') {
      const src = dlcRegion === 'kitakami' ? DATA.kitakamiFly : DATA.terariumFly;
      const matched = src
        .map((p) => ({ p, score: q ? scoreFly(p) : 1 }))
        .filter((item) => item.score > 0);
      if (q) matched.sort((a, b) => b.score - a.score);
      return matched.map(({ p }) => ({
        id: p.id,
        x: p.x,
        y: p.y,
        label: p.name,
        shortLabel: p.name.split('（')[0],
        badgeText: p.tag,
        desc: p.desc,
        color: p.kind === 'hub' ? '#e11d48' : '#0284c7',
        emphasis: p.kind === 'hub',
      }));
    }

    if (topic === 'snacksworth') {
      const soloColor = gameVersion === 'violet' ? '#7c3aed' : '#d95730';
      const groupColor = '#0284c7';
      const isVersionSolo = (mode: SnackUnlockMode) =>
        mode === 'both_solo' ||
        (gameVersion === 'violet' && mode === 'violet_solo') ||
        (gameVersion === 'scarlet' && mode === 'scarlet_solo');

      const matched = DATA.snacksworth
        .filter((p) => {
          const solo = isVersionSolo(p.unlockMode);
          if (snackFilter === 'version_solo') return solo;
          if (snackFilter === 'version_group') return !solo;
          return true;
        })
        .map((p) => {
          const pyParts = (p.pinyinInitials ?? '').split(',');
          const score = q
            ? scoreSmartMatch(
                [
                  { text: p.name, weight: 110, pinyin: pyParts[0] },
                  { text: p.location, weight: 75, pinyin: pyParts[1] },
                  { text: p.note, weight: 55 },
                ],
                q
              )
            : 1;
          return { p, score };
        })
        .filter((x) => x.score > 0);

      if (q) matched.sort((a, b) => b.score - a.score);

      return matched.map(({ p }) => {
        const solo = isVersionSolo(p.unlockMode);
        const badgeText =
          p.unlockMode === 'both_solo'
            ? '双版单人解锁'
            : p.unlockMode === 'both_group'
              ? '双版均需集友圈联机'
              : solo
                ? gameVersion === 'violet'
                  ? '《紫》单人解锁'
                  : '《朱》单人解锁'
                : gameVersion === 'violet'
                  ? '需集友圈联机（朱版单人）'
                  : '需集友圈联机（紫版单人）';
        const shortBadge =
          p.unlockMode === 'both_solo'
            ? '双版·单人'
            : p.unlockMode === 'both_group'
              ? '双版·联机'
              : solo
                ? gameVersion === 'violet'
                  ? '紫·单人'
                  : '朱·单人'
                : '需联机';
        return {
          id: p.id,
          x: p.x,
          y: p.y,
          label: p.name,
          shortLabel: p.name,
          badgeText,
          shortBadge,
          isVersionSolo: solo,
          desc: `${p.location} · ${p.note}`,
          color: solo ? soloColor : groupColor,
          emphasis: true,
          spriteId: p.spriteId,
          extraMeta: p.location,
        };
      });
    }

    const matchedRuin = DATA.ruinStakes
      .filter((p) => activeRuinGroups.includes(p.group))
      .map((p) => {
        const pyParts = (p.pinyinInitials ?? '').split(',');
        const score = q
          ? scoreSmartMatch(
              [
                { text: p.name, weight: 100, pinyin: pyParts[0] },
                { text: p.groupTitle, weight: 80, pinyin: pyParts[1] },
                { text: p.desc, weight: 50 },
              ],
              q
            )
          : 1;
        return { p, score };
      })
      .filter((x) => x.score > 0);

    if (q) matchedRuin.sort((a, b) => b.score - a.score);

    return matchedRuin.map(({ p }) => ({
      id: p.id,
      x: p.x,
      y: p.y,
      label: p.name,
      shortLabel: p.isShrine ? p.name.split('（')[0] : `${p.index}`,
      badgeText: p.isShrine ? '灾兽祠堂' : p.groupTitle.split(' · ')[0],
      desc: p.desc,
      color: p.color,
      emphasis: p.isShrine,
    }));
  }, [topic, dlcRegion, snackFilter, activeRuinGroups, showMinorFlyPins, q, gameVersion]);

  const selectedPin = useMemo(
    () => pins.find((p) => p.id === selectedPinId) ?? null,
    [pins, selectedPinId]
  );

  // 触控与鼠标缩放/平移事件处理
  const onTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 2) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      dragRef.current.pinchStartDist = Math.hypot(dx, dy);
      dragRef.current.pinchStartScale = scale;
      dragRef.current.dragging = false;
    } else if (e.touches.length === 1 && scale > 1) {
      dragRef.current.dragging = true;
      dragRef.current.startX = e.touches[0].clientX;
      dragRef.current.startY = e.touches[0].clientY;
      dragRef.current.origX = offset.x;
      dragRef.current.origY = offset.y;
    }
  };

  const onTouchMove = (e: React.TouchEvent) => {
    if (e.touches.length === 2 && dragRef.current.pinchStartDist) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const dist = Math.hypot(dx, dy);
      const next = clampZoom(
        dragRef.current.pinchStartScale * (dist / dragRef.current.pinchStartDist)
      );
      setScale(next);
      if (next <= 1) setOffset({ x: 0, y: 0 });
    } else if (e.touches.length === 1 && dragRef.current.dragging && scale > 1) {
      const dx = e.touches[0].clientX - dragRef.current.startX;
      const dy = e.touches[0].clientY - dragRef.current.startY;
      const bound = (scale - 1) * 180;
      setOffset({
        x: Math.max(-bound, Math.min(bound, dragRef.current.origX + dx)),
        y: Math.max(-bound, Math.min(bound, dragRef.current.origY + dy)),
      });
    }
  };

  const onTouchEnd = () => {
    dragRef.current.dragging = false;
    dragRef.current.pinchStartDist = null;
  };

  const onPointerDown = (e: React.PointerEvent) => {
    if (e.pointerType === 'touch' || scale <= 1) return;
    dragRef.current.dragging = true;
    dragRef.current.startX = e.clientX;
    dragRef.current.startY = e.clientY;
    dragRef.current.origX = offset.x;
    dragRef.current.origY = offset.y;
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (e.pointerType === 'touch' || !dragRef.current.dragging || scale <= 1) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    const bound = (scale - 1) * 180;
    setOffset({
      x: Math.max(-bound, Math.min(bound, dragRef.current.origX + dx)),
      y: Math.max(-bound, Math.min(bound, dragRef.current.origY + dy)),
    });
  };

  const onPointerUp = () => {
    dragRef.current.dragging = false;
  };

  const toggleRuinGroup = (g: RuinGroup) => {
    setActiveRuinGroups((prev) =>
      prev.includes(g) ? (prev.length > 1 ? prev.filter((x) => x !== g) : prev) : [...prev, g]
    );
  };

  const renderCanvas = () => (
    <div
      className={`relative w-full aspect-square overflow-hidden rounded-xl bg-[#276b7e] border border-slate-300/70 dark:border-slate-700 select-none ${
        scale > 1 ? 'cursor-grab active:cursor-grabbing touch-none' : 'touch-pan-y'
      }`}
      onTouchStart={onTouchStart}
      onTouchMove={onTouchMove}
      onTouchEnd={onTouchEnd}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerLeave={onPointerUp}
    >
      {/* 缩放控制浮层 */}
      <div className="absolute top-2 right-2 z-20 flex flex-col gap-1">
        <button
          type="button"
          onClick={() => handleZoomBy(0.6)}
          className="p-1.5 rounded-lg bg-slate-900/75 text-white hover:bg-slate-900 shadow backdrop-blur-sm"
          title="放大"
        >
          <ZoomIn className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => handleZoomBy(-0.6)}
          className="p-1.5 rounded-lg bg-slate-900/75 text-white hover:bg-slate-900 shadow backdrop-blur-sm"
          title="缩小"
        >
          <ZoomOut className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={resetViewport}
          className="p-1.5 rounded-lg bg-slate-900/75 text-white hover:bg-slate-900 shadow backdrop-blur-sm"
          title="重置视图"
        >
          <RotateCcw className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => setIsFullscreen((v) => !v)}
          className="p-1.5 rounded-lg bg-slate-900/75 text-white hover:bg-slate-900 shadow backdrop-blur-sm"
          title={isFullscreen ? '退出全屏' : '全屏放大'}
        >
          {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
        </button>
      </div>

      {/* 底部缩放倍率与手势提示 */}
      <div className="absolute bottom-2 left-2 z-20 px-2 py-0.5 rounded-md bg-slate-900/70 text-[10px] text-white/90 font-mono backdrop-blur-sm pointer-events-none">
        {Math.round(scale * 100)}% · 双指捏合/点击图标查看详情
      </div>

      {/* 高清官方游戏底图 + 高 DPI SVG 矢量标点层 */}
      <div
        className="relative w-full h-full origin-center transition-transform duration-100 ease-out"
        style={{
          transform: `translate(${offset.x}px, ${offset.y}px) scale(${scale})`,
        }}
      >
        <img
          src={mapSrc}
          alt="宝可梦朱紫高清官方底图"
          draggable={false}
          className="w-full h-full object-cover pointer-events-none"
        />

        <svg
          viewBox="0 0 1000 1000"
          className="absolute inset-0 w-full h-full"
        >
          {pins.map((pin) => {
            const cx = pin.x * 10;
            const cy = pin.y * 10;
            const isSel = selectedPinId === pin.id;
            const r = isSel
              ? 17
              : pin.emphasis
                ? topic === 'snacksworth'
                  ? 13
                  : 12
                : 7.5;

            return (
              <g
                key={pin.id}
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedPinId(pin.id);
                }}
                className="cursor-pointer"
              >
                {isSel && (
                  <circle
                    cx={cx}
                    cy={cy}
                    r={r + 8}
                    fill={pin.color}
                    fillOpacity={0.35}
                    stroke="#ffffff"
                    strokeWidth={3}
                  />
                )}
                <circle
                  cx={cx}
                  cy={cy}
                  r={r}
                  fill={pin.color}
                  stroke="#ffffff"
                  strokeWidth={isSel ? 3.5 : 2.2}
                />
                {topic === 'ruin_stakes' && !pin.emphasis && (
                  <text
                    x={cx}
                    y={cy + 3.5}
                    textAnchor="middle"
                    fontSize={10}
                    fontWeight={700}
                    fill="#ffffff"
                  >
                    {pin.shortLabel}
                  </text>
                )}
                {(pin.shortLabel && (pin.emphasis || scale >= 1.6)) && (() => {
                  const lblW = Math.min(132, pin.shortLabel.length * 11 + 12);
                  return (
                    <g pointerEvents="none">
                      <rect
                        x={cx - lblW / 2}
                        y={cy - r - 20}
                        width={lblW}
                        height={17}
                        rx={4}
                        fill="rgba(15,23,42,0.84)"
                      />
                      <text
                        x={cx}
                        y={cy - r - 8}
                        textAnchor="middle"
                        fontSize={10.5}
                        fontWeight={600}
                        fill="#ffffff"
                      >
                        {pin.shortLabel}
                      </text>
                    </g>
                  );
                })()}
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );

  return (
    <div className="space-y-3">
      {/* 4 大专题地图切换栏 */}
      <div className="grid grid-cols-2 gap-1.5">
        {[
          { id: 'paldea_fly' as const, label: '帕底亚飞行点 & 功能店' },
          { id: 'dlc_fly' as const, label: '北上乡 & 蓝莓学园' },
          { id: 'snacksworth' as const, label: '点心大叔 25 神兽' },
          { id: 'ruin_stakes' as const, label: '四灾兽祠堂与 32 木桩' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => {
              setTopic(t.id);
              setSelectedPinId(null);
              resetViewport();
            }}
            className={`px-2.5 py-2 rounded-xl text-xs font-semibold text-left border transition ${
              topic === t.id
                ? 'bg-[var(--academy-primary)] text-white border-transparent shadow-sm'
                : 'bg-[#faf8f4] dark:bg-[#141728] text-slate-600 dark:text-slate-300 border-[#e7dfd5] dark:border-[#272b42]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* 子筛选项 */}
      {topic === 'paldea_fly' && (
        <div className="flex items-center justify-between gap-2 text-[11px] px-0.5">
          <div className="flex items-center gap-2 flex-wrap text-slate-500 dark:text-slate-400">
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-600" />
              功能核心店
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full bg-sky-600" />
              道馆城镇
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
              宝可梦中心
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full bg-orange-600" />
              瞭望塔/十景/灯塔
            </span>
          </div>
          <button
            type="button"
            onClick={() => setShowMinorFlyPins((v) => !v)}
            className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-medium shrink-0"
          >
            {showMinorFlyPins ? '仅看主要城镇' : `显示全 ${DATA.paldeaFly.length} 飞行点`}
          </button>
        </div>
      )}

      {topic === 'dlc_fly' && (
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setDlcRegion('kitakami');
              setSelectedPinId(null);
              resetViewport();
            }}
            className={`flex-1 py-1.5 rounded-lg text-xs font-semibold border transition ${
              dlcRegion === 'kitakami'
                ? 'bg-emerald-600 text-white border-transparent'
                : 'bg-slate-50 dark:bg-[#141728] text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
            }`}
          >
            北上乡（含蜜汁苹果无人摊位）
          </button>
          <button
            type="button"
            onClick={() => {
              setDlcRegion('terarium');
              setSelectedPinId(null);
              resetViewport();
            }}
            className={`flex-1 py-1.5 rounded-lg text-xs font-semibold border transition ${
              dlcRegion === 'terarium'
                ? 'bg-sky-600 text-white border-transparent'
                : 'bg-slate-50 dark:bg-[#141728] text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
            }`}
          >
            蓝莓学园（含中心广场与 4 区）
          </button>
        </div>
      )}

      {topic === 'snacksworth' && (
        <div className="space-y-1.5">
          <div className="flex items-center gap-1.5">
            {[
              { id: 'all' as const, label: '全部 25 只' },
              {
                id: 'version_solo' as const,
                label:
                  gameVersion === 'violet'
                    ? '《紫》单人解锁 (13)'
                    : '《朱》单人解锁 (13)',
              },
              { id: 'version_group' as const, label: '需集友圈联机 (12)' },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => {
                  setSnackFilter(f.id);
                  setSelectedPinId(null);
                }}
                className={`flex-1 py-1.5 px-1.5 rounded-lg text-[11px] font-semibold border transition ${
                  snackFilter === f.id
                    ? f.id === 'version_group'
                      ? 'bg-sky-600 text-white border-transparent'
                      : 'bg-[var(--academy-primary)] text-white border-transparent'
                    : 'bg-slate-50 dark:bg-[#141728] text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
          <div className="flex items-center justify-between text-[10px] text-slate-500 dark:text-slate-400 px-0.5">
            <span className="inline-flex items-center gap-1.5">
              <span
                className="w-2 h-2 rounded-full"
                style={{ backgroundColor: gameVersion === 'violet' ? '#7c3aed' : '#d95730' }}
              />
              <span>{gameVersion === 'violet' ? '葡萄学院（《紫》单人点心）' : '橙子学院（《朱》单人点心）'}</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-sky-600" />
              <span>蓝色标点：需集友圈联机</span>
            </span>
          </div>
        </div>
      )}

      {topic === 'ruin_stakes' && (
        <div className="flex flex-wrap gap-1.5">
          {RUIN_GROUP_META.map((g) => {
            const active = activeRuinGroups.includes(g.id);
            return (
              <button
                key={g.id}
                type="button"
                onClick={() => toggleRuinGroup(g.id)}
                className={`px-2 py-1 rounded-lg text-[11px] font-semibold border transition ${
                  active
                    ? g.bg
                    : 'bg-slate-100/70 dark:bg-slate-800/60 text-slate-400 border-transparent opacity-55'
                }`}
              >
                {g.label}
              </button>
            );
          })}
        </div>
      )}

      {/* 地图画布本体 */}
      {!isFullscreen && renderCanvas()}

      {/* 全屏放大弹窗 */}
      {isFullscreen && (
        <div className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-sm flex flex-col items-center justify-center p-3 space-y-2">
          <div className="w-full max-w-2xl">{renderCanvas()}</div>
          {selectedPin && (
            <div className="w-full max-w-2xl rounded-xl bg-white dark:bg-[#181b2c] p-3 text-xs shadow-lg">
              <div className="font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <span>{selectedPin.label}</span>
                <span className="px-1.5 py-0.5 rounded text-[10px] bg-sky-500/10 text-sky-700 dark:text-sky-300">
                  {selectedPin.badgeText}
                </span>
              </div>
              <p className="text-slate-600 dark:text-slate-300 mt-1">{selectedPin.desc}</p>
            </div>
          )}
        </div>
      )}

      {/* 选中标点详情卡 */}
      {selectedPin && (
        <div className="rounded-xl p-3 bg-[var(--academy-soft-bg)] border border-[var(--academy-soft-border)] flex items-start gap-2.5">
          {selectedPin.spriteId ? (
            <PokemonAvatar
              spriteId={selectedPin.spriteId}
              nameZh={selectedPin.label}
              size="sm"
            />
          ) : (
            <div
              className="w-7 h-7 rounded-lg flex items-center justify-center text-white shrink-0 mt-0.5"
              style={{ backgroundColor: selectedPin.color }}
            >
              <MapPin className="w-4 h-4" />
            </div>
          )}
          <div className="flex-1 min-w-0 space-y-0.5">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="font-bold text-xs text-slate-900 dark:text-white">
                {selectedPin.label}
              </span>
              <span className="px-1.5 py-[1px] rounded text-[10px] font-semibold bg-white/80 dark:bg-slate-800 text-slate-700 dark:text-slate-200">
                {selectedPin.badgeText}
              </span>
            </div>
            <p className="text-[11px] text-slate-700 dark:text-slate-300 leading-relaxed">
              {selectedPin.desc}
            </p>
          </div>
        </div>
      )}

      {/* 专题图下文字索引与点击联动 */}
      {topic === 'paldea_fly' && (
        <div className="space-y-2">
          <div className="rotom-card p-3 space-y-1.5">
            <div className="text-xs font-bold text-slate-800 dark:text-slate-100 flex items-center justify-between gap-1.5">
              <span className="flex items-center gap-1.5">
                <Navigation className="w-3.5 h-3.5 text-[var(--academy-primary)]" />
                <span>
                  {q
                    ? `匹配到 ${pins.length} 个帕底亚传送点（点击定位）`
                    : showMinorFlyPins
                      ? `帕底亚全 ${pins.length} 处具名传送点（点击定位）`
                      : '帕底亚核心功能店直达（点击定位）'}
                </span>
              </span>
            </div>
            {pins.length === 0 ? (
              <div className="text-[11px] text-slate-400 py-2 text-center">
                未找到匹配的帕底亚地点，试试「瞭望塔 / 十景 / 改太晶 / 穴扎镇 / 王冠」。
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-1.5">
                {pins
                  .filter((p) => Boolean(q) || showMinorFlyPins || p.color === '#e11d48')
                  .map((hub) => (
                    <button
                      key={hub.id}
                      type="button"
                      onClick={() => focusPinOnMap(hub)}
                      className="p-2 rounded-lg text-left bg-slate-50/90 dark:bg-[#141728] border border-slate-200/70 dark:border-slate-800 hover:border-sky-500/60 transition"
                    >
                      <div className="text-xs font-semibold text-slate-900 dark:text-white flex items-center justify-between gap-2">
                        <span className="truncate">{hub.label}</span>
                        <span className="text-[10px] px-1.5 py-[0.5px] rounded bg-sky-500/10 text-sky-600 dark:text-sky-400 shrink-0">
                          {hub.badgeText} · 定位
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                        {hub.desc}
                      </p>
                    </button>
                  ))}
              </div>
            )}
          </div>

          <div className="rotom-card p-3 space-y-1.5">
            <div className="text-xs font-bold text-slate-800 dark:text-slate-100 flex items-center justify-between">
              <span>第零区（帕底亚大坑）1～4 观测站垂直分层索引</span>
              <span className="text-[10px] font-medium text-[var(--academy-text)]">
                {gameVersion === 'violet' ? '葡萄学院 · 紫版未来种' : '橙子学院 · 朱版古代种'}
              </span>
            </div>
            <div className="space-y-1">
              {DATA.areaZeroLevels.map((lv) => (
                <div
                  key={lv.station}
                  className="p-2 rounded-lg bg-slate-50/80 dark:bg-[#141728] text-[11px] flex items-start gap-2"
                >
                  <span className="px-1.5 py-0.5 rounded font-semibold bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 shrink-0">
                    {lv.station}
                  </span>
                  <span className="text-slate-600 dark:text-slate-300 leading-relaxed">
                    <strong className="text-slate-800 dark:text-slate-100">{lv.depth}：</strong>
                    {lv.highlights}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {topic === 'dlc_fly' && (
        <div className="rotom-card p-3 space-y-1.5">
          <div className="text-xs font-bold text-slate-800 dark:text-slate-100">
            {dlcRegion === 'kitakami'
              ? `北上乡全部 ${pins.length} 个飞行点与地标（点击定位）`
              : `蓝莓学园全部 ${pins.length} 个广场与休息区（点击定位）`}
          </div>
          {pins.length === 0 ? (
            <div className="text-[11px] text-slate-400 py-2 text-center">
              当前区域未匹配到地点，可切换「北上乡 / 蓝莓学园」或换关键词。
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-1.5">
              {pins.map((hub) => (
                <button
                  key={hub.id}
                  type="button"
                  onClick={() => focusPinOnMap(hub)}
                  className="p-2 rounded-lg text-left bg-slate-50/90 dark:bg-[#141728] border border-slate-200/70 dark:border-slate-800 hover:border-sky-500/60 transition"
                >
                  <div className="text-xs font-semibold text-slate-900 dark:text-white flex items-center justify-between gap-2">
                    <span className="truncate">{hub.label}</span>
                    <span
                      className={`text-[10px] shrink-0 ${
                        hub.emphasis
                          ? 'text-rose-600 dark:text-rose-400 font-semibold'
                          : 'text-sky-600 dark:text-sky-400'
                      }`}
                    >
                      {hub.badgeText} · 定位
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{hub.desc}</p>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {topic === 'snacksworth' && (
        <div className="rotom-card p-3 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5 text-violet-500" />
              <span>25 只传说宝可梦索引（点击自动在地图高亮定位 · 全员锁闪）</span>
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
            {pins.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => focusPinOnMap(p)}
                className={`p-2 rounded-xl border text-left flex items-center gap-2 transition ${
                  selectedPinId === p.id
                    ? 'bg-[var(--academy-soft-bg)] border-[var(--academy-soft-border)]'
                    : 'bg-slate-50/80 dark:bg-[#141728] border-slate-200/70 dark:border-slate-800'
                }`}
              >
                {p.spriteId && (
                  <PokemonAvatar spriteId={p.spriteId} nameZh={p.label} size="sm" />
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                      {p.label}
                    </span>
                    <span
                      className={`px-1.5 py-[0.5px] rounded text-[9px] font-semibold shrink-0 ${
                        p.isVersionSolo
                          ? 'bg-[var(--academy-soft-bg)] text-[var(--academy-text)]'
                          : 'bg-sky-500/15 text-sky-700 dark:text-sky-300'
                      }`}
                    >
                      {p.shortBadge ?? p.badgeText}
                    </span>
                  </div>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                    {p.extraMeta}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {topic === 'ruin_stakes' && (
        <div className="rotom-card p-3 space-y-1.5 text-[11px] text-slate-600 dark:text-slate-300">
          <div className="text-xs font-bold text-slate-800 dark:text-slate-100">
            四灾兽祠堂直达（大圆点为祠堂，带数字圆点为对应颜色 8 根木桩）
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {pins
              .filter((p) => p.emphasis)
              .map((shrine) => (
                <button
                  key={shrine.id}
                  type="button"
                  onClick={() => focusPinOnMap(shrine)}
                  className="p-2 rounded-lg text-left bg-slate-50/80 dark:bg-[#141728] border border-slate-200/70 dark:border-slate-800 hover:border-sky-500/60"
                >
                  <div className="font-semibold text-xs text-slate-900 dark:text-white flex items-center gap-1.5">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: shrine.color }}
                    />
                    <span className="truncate">{shrine.label}</span>
                  </div>
                  <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                    点击在地图居中定位
                  </div>
                </button>
              ))}
          </div>
        </div>
      )}
    </div>
  );
};
