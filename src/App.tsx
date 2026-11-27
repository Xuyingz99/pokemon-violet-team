import React, { useState } from 'react';
import { Moon, ShieldCheck, Sparkles, Sun, Swords, Users } from 'lucide-react';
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
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* 顶部极简状态栏 */}
      <header className="sticky top-0 z-20 backdrop-blur-md bg-purple-900/95 dark:bg-slate-900/95 text-white border-b border-purple-800/60 dark:border-slate-800 shadow-sm">
        <div className="max-w-lg mx-auto px-3.5 h-12 flex items-center justify-between">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-7 h-7 rounded-lg bg-gradient-to-br from-pink-400 via-purple-400 to-cyan-400 flex items-center justify-center text-sm shadow-inner shrink-0">
              💎
            </span>
            <div className="truncate">
              <h1 className="text-sm font-extrabold tracking-tight leading-tight truncate">
                宝可梦 紫 · 国家队选人助手
              </h1>
              <p className="text-[10px] text-purple-200 leading-none">
                离线秒开 · 现役 {activeCount} 只主力待命
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setDarkMode(!darkMode)}
            aria-label="切换深浅主题"
            className="p-2 rounded-full bg-white/10 hover:bg-white/20 active:scale-95 transition"
          >
            {darkMode ? (
              <Sun className="w-4 h-4 text-amber-300" />
            ) : (
              <Moon className="w-4 h-4 text-purple-100" />
            )}
          </button>
        </div>
      </header>

      {/* 主体内容区（手机竖屏 375-430px 最佳，PC 自动居中美观显示） */}
      <main className="flex-1 w-full max-w-lg mx-auto px-3 pt-3 pb-20">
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

      {/* 底部大触控区 3-Tab 导航栏（适配 iPhone 底部安全区，单手大拇指秒切） */}
      <nav
        className="fixed bottom-0 left-0 right-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        <div className="max-w-lg mx-auto grid grid-cols-3 h-14">
          <button
            type="button"
            onClick={() => setActiveTab('raid')}
            className={`flex flex-col items-center justify-center gap-0.5 text-xs font-bold transition ${
              activeTab === 'raid'
                ? 'text-purple-700 dark:text-purple-400'
                : 'text-slate-400 dark:text-slate-500'
            }`}
          >
            <Sparkles className="w-5 h-5" />
            <span>太晶坑选人</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('npc')}
            className={`flex flex-col items-center justify-center gap-0.5 text-xs font-bold transition ${
              activeTab === 'npc'
                ? 'text-purple-700 dark:text-purple-400'
                : 'text-slate-400 dark:text-slate-500'
            }`}
          >
            <Swords className="w-5 h-5" />
            <span>NPC 配队</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('roster')}
            className={`flex flex-col items-center justify-center gap-0.5 text-xs font-bold transition ${
              activeTab === 'roster'
                ? 'text-purple-700 dark:text-purple-400'
                : 'text-slate-400 dark:text-slate-500'
            }`}
          >
            <ShieldCheck className="w-5 h-5" />
            <span>我的国家队({activeCount})</span>
          </button>
        </div>
      </nav>
    </div>
  );
};

export default App;
