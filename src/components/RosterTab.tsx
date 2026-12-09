import React, { useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  Copy,
  Download,
  Edit3,
  Plus,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Undo2,
  Upload,
  X,
  Zap,
} from 'lucide-react';
import {
  CapabilityTag,
  OgerponMaskMode,
  PokedexEntry,
  PokemonType,
  RosterPokemon,
  RosterRole,
  TeraType,
} from '../types/pokemon';
import { ALL_POKEMON_TYPES } from '../engine/typeChart';
import { searchPokedex, scoreSmartMatch } from '../engine/search';
import {
  autoInferRosterBuild,
  searchMoves,
} from '../engine/moveIntelligence';
import {
  HELD_ITEM_GROUPS,
  HELD_ITEM_MAP,
  SV_HELD_ITEMS,
  searchHeldItems,
} from '../data/items_sv';
import { OGERPON_MASKS, materializeOgerponMask } from '../data/ogerpon_masks';
import { TypeBadge } from './TypeBadge';
import { BUILTIN_ROSTER_SPRITE_ID, PokemonAvatar } from './PokemonAvatar';
import { QuickTeamBuilderModal } from './QuickTeamBuilderModal';
import {
  decodeTeamShareCode,
  encodeTeamShareCode,
} from '../engine/shareCode';
import type { RosterSource } from '../store/useAppStore';

interface RosterTabProps {
  roster: RosterPokemon[];
  rosterSource?: RosterSource;
  pokedex: PokedexEntry[];
  canUndoRosterReplace?: boolean;
  onToggleEnabled: (id: string) => void;
  onChangeOgerponMask: (mode: OgerponMaskMode) => void;
  onUpdatePokemon: (updated: RosterPokemon) => void;
  onAddCustom: (newPoke: RosterPokemon) => void;
  onAppendBatch: (additions: RosterPokemon[]) => void;
  onReplaceBatch: (nextRoster: RosterPokemon[], nextSource?: RosterSource) => void;
  onDeletePokemon: (id: string) => void;
  onClearCustom: () => void;
  onClearDisabled: () => void;
  onClearAll: () => void;
  onReset: () => void;
  onUndoRosterReplace?: () => void;
  onImportJson: (jsonStr: string) => { ok: boolean; message: string };
  onExportJson: () => string;
}

const ALL_TERA_TYPES: TeraType[] = [...ALL_POKEMON_TYPES, '星晶'];

const ROLE_LABEL_MAP: Record<RosterRole, string> = {
  physical_attacker: '物攻输出',
  special_attacker: '特攻输出',
  body_press_tank: '物防扑击',
  dedicated_support: '专职辅助',
};

const CAP_LABEL_MAP: Record<CapabilityTag, string> = {
  pierce_def_down: '穿盾降防',
  pierce_atk_down: '穿盾降攻',
  burn_immune: '免疫烧伤',
  status_immune: '免疫异常',
  sleep_terrain: '防睡场地',
  multi_hit_breaker: '必中/多段破盾',
  contrary_boost: '唱反调自强化',
};

const EV_SPREAD_OPTIONS = [
  { value: '暂未分配（自然成长）', label: '无 / 暂未分配（新手 · 剧情自然成长）' },
  { value: 'HP 252 / 物攻 252', label: 'HP 252 / 物攻 252（太晶坑物攻标准）' },
  { value: 'HP 252 / 特攻 252', label: 'HP 252 / 特攻 252（太晶坑特攻标准）' },
  { value: 'HP 252 / 物防 252', label: 'HP 252 / 物防 252（物理盾 / 扑击手）' },
  { value: 'HP 252 / 特防 252', label: 'HP 252 / 特防 252（特防盾 / 辅助）' },
  { value: '物攻 252 / 速度 252', label: '物攻 252 / 速度 252（极速物攻）' },
  { value: '特攻 252 / 速度 252', label: '特攻 252 / 速度 252（极速特攻）' },
  { value: '物防 252 / 特防 252', label: '物防 252 / 特防 252（极限双防）' },
  { value: 'HP 252 / 速度 252', label: 'HP 252 / 速度 252（高速控场辅助）' },
  { value: '物攻 252 / 物防 252', label: '物攻 252 / 物防 252（重装物攻）' },
  { value: '特攻 252 / 物防 252', label: '特攻 252 / 物防 252（抗物理特攻）' },
];

const LEVEL_MILESTONES = [
  { lv: 100, label: 'Lv.100（满级 · 6★太晶坑标准）' },
  { lv: 90, label: 'Lv.90（六星坑门槛）' },
  { lv: 85, label: 'Lv.85（蓝莓四天王线）' },
  { lv: 75, label: 'Lv.75（5★太晶坑标准）' },
  { lv: 65, label: 'Lv.65（一周目通关 / 二周目再战）' },
  { lv: 55, label: 'Lv.55（四天王 / 后期天星队）' },
  { lv: 50, label: 'Lv.50（对战标准线）' },
  { lv: 45, label: 'Lv.45（3–4★坑 / 后期道馆）' },
  { lv: 35, label: 'Lv.35（中期道馆）' },
  { lv: 25, label: 'Lv.25（前期道馆 / 天星队）' },
  { lv: 15, label: 'Lv.15（开荒初期）' },
];

const ROSTER_NAME_TO_DEX_ALIAS: Record<string, string> = {
  水露露: '玛力露丽',
  闪光玛力露丽: '玛力露丽',
  最强烈咬陆鲨: '烈咬陆鲨',
  一击流武道熊师: '武道熊师',
  三只一家鼠: '一家鼠',
  闪光钢铠鸦: '钢铠鸦',
  伽勒尔呆呆王: '呆呆王(伽勒尔的样子)',
  赫月月月熊: '月月熊(赫月)',
  洗翠黏美龙: '黏美龙(洗翠的样子)',
};

/** 精确匹配队伍成员对应的图鉴条目（获取其专属本命特性与梦特标记） */
export function findDexEntryForMember(
  poke: Pick<RosterPokemon, 'id' | 'spriteId' | 'nameZh'>,
  pokedex: PokedexEntry[]
): PokedexEntry | null {
  const sid = poke.spriteId ?? BUILTIN_ROSTER_SPRITE_ID[poke.id];
  if (sid) {
    const bySprite = pokedex.find((d) => d.spriteId === sid);
    if (bySprite) return bySprite;
  }
  const rawName = poke.nameZh.trim();
  const mappedName =
    ROSTER_NAME_TO_DEX_ALIAS[rawName] ?? rawName.replace(/^闪光|^最强/, '').trim();
  return (
    pokedex.find((d) => d.nameZh === mappedName) ??
    pokedex.find((d) => d.nameZh.startsWith(mappedName) && mappedName.length >= 2) ??
    null
  );
}

const OGERPON_MASK_BUTTONS: { mode: OgerponMaskMode; label: string; dot: string }[] = [
  { mode: 'auto', label: '自动择优', dot: '#6C5CE7' },
  { mode: 'teal', label: '碧草', dot: '#4E9E70' },
  { mode: 'wellspring', label: '水井', dot: '#4E82CF' },
  { mode: 'hearthflame', label: '火灶', dot: '#D96B4B' },
  { mode: 'cornerstone', label: '础石', dot: '#A19064' },
];

export const RosterTab: React.FC<RosterTabProps> = ({
  roster,
  rosterSource = 'custom',
  pokedex,
  canUndoRosterReplace = false,
  onToggleEnabled,
  onChangeOgerponMask,
  onUpdatePokemon,
  onAddCustom,
  onAppendBatch,
  onReplaceBatch,
  onDeletePokemon,
  onClearCustom,
  onClearDisabled,
  onClearAll,
  onReset,
  onUndoRosterReplace,
  onImportJson,
  onExportJson,
}) => {
  const [filter, setFilter] = useState<'all' | 'physical' | 'special' | 'support'>('all');
  const [searchOpen, setSearchOpen] = useState(false);
  const [rosterSearch, setRosterSearch] = useState('');
  const [editingPoke, setEditingPoke] = useState<RosterPokemon | null>(null);
  const [customNoteInput, setCustomNoteInput] = useState('');
  const [isAddingNew, setIsAddingNew] = useState(false);
  const [showPlanModal, setShowPlanModal] = useState(false);
  const [showQuickPickModal, setShowQuickPickModal] = useState(false);
  const [showBackupModal, setShowBackupModal] = useState(false);
  const [backupTab, setBackupTab] = useState<'code' | 'json'>('code');
  const [shareCodeInput, setShareCodeInput] = useState('');
  const [showCleanupModal, setShowCleanupModal] = useState(false);
  const [backupText, setBackupText] = useState('');
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [dexLookupQuery, setDexLookupQuery] = useState('');
  const [itemSearchQuery, setItemSearchQuery] = useState('');
  const [focusedMoveIdx, setFocusedMoveIdx] = useState<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const enabledCount = useMemo(() => roster.filter((p) => p.enabled).length, [roster]);
  const physicalCount = useMemo(
    () =>
      roster.filter(
        (p) => p.role === 'physical_attacker' || p.role === 'body_press_tank'
      ).length,
    [roster]
  );
  const specialCount = useMemo(
    () => roster.filter((p) => p.role === 'special_attacker').length,
    [roster]
  );
  const supportCount = useMemo(
    () => roster.filter((p) => p.role === 'dedicated_support').length,
    [roster]
  );
  const customCount = useMemo(() => roster.filter((p) => p.isCustom).length, [roster]);
  const disabledCount = useMemo(() => roster.filter((p) => !p.enabled).length, [roster]);

  // 当前正在编辑宝可梦对应的图鉴条目（仅展示其自身合法本命特性与梦特标记）
  const matchedDexEntry = useMemo(() => {
    if (!editingPoke) return null;
    return findDexEntryForMember(editingPoke, pokedex);
  }, [editingPoke, pokedex]);

  // 实时根据用户所填属性/特性/努力值/配招自动推算角色定位与能力标签！
  const inferredPreview = useMemo(() => {
    if (!editingPoke) return null;
    return autoInferRosterBuild(
      { ...editingPoke, shortWarning: customNoteInput },
      matchedDexEntry
    );
  }, [editingPoke, customNoteInput, matchedDexEntry]);

  const filteredList = useMemo(() => {
    const q = rosterSearch.trim();
    return roster.filter((p) => {
      if (filter === 'support' && p.role !== 'dedicated_support') return false;
      if (
        filter === 'physical' &&
        p.role !== 'physical_attacker' &&
        p.role !== 'body_press_tank'
      ) {
        return false;
      }
      if (filter === 'special' && p.role !== 'special_attacker') return false;
      if (!q) return true;
      return (
        scoreSmartMatch(
          [
            { text: p.nameZh, weight: 100, pinyin: p.pinyinInitials },
            { text: p.teraType, weight: 80 },
            { text: p.ability, weight: 70 },
            { text: p.moves.join(' '), weight: 60 },
          ],
          q
        ) > 0
      );
    });
  }, [roster, filter, rosterSearch]);

  const currentShareCode = useMemo(
    () => encodeTeamShareCode(roster, rosterSource),
    [roster, rosterSource]
  );

  const shareCodePreview = useMemo(() => {
    if (!shareCodeInput.trim()) return null;
    return decodeTeamShareCode(shareCodeInput);
  }, [shareCodeInput]);

  const dexMatches = useMemo(
    () => searchPokedex(pokedex, dexLookupQuery, 6),
    [pokedex, dexLookupQuery]
  );

  const itemMatches = useMemo(
    () => searchHeldItems(itemSearchQuery, 6),
    [itemSearchQuery]
  );

  // 当前激活配招输入框的模糊联想结果
  const moveSuggestions = useMemo(() => {
    if (focusedMoveIdx === null || !editingPoke) return [];
    const raw = editingPoke.moves[focusedMoveIdx] ?? '';
    return searchMoves(raw, 6);
  }, [focusedMoveIdx, editingPoke]);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 2800);
  };

  const openAddModal = () => {
    setIsAddingNew(true);
    setDexLookupQuery('');
    setItemSearchQuery('');
    setCustomNoteInput('');
    setFocusedMoveIdx(null);
    setEditingPoke({
      id: `custom-${Date.now()}`,
      order: roster.length + 1,
      level: 100,
      isShiny: false,
      nameZh: '',
      pinyinInitials: '',
      nameEn: 'Custom',
      enabled: true,
      isCustom: true,
      role: 'physical_attacker',
      damageClass: 'physical',
      capabilityTags: [],
      types: ['一般'],
      teraType: '一般',
      ability: '',
      evs: '暂未分配（自然成长）',
      item: '贝壳之铃',
      moves: ['', '', '', ''],
      coverageTypes: ['一般'],
      effectiveSpeedScore: 80,
      raidRotation: '强化或削弱 → 攒满太晶珠 → 开启太晶输出',
      npcStrategy: '根据属性克制联防上场',
      shortWarning: '',
      notes: [],
    });
  };

  const applyDexTemplate = (entry: PokedexEntry) => {
    if (!editingPoke) return;
    const preferSpecial = entry.baseStats.spa > entry.baseStats.atk;
    const mainTera: TeraType = entry.types[0] ?? '一般';
    const defaultAbility = entry.abilities[0] ?? '';
    const keepUntrainedEv =
      editingPoke.evs.includes('暂未分配') && (editingPoke.level ?? 100) < 100;

    setEditingPoke({
      ...editingPoke,
      spriteId: entry.spriteId,
      nameZh: entry.nameZh,
      pinyinInitials: entry.pinyinInitials,
      nameEn: entry.nameEn,
      types: entry.types,
      teraType: mainTera,
      ability: defaultAbility,
      evs: keepUntrainedEv
        ? '暂未分配（自然成长）'
        : editingPoke.evs.includes('暂未分配')
          ? '暂未分配（自然成长）'
          : preferSpecial
            ? 'HP 252 / 特攻 252'
            : 'HP 252 / 物攻 252',
      coverageTypes: entry.types,
      effectiveSpeedScore: entry.baseStats.spe,
    });
    setDexLookupQuery('');
  };

  const toggleEditBaseType = (t: PokemonType) => {
    if (!editingPoke) return;
    const cur = editingPoke.types;
    if (cur.includes(t)) {
      if (cur.length > 1) {
        setEditingPoke({ ...editingPoke, types: cur.filter((x) => x !== t) });
      }
    } else if (cur.length < 2) {
      setEditingPoke({ ...editingPoke, types: [...cur, t] });
    } else {
      setEditingPoke({ ...editingPoke, types: [cur[1], t] });
    }
  };

  const handleSaveEdit = () => {
    if (!editingPoke || !inferredPreview) return;
    if (!editingPoke.nameZh.trim()) {
      showToast('请先选择或输入宝可梦名称');
      return;
    }

    const finalPoke: RosterPokemon = {
      ...inferredPreview,
      notes:
        editingPoke.notes && editingPoke.notes.length > 0
          ? editingPoke.notes
          : [`自动定位：${ROLE_LABEL_MAP[inferredPreview.role]}`],
    };

    if (isAddingNew) {
      onAddCustom(finalPoke);
      showToast(`已添加 ${finalPoke.nameZh}`);
    } else {
      onUpdatePokemon(finalPoke);
      showToast(`已保存 ${finalPoke.nameZh}`);
    }
    setEditingPoke(null);
    setIsAddingNew(false);
    setFocusedMoveIdx(null);
  };

  const handleCopyJson = async () => {
    const json = onExportJson();
    setBackupText(json);
    try {
      await navigator.clipboard.writeText(json);
      showToast('已复制备份 JSON 到剪贴板');
    } catch {
      showToast('已生成 JSON，请全选复制');
    }
  };

  const handleDownloadJson = () => {
    const json = onExportJson();
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pokemon-violet-team-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('已下载备份文件');
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = String(reader.result ?? '');
      const res = onImportJson(content);
      showToast(res.message);
      if (res.ok) setShowBackupModal(false);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-3 pb-6">
      {toastMsg && (
        <div className="fixed top-14 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-[var(--academy-primary)] text-white text-xs font-medium shadow-md">
          {toastMsg}
        </div>
      )}

      {/* 顶部操作栏 */}
      <section className="rotom-card p-3.5 space-y-2.5">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
            <span className="rotom-bar" />
            <span>我的队伍（启用 {enabledCount} / 共 {roster.length} 只）</span>
          </h2>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={openAddModal}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-[var(--academy-primary)] text-white hover:opacity-90 active:scale-95 transition shadow-sm"
            >
              <Plus className="w-3.5 h-3.5" />
              新增
            </button>
            <button
              type="button"
              onClick={() => setShowPlanModal(true)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-[#f3efe9] dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-[#e9e3d8] dark:hover:bg-slate-700/80 transition"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>队伍方案</span>
              <ChevronDown className="w-3 h-3 opacity-70" />
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between gap-1.5">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {[
              { id: 'all', label: `全部(${roster.length})` },
              { id: 'physical', label: `物理/扑击(${physicalCount})` },
              { id: 'special', label: `特攻(${specialCount})` },
              { id: 'support', label: supportCount > 0 ? `辅助(${supportCount})` : '辅助' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id as typeof filter)}
                className={`px-2.5 py-1 rounded-full text-xs font-medium whitespace-nowrap transition ${
                  filter === tab.id
                    ? 'bg-[var(--academy-primary)] text-white'
                    : 'bg-[#f3efe9] dark:bg-[#12151c] text-slate-600 dark:text-slate-400'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => {
              if (searchOpen) {
                setRosterSearch('');
              }
              setSearchOpen(!searchOpen);
            }}
            aria-label="队内查找"
            className={`p-1.5 rounded-full shrink-0 transition ${
              searchOpen || rosterSearch
                ? 'bg-[var(--academy-soft-bg)] text-[var(--academy-text)]'
                : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-200'
            }`}
            title="快速搜索队员"
          >
            <Search className="w-3.5 h-3.5" />
          </button>
        </div>

        {searchOpen && (
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={rosterSearch}
              onChange={(e) => setRosterSearch(e.target.value)}
              placeholder="搜队内成员、太晶属性或招式（如 赛富豪 / jzs / 酸液炸弹）..."
              autoFocus
              className="w-full pl-8 pr-8 py-1.5 rounded-xl text-xs bg-[#f3f0ea] dark:bg-[#111422] border border-transparent focus:border-[var(--academy-primary)]/60 focus:bg-white dark:focus:bg-[#191d2e] focus:outline-none"
            />
            {rosterSearch && (
              <button
                type="button"
                onClick={() => setRosterSearch('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}
      </section>

      {canUndoRosterReplace && onUndoRosterReplace && (
        <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-[var(--academy-soft-bg)] border border-[var(--academy-soft-border)] text-xs">
          <span className="text-[var(--academy-text)] font-medium">
            已切换当前队伍列表
          </span>
          <button
            type="button"
            onClick={() => {
              onUndoRosterReplace();
              showToast('已撤回上一版队伍');
            }}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-semibold bg-white/90 dark:bg-slate-800 text-[var(--academy-text)] border border-[var(--academy-soft-border)]"
          >
            <Undo2 className="w-3 h-3" />
            撤回上一步
          </button>
        </div>
      )}

      {roster.length === 0 && (
        <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-white/70 dark:bg-[#191d26]/60 p-8 text-center space-y-3">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            当前队伍列表已清空，可点击上方「新增」录入您的宝可梦，或一键恢复初始 30 只队伍。
          </p>
          <button
            type="button"
            onClick={() => {
              onReset();
              showToast('已恢复初始 30 只默认队伍');
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-[#5c50b6] text-white"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            恢复初始 30 只队伍
          </button>
        </div>
      )}

      {/* 队伍卡片列表 */}
      <section className="space-y-2">
        {filteredList.map((rawPoke) => {
          const isOgerpon = rawPoke.id === 'ogerpon-teal';
          const maskMode: OgerponMaskMode = rawPoke.ogerponMaskMode ?? 'auto';
          const displayPoke =
            isOgerpon && maskMode !== 'auto'
              ? materializeOgerponMask(rawPoke, maskMode)
              : rawPoke;

          const avatarRosterId =
            isOgerpon && maskMode !== 'auto'
              ? OGERPON_MASKS[maskMode].spriteKey
              : rawPoke.id;

          return (
            <div
              key={rawPoke.id}
              className={`p-3 transition ${
                rawPoke.enabled
                  ? 'rotom-card'
                  : 'rounded-2xl bg-slate-100/60 dark:bg-[#141724] border border-dashed border-slate-300 dark:border-slate-800 opacity-65'
              }`}
            >
              <div className="flex items-start gap-3">
                <PokemonAvatar
                  rosterId={avatarRosterId}
                  spriteId={displayPoke.spriteId}
                  isShiny={rawPoke.isShiny}
                  nameZh={displayPoke.nameZh}
                  accentType={displayPoke.teraType}
                  size="md"
                />

                <div className="flex-1 min-w-0 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                      <span className="font-bold text-sm text-slate-900 dark:text-white">
                        {displayPoke.nameZh}
                      </span>
                      {rawPoke.isShiny && (
                        <span className="inline-flex items-center gap-0.5 px-1.5 py-[1px] rounded text-[10px] font-semibold bg-amber-50 text-amber-700 border border-amber-200/80 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800/60">
                          <Sparkles className="w-2.5 h-2.5" />
                          闪光
                        </span>
                      )}
                      <span className="px-1.5 py-[1px] rounded text-[10px] font-mono font-semibold bg-sky-500/10 text-sky-700 dark:bg-sky-400/15 dark:text-sky-300">
                        Lv.{displayPoke.level ?? 100}
                      </span>
                      {!rawPoke.enabled && (
                        <span className="px-1.5 py-[1px] rounded text-[10px] font-semibold bg-amber-500/15 text-amber-800 dark:text-amber-300">
                          待培养
                        </span>
                      )}
                      {isOgerpon && maskMode === 'auto' ? (
                        <span className="px-1.5 py-0.5 rounded text-[11px] font-medium bg-indigo-50 text-indigo-700 border border-indigo-200/80 dark:bg-indigo-950/50 dark:text-indigo-300 dark:border-indigo-800/60">
                          四面具智能切换
                        </span>
                      ) : (
                        <>
                          {displayPoke.types.map((t) => (
                            <TypeBadge key={t} type={t} size="xs" />
                          ))}
                          <TypeBadge
                            type={displayPoke.teraType}
                            isTera
                            size="xs"
                          />
                        </>
                      )}
                      <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                        {ROLE_LABEL_MAP[displayPoke.role] ?? '输出'}
                      </span>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setIsAddingNew(false);
                          setFocusedMoveIdx(null);
                          setItemSearchQuery('');
                          setCustomNoteInput(rawPoke.shortWarning ?? '');
                          setEditingPoke({
                            ...rawPoke,
                            moves: [...rawPoke.moves],
                          });
                        }}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-300"
                        title="编辑配置"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          if (
                            window.confirm(
                              `确定从我的队伍中移除「${rawPoke.nameZh}」吗？`
                            )
                          ) {
                            onDeletePokemon(rawPoke.id);
                            showToast(`已移除 ${rawPoke.nameZh}`);
                          }
                        }}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600"
                        title="移除该队员"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        role="switch"
                        aria-checked={rawPoke.enabled}
                        onClick={() => onToggleEnabled(rawPoke.id)}
                        className={`relative inline-flex h-5 w-9 shrink-0 rounded-full border-2 border-transparent transition-colors duration-200 ${
                          rawPoke.enabled
                            ? 'bg-[var(--academy-primary)]'
                            : 'bg-slate-300 dark:bg-slate-700'
                        }`}
                      >
                        <span
                          className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow transition duration-200 ${
                            rawPoke.enabled ? 'translate-x-4' : 'translate-x-0'
                          }`}
                        />
                      </button>
                    </div>
                  </div>

                  {isOgerpon && (
                    <div className="flex items-center gap-1 flex-wrap pt-0.5">
                      {OGERPON_MASK_BUTTONS.map((btn) => {
                        const active = maskMode === btn.mode;
                        return (
                          <button
                            key={btn.mode}
                            type="button"
                            onClick={() => onChangeOgerponMask(btn.mode)}
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium border transition ${
                              active
                                ? 'bg-slate-800 text-white border-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:border-slate-100'
                                : 'bg-slate-50 dark:bg-[#13161f] text-slate-600 dark:text-slate-300 border-slate-200/80 dark:border-slate-700/70'
                            }`}
                          >
                            <span
                              style={{ backgroundColor: btn.dot }}
                              className="w-2 h-2 rounded-full"
                            />
                            <span>{btn.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {displayPoke.capabilityTags &&
                    displayPoke.capabilityTags.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {displayPoke.capabilityTags.map((ct) => (
                          <span
                            key={ct}
                            className="px-1.5 py-0.5 rounded bg-slate-100/90 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 text-[10px]"
                          >
                            {CAP_LABEL_MAP[ct] ?? ct}
                          </span>
                        ))}
                      </div>
                    )}

                  {(() => {
                    const cardDex = findDexEntryForMember(displayPoke, pokedex);
                    const cleanAb = displayPoke.ability.split(/[（(→]/)[0].trim();
                    const isHa = Boolean(cardDex?.hiddenAbility && cardDex.hiddenAbility === cleanAb);
                    return (
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 flex flex-wrap gap-x-2.5 gap-y-0.5">
                        <span>
                          特性：{displayPoke.ability}
                          {isHa ? '（梦特）' : ''}
                        </span>
                        <span>努力值：{displayPoke.evs}</span>
                        <span>道具：{displayPoke.item}</span>
                      </div>
                    );
                  })()}

                  <div className="text-xs text-slate-600 dark:text-slate-300 truncate">
                    配招：{displayPoke.moves.join(' · ')}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </section>

      {/* 队伍方案小窗（收纳载入作者队 / 空白自建 / 导入导出备份 / 清理） */}
      {showPlanModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[1px] flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full max-w-md rounded-t-2xl sm:rounded-2xl bg-white dark:bg-[#191d26] p-4 space-y-2.5 shadow-xl border border-slate-200/80 dark:border-slate-800">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
              <h3 className="font-bold text-sm">队伍方案</h3>
              <button
                type="button"
                onClick={() => setShowPlanModal(false)}
                className="p-1 text-slate-400"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2 text-xs">
              <button
                type="button"
                onClick={() => {
                  onReset();
                  setShowPlanModal(false);
                  showToast('已载入作者 30 人国家队');
                }}
                className="w-full p-3 rounded-xl border border-[var(--academy-soft-border)] bg-[var(--academy-soft-bg)] text-left flex items-center justify-between hover:opacity-95"
              >
                <div>
                  <div className="font-semibold text-[var(--academy-text)]">
                    ⭐ 载入作者国家队（30 只）
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    一键带入完整满配国家队（支持撤回上一步）
                  </div>
                </div>
                <RotateCcw className="w-4 h-4 text-[var(--academy-primary)] shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowPlanModal(false);
                  setShowQuickPickModal(true);
                }}
                className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 text-left flex items-center justify-between hover:bg-slate-50 dark:hover:bg-slate-800/60"
              >
                <div>
                  <div className="font-semibold text-slate-800 dark:text-slate-100">
                    ⚡ 勾选头像 10 秒快选建队
                  </div>
                  <div className="text-[11px] text-slate-500">
                    点击头像快速追加新怪或从零组建标准队伍
                  </div>
                </div>
                <Zap className="w-4 h-4 text-[var(--academy-primary)] shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => {
                  if (roster.length === 0 || window.confirm('清空当前列表，从零自建您的专属队伍？')) {
                    onClearAll();
                    setShowPlanModal(false);
                    showToast('已清空列表，可点「新增」或去 Tab 4 点「＋入队」');
                  }
                }}
                className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 text-left flex items-center justify-between hover:bg-slate-50 dark:hover:bg-slate-800/60"
              >
                <div>
                  <div className="font-semibold text-slate-800 dark:text-slate-100">
                    🌱 空白开始，自己录入
                  </div>
                  <div className="text-[11px] text-slate-500">
                    清空当前列表并独立隔离，后续版本更新不会覆盖
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowPlanModal(false);
                  setBackupText(onExportJson());
                  setShareCodeInput('');
                  setBackupTab('code');
                  setShowBackupModal(true);
                }}
                className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 text-left flex items-center justify-between hover:bg-slate-50 dark:hover:bg-slate-800/60"
              >
                <div>
                  <div className="font-semibold text-slate-800 dark:text-slate-100">
                    💾 短口令码 / JSON 备份与导入
                  </div>
                  <div className="text-[11px] text-slate-500">
                    一行短口令码微信分享，或导出完整 JSON 文件
                  </div>
                </div>
                <Download className="w-4 h-4 text-slate-400 shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowPlanModal(false);
                  setShowCleanupModal(true);
                }}
                className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 text-left flex items-center justify-between hover:bg-slate-50 dark:hover:bg-slate-800/60"
              >
                <div>
                  <div className="font-semibold text-slate-800 dark:text-slate-100">
                    🧹 清理队员（移除自建 / 停用队员）
                  </div>
                  <div className="text-[11px] text-slate-500">
                    快速清理待培养停用或临时添加的队员
                  </div>
                </div>
                <span className="font-mono text-[11px] text-slate-400">
                  {disabledCount > 0 ? `${disabledCount} 停用` : `${customCount} 自建`}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 数据清理与重置弹窗 */}
      {showCleanupModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[1px] flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full max-w-md rounded-t-2xl sm:rounded-2xl bg-white dark:bg-[#191d26] p-4 space-y-3 shadow-xl border border-slate-200/80 dark:border-slate-800">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
              <h3 className="font-bold text-sm">数据清理与重置</h3>
              <button
                type="button"
                onClick={() => setShowCleanupModal(false)}
                className="p-1 text-slate-400"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2 text-xs">
              <button
                type="button"
                disabled={customCount === 0}
                onClick={() => {
                  onClearCustom();
                  setShowCleanupModal(false);
                  showToast('已清除全部新增队员');
                }}
                className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 text-left flex items-center justify-between disabled:opacity-40 hover:bg-slate-50 dark:hover:bg-slate-800/60"
              >
                <div>
                  <div className="font-semibold text-slate-800 dark:text-slate-100">
                    仅清除我新增的队员
                  </div>
                  <div className="text-[11px] text-slate-500">
                    删除自建添加的宝可梦，保留现有默认队员
                  </div>
                </div>
                <span className="font-mono text-slate-400">{customCount} 只</span>
              </button>

              <button
                type="button"
                disabled={disabledCount === 0}
                onClick={() => {
                  onClearDisabled();
                  setShowCleanupModal(false);
                  showToast('已移除停用状态的队员');
                }}
                className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 text-left flex items-center justify-between disabled:opacity-40 hover:bg-slate-50 dark:hover:bg-slate-800/60"
              >
                <div>
                  <div className="font-semibold text-slate-800 dark:text-slate-100">
                    清除已关闭停用的队员
                  </div>
                  <div className="text-[11px] text-slate-500">
                    仅保留当前开关打开的主力
                  </div>
                </div>
                <span className="font-mono text-slate-400">{disabledCount} 只</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (window.confirm('确定清空当前全部队伍列表吗？')) {
                    onClearAll();
                    setShowCleanupModal(false);
                    showToast('已清空全部列表');
                  }
                }}
                className="w-full p-3 rounded-xl border border-rose-200/80 dark:border-rose-900/50 bg-rose-50/40 dark:bg-rose-950/20 text-left flex items-center justify-between hover:bg-rose-50 dark:hover:bg-rose-950/40"
              >
                <div>
                  <div className="font-semibold text-rose-700 dark:text-rose-300">
                    清空全部列表（从零自建）
                  </div>
                  <div className="text-[11px] text-rose-600/80 dark:text-rose-400/80">
                    清空所有宝可梦，按您的存档重新添加
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (window.confirm('确认恢复初始 30 只默认队伍吗？')) {
                    onReset();
                    setShowCleanupModal(false);
                    showToast('已恢复初始 30 只默认队伍');
                  }
                }}
                className="w-full p-3 rounded-xl border border-indigo-200/80 dark:border-indigo-800/60 bg-indigo-50/50 dark:bg-indigo-950/30 text-left flex items-center justify-between hover:bg-indigo-50 dark:hover:bg-indigo-950/50"
              >
                <div>
                  <div className="font-semibold text-[#4c41a3] dark:text-indigo-300">
                    恢复初始 30 只默认队伍
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    清除本机改动，还原初始预设配置
                  </div>
                </div>
                <RotateCcw className="w-4 h-4 text-[#5c50b6] dark:text-indigo-400" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 极简化新增 / 编辑队员弹窗（含闪光立绘切换、特性下拉、配招模糊联想、后台自动推算角色与能力标签） */}
      {editingPoke && inferredPreview && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[1px] flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full max-w-md max-h-[92vh] overflow-y-auto rounded-t-2xl sm:rounded-2xl bg-white dark:bg-[#191d26] p-4 space-y-3.5 shadow-xl border border-slate-200/80 dark:border-slate-800">
            {/* 头部：实时普通/闪光立绘预览 + 闪光开关 */}
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2.5">
              <div className="flex items-center gap-3 min-w-0">
                <PokemonAvatar
                  rosterId={isAddingNew ? undefined : editingPoke.id}
                  spriteId={editingPoke.spriteId}
                  isShiny={Boolean(editingPoke.isShiny)}
                  nameZh={editingPoke.nameZh || '新队员'}
                  accentType={editingPoke.teraType}
                  size="md"
                />
                <div className="min-w-0">
                  <h3 className="font-bold text-sm text-slate-900 dark:text-white truncate">
                    {isAddingNew
                      ? editingPoke.nameZh || '新增队员'
                      : `编辑 · ${editingPoke.nameZh}`}
                  </h3>
                  <div className="flex items-center gap-1.5 mt-1">
                    {/* 闪光(异色)切换按钮 */}
                    <button
                      type="button"
                      onClick={() =>
                        setEditingPoke({
                          ...editingPoke,
                          isShiny: !editingPoke.isShiny,
                        })
                      }
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium border transition ${
                        editingPoke.isShiny
                          ? 'bg-amber-50 text-amber-800 border-amber-300 dark:bg-amber-950/60 dark:text-amber-200 dark:border-amber-700'
                          : 'bg-slate-100 text-slate-500 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700'
                      }`}
                    >
                      <Sparkles className="w-3 h-3" />
                      <span>{editingPoke.isShiny ? '闪光立绘已开启' : '普通配色（点此切闪光）'}</span>
                    </button>
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEditingPoke(null)}
                className="p-1 text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* 1. 搜索图鉴选怪 */}
            {isAddingNew && (
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-600 dark:text-slate-300 block">
                  1. 搜索选择宝可梦（支持中文或拼音首字母）：
                </label>
                <input
                  type="text"
                  value={dexLookupQuery}
                  onChange={(e) => setDexLookupQuery(e.target.value)}
                  placeholder="如 波荡水 / 铁武者 / 月亮伊布 / twz..."
                  className="w-full px-3 py-2 rounded-xl text-xs bg-slate-100 dark:bg-[#12151c] border border-slate-200/80 dark:border-slate-700 focus:border-[#5c50b6] focus:outline-none"
                />
                {dexMatches.length > 0 && (
                  <div className="grid grid-cols-2 gap-1.5 pt-0.5">
                    {dexMatches.map((d) => (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => applyDexTemplate(d)}
                        className="p-1.5 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700 flex items-center gap-2 text-left hover:border-[#5c50b6] transition"
                      >
                        <PokemonAvatar
                          spriteId={d.spriteId}
                          isShiny={Boolean(editingPoke.isShiny)}
                          nameZh={d.nameZh}
                          accentType={d.types[0]}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate">
                            {d.nameZh}
                          </div>
                          <div className="text-[10px] text-slate-400">
                            {d.types.join(' / ')}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* 名称与太晶属性 */}
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div>
                <label className="font-medium text-slate-600 dark:text-slate-400 block mb-1">
                  显示昵称 / 名称
                </label>
                <input
                  type="text"
                  value={editingPoke.nameZh}
                  onChange={(e) =>
                    setEditingPoke({ ...editingPoke, nameZh: e.target.value })
                  }
                  placeholder="选择图鉴后自动带入"
                  className="w-full px-2.5 py-2 rounded-xl bg-slate-100 dark:bg-[#12151c] focus:outline-none"
                />
              </div>
              <div>
                <label className="font-medium text-slate-600 dark:text-slate-400 block mb-1">
                  太晶属性
                </label>
                <select
                  value={editingPoke.teraType}
                  onChange={(e) =>
                    setEditingPoke({
                      ...editingPoke,
                      teraType: e.target.value as TeraType,
                    })
                  }
                  className="w-full px-2.5 py-2 rounded-xl bg-slate-100 dark:bg-[#12151c] focus:outline-none"
                >
                  {ALL_TERA_TYPES.map((t) => (
                    <option key={t} value={t}>
                      太晶{t}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* 原属性微调（仅在未匹配图鉴或特殊形态时可手改） */}
            <div className="text-xs space-y-1">
              <label className="font-medium text-slate-600 dark:text-slate-400 block">
                原属性：{editingPoke.types.join(' / ')}
              </label>
              <div className="flex flex-wrap gap-1">
                {ALL_POKEMON_TYPES.map((t) => {
                  const active = editingPoke.types.includes(t);
                  return (
                    <button
                      key={t}
                      type="button"
                      onClick={() => toggleEditBaseType(t)}
                      className={`px-2 py-0.5 rounded text-[11px] font-medium transition ${
                        active
                          ? 'bg-[#5c50b6] text-white'
                          : 'bg-slate-100 dark:bg-[#12151c] text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {t}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 等级选择（Lv.1 ~ Lv.100，严格接入伤害/承伤与速度公式） */}
            <div className="text-xs space-y-1">
              <label className="font-medium text-slate-600 dark:text-slate-400 block">
                宝可梦等级（优先自行填写，右侧阶段仅供参考）
              </label>
              <div className="flex items-center gap-2">
                <div className="flex-[3] flex items-center gap-1 bg-slate-100 dark:bg-[#12151c] px-3 py-2 rounded-xl border border-transparent focus-within:border-[#5c50b6]">
                  <span className="text-[11px] font-mono text-slate-400">Lv.</span>
                  <input
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={100}
                    value={editingPoke.level ?? 100}
                    onChange={(e) => {
                      const raw = parseInt(e.target.value, 10);
                      const clamped = Number.isNaN(raw)
                        ? 1
                        : Math.max(1, Math.min(100, raw));
                      setEditingPoke({ ...editingPoke, level: clamped });
                    }}
                    placeholder="1–100"
                    className="flex-1 min-w-0 bg-transparent font-mono font-semibold text-sm text-slate-800 dark:text-slate-100 focus:outline-none"
                  />
                </div>
                <select
                  value={
                    LEVEL_MILESTONES.some((m) => m.lv === (editingPoke.level ?? 100))
                      ? String(editingPoke.level ?? 100)
                      : 'custom'
                  }
                  onChange={(e) => {
                    if (e.target.value !== 'custom') {
                      setEditingPoke({
                        ...editingPoke,
                        level: Number(e.target.value),
                      });
                    }
                  }}
                  className="flex-[2] min-w-0 px-2 py-2 rounded-xl text-[11px] text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-[#141724] border border-slate-200/80 dark:border-slate-700/70 focus:outline-none"
                >
                  <option value="custom" disabled>
                    参考阶段
                  </option>
                  {LEVEL_MILESTONES.map((m) => (
                    <option key={m.lv} value={m.lv}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* 本命特性下拉选择（仅保留该宝可梦自身合法本命特性，自动标注梦特） */}
            <div className="text-xs space-y-1">
              <label className="font-medium text-slate-600 dark:text-slate-400 block">
                本命特性
                {matchedDexEntry
                  ? `（${matchedDexEntry.nameZh} 专属）`
                  : ''}
              </label>
              <select
                disabled={!matchedDexEntry}
                value={editingPoke.ability}
                onChange={(e) =>
                  setEditingPoke({ ...editingPoke, ability: e.target.value })
                }
                className="w-full px-2.5 py-2 rounded-xl bg-slate-100 dark:bg-[#12151c] focus:outline-none disabled:opacity-55"
              >
                {!matchedDexEntry ? (
                  <option value="">请先在上方搜索选择宝可梦</option>
                ) : (
                  <>
                    {!matchedDexEntry.abilities.includes(editingPoke.ability) &&
                      editingPoke.ability && (
                        <option value={editingPoke.ability}>
                          {editingPoke.ability}
                        </option>
                      )}
                    {matchedDexEntry.abilities.map((ab) => {
                      const isHa = matchedDexEntry.hiddenAbility === ab;
                      return (
                        <option key={ab} value={ab}>
                          {isHa ? `${ab}（梦特）` : ab}
                        </option>
                      );
                    })}
                  </>
                )}
              </select>
            </div>

            {/* 努力值分配下拉选择 + 携带道具全资料库下拉选择 */}
            <div className="space-y-1.5 text-xs">
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="font-medium text-slate-600 dark:text-slate-400 block mb-1">
                    努力值分配
                  </label>
                  <select
                    value={editingPoke.evs}
                    onChange={(e) =>
                      setEditingPoke({ ...editingPoke, evs: e.target.value })
                    }
                    className="w-full px-2.5 py-2 rounded-xl bg-slate-100 dark:bg-[#12151c] focus:outline-none"
                  >
                    {!EV_SPREAD_OPTIONS.some((o) => o.value === editingPoke.evs) &&
                      editingPoke.evs && (
                        <option value={editingPoke.evs}>{editingPoke.evs}</option>
                      )}
                    {EV_SPREAD_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="font-medium text-slate-600 dark:text-slate-400 block mb-1">
                    携带道具（共 {SV_HELD_ITEMS.length} 项）
                  </label>
                  <select
                    value={editingPoke.item}
                    onChange={(e) => {
                      setEditingPoke({ ...editingPoke, item: e.target.value });
                      setItemSearchQuery('');
                    }}
                    className="w-full px-2.5 py-2 rounded-xl bg-slate-100 dark:bg-[#12151c] focus:outline-none"
                  >
                    {!SV_HELD_ITEMS.some((x) => x.name === editingPoke.item) &&
                      editingPoke.item && (
                        <option value={editingPoke.item}>{editingPoke.item}</option>
                      )}
                    {HELD_ITEM_GROUPS.map((grp) => (
                      <optgroup key={grp} label={grp}>
                        {SV_HELD_ITEMS.filter((it) => it.group === grp).map(
                          (it) => (
                            <option key={it.name} value={it.name}>
                              {it.name}
                            </option>
                          )
                        )}
                      </optgroup>
                    ))}
                  </select>
                </div>
              </div>

              {/* 携带道具快速检索栏（支持输入“拳套”、“qjst”、“骰子”、“辉石”等秒定位） */}
              <div className="space-y-1">
                <input
                  type="text"
                  value={itemSearchQuery}
                  onChange={(e) => setItemSearchQuery(e.target.value)}
                  placeholder="快速检索道具（输入中文/简拼/俗称，如 拳击手套 / qjst / 骰子 / 辉石）..."
                  className="w-full px-2.5 py-1.5 rounded-lg text-[11px] bg-slate-50 dark:bg-[#141724] border border-slate-200/80 dark:border-slate-700/80 focus:border-sky-500 focus:outline-none"
                />
                {itemMatches.length > 0 && (
                  <div className="flex flex-wrap gap-1 pt-0.5">
                    {itemMatches.map((it) => (
                      <button
                        key={it.name}
                        type="button"
                        onClick={() => {
                          setEditingPoke({ ...editingPoke, item: it.name });
                          setItemSearchQuery('');
                        }}
                        className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-[var(--academy-soft-bg)] text-[var(--academy-text)] border border-[var(--academy-soft-border)] hover:opacity-90"
                      >
                        {it.name}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* 实时展示当前所选携带道具效果与加成 */}
              {(() => {
                const primaryName = editingPoke.item.split(/[/（(]/)[0].trim();
                const itemSpec = HELD_ITEM_MAP.get(primaryName);
                return itemSpec ? (
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 px-0.5 leading-relaxed">
                    道具加成：{itemSpec.effectSummary}
                  </p>
                ) : null;
              })()}
            </div>

            {/* 4 个配招（支持中文模糊 + 拼音首字母联想 + 俗称容错识别） */}
            <div className="text-xs space-y-1.5">
              <label className="font-medium text-slate-600 dark:text-slate-400 block">
                4 个配招（支持简拼/模糊联想，如输入 syzd、fg、冰光）
              </label>
              <div className="grid grid-cols-2 gap-2">
                {[0, 1, 2, 3].map((idx) => (
                  <div key={idx} className="relative">
                    <input
                      type="text"
                      value={editingPoke.moves[idx] ?? ''}
                      placeholder={`招式 ${idx + 1}`}
                      onFocus={() => setFocusedMoveIdx(idx)}
                      onBlur={() => {
                        setTimeout(() => {
                          setFocusedMoveIdx((cur) => (cur === idx ? null : cur));
                        }, 160);
                      }}
                      onChange={(e) => {
                        const next = [...editingPoke.moves];
                        next[idx] = e.target.value;
                        setEditingPoke({ ...editingPoke, moves: next });
                        setFocusedMoveIdx(idx);
                      }}
                      className="w-full px-2.5 py-2 rounded-xl bg-slate-100 dark:bg-[#12151c] border border-transparent focus:border-[#5c50b6] focus:bg-white dark:focus:bg-[#191d26] focus:outline-none"
                    />

                    {focusedMoveIdx === idx && moveSuggestions.length > 0 && (
                      <div className="absolute z-40 left-0 right-0 mt-1 max-h-44 overflow-y-auto rounded-xl bg-white dark:bg-[#1f2430] border border-slate-200 dark:border-slate-700 shadow-lg divide-y divide-slate-100 dark:divide-slate-800">
                        {moveSuggestions.map((mv) => (
                          <button
                            key={mv.name}
                            type="button"
                            onMouseDown={(e) => {
                              e.preventDefault();
                              const next = [...editingPoke.moves];
                              next[idx] = mv.name;
                              setEditingPoke({ ...editingPoke, moves: next });
                              setFocusedMoveIdx(null);
                            }}
                            className="w-full px-2.5 py-1.5 text-left flex items-center justify-between gap-1 hover:bg-indigo-50/70 dark:hover:bg-slate-800"
                          >
                            <span className="font-medium text-slate-800 dark:text-slate-100 truncate">
                              {mv.name}
                            </span>
                            <span className="text-[10px] text-slate-400 shrink-0">
                              {mv.type}·
                              {mv.cat === 'physical'
                                ? '物'
                                : mv.cat === 'special'
                                  ? '特'
                                  : '变'}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* 选填个人备注（默认空白，绝不预填无用废话） */}
            <div className="text-xs">
              <label className="font-medium text-slate-600 dark:text-slate-400 block mb-1">
                个人备注（选填）
              </label>
              <input
                type="text"
                value={customNoteInput}
                onChange={(e) => setCustomNoteInput(e.target.value)}
                placeholder="留空则自动根据属性与特性生成弱点提示"
                className="w-full px-2.5 py-2 rounded-xl bg-slate-100 dark:bg-[#12151c] focus:outline-none"
              />
            </div>

            {/* 底部实时自动推算结果回显 */}
            <div className="p-2.5 rounded-xl bg-[var(--academy-soft-bg)] border border-[var(--academy-soft-border)] text-[11px] space-y-1">
              <div className="flex items-center flex-wrap gap-1.5">
                <span className="text-slate-500 dark:text-slate-400">自动识别定位：</span>
                <span className="px-1.5 py-0.5 rounded bg-white dark:bg-slate-800 font-semibold text-[var(--academy-text)]">
                  {ROLE_LABEL_MAP[inferredPreview.role]}
                </span>
                {inferredPreview.capabilityTags.map((ct) => (
                  <span
                    key={ct}
                    className="px-1.5 py-0.5 rounded bg-white/80 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300"
                  >
                    {CAP_LABEL_MAP[ct]}
                  </span>
                ))}
              </div>
              <div className="text-slate-500 dark:text-slate-400 truncate">
                抗性摘要：{inferredPreview.shortWarning}
              </div>
            </div>

            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => setEditingPoke(null)}
                className="flex-1 py-2.5 rounded-xl text-xs font-medium bg-slate-100 dark:bg-slate-800"
              >
                取消
              </button>
              <button
                type="button"
                onClick={handleSaveEdit}
                className="flex-1 py-2.5 rounded-xl text-xs font-medium bg-[var(--academy-primary)] text-white inline-flex items-center justify-center gap-1"
              >
                <Check className="w-4 h-4" />
                保存
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 头像网格 10 秒快选建队弹窗 */}
      <QuickTeamBuilderModal
        open={showQuickPickModal}
        currentRoster={roster}
        pokedex={pokedex}
        onClose={() => setShowQuickPickModal(false)}
        onAppendBatch={onAppendBatch}
        onReplaceBatch={(list) => onReplaceBatch(list, 'custom')}
        onNotify={showToast}
      />

      {/* 短口令码 / JSON 备份与导入弹窗 */}
      {showBackupModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[1px] flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full max-w-md rounded-t-2xl sm:rounded-2xl bg-white dark:bg-[#191d26] p-4 space-y-3 shadow-xl border border-slate-200/80 dark:border-slate-800">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
              <h3 className="font-bold text-sm">短口令码 & 备份导入</h3>
              <button
                type="button"
                onClick={() => setShowBackupModal(false)}
                className="p-1 text-slate-400"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-1 bg-slate-100 dark:bg-[#11141d] p-0.5 rounded-xl text-xs">
              <button
                type="button"
                onClick={() => setBackupTab('code')}
                className={`py-1.5 rounded-lg font-semibold transition ${
                  backupTab === 'code'
                    ? 'bg-white dark:bg-[#222738] text-[var(--academy-text)] shadow-sm'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                短口令码（推荐）
              </button>
              <button
                type="button"
                onClick={() => {
                  setBackupText(onExportJson());
                  setBackupTab('json');
                }}
                className={`py-1.5 rounded-lg font-semibold transition ${
                  backupTab === 'json'
                    ? 'bg-white dark:bg-[#222738] text-[var(--academy-text)] shadow-sm'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                完整 JSON（兜底）
              </button>
            </div>

            {backupTab === 'code' ? (
              <div className="space-y-3 text-xs">
                <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-[#12151f] border border-slate-200/80 dark:border-slate-800 space-y-2">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-semibold text-slate-700 dark:text-slate-200">
                      当前队伍短口令码（{roster.length} 只 · {currentShareCode.length} 字符）
                    </span>
                  </div>
                  <div className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#191d28] border border-slate-200/70 dark:border-slate-700/70 font-mono text-[11px] text-slate-600 dark:text-slate-300 truncate select-all">
                    {currentShareCode}
                  </div>
                  <button
                    type="button"
                    disabled={roster.length === 0}
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(currentShareCode);
                        showToast(
                          `已复制短口令码（${currentShareCode.length} 字符，可直接发微信）`
                        );
                      } catch {
                        showToast('请长按上方口令码全选复制');
                      }
                    }}
                    className="w-full py-2 px-3 rounded-xl font-semibold bg-[var(--academy-primary)] text-white inline-flex items-center justify-center gap-1.5 disabled:opacity-45"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    一键复制短口令码
                  </button>
                </div>

                <div className="space-y-2">
                  <label className="font-semibold text-slate-700 dark:text-slate-200 block text-[11px]">
                    粘贴短口令码导入（自动预校验并支持撤回）
                  </label>
                  <textarea
                    rows={3}
                    value={shareCodeInput}
                    onChange={(e) => setShareCodeInput(e.target.value)}
                    placeholder="在此粘贴 SVT1: 开头的队伍短口令码..."
                    className="w-full p-2.5 rounded-xl text-[11px] font-mono bg-slate-100 dark:bg-[#12151c] border border-slate-200 dark:border-slate-700 focus:outline-none"
                  />

                  {shareCodePreview && (
                    <div
                      className={`p-2.5 rounded-xl border text-[11px] leading-relaxed ${
                        shareCodePreview.ok
                          ? 'bg-emerald-50/80 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800/60 text-emerald-900 dark:text-emerald-200'
                          : 'bg-rose-50/80 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800/60 text-rose-800 dark:text-rose-200'
                      }`}
                    >
                      {shareCodePreview.ok ? (
                        <div>
                          <strong>校验通过：</strong>即将导入{' '}
                          <strong>{shareCodePreview.count}</strong> 只宝可梦
                          {shareCodePreview.previewNames.length > 0
                            ? `（${shareCodePreview.previewNames.slice(0, 5).join('、')}${
                                shareCodePreview.previewNames.length > 5 ? ' 等' : ''
                              }）`
                            : ''}
                        </div>
                      ) : (
                        <div>{shareCodePreview.message}</div>
                      )}
                    </div>
                  )}

                  <button
                    type="button"
                    disabled={!shareCodePreview || !shareCodePreview.ok}
                    onClick={() => {
                      if (!shareCodePreview || !shareCodePreview.ok) return;
                      onReplaceBatch(
                        shareCodePreview.roster,
                        shareCodePreview.rosterSource
                      );
                      setShowBackupModal(false);
                      setShareCodeInput('');
                      showToast(
                        `已通过短口令码导入 ${shareCodePreview.count} 只宝可梦（支持撤回）`
                      );
                    }}
                    className="w-full py-2.5 px-3 rounded-xl font-semibold bg-emerald-600 text-white inline-flex items-center justify-center gap-1.5 disabled:opacity-40"
                  >
                    <Check className="w-3.5 h-3.5" />
                    {shareCodePreview && shareCodePreview.ok
                      ? `确认导入 ${shareCodePreview.count} 只宝可梦`
                      : '粘贴有效口令码后可导入'}
                  </button>
                </div>
              </div>
            ) : (
              <>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  完整 JSON 包含全部自定义备注细节，适合本地文件存档兜底。
                </p>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={handleCopyJson}
                    className="py-2 px-3 rounded-xl text-xs font-medium bg-[#5c50b6] text-white inline-flex items-center justify-center gap-1.5"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    复制 JSON
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadJson}
                    className="py-2 px-3 rounded-xl text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 inline-flex items-center justify-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5" />
                    下载文件
                  </button>
                </div>

                <textarea
                  rows={5}
                  value={backupText}
                  onChange={(e) => setBackupText(e.target.value)}
                  placeholder="在此粘贴备份的 JSON 文本..."
                  className="w-full p-2.5 rounded-xl text-[11px] font-mono bg-slate-100 dark:bg-[#12151c] border border-slate-200 dark:border-slate-700 focus:outline-none"
                />

                <div className="grid grid-cols-2 gap-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".json,application/json"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="py-2.5 px-3 rounded-xl text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 inline-flex items-center justify-center gap-1.5"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    从文件导入
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const res = onImportJson(backupText);
                      showToast(res.message);
                      if (res.ok) setShowBackupModal(false);
                    }}
                    className="py-2.5 px-3 rounded-xl text-xs font-medium bg-emerald-600 text-white inline-flex items-center justify-center gap-1.5"
                  >
                    <Check className="w-3.5 h-3.5" />
                    恢复 JSON
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
