import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Loader2,
  MapPin,
  Maximize2,
  Minimize2,
  Navigation,
  RotateCcw,
  Sparkles,
  Swords,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { GameVersion, RosterPokemon } from '../types/pokemon';
import { scoreSmartMatch } from '../engine/search';
import mapsData from '../data/maps_sv.json';
import { PokemonAvatar } from './PokemonAvatar';
import {
  DEFEATED_TRAINERS_STORAGE_KEY,
  FieldTrainerRecord,
  FieldTrainerSheet,
  TrainerRegion,
} from './FieldTrainerSheet';

type MapTopic =
  | 'paldea_fly'
  | 'dlc_fly'
  | 'snacksworth'
  | 'ruin_stakes'
  | 'field_trainers';
type DlcSubRegion = 'kitakami' | 'terarium';
type SnackUnlockMode =
  | 'both_solo'
  | 'violet_solo'
  | 'scarlet_solo'
  | 'both_group';
type SnackFilter = 'all' | 'version_solo' | 'version_group';
type RuinGroup = 'wochien' | 'chienpao' | 'tinglu' | 'chiyu';
type TrainerFilterMode = 'all' | 'elite' | 'hide_defeated';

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
const MAX_ZOOM = 6;

const RUIN_GROUP_META: {
  id: RuinGroup;
  label: string;
  color: string;
  bg: string;
}[] = [
  {
    id: 'wochien',
    label: '紫桩·古简蜗',
    color: '#9333ea',
    bg: 'bg-purple-500/15 text-purple-700 dark:text-purple-300 border-purple-400/40',
  },
  {
    id: 'chienpao',
    label: '黄桩·古剑豹',
    color: '#ca8a04',
    bg: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-400/40',
  },
  {
    id: 'tinglu',
    label: '绿桩·古鼎鹿',
    color: '#16a34a',
    bg: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-400/40',
  },
  {
    id: 'chiyu',
    label: '蓝桩·古玉鱼',
    color: '#2563eb',
    bg: 'bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-400/40',
  },
];

let TRAINERS_CACHE: FieldTrainerRecord[] | null = null;

function loadDefeatedSet(): Set<string> {
  try {
    const raw = localStorage.getItem(DEFEATED_TRAINERS_STORAGE_KEY);
    if (!raw) return new Set();
    const arr = JSON.parse(raw);
    return new Set(
      Array.isArray(arr) ? arr.filter((x) => typeof x === 'string') : []
    );
  } catch {
    return new Set();
  }
}

function saveDefeatedSet(set: Set<string>): void {
  try {
    localStorage.setItem(
      DEFEATED_TRAINERS_STORAGE_KEY,
      JSON.stringify(Array.from(set))
    );
  } catch {
    // Ignore storage quota errors
  }
}

interface InteractiveMapViewerProps {
  searchQuery?: string;
  gameVersion?: GameVersion;
  roster?: RosterPokemon[];
  initialTopic?: MapTopic;
  initialDlcRegion?: DlcSubRegion;
  initialTrainerRegion?: TrainerRegion;
  initialRuinGroup?: RuinGroup;
  onStateChange?: (state: {
    map: MapTopic;
    dlc: DlcSubRegion;
    tregion?: TrainerRegion;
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
  strokeColor?: string;
  opacity?: number;
  emphasis: boolean;
  spriteId?: number;
  extraMeta?: string;
  isCluster?: boolean;
  clusterZoom?: number;
  trainerRecord?: FieldTrainerRecord;
}

export const InteractiveMapViewer: React.FC<InteractiveMapViewerProps> = ({
  searchQuery = '',
  gameVersion = 'violet',
  roster = [],
  initialTopic,
  initialDlcRegion,
  initialTrainerRegion,
  initialRuinGroup,
  onStateChange,
}) => {
  const [topic, setTopic] = useState<MapTopic>(initialTopic ?? 'paldea_fly');
  const [dlcRegion, setDlcRegion] = useState<DlcSubRegion>(
    initialDlcRegion ?? 'kitakami'
  );
  const [trainerRegion, setTrainerRegion] = useState<TrainerRegion>(
    initialTrainerRegion ?? 'paldea'
  );
  const [trainerFilter, setTrainerFilter] = useState<TrainerFilterMode>('all');
  const [allTrainers, setAllTrainers] = useState<FieldTrainerRecord[]>(
    () => TRAINERS_CACHE ?? []
  );
  const [trainersLoading, setTrainersLoading] = useState(false);
  const [trainersError, setTrainersError] = useState<string | null>(null);
  const [defeatedIds, setDefeatedIds] = useState<Set<string>>(() =>
    loadDefeatedSet()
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
      tregion: trainerRegion,
      ruin: activeRuinGroups.length === 1 ? activeRuinGroups[0] : undefined,
    });
  }, [topic, dlcRegion, trainerRegion, activeRuinGroups, onStateChange]);

  // 懒加载路边训练家数据（仅进入该专题时动态 import，绝不增加首屏体积）
  useEffect(() => {
    if (topic !== 'field_trainers' || TRAINERS_CACHE) return;
    let cancelled = false;
    setTrainersLoading(true);
    setTrainersError(null);
    import('../data/field_trainers_sv.json')
      .then((mod) => {
        if (cancelled) return;
        const data = (mod.default ?? mod) as unknown as FieldTrainerRecord[];
        TRAINERS_CACHE = data;
        setAllTrainers(data);
        setTrainersLoading(false);
      })
      .catch((err) => {
        if (cancelled) return;
        setTrainersError(err instanceof Error ? err.message : '加载训练家数据失败');
        setTrainersLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [topic]);

  const [showMinorFlyPins, setShowMinorFlyPins] = useState(true);
  const [selectedPinId, setSelectedPinId] = useState<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // 缩放与平移状态（最高 600% + 动态容器宽高边界，保证高倍下四角可顺滑拖到）
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [containerSize, setContainerSize] = useState({ w: 360, h: 360 });
  const [scale, setScale] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);

  // 实时跟踪容器物理像素尺寸，供 1:1 高清标注层精确投射屏幕坐标
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const syncSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setContainerSize((prev) =>
          Math.abs(prev.w - rect.width) < 0.5 && Math.abs(prev.h - rect.height) < 0.5
            ? prev
            : { w: rect.width, h: rect.height }
        );
      }
    };
    syncSize();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(syncSize);
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', syncSize);
    return () => window.removeEventListener('resize', syncSize);
  }, [isFullscreen, topic, trainersLoading]);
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

  const clampZoom = (next: number) =>
    Math.max(1, Math.min(MAX_ZOOM, Number(next.toFixed(2))));

  const clampOffset = (x: number, y: number, targetScale: number) => {
    const rect = containerRef.current?.getBoundingClientRect();
    const w = rect?.width || 360;
    const h = rect?.height || 360;
    const boundX = Math.max(0, ((targetScale - 1) * w) / 2);
    const boundY = Math.max(0, ((targetScale - 1) * h) / 2);
    return {
      x: Math.max(-boundX, Math.min(boundX, x)),
      y: Math.max(-boundY, Math.min(boundY, y)),
    };
  };

  const resetViewport = () => {
    setScale(1);
    setOffset({ x: 0, y: 0 });
  };

  const handleZoomBy = (delta: number) => {
    setScale((prev) => {
      const next = clampZoom(prev + delta);
      if (next <= 1) {
        setOffset({ x: 0, y: 0 });
      } else {
        setOffset((cur) => clampOffset(cur.x, cur.y, next));
      }
      return next;
    });
  };

  const focusCoord = (x: number, y: number, targetScale: number) => {
    const rect = containerRef.current?.getBoundingClientRect();
    const w = rect?.width || 360;
    const h = rect?.height || 360;
    const z = clampZoom(targetScale);
    setScale(z);
    const rawX = ((50 - x) / 100) * w * z;
    const rawY = ((50 - y) / 100) * h * z;
    setOffset(clampOffset(rawX, rawY, z));
  };

  const focusPinOnMap = (pin: DisplayPin) => {
    if (pin.isCluster) {
      focusCoord(pin.x, pin.y, pin.clusterZoom ?? 2.6);
      return;
    }
    setSelectedPinId(pin.id);
    focusCoord(pin.x, pin.y, Math.max(scale, pin.trainerRecord ? 2.8 : 2.2));
  };

  const toggleDefeated = (id: string) => {
    setDefeatedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      saveDefeatedSet(next);
      return next;
    });
  };

  const resetCurrentRegionDefeated = () => {
    const regionIds = allTrainers
      .filter((t) => t.region === trainerRegion)
      .map((t) => t.id);
    if (!regionIds.length) return;
    setDefeatedIds((prev) => {
      const next = new Set(prev);
      for (const id of regionIds) next.delete(id);
      saveDefeatedSet(next);
      return next;
    });
  };

  const mapSrc = useMemo(() => {
    if (topic === 'dlc_fly') {
      return dlcRegion === 'kitakami'
        ? './maps/kitakami.webp'
        : './maps/terarium.webp';
    }
    if (topic === 'field_trainers') {
      if (trainerRegion === 'kitakami') return './maps/kitakami.webp';
      if (trainerRegion === 'terarium') return './maps/terarium.webp';
      return './maps/paldea.webp';
    }
    return './maps/paldea.webp';
  }, [topic, dlcRegion, trainerRegion]);

  // 当前地区训练家统计与过滤
  const regionTrainers = useMemo(
    () => allTrainers.filter((t) => t.region === trainerRegion),
    [allTrainers, trainerRegion]
  );
  const regionDefeatedCount = useMemo(
    () => regionTrainers.filter((t) => defeatedIds.has(t.id)).length,
    [regionTrainers, defeatedIds]
  );

  const filteredTrainers = useMemo(() => {
    const base = regionTrainers.filter((t) => {
      if (trainerFilter === 'elite' && t.tier === 'normal') return false;
      if (trainerFilter === 'hide_defeated' && defeatedIds.has(t.id))
        return false;
      return true;
    });
    if (!q) return base;
    const scored = base
      .map((t) => {
        const teamText = t.team
          .map((p) => `${p.nameZh} ${p.types.join(' ')}`)
          .join(' ');
        const pyParts = (t.pinyinInitials ?? '').split(',');
        const score = scoreSmartMatch(
          [
            { text: t.name, weight: 120, pinyin: pyParts[0] },
            { text: t.trainerClass, weight: 110, pinyin: pyParts[1] },
            { text: t.area, weight: 90, pinyin: pyParts[2] },
            { text: t.nameEn ?? '', weight: 80 },
            { text: teamText, weight: 75 },
            { text: t.locationHint, weight: 45 },
          ],
          q
        );
        return { t, score };
      })
      .filter((x) => x.score > 0);
    scored.sort((a, b) => b.score - a.score);
    return scored.map((x) => x.t);
  }, [regionTrainers, trainerFilter, defeatedIds, q]);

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
        .filter(
          (p) =>
            Boolean(q) ||
            showMinorFlyPins ||
            p.kind === 'hub' ||
            p.kind === 'town'
        )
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
      const src =
        dlcRegion === 'kitakami' ? DATA.kitakamiFly : DATA.terariumFly;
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

    if (topic === 'field_trainers') {
      // 低倍率（< 200%）且无搜索词时：按分区聚合为气泡防“麻子脸”；鬼面组 8 人在北上乡独立聚合为醒目红泡
      if (scale < 2 && !q && trainerFilter !== 'elite') {
        const groups = new Map<
          string,
          {
            label: string;
            color: string;
            sumX: number;
            sumY: number;
            count: number;
            isOgre?: boolean;
          }
        >();
        for (const t of filteredTrainers) {
          const isOgre = t.tier === 'ogre_clan';
          const key = isOgre ? '__ogre_clan__' : t.area;
          const g = groups.get(key) ?? {
            label: isOgre ? '鬼面组' : t.area,
            color: isOgre
              ? '#dc2626'
              : trainerRegion === 'terarium'
                ? '#0284c7'
                : '#1f2937',
            sumX: 0,
            sumY: 0,
            count: 0,
            isOgre,
          };
          g.sumX += t.x;
          g.sumY += t.y;
          g.count++;
          groups.set(key, g);
        }
        return Array.from(groups.entries()).map(([key, g]) => ({
          id: `cluster-${key}`,
          x: g.sumX / g.count,
          y: g.sumY / g.count,
          label: `${g.label} · ${g.count}人`,
          shortLabel: `${g.label} · ${g.count}人`,
          badgeText: g.isOgre ? '点击展开 8 位鬼面组' : '点击放大展开标点',
          desc: `${g.label}共有 ${g.count} 位训练家，点击自动放大定位。`,
          color: g.color,
          strokeColor: g.isOgre ? '#ffffff' : '#f59e0b',
          emphasis: true,
          isCluster: true,
          clusterZoom: g.isOgre ? 2.2 : 2.8,
        }));
      }

      // ≥ 200% 或筛选强力/鬼面组 或 搜索中：展开精致逆缩放针尖标点
      return filteredTrainers.map((t) => {
        const defeated = defeatedIds.has(t.id);
        const color = defeated
          ? '#94a3b8'
          : t.tier === 'ogre_clan'
            ? '#dc2626'
            : t.tier === 'strong'
              ? '#111827'
              : '#0284c7';
        const strokeColor = defeated
          ? '#e2e8f0'
          : t.tier === 'strong'
            ? '#f59e0b'
            : '#ffffff';
        return {
          id: t.id,
          x: t.x,
          y: t.y,
          label: `${t.trainerClass} ${t.name}`,
          shortLabel:
            t.tier === 'ogre_clan' ? t.name : `${t.trainerClass}·${t.name}`,
          badgeText:
            t.tier === 'ogre_clan'
              ? '鬼面组'
              : t.tier === 'strong'
                ? '强力训练家'
                : t.battleFormat === 'doubles'
                  ? '双打'
                  : '单打',
          desc: t.locationHint,
          color,
          strokeColor,
          opacity: defeated ? 0.48 : 1,
          emphasis: t.tier !== 'normal' && !defeated,
          trainerRecord: t,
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
  }, [
    topic,
    dlcRegion,
    trainerRegion,
    trainerFilter,
    filteredTrainers,
    defeatedIds,
    scale,
    snackFilter,
    activeRuinGroups,
    showMinorFlyPins,
    q,
    gameVersion,
  ]);

  const selectedPin = useMemo(
    () => pins.find((p) => p.id === selectedPinId) ?? null,
    [pins, selectedPinId]
  );

  const selectedTrainer = useMemo(
    () =>
      topic === 'field_trainers' && selectedPinId
        ? filteredTrainers.find((t) => t.id === selectedPinId) ??
          allTrainers.find((t) => t.id === selectedPinId) ??
          null
        : null,
    [topic, selectedPinId, filteredTrainers, allTrainers]
  );

  // 触控与鼠标缩放/平移事件处理（动态按容器实际宽高计算拖拽边界，四角顺滑可达）
  const onTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 2) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      dragRef.current.pinchStartDist = Math.hypot(dx, dy);
      dragRef.current.pinchStartScale = scale;
      dragRef.current.dragging = false;
      setIsDragging(true);
    } else if (e.touches.length === 1 && scale > 1) {
      dragRef.current.dragging = true;
      dragRef.current.startX = e.touches[0].clientX;
      dragRef.current.startY = e.touches[0].clientY;
      dragRef.current.origX = offset.x;
      dragRef.current.origY = offset.y;
      setIsDragging(true);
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
      else setOffset((cur) => clampOffset(cur.x, cur.y, next));
    } else if (e.touches.length === 1 && dragRef.current.dragging && scale > 1) {
      const dx = e.touches[0].clientX - dragRef.current.startX;
      const dy = e.touches[0].clientY - dragRef.current.startY;
      setOffset(
        clampOffset(dragRef.current.origX + dx, dragRef.current.origY + dy, scale)
      );
    }
  };

  const onTouchEnd = () => {
    dragRef.current.dragging = false;
    dragRef.current.pinchStartDist = null;
    setIsDragging(false);
  };

  const onPointerDown = (e: React.PointerEvent) => {
    if (e.pointerType === 'touch' || scale <= 1) return;
    dragRef.current.dragging = true;
    dragRef.current.startX = e.clientX;
    dragRef.current.startY = e.clientY;
    dragRef.current.origX = offset.x;
    dragRef.current.origY = offset.y;
    setIsDragging(true);
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (e.pointerType === 'touch' || !dragRef.current.dragging || scale <= 1)
      return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    setOffset(
      clampOffset(dragRef.current.origX + dx, dragRef.current.origY + dy, scale)
    );
  };

  const onPointerUp = () => {
    dragRef.current.dragging = false;
    setIsDragging(false);
  };

  const toggleRuinGroup = (g: RuinGroup) => {
    setActiveRuinGroups((prev) =>
      prev.includes(g)
        ? prev.length > 1
          ? prev.filter((x) => x !== g)
          : prev
        : [...prev, g]
    );
  };

  const renderCanvas = () => {
    const viewW = containerSize.w || 360;
    const viewH = containerSize.h || 360;

    return (
      <div
        ref={containerRef}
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
        <div className="absolute top-2 right-2 z-30 flex flex-col gap-1">
          <button
            type="button"
            onClick={() => handleZoomBy(0.8)}
            className="p-1.5 rounded-lg bg-slate-900/75 text-white hover:bg-slate-900 shadow backdrop-blur-sm"
            title="放大（最高 600%）"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => handleZoomBy(-0.8)}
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
            {isFullscreen ? (
              <Minimize2 className="w-4 h-4" />
            ) : (
              <Maximize2 className="w-4 h-4" />
            )}
          </button>
        </div>

        {/* 底部缩放倍率与手势提示 */}
        <div className="absolute bottom-2 left-2 z-30 px-2 py-0.5 rounded-md bg-slate-900/75 text-[10px] text-white/95 font-mono backdrop-blur-sm pointer-events-none">
          {Math.round(scale * 100)}% / 600% ·{' '}
          {topic === 'field_trainers' && scale < 2 && !q && trainerFilter !== 'elite'
            ? '点分区气泡或放大≥200%展开标点'
            : '双指捏合/点击标点查看详情'}
        </div>

        {/* 4096×4096 官方底图真实像素宽高定位层（移除 transform: scale()，直接按当前倍率从原图清晰采样） */}
        <img
          src={mapSrc}
          alt="宝可梦朱紫 4K 官方地图"
          draggable={false}
          decoding="async"
          className={`absolute max-w-none max-h-none pointer-events-none select-none ${
            isDragging
              ? 'transition-none'
              : 'transition-[left,top,width,height] duration-150 ease-out'
          }`}
          style={{
            left: `${viewW / 2 - (viewW * scale) / 2 + offset.x}px`,
            top: `${viewH / 2 - (viewH * scale) / 2 + offset.y}px`,
            width: `${viewW * scale}px`,
            height: `${viewH * scale}px`,
          }}
        />

        {/* 1:1 屏幕像素高清标注层（完全脱离 scale() 容器，文字与图标在任何倍率下保持原生 Retina 清晰度） */}
        <div className="absolute inset-0 z-10 pointer-events-none overflow-hidden">
          {pins.map((pin) => {
            const screenX = viewW / 2 + (pin.x / 100 - 0.5) * viewW * scale + offset.x;
            const screenY = viewH / 2 + (pin.y / 100 - 0.5) * viewH * scale + offset.y;
            if (
              screenX < -60 ||
              screenX > viewW + 60 ||
              screenY < -60 ||
              screenY > viewH + 60
            ) {
              return null;
            }
            const isSel = selectedPinId === pin.id;

            // 分区聚合气泡（低倍率防“麻子脸”）
            if (pin.isCluster && pin.shortLabel) {
              return (
                <button
                  key={pin.id}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    focusCoord(pin.x, pin.y, pin.clusterZoom ?? 2.6);
                  }}
                  className="pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2 px-2.5 py-1 rounded-full text-[11px] font-bold text-white shadow-md whitespace-nowrap active:scale-95 transition-transform"
                  style={{
                    left: `${screenX}px`,
                    top: `${screenY}px`,
                    backgroundColor: pin.color,
                    border: `2px solid ${pin.strokeColor ?? '#ffffff'}`,
                  }}
                >
                  {pin.shortLabel}
                </button>
              );
            }

            const dotSize = isSel
              ? 18
              : pin.emphasis
                ? topic === 'snacksworth'
                  ? 14
                  : 13
                : 10;
            const showLabel =
              Boolean(pin.shortLabel) &&
              (isSel ||
                (topic === 'field_trainers'
                  ? scale >= 2.4 || Boolean(q) || pin.trainerRecord?.tier === 'ogre_clan'
                  : pin.emphasis || scale >= 1.6));

            return (
              <div
                key={pin.id}
                className="absolute -translate-x-1/2 -translate-y-1/2"
                style={{
                  left: `${screenX}px`,
                  top: `${screenY}px`,
                  opacity: pin.opacity ?? 1,
                  zIndex: isSel ? 25 : pin.emphasis ? 15 : 10,
                }}
              >
                {/* 清晰原生标签（脱离缩放容器，Retina 级锐利） */}
                {showLabel && pin.shortLabel && (
                  <div
                    className="pointer-events-none absolute left-1/2 -translate-x-1/2 whitespace-nowrap px-1.5 py-[1px] rounded bg-slate-900/90 text-white text-[10.5px] font-semibold leading-tight shadow-sm border border-white/15"
                    style={{ bottom: `${dotSize / 2 + 5}px` }}
                  >
                    {pin.shortLabel}
                  </div>
                )}

                {/* 40×40px 透明触控热区 + 高清针尖圆点 */}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedPinId(pin.id);
                  }}
                  aria-label={pin.label}
                  className="pointer-events-auto relative w-10 h-10 -m-5 flex items-center justify-center cursor-pointer"
                >
                  {isSel && (
                    <span
                      className="absolute rounded-full border-2 border-white"
                      style={{
                        width: `${dotSize + 10}px`,
                        height: `${dotSize + 10}px`,
                        backgroundColor: pin.color,
                        opacity: 0.32,
                      }}
                    />
                  )}
                  <span
                    className="relative flex items-center justify-center rounded-full shadow-sm"
                    style={{
                      width: `${dotSize}px`,
                      height: `${dotSize}px`,
                      backgroundColor: pin.color,
                      border: `${isSel ? 2.5 : 2}px solid ${pin.strokeColor ?? '#ffffff'}`,
                    }}
                  >
                    {topic === 'ruin_stakes' && !pin.emphasis && (
                      <span className="text-[8.5px] font-bold text-white leading-none">
                        {pin.shortLabel}
                      </span>
                    )}
                  </span>
                </button>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-3">
      {/* 5 大专题地图切换栏 */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
        {[
          { id: 'paldea_fly' as const, label: '帕底亚飞行点 & 功能店' },
          { id: 'dlc_fly' as const, label: '北上乡 & 蓝莓学园' },
          { id: 'snacksworth' as const, label: '点心大叔 25 神兽' },
          { id: 'ruin_stakes' as const, label: '四灾兽祠堂与 32 木桩' },
          { id: 'field_trainers' as const, label: '路边训练家（含鬼面组）' },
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
            {showMinorFlyPins
              ? '仅看主要城镇'
              : `显示全 ${DATA.paldeaFly.length} 飞行点`}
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
                style={{
                  backgroundColor:
                    gameVersion === 'violet' ? '#7c3aed' : '#d95730',
                }}
              />
              <span>
                {gameVersion === 'violet'
                  ? '葡萄学院（《紫》单人点心）'
                  : '橙子学院（《朱》单人点心）'}
              </span>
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

      {topic === 'field_trainers' && (
        <div className="space-y-1.5">
          <div className="flex items-center gap-1.5">
            {[
              { id: 'paldea' as const, label: '帕底亚' },
              { id: 'kitakami' as const, label: '北上乡' },
              { id: 'terarium' as const, label: '蓝莓学园' },
            ].map((reg) => (
              <button
                key={reg.id}
                type="button"
                onClick={() => {
                  setTrainerRegion(reg.id);
                  setSelectedPinId(null);
                  resetViewport();
                }}
                className={`flex-1 py-1.5 rounded-lg text-xs font-semibold border transition ${
                  trainerRegion === reg.id
                    ? 'bg-[var(--academy-primary)] text-white border-transparent'
                    : 'bg-slate-50 dark:bg-[#141728] text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                }`}
              >
                {reg.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <div className="flex items-center gap-1">
              {[
                { id: 'all' as const, label: '全部' },
                { id: 'elite' as const, label: '强力与鬼面组' },
                { id: 'hide_defeated' as const, label: '隐藏已击败' },
              ].map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setTrainerFilter(f.id)}
                  className={`px-2 py-0.5 rounded-full text-[10.5px] font-medium border transition ${
                    trainerFilter === f.id
                      ? 'bg-[var(--academy-primary)]/15 text-[var(--academy-text)] border-[var(--academy-primary)]/40'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-transparent'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2 text-[10.5px] text-slate-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3 text-emerald-500" />
                已击败 {regionDefeatedCount}/{regionTrainers.length}
              </span>
              {regionDefeatedCount > 0 && (
                <button
                  type="button"
                  onClick={resetCurrentRegionDefeated}
                  className="text-rose-500 hover:underline"
                >
                  重置
                </button>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap text-[10px] text-slate-500 dark:text-slate-400 px-0.5">
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full bg-sky-600" />
              普通路人/双打
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full bg-slate-900 border border-amber-400" />
              强力(≥3只/携道具)
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-600" />
              鬼面组(8人)
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full bg-slate-400 opacity-60" />
              已击败
            </span>
          </div>
        </div>
      )}

      {/* 路边训练家加载态 */}
      {topic === 'field_trainers' && trainersLoading ? (
        <div className="rotom-card p-8 flex flex-col items-center justify-center gap-2 text-xs text-slate-500">
          <Loader2 className="w-5 h-5 animate-spin text-[var(--academy-primary)]" />
          <span>正在按需加载路边训练家数据...</span>
        </div>
      ) : topic === 'field_trainers' && trainersError ? (
        <div className="rotom-card p-6 text-center text-xs text-rose-500">
          加载失败：{trainersError}
        </div>
      ) : (
        <>
          {/* 地图画布本体 */}
          {!isFullscreen && renderCanvas()}

          {/* 全屏放大弹窗 */}
          {isFullscreen && (
            <div className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-sm flex flex-col items-center justify-center p-3 space-y-2 overflow-y-auto">
              <div className="w-full max-w-2xl">{renderCanvas()}</div>
              {selectedTrainer ? (
                <div className="w-full max-w-2xl">
                  <FieldTrainerSheet
                    trainer={selectedTrainer}
                    roster={roster}
                    isDefeated={defeatedIds.has(selectedTrainer.id)}
                    onToggleDefeated={toggleDefeated}
                    onClose={() => setSelectedPinId(null)}
                  />
                </div>
              ) : (
                selectedPin &&
                !selectedPin.isCluster && (
                  <div className="w-full max-w-2xl rounded-xl bg-white dark:bg-[#181b2c] p-3 text-xs shadow-lg">
                    <div className="font-bold text-slate-900 dark:text-white flex items-center gap-2">
                      <span>{selectedPin.label}</span>
                      <span className="px-1.5 py-0.5 rounded text-[10px] bg-sky-500/10 text-sky-700 dark:text-sky-300">
                        {selectedPin.badgeText}
                      </span>
                    </div>
                    <p className="text-slate-600 dark:text-slate-300 mt-1">
                      {selectedPin.desc}
                    </p>
                  </div>
                )
              )}
            </div>
          )}

          {/* 选中路边训练家 → 三段式紧凑信息卡（联动我方队伍实时推荐） */}
          {!isFullscreen && selectedTrainer && (
            <FieldTrainerSheet
              trainer={selectedTrainer}
              roster={roster}
              isDefeated={defeatedIds.has(selectedTrainer.id)}
              onToggleDefeated={toggleDefeated}
              onClose={() => setSelectedPinId(null)}
            />
          )}

          {/* 非训练家专题的选中标点详情卡 */}
          {!isFullscreen &&
            !selectedTrainer &&
            selectedPin &&
            !selectedPin.isCluster && (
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
        </>
      )}

      {/* 路边训练家快捷列表 */}
      {topic === 'field_trainers' && !trainersLoading && !trainersError && (
        <div className="rotom-card p-3 space-y-2">
          <div className="text-xs font-bold text-slate-800 dark:text-slate-100 flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5">
              <Swords className="w-3.5 h-3.5 text-[var(--academy-primary)]" />
              <span>
                当前显示 {filteredTrainers.length} 位训练家（点击定位并查看克制推荐）
              </span>
            </span>
          </div>
          {filteredTrainers.length === 0 ? (
            <div className="text-[11px] text-slate-400 py-2 text-center">
              当前筛选或搜索无匹配训练家，可清空关键词或切换其他地区试试。
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-80 overflow-y-auto pr-0.5">
              {filteredTrainers.map((t) => {
                const defeated = defeatedIds.has(t.id);
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      setSelectedPinId(t.id);
                      focusCoord(t.x, t.y, t.tier === 'ogre_clan' ? 2.4 : 3.0);
                    }}
                    className={`p-2 rounded-lg text-left border transition ${
                      selectedPinId === t.id
                        ? 'bg-[var(--academy-soft-bg)] border-[var(--academy-soft-border)]'
                        : 'bg-slate-50/90 dark:bg-[#141728] border-slate-200/70 dark:border-slate-800 hover:border-sky-500/60'
                    } ${defeated ? 'opacity-55' : ''}`}
                  >
                    <div className="text-xs font-semibold text-slate-900 dark:text-white flex items-center justify-between gap-1.5">
                      <span className="truncate">
                        {defeated ? '✅ ' : ''}
                        {t.trainerClass} {t.name}
                      </span>
                      <span
                        className={`text-[9.5px] px-1.5 py-[0.5px] rounded font-semibold shrink-0 ${
                          t.tier === 'ogre_clan'
                            ? 'bg-rose-600 text-white'
                            : t.tier === 'strong'
                              ? 'bg-slate-900 text-amber-300'
                              : 'bg-sky-500/12 text-sky-700 dark:text-sky-300'
                        }`}
                      >
                        {t.tier === 'ogre_clan'
                          ? '鬼面组'
                          : t.tier === 'strong'
                            ? '强力'
                            : t.battleFormat === 'doubles'
                              ? '双打'
                              : '单打'}
                      </span>
                    </div>
                    <p className="text-[10.5px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                      {t.area} ·{' '}
                      {t.team.map((p) => `${p.nameZh}${p.level}`).join(' / ')}
                    </p>
                  </button>
                );
              })}
            </div>
          )}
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
                  .filter(
                    (p) => Boolean(q) || showMinorFlyPins || p.color === '#e11d48'
                  )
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
                {gameVersion === 'violet'
                  ? '葡萄学院 · 紫版未来种'
                  : '橙子学院 · 朱版古代种'}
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
                    <strong className="text-slate-800 dark:text-slate-100">
                      {lv.depth}：
                    </strong>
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
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    {hub.desc}
                  </p>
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
                  <PokemonAvatar
                    spriteId={p.spriteId}
                    nameZh={p.label}
                    size="sm"
                  />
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
