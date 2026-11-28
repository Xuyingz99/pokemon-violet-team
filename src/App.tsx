import React, { useState } from 'react';
import { Compass, Layers, Shield, Swords } from 'lucide-react';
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
    <div className="min-h-screen flex flex-col bg-[#faf7f2] dark:bg-[#13121d] text-slate-800 dark:text-slate-100 transition-colors duration-200">
      {/* 橙子学院(日间) / 葡萄学院(夜间) 双学院主题顶栏 */}
      <header className="sticky top-0 z-20 backdrop-blur-md bg-gradient-to-r from-[#fff4eb]/95 via-[#fffbf7]/95 to-[#fff2e6]/95 dark:from-[#221c3a]/95 dark:via-[#181628]/95 dark:to-[#171d2f]/95 border-b border-[#eed4be]/80 dark:border-indigo-900/50 overflow-hidden transition-colors duration-200">
        <div className="max-w-lg mx-auto px-4 h-12 flex items-center justify-between relative">
          {/* 学院精灵球底纹 */}
          <svg
            viewBox="0 0 100 100"
            className="absolute right-24 -top-5 w-20 h-20 text-[#c85a32]/[0.06] dark:text-indigo-400/[0.08] pointer-events-none"
            fill="none"
            stroke="currentColor"
            strokeWidth="8"
          >
            <circle cx="50" cy="50" r="40" />
            <line x1="10" y1="50" x2="90" y2="50" />
            <circle cx="50" cy="50" r="13" />
          </svg>

          <div className="flex items-center gap-2.5 min-w-0">
            {/* 动态双学院校徽色块图标 */}
            <div className="w-6 h-6 rounded-lg flex items-center justify-center bg-gradient-to-br from-[#de6b3d] to-[#b84721] dark:from-[#7666f0] dark:to-[#4c3ea8] text-white shadow-sm shrink-0">
              <Shield className="w-3.5 h-3.5 fill-white/25" />
            </div>
            <h1 className="text-sm font-bold text-slate-800 dark:text-slate-100 tracking-tight truncate">
              宝可梦朱紫配队助手
            </h1>
          </div>

          {/* 橙子学院(日) ↔ 葡萄学院(夜) 风格切换胶囊 */}
          <button
            type="button"
            onClick={() => setDarkMode(!darkMode)}
            title="点击切换橙子学院(日间)与葡萄学院(夜间)主题风格"
            className="relative z-10 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border transition active:scale-95 bg-[#fff0e3] text-[#a84420] border-[#ecc5a8] hover:bg-[#ffe6d1] dark:bg-[#282147] dark:text-[#d2cbff] dark:border-[#4b3f82] dark:hover:bg-[#322959]"
          >
            <span
              className={`w-2 h-2 rounded-full ${
                darkMode ? 'bg-[#9488ff]' : 'bg-[#e06d3b]'
              }`}
            />
            <span>{darkMode ? '葡萄学院' : '橙子学院'}</span>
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

      {/* 底部三栏导航（跟随橙子/葡萄双学院主题变色） */}
      <nav
        className="fixed bottom-0 left-0 right-0 z-30 bg-[#fffcf9]/95 dark:bg-[#181726]/95 backdrop-blur-md border-t border-[#eae0d5] dark:border-[#2a2740]"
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
                    ? 'text-[var(--academy-primary)] dark:text-indigo-300 font-semibold'
                    : 'text-slate-400 dark:text-slate-500 font-medium'
                }`}
              >
                {active && (
                  <span className="absolute top-0 w-8 h-[2.5px] rounded-b-full bg-[var(--academy-primary)] dark:bg-indigo-400" />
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
