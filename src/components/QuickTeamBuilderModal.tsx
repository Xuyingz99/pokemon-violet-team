import React, { useMemo, useState } from 'react';
import { Check, Plus, RefreshCw, Search, X, Zap } from 'lucide-react';
import {
  PokedexEntry,
  PokemonType,
  RosterPokemon,
  TeraType,
} from '../types/pokemon';
import { DEFAULT_ROSTER } from '../data/roster_default';
import { NEUTRAL_CANDIDATE_POOL } from '../engine/gapAdvisorEngine';
import { ALL_POKEMON_TYPES } from '../engine/typeChart';
import { autoInferRosterBuild } from '../engine/moveIntelligence';
import { scoreSmartMatch } from '../engine/search';
import { PokemonAvatar } from './PokemonAvatar';

export interface QuickPickTemplate {
  key: string;
  spriteId: number;
  displayName: string;
  cleanSpeciesName: string;
  teraType: TeraType;
  pinyinInitials: string;
  buildPokemon: (order: number, useOgerponId: boolean) => RosterPokemon;
}

function buildQuickPickCatalog(pokedex: PokedexEntry[]): QuickPickTemplate[] {
  const dexBySprite = new Map<number, PokedexEntry>();
  for (const d of pokedex) {
    if (!dexBySprite.has(d.spriteId)) dexBySprite.set(d.spriteId, d);
  }

  const list: QuickPickTemplate[] = [];
  const seenKey = new Set<string>();

  // 1. 先纳入内置 30 只黄金模板（去除个人闪光/最强前缀，保留通用物种名与四面具厄诡椪等特色机制）
  for (const def of DEFAULT_ROSTER) {
    const sid = def.spriteId ?? 0;
    const dedupKey = `${sid}-${def.teraType}`;
    if (seenKey.has(dedupKey)) continue;
    seenKey.add(dedupKey);

    const dex = dexBySprite.get(sid);
    const cleanSpeciesName =
      sid === 184
        ? '玛力露丽'
        : def.nameZh.replace(/^闪光|^最强/, '').trim();
    const hasMultiTeraInDefault =
      sid === 184 || sid === 212;
    const displayName = hasMultiTeraInDefault
      ? `${cleanSpeciesName}·${def.teraType}`
      : cleanSpeciesName;

    list.push({
      key: `def-${def.id}`,
      spriteId: sid,
      displayName,
      cleanSpeciesName,
      teraType: def.teraType,
      pinyinInitials: `${def.pinyinInitials},${dex?.pinyinInitials ?? ''}`,
      buildPokemon: (order, useOgerponId) => ({
        ...def,
        id:
          sid === 1017 && useOgerponId
            ? 'ogerpon-teal'
            : `quick-${def.id}-${Date.now()}-${order}`,
        order,
        level: 100,
        isShiny: false,
        nameZh: displayName,
        enabled: true,
        isCustom: !(sid === 1017 && useOgerponId),
      }),
    });
  }

  // 2. 合并 78 项全生态中立候选池中的其余全部强宠配置（如土王、古玉鱼、蜜集大蛇、电肚蛙、固拉多、故勒顿等）
  for (const cand of NEUTRAL_CANDIDATE_POOL) {
    const dedupKey = `${cand.spriteId}-${cand.teraType}`;
    if (seenKey.has(dedupKey)) continue;
    seenKey.add(dedupKey);

    const dex = dexBySprite.get(cand.spriteId);
    const cleanSpeciesName = cand.nameZh.replace(/（.*?）$/g, '').trim();
    const displayName = cand.nameZh.includes('（太晶')
      ? `${cleanSpeciesName}·${cand.teraType}`
      : cleanSpeciesName;

    list.push({
      key: `pool-${cand.id}`,
      spriteId: cand.spriteId,
      displayName,
      cleanSpeciesName,
      teraType: cand.teraType,
      pinyinInitials: dex?.pinyinInitials ?? '',
      buildPokemon: (order) => {
        const types: PokemonType[] = dex?.types ?? ['一般'];
        const draft: RosterPokemon = {
          id: `quick-${cand.id}-${Date.now()}-${order}`,
          order,
          level: 100,
          spriteId: cand.spriteId,
          isShiny: false,
          nameZh: displayName,
          pinyinInitials: dex?.pinyinInitials ?? '',
          nameEn: dex?.nameEn ?? cand.id,
          enabled: true,
          isCustom: true,
          role: cand.usesBodyPress
            ? 'body_press_tank'
            : cand.damageClass === 'special'
              ? 'special_attacker'
              : 'physical_attacker',
          damageClass: cand.damageClass,
          usesBodyPress: cand.usesBodyPress,
          capabilityTags: [],
          types,
          teraType: cand.teraType,
          ability: cand.ability,
          nature: cand.nature,
          evs: cand.evs,
          item: cand.item,
          moves: [...cand.moves],
          coverageTypes: [cand.teraType],
          effectiveSpeedScore: dex?.baseStats.spe ?? 80,
          raidRotation: cand.moves.join(' → '),
          npcStrategy: '根据属性克制联防上场',
          shortWarning: '',
          notes: [],
        };
        return {
          ...autoInferRosterBuild(draft, dex ?? null),
          enabled: true,
          isCustom: true,
        };
      },
    });
  }

  return list;
}

interface QuickTeamBuilderModalProps {
  open: boolean;
  currentRoster: RosterPokemon[];
  pokedex: PokedexEntry[];
  onClose: () => void;
  onAppendBatch: (additions: RosterPokemon[]) => void;
  onReplaceBatch: (nextRoster: RosterPokemon[]) => void;
  onNotify: (msg: string) => void;
}

export const QuickTeamBuilderModal: React.FC<QuickTeamBuilderModalProps> = ({
  open,
  currentRoster,
  pokedex,
  onClose,
  onAppendBatch,
  onReplaceBatch,
  onNotify,
}) => {
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | PokemonType>('all');
  const [mode, setMode] = useState<'append' | 'replace'>(() =>
    currentRoster.length > 0 ? 'append' : 'replace'
  );
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(
    () => new Set()
  );

  const catalog = useMemo(() => buildQuickPickCatalog(pokedex), [pokedex]);

  const ownedPairSet = useMemo(() => {
    const s = new Set<string>();
    for (const p of currentRoster) {
      if (p.spriteId) s.add(`${p.spriteId}-${p.teraType}`);
    }
    return s;
  }, [currentRoster]);

  const filteredCatalog = useMemo(() => {
    const q = query.trim();
    return catalog.filter((item) => {
      if (typeFilter !== 'all' && item.teraType !== typeFilter) return false;
      if (!q) return true;
      return (
        scoreSmartMatch(
          [
            {
              text: item.displayName,
              weight: 110,
              pinyin: item.pinyinInitials,
            },
            { text: item.teraType, weight: 80 },
          ],
          q
        ) > 0
      );
    });
  }, [catalog, query, typeFilter]);

  if (!open) return null;

  const toggleSelect = (key: string) => {
    setSelectedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const handleConfirm = () => {
    const chosenTemplates = catalog.filter((t) => selectedKeys.has(t.key));
    if (chosenTemplates.length === 0) {
      onNotify('请先点击头像勾选至少 1 只宝可梦');
      return;
    }

    if (mode === 'append') {
      const hasOgerponAlready = currentRoster.some(
        (p) => p.id === 'ogerpon-teal'
      );
      let ogerponAssigned = hasOgerponAlready;
      const toAdd: RosterPokemon[] = [];
      for (const tpl of chosenTemplates) {
        if (ownedPairSet.has(`${tpl.spriteId}-${tpl.teraType}`)) continue;
        const canUseOgerId = tpl.spriteId === 1017 && !ogerponAssigned;
        if (canUseOgerId) ogerponAssigned = true;
        toAdd.push(
          tpl.buildPokemon(currentRoster.length + toAdd.length + 1, canUseOgerId)
        );
      }
      if (toAdd.length === 0) {
        onNotify('所选同配置宝可梦均已在当前队伍中');
        return;
      }
      onAppendBatch(toAdd);
      setSelectedKeys(new Set());
      onClose();
      onNotify(`已追加 ${toAdd.length} 只标准配置主力（支持撤回）`);
    } else {
      let ogerponAssigned = false;
      const nextList = chosenTemplates.map((tpl, idx) => {
        const canUseOgerId = tpl.spriteId === 1017 && !ogerponAssigned;
        if (canUseOgerId) ogerponAssigned = true;
        return tpl.buildPokemon(idx + 1, canUseOgerId);
      });
      onReplaceBatch(nextList);
      setSelectedKeys(new Set());
      onClose();
      onNotify(`已用所选 ${nextList.length} 只宝可梦组建新队伍（支持撤回）`);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[1px] flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="w-full max-w-md max-h-[88vh] flex flex-col rounded-t-2xl sm:rounded-2xl bg-white dark:bg-[#191d26] shadow-xl border border-slate-200/80 dark:border-slate-800 overflow-hidden">
        {/* 头部标题 */}
        <div className="px-4 pt-3.5 pb-2.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-1.5 min-w-0">
            <Zap className="w-4 h-4 text-[var(--academy-primary)] shrink-0" />
            <h3 className="font-bold text-sm text-slate-900 dark:text-white truncate">
              勾选头像 10 秒快选建队
            </h3>
            <span className="text-[11px] text-slate-400 shrink-0">
              自动配齐太晶与4招式
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-600"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 轻量搜索 + 太晶属性横滑筛选 */}
        <div className="px-3.5 py-2.5 space-y-2 border-b border-slate-100 dark:border-slate-800/80 shrink-0">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="搜名称、简拼或太晶属性（如 铁臂膀 / tbb / 妖精）..."
              className="w-full pl-8 pr-7 py-1.5 rounded-xl text-xs bg-slate-100 dark:bg-[#111420] focus:outline-none focus:ring-1 focus:ring-[var(--academy-primary)]/50"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
            <button
              type="button"
              onClick={() => setTypeFilter('all')}
              className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium whitespace-nowrap shrink-0 transition ${
                typeFilter === 'all'
                  ? 'bg-[var(--academy-primary)] text-white'
                  : 'bg-slate-100 dark:bg-[#121520] text-slate-600 dark:text-slate-400'
              }`}
            >
              全部({catalog.length})
            </button>
            {ALL_POKEMON_TYPES.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTypeFilter(t)}
                className={`px-2 py-0.5 rounded-full text-[11px] font-medium whitespace-nowrap shrink-0 transition ${
                  typeFilter === t
                    ? 'bg-[var(--academy-primary)] text-white'
                    : 'bg-slate-100 dark:bg-[#121520] text-slate-600 dark:text-slate-400'
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        </div>

        {/* 紧凑 4/5 列头像网格 */}
        <div className="flex-1 overflow-y-auto p-3">
          {filteredCatalog.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-400">
              未找到匹配模板，可清空筛选条件或回队伍页点「新增」自由录入
            </div>
          ) : (
            <div className="grid grid-cols-4 sm:grid-cols-5 gap-2">
              {filteredCatalog.map((item) => {
                const selected = selectedKeys.has(item.key);
                const alreadyOwned = ownedPairSet.has(
                  `${item.spriteId}-${item.teraType}`
                );
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => toggleSelect(item.key)}
                    className={`relative p-1.5 rounded-xl border text-center flex flex-col items-center gap-1 transition active:scale-95 ${
                      selected
                        ? 'bg-[var(--academy-soft-bg)] border-[var(--academy-primary)] ring-1 ring-[var(--academy-primary)]'
                        : 'bg-slate-50/80 dark:bg-[#141722] border-slate-200/75 dark:border-slate-800 hover:border-slate-300'
                    }`}
                  >
                    {selected && (
                      <span className="absolute top-1 right-1 w-4 h-4 rounded-full bg-[var(--academy-primary)] text-white flex items-center justify-center shadow-sm z-10">
                        <Check className="w-2.5 h-2.5 stroke-[3]" />
                      </span>
                    )}
                    {!selected && alreadyOwned && (
                      <span className="absolute top-1 right-1 px-1 rounded text-[9px] font-semibold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 z-10">
                        在队
                      </span>
                    )}

                    <PokemonAvatar
                      spriteId={item.spriteId}
                      nameZh={item.cleanSpeciesName}
                      accentType={item.teraType}
                      size="sm"
                    />
                    <span className="w-full text-[11px] font-semibold text-slate-800 dark:text-slate-100 truncate leading-tight">
                      {item.displayName}
                    </span>
                    <span className="px-1.5 py-[0.5px] rounded text-[9px] font-medium bg-white/90 dark:bg-slate-800 text-slate-500 dark:text-slate-300 border border-slate-200/70 dark:border-slate-700 leading-tight">
                      {item.spriteId === 1017 ? '四面具' : `太晶${item.teraType}`}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* 底部双模式切换（追加 vs 替换新建） + 确认栏 */}
        <div className="p-3 border-t border-slate-100 dark:border-slate-800 bg-slate-50/90 dark:bg-[#141720] space-y-2 shrink-0">
          <div className="grid grid-cols-2 gap-1.5 bg-slate-200/70 dark:bg-[#0f121a] p-0.5 rounded-xl text-[11px]">
            <button
              type="button"
              onClick={() => setMode('append')}
              className={`py-1.5 px-2 rounded-lg font-semibold inline-flex items-center justify-center gap-1 transition ${
                mode === 'append'
                  ? 'bg-white dark:bg-[#222738] text-[var(--academy-text)] shadow-sm'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Plus className="w-3 h-3" />
              <span>追加到当前队伍</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('replace')}
              className={`py-1.5 px-2 rounded-lg font-semibold inline-flex items-center justify-center gap-1 transition ${
                mode === 'replace'
                  ? 'bg-white dark:bg-[#222738] text-rose-600 dark:text-rose-300 shadow-sm'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <RefreshCw className="w-3 h-3" />
              <span>替换新建队伍</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            {selectedKeys.size > 0 && (
              <button
                type="button"
                onClick={() => setSelectedKeys(new Set())}
                className="px-3 py-2 rounded-xl text-xs font-medium bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700"
              >
                清空已选
              </button>
            )}
            <button
              type="button"
              onClick={handleConfirm}
              disabled={selectedKeys.size === 0}
              className="flex-1 py-2 rounded-xl text-xs font-semibold bg-[var(--academy-primary)] text-white disabled:opacity-45 transition active:scale-[0.99]"
            >
              {mode === 'append'
                ? `追加已选 (${selectedKeys.size} 只)`
                : `替换并新建队伍 (${selectedKeys.size} 只)`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
