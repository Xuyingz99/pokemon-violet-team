import React, { useEffect, useRef, useState } from 'react';
import { BookOpen, Compass, Layers, Moon, Sun, Swords } from 'lucide-react';
import pokedexData from './data/pokedex_sv.json';
import npcsData from './data/npcs_sv.json';
import {
  NpcTrainer,
  PokedexEntry,
  PokemonType,
  RaidStarLevel,
  RosterPokemon,
} from './types/pokemon';
import { ALL_POKEMON_TYPES } from './engine/typeChart';
import { autoInferRosterBuild } from './engine/moveIntelligence';
import { DynamicReinforcementItem } from './engine/gapAdvisorEngine';
import { useAppStore } from './store/useAppStore';
import { RaidTab } from './components/RaidTab';
import { NpcTab } from './components/NpcTab';
import { RosterTab } from './components/RosterTab';
import { GuideTab } from './components/GuideTab';

type ActiveTab = 'raid' | 'npc' | 'roster' | 'guide';

const pokedex = pokedexData as PokedexEntry[];
const npcs = npcsData as NpcTrainer[];

interface DeepLinkRoute {
  tab: ActiveTab;
  tera?: PokemonType;
  bossSprite?: number;
  star?: RaidStarLevel;
  npcId?: string;
}

function parseInitialDeepLink(): DeepLinkRoute {
  try {
    const params = new URLSearchParams(window.location.search);
    const rawTab = params.get('tab');
    const npcId = params.get('npc') ?? undefined;
    const rawTera = params.get('tera') as PokemonType | null;
    const rawBoss = params.get('boss');
    const rawStar = params.get('star');

    const tab: ActiveTab =
      rawTab === 'npc' || rawTab === 'roster' || rawTab === 'guide'
        ? rawTab
        : npcId
          ? 'npc'
          : 'raid';

    const tera =
      rawTera && (ALL_POKEMON_TYPES as string[]).includes(rawTera)
        ? rawTera
        : undefined;
    const bossNum = rawBoss ? Number(rawBoss) : NaN;
    const bossSprite = Number.isFinite(bossNum) && bossNum > 0 ? bossNum : undefined;
    const star: RaidStarLevel | undefined =
      rawStar === '6star' || rawStar === '5star' || rawStar === '34star'
        ? rawStar
        : undefined;

    return { tab, tera, bossSprite, star, npcId };
  } catch {
    return { tab: 'raid' };
  }
}

/** 洛托姆手机微型标志图标（随当前学院配色自适应，独立于深浅色模式） */
const RotomPhoneEmblem: React.FC = () => (
  <div
    style={{
      background:
        'linear-gradient(135deg, var(--academy-primary) 0%, var(--academy-primary-deep) 100%)',
    }}
    className="relative w-7 h-7 rounded-xl flex items-center justify-center shadow-sm ring-1 ring-black/5 dark:ring-sky-400/30 shrink-0"
  >
    <svg viewBox="0 0 32 32" className="w-5 h-5" fill="none">
      {/* 顶部闪电电浆角 */}
      <polygon points="16,1.5 19.2,6.8 16.8,6.8 18,9.8 13.8,5.8 15.8,5.8" fill="#7dd3fc" />
      {/* 洛托姆屏幕框 */}
      <rect
        x="5"
        y="7.5"
        width="22"
        height="19"
        rx="5"
        fill="#161d2f"
        stroke="#7dd3fc"
        strokeOpacity="0.65"
        strokeWidth="1.4"
      />
      {/* 洛托姆标志性天蓝电浆双眼 */}
      <ellipse cx="11.8" cy="15.8" rx="2.7" ry="3.6" fill="#38bdf8" />
      <ellipse cx="20.2" cy="15.8" rx="2.7" ry="3.6" fill="#38bdf8" />
      <rect x="9.1" y="15.2" width="5.4" height="1.1" rx="0.55" fill="#e0f2fe" />
      <rect x="17.5" y="15.2" width="5.4" height="1.1" rx="0.55" fill="#e0f2fe" />
      {/* 微笑电弧 */}
      <path
        d="M12.5 22 Q16 24.2 19.5 22"
        stroke="#7dd3fc"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  </div>
);

export const App: React.FC = () => {
  const [deepLink] = useState<DeepLinkRoute>(parseInitialDeepLink);
  const [activeTab, setActiveTab] = useState<ActiveTab>(deepLink.tab);
  const [visitedTabs, setVisitedTabs] = useState<Set<ActiveTab>>(
    () => new Set<ActiveTab>([deepLink.tab])
  );
  const tabScrollRef = useRef<Record<ActiveTab, number>>({
    raid: 0,
    npc: 0,
    roster: 0,
    guide: 0,
  });

  // 消费直达分享参数后立即还原干净 URL，避免刷新页面卡死在分享状态
  useEffect(() => {
    if (window.location.search) {
      try {
        window.history.replaceState(
          null,
          '',
          window.location.pathname + window.location.hash
        );
      } catch {
        // Ignore history restrictions
      }
    }
  }, []);

  const handleSelectTab = (nextTab: ActiveTab) => {
    if (nextTab === activeTab) return;
    tabScrollRef.current[activeTab] = window.scrollY;
    setVisitedTabs((prev) => {
      if (prev.has(nextTab)) return prev;
      const next = new Set(prev);
      next.add(nextTab);
      return next;
    });
    setActiveTab(nextTab);
    requestAnimationFrame(() => {
      window.scrollTo({
        top: tabScrollRef.current[nextTab] ?? 0,
        behavior: 'instant' as ScrollBehavior,
      });
    });
  };
  const {
    roster,
    canUndoRosterReplace,
    darkMode,
    gameVersion,
    setDarkMode,
    setGameVersion,
    dismissedAdvisorIds,
    dismissAdvisorCandidate,
    resetDismissedAdvisor,
    togglePokemonEnabled,
    setOgerponMaskMode,
    updatePokemon,
    addCustomPokemon,
    deletePokemon,
    clearCustomOnly,
    clearDisabledOnly,
    clearAllRoster,
    resetRoster,
    undoRosterReplace,
    importRosterJson,
    exportRosterJson,
  } = useAppStore();

  const handleAddAdvisorCandidate = (rec: DynamicReinforcementItem) => {
    const { candidate, types } = rec;
    const dexEntry =
      pokedex.find((p) => p.spriteId === candidate.spriteId) ?? null;
    const baseName = candidate.nameZh.replace(/（.*?）$/g, '');
    const draft: RosterPokemon = {
      id: `advisor-${candidate.id}-${Date.now()}`,
      order: roster.length + 1,
      level: 100,
      spriteId: candidate.spriteId,
      nameZh: baseName,
      pinyinInitials: dexEntry?.pinyinInitials ?? '',
      nameEn: dexEntry?.nameEn ?? candidate.id,
      enabled: false,
      isCustom: true,
      role: candidate.usesBodyPress
        ? 'body_press_tank'
        : candidate.damageClass === 'special'
          ? 'special_attacker'
          : 'physical_attacker',
      damageClass: candidate.damageClass,
      usesBodyPress: candidate.usesBodyPress,
      capabilityTags: [],
      types,
      teraType: candidate.teraType,
      ability: candidate.ability,
      nature: candidate.nature,
      evs: candidate.evs,
      item: candidate.item,
      moves: [...candidate.moves],
      coverageTypes: [candidate.teraType],
      effectiveSpeedScore: rec.baseStats.spe,
      raidRotation: `${candidate.moves.join(' → ')}`,
      npcStrategy: rec.dynamicReasons[0] ?? '根据属性克制联防上场',
      shortWarning: '',
      notes: [rec.obtainInfo.label],
    };
    const inferred = autoInferRosterBuild(draft, dexEntry);
    addCustomPokemon({
      ...inferred,
      enabled: false,
      isCustom: true,
    });
  };

  const activeCount = roster.filter((p) => p.enabled).length;

  return (
    <div className="min-h-screen flex flex-col rotom-screen text-slate-800 dark:text-slate-100 transition-colors duration-200">
      {/* 洛托姆手机状态顶栏（葡萄学院 / 橙子学院 × 独立浅色 / 深色双解耦主题） */}
      <header className="sticky top-0 z-20 backdrop-blur-md rotom-header-surface overflow-hidden transition-colors duration-200">
        <div className="rotom-header-stripes">
          {/* 底部电浆细光边 */}
          <div className="absolute bottom-0 left-0 right-0 h-[1.5px] bg-gradient-to-r from-[var(--academy-primary)]/50 via-sky-400/50 to-[var(--academy-primary)]/30 pointer-events-none" />

          <div className="max-w-lg mx-auto px-3.5 h-12 flex items-center justify-between gap-2 relative">
            {/* 位于标题与右侧切换区留白处的洛托姆精灵球水印（斜倾双环不被按钮遮挡） */}
            <svg
              viewBox="0 0 100 100"
              className="absolute right-[156px] top-1/2 -translate-y-1/2 -rotate-12 w-10 h-10 text-[var(--academy-primary)]/[0.15] dark:text-sky-400/[0.14] pointer-events-none select-none"
              fill="none"
              stroke="currentColor"
              strokeWidth="6.5"
            >
              <circle cx="50" cy="50" r="39" />
              <line x1="11" y1="50" x2="36" y2="50" />
              <line x1="64" y1="50" x2="89" y2="50" />
              <circle cx="50" cy="50" r="14" />
              <circle cx="50" cy="50" r="5" fill="currentColor" stroke="none" />
            </svg>

            <div className="relative z-10 flex items-center gap-2 min-w-0">
              <RotomPhoneEmblem />
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <h1 className="text-sm font-bold text-slate-800 dark:text-slate-100 tracking-tight truncate">
                    宝可梦朱紫对战助手
                  </h1>
                  <span className="hidden min-[440px]:inline-block px-1.5 py-[1px] rounded text-[9px] font-mono font-semibold bg-sky-500/10 text-sky-700 dark:bg-sky-400/15 dark:text-sky-300 border border-sky-500/20">
                    ROTOM OS
                  </span>
                </div>
              </div>
            </div>

            {/* 右侧控件组：独立版本切换（葡萄/橙子）+ 独立深浅色切换（🌙/☀️） */}
            <div className="relative z-10 flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() =>
                  setGameVersion(gameVersion === 'violet' ? 'scarlet' : 'violet')
                }
                title="切换葡萄学院（《宝可梦 紫》）与橙子学院（《宝可梦 朱》），实时联动获取途径与版本限定过滤"
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border transition active:scale-95 bg-[var(--academy-soft-bg)] text-[var(--academy-text)] border-[var(--academy-soft-border)] shadow-sm"
              >
                <span
                  style={{ backgroundColor: 'var(--academy-primary)' }}
                  className="w-2 h-2 rounded-full shadow-sm"
                />
                <span>
                  {gameVersion === 'violet' ? '葡萄学院 · 紫' : '橙子学院 · 朱'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setDarkMode(!darkMode)}
                aria-label={darkMode ? '切换为浅色模式' : '切换为深色模式'}
                title={darkMode ? '当前：深色模式（点击切换浅色）' : '当前：浅色模式（点击切换深色）'}
                className="w-7 h-7 rounded-full inline-flex items-center justify-center border bg-white/85 dark:bg-slate-800/85 border-[var(--academy-soft-border)] text-slate-600 dark:text-amber-300 hover:text-[var(--academy-primary)] shadow-sm transition active:scale-95"
              >
                {darkMode ? (
                  <Sun className="w-3.5 h-3.5" />
                ) : (
                  <Moon className="w-3.5 h-3.5" />
                )}
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* 主体区域（全 Tab 保活挂载 + 独立滚动记忆，切页不重置所选 NPC / Boss / 地图缩放） */}
      <main className="flex-1 w-full max-w-lg mx-auto px-3.5 pt-3.5 pb-20">
        {visitedTabs.has('raid') && (
          <div className={activeTab === 'raid' ? 'block' : 'hidden'}>
            <RaidTab
              roster={roster}
              pokedex={pokedex}
              initialTera={deepLink.tera}
              initialBossSprite={deepLink.bossSprite}
              initialStar={deepLink.star}
            />
          </div>
        )}
        {visitedTabs.has('npc') && (
          <div className={activeTab === 'npc' ? 'block' : 'hidden'}>
            <NpcTab
              roster={roster}
              npcs={npcs}
              initialNpcId={deepLink.npcId}
            />
          </div>
        )}
        {visitedTabs.has('roster') && (
          <div className={activeTab === 'roster' ? 'block' : 'hidden'}>
            <RosterTab
              roster={roster}
              pokedex={pokedex}
              canUndoRosterReplace={canUndoRosterReplace}
              onToggleEnabled={togglePokemonEnabled}
              onChangeOgerponMask={setOgerponMaskMode}
              onUpdatePokemon={updatePokemon}
              onAddCustom={addCustomPokemon}
              onDeletePokemon={deletePokemon}
              onClearCustom={clearCustomOnly}
              onClearDisabled={clearDisabledOnly}
              onClearAll={clearAllRoster}
              onReset={resetRoster}
              onUndoRosterReplace={undoRosterReplace}
              onImportJson={importRosterJson}
              onExportJson={exportRosterJson}
            />
          </div>
        )}
        {visitedTabs.has('guide') && (
          <div className={activeTab === 'guide' ? 'block' : 'hidden'}>
            <GuideTab
              roster={roster}
              gameVersion={gameVersion}
              dismissedAdvisorIds={dismissedAdvisorIds}
              onDismissAdvisor={dismissAdvisorCandidate}
              onResetDismissedAdvisor={resetDismissedAdvisor}
              onAddAdvisorCandidate={handleAddAdvisorCandidate}
            />
          </div>
        )}
      </main>

      {/* 底部洛托姆应用坞四栏导航 */}
      <nav
        className="fixed bottom-0 left-0 right-0 z-30 rotom-nav-surface backdrop-blur-md"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        <div className="max-w-lg mx-auto grid grid-cols-4 h-14 px-1">
          {[
            { id: 'raid' as const, label: '太晶团体战', Icon: Compass },
            { id: 'npc' as const, label: 'NPC对战', Icon: Swords },
            {
              id: 'roster' as const,
              label: `我的队伍(${activeCount})`,
              Icon: Layers,
            },
            { id: 'guide' as const, label: '快速攻略', Icon: BookOpen },
          ].map(({ id, label, Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => handleSelectTab(id)}
                className={`relative flex flex-col items-center justify-center gap-0.5 text-xs transition ${
                  active
                    ? 'text-[var(--academy-primary)] dark:text-sky-300 font-semibold'
                    : 'text-slate-400 dark:text-slate-500 font-medium hover:text-slate-600 dark:hover:text-slate-300'
                }`}
              >
                {active && (
                  <span className="absolute top-0 w-10 h-[2.5px] rounded-b-full bg-gradient-to-r from-[var(--academy-primary)] to-sky-400" />
                )}
                <Icon className="w-[18px] h-[18px]" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
};

export default App;
