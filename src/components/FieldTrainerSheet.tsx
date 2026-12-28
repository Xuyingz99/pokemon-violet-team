import React, { useMemo } from 'react';
import {
  CheckCircle2,
  Circle,
  MapPin,
  Shield,
  Swords,
  X,
} from 'lucide-react';
import {
  NpcPokemon,
  NpcTrainer,
  PokemonType,
  RosterPokemon,
} from '../types/pokemon';
import { recommendNpcSquad } from '../engine/npcEngine';
import { PokemonAvatar } from './PokemonAvatar';
import { TypeBadge } from './TypeBadge';

export type TrainerRegion = 'paldea' | 'kitakami' | 'terarium';
export type TrainerTier = 'ogre_clan' | 'strong' | 'normal';

export interface FieldTrainerPokemon {
  nameZh: string;
  spriteId: number;
  level: number;
  types: PokemonType[];
  ability: string;
  teraType?: PokemonType;
  isTeraAce?: boolean;
  holdItem?: string;
}

export interface FieldTrainerRecord {
  id: string;
  region: TrainerRegion;
  area: string;
  trainerClass: string;
  name: string;
  nameEn?: string;
  pinyinInitials?: string;
  tier: TrainerTier;
  battleFormat: 'singles' | 'doubles';
  x: number;
  y: number;
  locationHint: string;
  team: FieldTrainerPokemon[];
}

export const DEFEATED_TRAINERS_STORAGE_KEY = 'pokemon_sv_defeated_trainers_v1';

export function buildFieldTrainerCounterAdapter(
  trainer: FieldTrainerRecord
): NpcTrainer {
  const levels = trainer.team.map((p) => p.level);
  const minLv = levels.length ? Math.min(...levels) : 1;
  const maxLv = levels.length ? Math.max(...levels) : 1;
  const team: NpcPokemon[] = trainer.team.map((p) => ({
    nameZh: p.nameZh,
    spriteId: p.spriteId,
    level: p.level,
    types: p.types,
    teraType: p.teraType,
    isTeraAce: p.isTeraAce,
    ability: p.ability,
    item: p.holdItem,
  }));
  return {
    id: trainer.id,
    nameZh: `${trainer.trainerClass} ${trainer.name}`,
    pinyinInitials: '',
    title: trainer.area,
    category: trainer.region === 'terarium' ? 'bb_core' : trainer.region === 'kitakami' ? 'kitakami' : 'paldea_postgame',
    battleFormat: trainer.battleFormat,
    levelRange: minLv === maxLv ? `Lv.${minLv}` : `Lv.${minLv}-${maxLv}`,
    summary: trainer.locationHint,
    team,
  };
}

interface FieldTrainerSheetProps {
  trainer: FieldTrainerRecord;
  roster: RosterPokemon[];
  isDefeated: boolean;
  onToggleDefeated: (id: string) => void;
  onClose: () => void;
}

export const FieldTrainerSheet: React.FC<FieldTrainerSheetProps> = ({
  trainer,
  roster,
  isDefeated,
  onToggleDefeated,
  onClose,
}) => {
  const recommendations = useMemo(() => {
    const enabled = roster.filter((r) => r.enabled);
    if (!enabled.length) return [];
    const npcAdapter = buildFieldTrainerCounterAdapter(trainer);
    const rec = recommendNpcSquad(enabled, npcAdapter);
    const combined = [...rec.leads, ...rec.backline];
    const seen = new Set<string>();
    const top: typeof combined = [];
    for (const item of combined) {
      if (seen.has(item.pokemon.id)) continue;
      seen.add(item.pokemon.id);
      top.push(item);
      if (top.length >= 2) break;
    }
    return top;
  }, [trainer, roster]);

  const tierBadge =
    trainer.tier === 'ogre_clan'
      ? { label: '鬼面组', cls: 'bg-rose-600 text-white' }
      : trainer.tier === 'strong'
        ? { label: '强力', cls: 'bg-slate-900 text-amber-300 border border-amber-400/50' }
        : null;

  return (
    <div className="rounded-xl p-3 bg-white dark:bg-[#171b2d] border border-slate-200 dark:border-slate-700/80 shadow-sm space-y-2.5">
      {/* ① 人物与找路 */}
      <div className="space-y-1.5">
        <div className="flex items-start justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
            <span className="font-bold text-sm text-slate-900 dark:text-white">
              {trainer.trainerClass} {trainer.name}
            </span>
            {tierBadge && (
              <span className={`px-1.5 py-[1px] rounded text-[10px] font-bold ${tierBadge.cls}`}>
                {tierBadge.label}
              </span>
            )}
            <span className="px-1.5 py-[1px] rounded text-[10px] font-semibold bg-sky-500/12 text-sky-700 dark:text-sky-300">
              {trainer.battleFormat === 'doubles' ? '双打' : '单打'}
            </span>
            <span className="px-1.5 py-[1px] rounded text-[10px] bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
              {trainer.area}
            </span>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => onToggleDefeated(trainer.id)}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10.5px] font-semibold transition ${
                isDefeated
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-emerald-500/15'
              }`}
            >
              {isDefeated ? (
                <CheckCircle2 className="w-3 h-3" />
              ) : (
                <Circle className="w-3 h-3" />
              )}
              {isDefeated ? '已击败' : '打卡'}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              aria-label="关闭训练家卡片"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
        <p className="text-[11px] text-slate-600 dark:text-slate-300 flex items-start gap-1 leading-relaxed">
          <MapPin className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[var(--academy-primary)]" />
          <span>{trainer.locationHint}</span>
        </p>
      </div>

      {/* ② 对手出战阵容 */}
      <div className="space-y-1.5 pt-1.5 border-t border-slate-100 dark:border-slate-800">
        <div className="text-[10.5px] font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1">
          <Shield className="w-3 h-3" />
          对手出战阵容（{trainer.team.length} 只）
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          {trainer.team.map((p, idx) => (
            <div
              key={`${trainer.id}-p-${idx}`}
              className="p-1.5 rounded-lg bg-slate-50 dark:bg-[#111422] border border-slate-200/70 dark:border-slate-800 flex items-center gap-1.5 min-w-0"
            >
              <PokemonAvatar
                spriteId={p.spriteId}
                nameZh={p.nameZh}
                accentType={p.types[0]}
                size="sm"
              />
              <div className="min-w-0 flex-1 space-y-0.5">
                <div className="flex items-center gap-1">
                  <span className="text-[11px] font-bold text-slate-800 dark:text-slate-100 truncate">
                    {p.nameZh}
                  </span>
                  <span className="text-[9.5px] font-mono text-slate-500 shrink-0">
                    Lv.{p.level}
                  </span>
                </div>
                <div className="flex items-center gap-1 flex-wrap">
                  {p.types.map((t) => (
                    <TypeBadge key={t} type={t} size="xs" />
                  ))}
                  {p.isTeraAce && p.teraType && (
                    <span className="text-[9px] font-bold px-1 rounded bg-fuchsia-500/15 text-fuchsia-700 dark:text-fuchsia-300">
                      太晶{p.teraType}
                    </span>
                  )}
                </div>
                <div className="text-[9.5px] text-slate-500 dark:text-slate-400 truncate">
                  {p.ability}
                  {p.holdItem ? ` · ${p.holdItem}` : ''}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* ③ 我方队伍实时克制推荐 */}
      <div className="space-y-1.5 pt-1.5 border-t border-slate-100 dark:border-slate-800">
        <div className="text-[10.5px] font-semibold text-[var(--academy-text)] flex items-center gap-1">
          <Swords className="w-3 h-3" />
          我方当前队伍推荐打手（Top {recommendations.length || 0}）
        </div>
        {recommendations.length === 0 ? (
          <p className="text-[11px] text-slate-400">
            请先在「我的队伍」启用至少 1 只主力宝可梦以自动推导克制打手。
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
            {recommendations.map((rec) => (
              <div
                key={rec.pokemon.id}
                className="p-1.5 rounded-lg bg-[var(--academy-soft-bg)] border border-[var(--academy-soft-border)] flex items-start gap-2"
              >
                <PokemonAvatar
                  spriteId={rec.pokemon.spriteId}
                  rosterId={rec.pokemon.id}
                  isShiny={rec.pokemon.isShiny}
                  nameZh={rec.pokemon.nameZh}
                  accentType={rec.pokemon.types[0]}
                  size="sm"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[11px] font-bold text-slate-900 dark:text-white truncate">
                      {rec.pokemon.nameZh}
                    </span>
                    <span className="text-[9px] font-semibold px-1 py-[0.5px] rounded bg-white/80 dark:bg-slate-800 text-[var(--academy-text)] shrink-0">
                      {rec.roleLabel}
                    </span>
                  </div>
                  <p className="text-[10px] text-slate-600 dark:text-slate-300 leading-snug mt-0.5 line-clamp-2">
                    {rec.targetNames.length > 0
                      ? `压制：${rec.targetNames.slice(0, 3).join(' / ')} · `
                      : ''}
                    {rec.actionPlan}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
