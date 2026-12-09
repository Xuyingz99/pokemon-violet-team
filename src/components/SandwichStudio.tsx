import React, { useEffect, useMemo, useState } from 'react';
import {
  BookMarked,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Info,
  Sparkles,
  UtensilsCrossed,
} from 'lucide-react';
import { PokemonType } from '../types/pokemon';
import { ALL_POKEMON_TYPES } from '../engine/typeChart';
import { scoreSmartMatch } from '../engine/search';
import {
  GENERATOR_POWER_OPTIONS,
  GeneratorPowerId,
  IngredientCount,
  POWER_LABEL_ZH,
  SHINY_18_RECIPES,
  VerifiedSandwichFormula,
  queryMealPowerRecipes,
} from '../engine/sandwichEngine';
import { TypeBadge, TypeIcon } from './TypeBadge';

interface SandwichStudioProps {
  searchQuery?: string;
  initialShinyTrack?: 'isolated' | 'outbreak';
  initialPower?: GeneratorPowerId;
  initialLevel?: 1 | 2 | 3;
  initialType?: PokemonType;
  onStateChange?: (state: {
    shinyTrack: 'isolated' | 'outbreak';
    power: GeneratorPowerId;
    lv: 1 | 2 | 3;
    stype: PokemonType;
  }) => void;
}

/** 本地静态食材 / 调味料图标芯片（零外部链接，微信端 100% 不裂图） */
const IngredientChip: React.FC<{
  entry: IngredientCount;
  compact?: boolean;
}> = ({ entry, compact = false }) => {
  const { item, count } = entry;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-lg border ${
        item.isHerba
          ? 'bg-purple-500/10 dark:bg-purple-500/20 border-purple-300/70 dark:border-purple-700/60 text-purple-900 dark:text-purple-200'
          : 'bg-white/90 dark:bg-[#191d30] border-slate-200/80 dark:border-slate-700/70 text-slate-700 dark:text-slate-200'
      } ${compact ? 'px-1.5 py-0.5 text-[10px]' : 'px-2 py-1 text-[11px]'}`}
    >
      <img
        src={item.icon}
        alt={item.nameZh}
        loading="lazy"
        className={`${compact ? 'w-4 h-4' : 'w-5 h-5'} object-contain shrink-0 select-none`}
      />
      <span className="font-medium whitespace-nowrap">
        {item.nameZh}
        {count > 1 ? ` ×${count}` : ''}
      </span>
    </span>
  );
};

const FormulaChipsRow: React.FC<{
  formula: VerifiedSandwichFormula;
  compact?: boolean;
}> = ({ formula, compact = false }) => (
  <div className="flex flex-wrap items-center gap-1">
    {formula.fillings.map((f) => (
      <IngredientChip key={f.item.id} entry={f} compact={compact} />
    ))}
    <span className="text-[10px] font-bold text-slate-400 px-0.5">+</span>
    {formula.condiments.map((c) => (
      <IngredientChip key={c.item.id} entry={c} compact={compact} />
    ))}
  </div>
);

export const SandwichStudio: React.FC<SandwichStudioProps> = ({
  searchQuery = '',
  initialShinyTrack,
  initialPower,
  initialLevel,
  initialType,
  onStateChange,
}) => {
  const [shinyTrack, setShinyTrack] = useState<'isolated' | 'outbreak'>(
    initialShinyTrack ?? 'isolated'
  );
  const [showNoSaltyFallback, setShowNoSaltyFallback] = useState(false);
  const [showCompactReminder, setShowCompactReminder] = useState(false);

  // 交互式全食力三明治生成器状态
  const [selectedPower, setSelectedPower] = useState<GeneratorPowerId>(
    initialPower ?? 'Encounter'
  );
  const [selectedLevel, setSelectedLevel] = useState<1 | 2 | 3>(
    initialLevel ?? 2
  );
  const [selectedType, setSelectedType] = useState<PokemonType>(
    initialType ?? '超能'
  );

  useEffect(() => {
    onStateChange?.({
      shinyTrack,
      power: selectedPower,
      lv: selectedLevel,
      stype: selectedType,
    });
  }, [shinyTrack, selectedPower, selectedLevel, selectedType, onStateChange]);

  const q = searchQuery.trim();

  const filteredShinyRecipes = useMemo(() => {
    if (!q) return SHINY_18_RECIPES;
    const scored = SHINY_18_RECIPES.map((r) => {
      const fNames = [
        ...r.isolatedMinimal.fillings,
        ...r.isolatedMinimal.condiments,
        ...r.isolatedNoSalty.fillings,
        ...r.isolatedNoSalty.condiments,
        ...r.outbreakHumungo.condiments,
      ]
        .map((x) => `${x.item.nameZh} ${x.item.nameEn}`)
        .join(' ');
      const score = scoreSmartMatch(
        [
          { text: r.type, weight: 100 },
          { text: r.mainFilling.nameZh, weight: 90 },
          { text: `${r.mainFilling.nameEn} ${fNames}`, weight: 65 },
        ],
        q
      );
      return { r, score };
    }).filter((x) => x.score > 0);
    scored.sort((a, b) => b.score - a.score);
    return scored.map((x) => x.r);
  }, [q]);

  const activePowerMeta = useMemo(
    () => GENERATOR_POWER_OPTIONS.find((p) => p.id === selectedPower)!,
    [selectedPower]
  );

  const generatorResult = useMemo(
    () => queryMealPowerRecipes(selectedPower, selectedLevel, selectedType),
    [selectedPower, selectedLevel, selectedType]
  );

  const handleSelectPower = (pw: GeneratorPowerId) => {
    setSelectedPower(pw);
    if (pw === 'Sparkling') {
      setSelectedLevel(3);
    }
  };

  return (
    <div className="space-y-3">
      {/* ==================== 置顶：18 属性刷闪三明治菜谱 ==================== */}
      <section className="rotom-card p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <h3 className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
            <span className="rotom-bar" />
            <span>18 属性刷闪配方（真实引擎 100% 校验）</span>
          </h3>

          <div className="flex items-center bg-[var(--academy-soft-bg)]/70 dark:bg-[#121524] p-0.5 rounded-lg text-[11px] border border-[var(--academy-soft-border)]/70 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setShinyTrack('isolated')}
              className={`px-2 py-1 rounded-md font-semibold transition ${
                shinyTrack === 'isolated'
                  ? 'bg-white dark:bg-[#232741] text-[var(--academy-primary)] dark:text-sky-300 shadow-sm'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              孤立刷闪(闪3+称3+遇3)
            </button>
            <button
              type="button"
              onClick={() => setShinyTrack('outbreak')}
              className={`px-2 py-1 rounded-md font-semibold transition ${
                shinyTrack === 'outbreak'
                  ? 'bg-white dark:bg-[#232741] text-[var(--academy-primary)] dark:text-sky-300 shadow-sm'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              大量出现(闪3+称3+大3)
            </button>
          </div>
        </div>

        {shinyTrack === 'isolated' ? (
          <div className="space-y-2">
            <div className="p-2.5 rounded-xl bg-emerald-50/75 dark:bg-emerald-950/25 border border-emerald-200/80 dark:border-emerald-800/50 text-[11px] text-emerald-900 dark:text-emerald-200 leading-relaxed">
              <strong>最省料极简 1+2：</strong>仅放 1 份主食材 ＋ 2 颗秘传即可稳出（系统已为火/电/草/毒/岩/恶/钢 7 个苦味系自动避开双咸改为<strong>咸＋辣</strong>）。
            </div>

            {filteredShinyRecipes.length === 0 ? (
              <div className="p-4 text-center text-[11px] text-slate-400">
                未匹配到刷闪配方（可搜索属性、食材如「酪梨/牛油果」「甜秘传」，或使用下方全食力生成器）。
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-1.5">
                {filteredShinyRecipes.map((rec) => (
                  <div
                    key={rec.type}
                    className="p-2 rounded-xl bg-slate-50/90 dark:bg-[#141728] border border-slate-200/70 dark:border-slate-800 flex items-center justify-between gap-2 flex-wrap"
                  >
                    <TypeBadge type={rec.type} size="xs" />
                    <FormulaChipsRow formula={rec.isolatedMinimal} compact />
                  </div>
                ))}
              </div>
            )}

            {/* 轻量折叠：任意两秘传通用公式（只需避开 甜+酸 / 双甜 / 双酸） */}
            <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 overflow-hidden">
              <button
                type="button"
                onClick={() => setShowNoSaltyFallback((v) => !v)}
                className="w-full px-3 py-2 flex items-center justify-between text-[11px] font-semibold text-slate-600 dark:text-slate-300 bg-slate-50/80 dark:bg-[#141728]"
              >
                <span>任意两秘传通用垫底公式（仅需避开 甜+酸 / 双甜 / 双酸）</span>
                {showNoSaltyFallback ? (
                  <ChevronUp className="w-4 h-4 text-slate-400" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-slate-400" />
                )}
              </button>
              {showNoSaltyFallback && (
                <div className="p-2.5 space-y-2 bg-white/80 dark:bg-[#121524]">
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                    加入「小黄瓜 + 酸黄瓜 + 主食材×3」后，任意<strong>含咸/辣/苦的 2 颗秘传（含 咸+甜、辣+甜、苦+酸 等 12/15 组合）</strong>均对全 18 属性 100% 稳出；<strong>唯一只需避开「甜+酸 / 双甜 / 双酸」</strong>（会歪成捕获力）。下方以「辣+苦」示例：
                  </p>
                  <div className="grid grid-cols-1 gap-1.5">
                    {filteredShinyRecipes.map((rec) => (
                      <div
                        key={`${rec.type}-nosalty`}
                        className="p-2 rounded-lg bg-slate-50/90 dark:bg-[#161a2c] border border-slate-200/70 dark:border-slate-800 flex items-center justify-between gap-2 flex-wrap"
                      >
                        <TypeBadge type={rec.type} size="xs" />
                        <FormulaChipsRow formula={rec.isolatedNoSalty} compact />
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="space-y-2">
            <div className="p-2.5 rounded-xl bg-amber-50/75 dark:bg-amber-950/25 border border-amber-200/80 dark:border-amber-800/50 text-[11px] text-amber-900 dark:text-amber-200 leading-relaxed">
              <strong>大大力 3 通解方案：</strong>主食材 ×1 ＋ <strong>辣秘传 ＋ 苦秘传 ＋ 芥末酱</strong>，全 18 属性 100% 稳出闪 3 + 称 3 + 大大 3（一般/冰/超能/幽灵/龙 5 系仅放「主食材+双辣」会歪成团体战力）。
            </div>

            {filteredShinyRecipes.length === 0 ? (
              <div className="p-4 text-center text-[11px] text-slate-400">
                未匹配到刷闪配方。
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-1.5">
                {filteredShinyRecipes.map((rec) => (
                  <div
                    key={`${rec.type}-outbreak`}
                    className="p-2 rounded-xl bg-slate-50/90 dark:bg-[#141728] border border-slate-200/70 dark:border-slate-800 flex items-center justify-between gap-2 flex-wrap"
                  >
                    <TypeBadge type={rec.type} size="xs" />
                    <FormulaChipsRow formula={rec.outbreakHumungo} compact />
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      {/* ==================== 下方核心：交互式全食力三明治生成器 ==================== */}
      <section className="rotom-card p-3.5 space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <h3 className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
            <span className="rotom-bar" />
            <span>交互式全食力三明治生成器</span>
          </h3>
          <span className="text-[10px] px-1.5 py-0.5 rounded bg-[var(--academy-soft-bg)] text-[var(--academy-text)] border border-[var(--academy-soft-border)] font-medium">
            35食材 · 23调料 · 151官方菜谱
          </span>
        </div>

        {/* 1. 食力类型选择（9 项） */}
        <div className="space-y-1.5">
          <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
            1. 选择目标食力
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {GENERATOR_POWER_OPTIONS.map((opt) => {
              const active = selectedPower === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleSelectPower(opt.id)}
                  className={`py-1.5 px-2 rounded-xl text-xs font-semibold border transition ${
                    active
                      ? 'bg-[var(--academy-primary)] text-white border-transparent shadow-sm'
                      : 'bg-slate-50 dark:bg-[#141728] text-slate-700 dark:text-slate-200 border-slate-200/80 dark:border-slate-800'
                  }`}
                >
                  {opt.labelZh}
                </button>
              );
            })}
          </div>
        </div>

        {/* 2. 等级选择（Lv.1 / Lv.2 / Lv.3） */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
              2. 选择食力等级
            </span>
            {activePowerMeta.onlyLv3 && (
              <span className="text-[10px] text-amber-700 dark:text-amber-300">
                闪耀力仅存在 Lv.3
              </span>
            )}
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {([1, 2, 3] as const).map((lv) => {
              const disabled = Boolean(activePowerMeta.onlyLv3 && lv !== 3);
              const active = generatorResult.level === lv;
              return (
                <button
                  key={lv}
                  type="button"
                  disabled={disabled}
                  onClick={() => setSelectedLevel(lv)}
                  className={`py-1.5 rounded-xl text-xs font-bold border transition ${
                    disabled
                      ? 'bg-slate-100/60 dark:bg-slate-900/40 text-slate-300 dark:text-slate-600 border-slate-200/40 dark:border-slate-800/50 cursor-not-allowed'
                      : active
                        ? 'bg-[var(--academy-primary)] text-white border-transparent shadow-sm'
                        : 'bg-slate-50 dark:bg-[#141728] text-slate-700 dark:text-slate-200 border-slate-200/80 dark:border-slate-800'
                  }`}
                >
                  Lv.{lv}
                </button>
              );
            })}
          </div>
        </div>

        {/* 3. 目标属性选择（选择蛋蛋力时自动隐藏） */}
        {!activePowerMeta.noType ? (
          <div className="space-y-1.5">
            <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
              3. 选择目标宝可梦属性
            </div>
            <div className="grid grid-cols-6 gap-1">
              {ALL_POKEMON_TYPES.map((tp) => {
                const active = selectedType === tp;
                return (
                  <button
                    key={tp}
                    type="button"
                    onClick={() => setSelectedType(tp)}
                    className={`py-1.5 px-1 rounded-lg text-[10px] font-semibold border flex flex-col items-center justify-center gap-0.5 transition ${
                      active
                        ? 'bg-[var(--academy-soft-bg)] text-[var(--academy-text)] border-[var(--academy-primary)] ring-1 ring-[var(--academy-primary)]'
                        : 'bg-slate-50/90 dark:bg-[#141728] text-slate-600 dark:text-slate-300 border-slate-200/70 dark:border-slate-800'
                    }`}
                  >
                    <TypeIcon type={tp} size="sm" />
                    <span className="leading-none">{tp}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="px-3 py-2 rounded-xl bg-slate-50/90 dark:bg-[#141728] border border-slate-200/70 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400">
            当前已选「蛋蛋力」：加速野餐生蛋与孵蛋不区分宝可梦属性，已自动隐藏属性选择。
          </div>
        )}

        {/* 规则边界提示 */}
        {generatorResult.boundaryNotes.length > 0 && (
          <div className="p-2.5 rounded-xl bg-sky-50/80 dark:bg-sky-950/30 border border-sky-200/80 dark:border-sky-800/50 text-[11px] text-sky-900 dark:text-sky-200 space-y-0.5">
            {generatorResult.boundaryNotes.map((n, i) => (
              <div key={i} className="flex items-start gap-1.5">
                <Info className="w-3.5 h-3.5 shrink-0 mt-0.5 text-sky-600 dark:text-sky-400" />
                <span>{n}</span>
              </div>
            ))}
          </div>
        )}

        {/* 双栏输出区：自由模式 + 官方固定菜谱 */}
        <div className="grid grid-cols-1 gap-2.5">
          {/* 自由模式结果 */}
          <div className="p-3 rounded-xl bg-[var(--academy-soft-bg)]/55 dark:bg-[#141728] border border-[var(--academy-soft-border)] dark:border-slate-800 space-y-2">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
                <UtensilsCrossed className="w-3.5 h-3.5 text-[var(--academy-primary)]" />
                <span>自由模式（推荐最优组合）</span>
              </div>
              {generatorResult.freeMode && (
                <span
                  className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                    generatorResult.freeMode.herbaCount === 0
                      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                      : 'bg-purple-500/15 text-purple-700 dark:text-purple-300'
                  }`}
                >
                  {generatorResult.freeMode.herbaCount === 0
                    ? '0 秘传 · 常规材料'
                    : `消耗 ${generatorResult.freeMode.herbaCount} 颗秘传`}
                </span>
              )}
            </div>

            {generatorResult.freeMode ? (
              <>
                <div className="space-y-1.5">
                  <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                    食材 ＋ 调味料清单（制作后建议丢弃顶层面包）：
                  </div>
                  <FormulaChipsRow formula={generatorResult.freeMode} />
                </div>

                {generatorResult.freeMode.note && (
                  <div className="text-[10px] text-slate-500 dark:text-slate-400">
                    • {generatorResult.freeMode.note}
                  </div>
                )}

                {/* 引擎实算 3 词条预览 */}
                <div className="pt-1.5 border-t border-slate-200/70 dark:border-slate-800 space-y-1">
                  <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3 text-emerald-500" />
                    <span>引擎实算产出词条（{generatorResult.freeMode.calculated.stars}★ 料理）：</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {generatorResult.freeMode.calculated.effects.map(
                      (ef, idx) => {
                        const isTarget =
                          ef.power === generatorResult.power &&
                          ef.level === generatorResult.level &&
                          (generatorResult.power === 'Egg' ||
                            ef.type === generatorResult.targetType);
                        return (
                          <span
                            key={idx}
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-semibold border ${
                              isTarget
                                ? 'bg-[var(--academy-primary)] text-white border-transparent shadow-sm'
                                : 'bg-white/90 dark:bg-[#191d30] text-slate-600 dark:text-slate-300 border-slate-200/80 dark:border-slate-700'
                            }`}
                          >
                            {ef.type && <TypeIcon type={ef.type} size="xs" />}
                            <span>
                              {POWER_LABEL_ZH[ef.power]}
                              {ef.type ? `：${ef.type}` : ''} Lv.{ef.level}
                            </span>
                          </span>
                        );
                      }
                    )}
                  </div>
                </div>
              </>
            ) : (
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                当前单人规则下无可达成方案，请尝试调整等级。
              </p>
            )}
          </div>

          {/* 官方固定菜谱匹配结果 */}
          <div className="p-3 rounded-xl bg-slate-50/90 dark:bg-[#141728] border border-slate-200/70 dark:border-slate-800 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
                <BookMarked className="w-3.5 h-3.5 text-[var(--academy-primary)]" />
                <span>官方固定菜谱（#1–#151）</span>
              </div>
              {generatorResult.officialMatches.length > 0 && (
                <span className="text-[10px] text-slate-500 dark:text-slate-400">
                  匹配 {generatorResult.officialMatches.length} 道
                </span>
              )}
            </div>

            {generatorResult.officialMatches.length > 0 ? (
              <div className="space-y-2">
                {generatorResult.officialMatches.map((m) => (
                  <div
                    key={m.recipe.number}
                    className="p-2.5 rounded-lg bg-white/90 dark:bg-[#191d30] border border-slate-200/70 dark:border-slate-700/70 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="text-xs font-bold text-slate-900 dark:text-white">
                        #{String(m.recipe.number).padStart(3, '0')} · {m.recipe.nameZh}
                      </span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
                        {m.recipe.locationZh}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-1">
                      {m.fillings.map((f) => (
                        <IngredientChip
                          key={`off-f-${m.recipe.number}-${f.item.id}`}
                          entry={f}
                          compact
                        />
                      ))}
                      <span className="text-[10px] font-bold text-slate-400 px-0.5">
                        +
                      </span>
                      {m.condiments.map((c) => (
                        <IngredientChip
                          key={`off-c-${m.recipe.number}-${c.item.id}`}
                          entry={c}
                          compact
                        />
                      ))}
                    </div>

                    <div className="flex flex-wrap gap-1 pt-0.5">
                      {m.recipe.effects.map((ef, eIdx) => (
                        <span
                          key={eIdx}
                          className="inline-flex items-center gap-1 px-1.5 py-[1px] rounded text-[10px] bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                        >
                          {ef.type && <TypeIcon type={ef.type} size="xs" />}
                          <span>
                            {POWER_LABEL_ZH[ef.power]}
                            {ef.type ? `:${ef.type}` : ''} Lv.{ef.level}
                          </span>
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                {generatorResult.level === 3 || generatorResult.power === 'Sparkling'
                  ? '《朱／紫》官方 151 道固定菜谱最高仅到 Lv.2 且不含闪耀力，请直接使用上方自由模式。'
                  : '官方 #1–#151 固定菜谱库中未包含此属性与食力的直接条目，请使用上方「自由模式」稳出组合。'}
              </p>
            )}
          </div>
        </div>
      </section>

      {/* ==================== 最底部：1 行极简折叠提醒（默认收起） ==================== */}
      <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 overflow-hidden bg-white/80 dark:bg-[#141728]">
        <button
          type="button"
          onClick={() => setShowCompactReminder((v) => !v)}
          className="w-full px-3 py-2 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400"
        >
          <span className="flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-[var(--academy-primary)]" />
            <span>野餐省秘传 & 刷闪避坑极简备忘（关自动存档 / 禁同步器清怪）</span>
          </span>
          {showCompactReminder ? (
            <ChevronUp className="w-4 h-4 text-slate-400" />
          ) : (
            <ChevronDown className="w-4 h-4 text-slate-400" />
          )}
        </button>
        {showCompactReminder && (
          <div className="px-3 pb-2.5 pt-0.5 text-[11px] text-slate-600 dark:text-slate-300 space-y-1 border-t border-slate-100 dark:border-slate-800">
            <div>• 设置关闭「自动写入记录」，开料理前手动存档；30 分钟不出闪直接 Home 强退不亏秘传。</div>
            <div>• 摆完所有食材后把最后一片「顶层面包」丢到盘外（Lv.3 自由模式适用），100% 防塌盘；做官方固定菜谱时需盖上面包。</div>
            <div>• R 键 Let&apos;s Go 会自动停在闪光怪前，但「L+R 同步器」控制状态下攻击<strong>不会识别闪光</strong>，刷闪务必禁用同步器。</div>
          </div>
        )}
      </div>
    </div>
  );
};
