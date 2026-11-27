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
    updatePokemon,
    addCustomPokemon,
    deleteCustomPokemon,
    resetRoster,
    importRosterJson,
    exportRosterJson,
  } = useAppStore();

  const activeCount = roster.filter((p) => p.enabled).length;

  return (
    <div className="min-h-screen flex flex-col bg-[#f5f6f8] dark:bg-[#111318] text-slate-800 dark:text-slate-100">
      {/* 温和磨砂顶栏 */}
      <header className="sticky top-0 z-20 backdrop-blur-md bg-white/85 dark:bg-[#161922]/85 border-b border-slate-200/80 dark:border-slate-800/80">
        <div className="max-w-lg mx-auto px-4 h-12 flex items-center justify-between">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src="./icon.svg"
              alt="Logo"
              className="w-6 h-6 rounded-md shrink-0 select-none"
            />
            <h1 className="text-sm font-bold text-slate-900 dark:text-slate-100 tracking-tight truncate">
              宝可梦 紫 · 选人助手
            </h1>
          </div>

          <button
            type="button"
            onClick={() => setDarkMode(!darkMode)}
            aria-label="切换深浅主题"
            className="p-2 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-slate-800 transition"
          >
            {darkMode ? (
              <Sun className="w-4 h-4" />
            ) : (
              <Moon className="w-4 h-4" />
            )}
          </button>
        </div>
      </header>

      {/* 主内容容器 */}
      <main className="flex-1 w-full max-w-lg mx-auto px-3.5 pt-3.5 pb-20">
        {activeTab === 'raid' && <RaidTab roster={roster} pokedex={pokedex} />}
        {activeTab === 'npc' && <NpcTab roster={roster} npcs={npcs} />}
        {activeTab === 'roster' && (
          <RosterTab
            roster={roster}
            pokedex={pokedex}
            onToggleEnabled={togglePokemonEnabled}
            onUpdatePokemon={updatePokemon}
            onAddCustom={addCustomPokemon}
            onDeleteCustom={deleteCustomPokemon}
            onReset={resetRoster}
            onImportJson={importRosterJson}
            onExportJson={exportRosterJson}
          />
        )}
      </main>

      {/* 底部三栏导航 */}
      <nav
        className="fixed bottom-0 left-0 right-0 z-30 bg-white/90 dark:bg-[#161922]/90 backdrop-blur-md border-t border-slate-200/80 dark:border-slate-800/80"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        <div className="max-w-lg mx-auto grid grid-cols-3 h-14">
          <button
            type="button"
            onClick={() => setActiveTab('raid')}
            className={`flex flex-col items-center justify-center gap-0.5 text-xs font-medium transition ${
              activeTab === 'raid'
                ? 'text-slate-900 dark:text-white font-semibold'
                : 'text-slate-400 dark:text-slate-500'
            }`}
          >
            <Compass className="w-[18px] h-[18px]" />
            <span>太晶团体战</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('npc')}
            className={`flex flex-col items-center justify-center gap-0.5 text-xs font-medium transition ${
              activeTab === 'npc'
                ? 'text-slate-900 dark:text-white font-semibold'
                : 'text-slate-400 dark:text-slate-500'
            }`}
          >
            <Swords className="w-[18px] h-[18px]" />
            <span>NPC 配队</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('roster')}
            className={`flex flex-col items-center justify-center gap-0.5 text-xs font-medium transition ${
              activeTab === 'roster'
                ? 'text-slate-900 dark:text-white font-semibold'
                : 'text-slate-400 dark:text-slate-500'
            }`}
          >
            <Layers className="w-[18px] h-[18px]" />
            <span>国家队({activeCount})</span>
          </button>
        </div>
      </nav>
    </div>
  );
};

export default App;
