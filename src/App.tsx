import React, { useState } from 'react';
import { BookOpen, Compass, Layers, Swords } from 'lucide-react';
import pokedexData from './data/pokedex_sv.json';
import npcsData from './data/npcs_sv.json';
import { NpcTrainer, PokedexEntry } from './types/pokemon';
import { useAppStore } from './store/useAppStore';
import { RaidTab } from './components/RaidTab';
import { NpcTab } from './components/NpcTab';
import { RosterTab } from './components/RosterTab';
import { GuideTab } from './components/GuideTab';

type ActiveTab = 'raid' | 'npc' | 'roster' | 'guide';

const pokedex = pokedexData as PokedexEntry[];
const npcs = npcsData as NpcTrainer[];

/** 洛托姆手机微型标志图标（还原朱紫洛托姆电浆双眼与闪电天线） */
const RotomPhoneEmblem: React.FC = () => (
  <div className="relative w-7 h-7 rounded-xl flex items-center justify-center bg-gradient-to-br from-[#ea6239] to-[#c44520] dark:from-[#7262ee] dark:to-[#4739a6] shadow-sm ring-1 ring-black/5 dark:ring-sky-400/30 shrink-0">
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
  const [activeTab, setActiveTab] = useState<ActiveTab>('raid');
  const {
    roster,
    darkMode,
    gameVersion,
    setDarkMode,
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
    importRosterJson,
    exportRosterJson,
  } = useAppStore();

  const activeCount = roster.filter((p) => p.enabled).length;

  return (
    <div className="min-h-screen flex flex-col rotom-screen bg-[#f7f5f0] dark:bg-[#111320] text-slate-800 dark:text-slate-100 transition-colors duration-200">
      {/* 洛托姆手机状态顶栏（融合橙子学院 / 葡萄学院双主题） */}
      <header className="sticky top-0 z-20 backdrop-blur-md rotom-header-stripes bg-gradient-to-r from-[#fff3e8]/95 via-[#fffaf5]/95 to-[#eef9ff]/90 dark:from-[#201c38]/95 dark:via-[#161829]/95 dark:to-[#132033]/95 border-b border-[#ead6c5]/85 dark:border-sky-500/20 overflow-hidden transition-colors duration-200">
        {/* 底部电浆细光边 */}
        <div className="absolute bottom-0 left-0 right-0 h-[1.5px] bg-gradient-to-r from-[var(--academy-primary)]/50 via-sky-400/50 to-[var(--academy-primary)]/30 pointer-events-none" />

        <div className="max-w-lg mx-auto px-4 h-12 flex items-center justify-between relative">
          {/* 右侧半透明洛托姆图鉴球环底纹 */}
          <svg
            viewBox="0 0 100 100"
            className="absolute right-24 -top-5 w-20 h-20 text-[#d65630]/[0.06] dark:text-sky-400/[0.07] pointer-events-none"
            fill="none"
            stroke="currentColor"
            strokeWidth="7"
          >
            <circle cx="50" cy="50" r="40" />
            <line x1="10" y1="50" x2="90" y2="50" />
            <circle cx="50" cy="50" r="13" />
          </svg>

          <div className="flex items-center gap-2.5 min-w-0">
            <RotomPhoneEmblem />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h1 className="text-sm font-bold text-slate-800 dark:text-slate-100 tracking-tight truncate">
                  宝可梦朱紫对战助手
                </h1>
                <span className="hidden xs:inline-block px-1.5 py-[1px] rounded text-[9px] font-mono font-semibold bg-sky-500/10 text-sky-700 dark:bg-sky-400/15 dark:text-sky-300 border border-sky-500/20">
                  ROTOM OS
                </span>
              </div>
            </div>
          </div>

          {/* 葡萄学院(紫) ↔ 橙子学院(朱) 主题与版本双联动胶囊 */}
          <button
            type="button"
            onClick={() => setDarkMode(!darkMode)}
            title="切换葡萄学院（《宝可梦 紫》深色）与橙子学院（《宝可梦 朱》浅色），同步联动 Tab 4 版本限定过滤"
            className="relative z-10 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border transition active:scale-95 bg-[#fff0e4] text-[#a3401d] border-[#ebc4a8] hover:bg-[#ffe6d2] dark:bg-[#242042] dark:text-[#d5ceff] dark:border-[#493f80] dark:hover:bg-[#2e2854]"
          >
            <span
              className={`w-2 h-2 rounded-full shadow-sm ${
                darkMode
                  ? 'bg-sky-400 shadow-sky-400/50'
                  : 'bg-[#e26437] shadow-[#e26437]/40'
              }`}
            />
            <span>{darkMode ? '葡萄学院 · 紫' : '橙子学院 · 朱'}</span>
          </button>
        </div>
      </header>

      {/* 主体区域 */}
      <main className="flex-1 w-full max-w-lg mx-auto px-3.5 pt-3.5 pb-20">
        {activeTab === 'raid' && <RaidTab roster={roster} pokedex={pokedex} />}
        {activeTab === 'npc' && <NpcTab roster={roster} npcs={npcs} />}
        {activeTab === 'roster' && (
          <RosterTab
            roster={roster}
            pokedex={pokedex}
            onToggleEnabled={togglePokemonEnabled}
            onChangeOgerponMask={setOgerponMaskMode}
            onUpdatePokemon={updatePokemon}
            onAddCustom={addCustomPokemon}
            onDeletePokemon={deletePokemon}
            onClearCustom={clearCustomOnly}
            onClearDisabled={clearDisabledOnly}
            onClearAll={clearAllRoster}
            onReset={resetRoster}
            onImportJson={importRosterJson}
            onExportJson={exportRosterJson}
          />
        )}
        {activeTab === 'guide' && (
          <GuideTab
            roster={roster}
            gameVersion={gameVersion}
            dismissedAdvisorIds={dismissedAdvisorIds}
            onDismissAdvisor={dismissAdvisorCandidate}
            onResetDismissedAdvisor={resetDismissedAdvisor}
          />
        )}
      </main>

      {/* 底部洛托姆应用坞四栏导航 */}
      <nav
        className="fixed bottom-0 left-0 right-0 z-30 bg-[#fffdfa]/95 dark:bg-[#151728]/95 backdrop-blur-md border-t border-[#e6ddd2] dark:border-[#282b44]"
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
                onClick={() => setActiveTab(id)}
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
