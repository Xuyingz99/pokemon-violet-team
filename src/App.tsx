import React, { useState } from 'react';
import { Compass, Layers, Moon, Sun, Swords } from 'lucide-react';
import pokedexData from './data/pokedex_sv.json';
import npcsData from './data/npcs_sv.json';
import { NpcTrainer, PokedexEntry } from './types/pokemon';
import { useAppStore } from './store/useAppStore';
import { RaidTab } from './components/RaidTab';
import { NpcTab } from './components/NpcTab';
import { RosterTab } from './components/RosterTab';

type ActiveTab = 'raid' | 'npc' | 'roster';

const pokedex = pokedexData as PokedexEntry[];
const npcs = npcsData as NpcTrainer[];

export const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<ActiveTab>('raid');
  const {
    roster,
    darkMode,
    setDarkMode,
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
    <div className="min-h-screen flex flex-col bg-[#f4f5f9] dark:bg-[#12131a] text-slate-800 dark:text-slate-100">
      {/* 宝可梦紫·葡萄学院柔和氛围顶栏 */}
      <header className="sticky top-0 z-20 backdrop-blur-md bg-gradient-to-r from-[#f5f3ff]/90 via-white/90 to-[#f0f5ff]/90 dark:from-[#1d1a2e]/90 dark:via-[#161822]/90 dark:to-[#171d2b]/90 border-b border-indigo-200/60 dark:border-indigo-900/40 overflow-hidden">
        <div className="max-w-lg mx-auto px-4 h-12 flex items-center justify-between relative">
          {/* 顶栏右侧微透明精灵球装饰纹 */}
          <svg
            viewBox="0 0 100 100"
            className="absolute right-12 -top-5 w-20 h-20 text-indigo-600/[0.06] dark:text-indigo-400/[0.08] pointer-events-none"
            fill="none"
            stroke="currentColor"
            strokeWidth="8"
          >
            <circle cx="50" cy="50" r="40" />
            <line x1="10" y1="50" x2="90" y2="50" />
            <circle cx="50" cy="50" r="13" />
          </svg>

          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src="./icon.svg"
              alt="Logo"
              className="w-6 h-6 rounded-md shadow-sm shrink-0 select-none"
            />
            <h1 className="text-sm font-bold text-slate-800 dark:text-slate-100 tracking-tight truncate">
              宝可梦 紫 · 配队助手
            </h1>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-indigo-100/80 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300">
              紫版
            </span>
          </div>

          <button
            type="button"
            onClick={() => setDarkMode(!darkMode)}
            aria-label="切换深浅主题"
            className="relative z-10 p-2 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-indigo-50/70 dark:text-slate-400 dark:hover:text-indigo-300 dark:hover:bg-slate-800 transition"
          >
            {darkMode ? (
              <Sun className="w-4 h-4" />
            ) : (
              <Moon className="w-4 h-4" />
            )}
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
      </main>

      {/* 底部导航栏（葡萄紫柔和选中指示条） */}
      <nav
        className="fixed bottom-0 left-0 right-0 z-30 bg-white/95 dark:bg-[#171923]/95 backdrop-blur-md border-t border-slate-200/80 dark:border-slate-800/80"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        <div className="max-w-lg mx-auto grid grid-cols-3 h-14">
          {[
            { id: 'raid' as const, label: '太晶团体战', Icon: Compass },
            { id: 'npc' as const, label: 'NPC 配队', Icon: Swords },
            {
              id: 'roster' as const,
              label: `我的队伍(${activeCount})`,
              Icon: Layers,
            },
          ].map(({ id, label, Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`relative flex flex-col items-center justify-center gap-0.5 text-xs transition ${
                  active
                    ? 'text-[#5b50b5] dark:text-indigo-300 font-semibold'
                    : 'text-slate-400 dark:text-slate-500 font-medium'
                }`}
              >
                {active && (
                  <span className="absolute top-0 w-8 h-[2.5px] rounded-b-full bg-[#685bc7] dark:bg-indigo-400" />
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
