import { useState, useEffect, useCallback } from 'react';
import { GameVersion, OgerponMaskMode, RosterPokemon } from '../types/pokemon';
import { DEFAULT_ROSTER } from '../data/roster_default';

const ROSTER_STORAGE_KEY_V2 = 'pokemon_sv_violet_team_v2';
const LEGACY_ROSTER_KEY_V1 = 'pokemon_sv_violet_roster_v1';
const ACADEMY_STORAGE_KEY = 'pokemon_sv_academy_v3';
const DARK_MODE_STORAGE_KEY = 'pokemon_sv_dark_mode_v3';
const ADVISOR_DISMISSED_KEY = 'pokemon_sv_advisor_dismissed_v1';
const ROSTER_CUSTOMIZED_KEY = 'pokemon_sv_roster_customized_v1';
const ROSTER_SCHEMA_VERSION = 9;
export type RosterSource = 'author' | 'custom';
const VERSIONED_ADDED_DEFAULT_IDS: { version: number; ids: string[] }[] = [
  { version: 3, ids: ['archaludon', 'kyogre'] },
  { version: 4, ids: ['sylveon'] },
  { version: 5, ids: ['skeledirge'] },
  { version: 6, ids: ['scizor-shiny', 'kingambit-shiny'] },
  { version: 7, ids: ['scizor-shiny', 'kingambit-shiny'] },
  { version: 8, ids: ['hatterene'] },
];

function normalizeRosterItem(
  item: RosterPokemon,
  fallback?: RosterPokemon
): RosterPokemon {
  const merged = fallback ? { ...fallback, ...item } : item;
  // 升级旧版厄诡椪名称与默认面具模式
  if (merged.id === 'ogerpon-teal') {
    if (merged.nameZh === '碧草厄诡椪') merged.nameZh = '厄诡椪';
    if (!merged.ogerponMaskMode) merged.ogerponMaskMode = 'auto';
  }
  return {
    ...merged,
    role:
      merged.role ??
      fallback?.role ??
      (merged.usesBodyPress
        ? 'body_press_tank'
        : merged.damageClass === 'special'
          ? 'special_attacker'
          : 'physical_attacker'),
    capabilityTags: Array.isArray(merged.capabilityTags)
      ? merged.capabilityTags
      : fallback?.capabilityTags ?? [],
  };
}

function loadInitialState(): {
  roster: RosterPokemon[];
  rosterSource: RosterSource;
} {
  try {
    // 1. 优先读取 V2 精确持久化结构（支持用户删除任意默认成员或清空列表）
    const rawV2 = localStorage.getItem(ROSTER_STORAGE_KEY_V2);
    if (rawV2) {
      const parsed = JSON.parse(rawV2);
      if (parsed && Array.isArray(parsed.roster)) {
        const defMap = new Map(DEFAULT_ROSTER.map((d) => [d.id, d]));
        const normalized = parsed.roster
          .filter((item: RosterPokemon) => !item.isReserveTemplate)
          .map((item: RosterPokemon) =>
            normalizeRosterItem(item, defMap.get(item.id))
          );

        const inferredSource: RosterSource =
          parsed.rosterSource === 'custom' || parsed.rosterSource === 'author'
            ? parsed.rosterSource
            : normalized.length === 0
              ? 'custom'
              : 'author';

        // 仅当队伍来源为「作者国家队」且未清空时，才按版本号增量补入新增作者主力（不打扰自建队伍玩家）
        const savedVersion = parsed.version ?? 2;
        if (
          inferredSource === 'author' &&
          savedVersion < ROSTER_SCHEMA_VERSION &&
          normalized.length > 0
        ) {
          if (savedVersion < 7) {
            const defBugScizor = defMap.get('scizor');
            const hasShinyScizor = normalized.some((p: RosterPokemon) => p.id === 'scizor-shiny');
            const scizorIdx = normalized.findIndex((p: RosterPokemon) => p.id === 'scizor');
            if (
              defBugScizor &&
              !hasShinyScizor &&
              scizorIdx !== -1 &&
              normalized[scizorIdx].teraType === '钢'
            ) {
              normalized[scizorIdx] = {
                ...defBugScizor,
                enabled: normalized[scizorIdx].enabled,
                level: normalized[scizorIdx].level,
              };
            }
          }

          const existingIds = new Set(normalized.map((p: RosterPokemon) => p.id));
          const existingNames = new Set(normalized.map((p: RosterPokemon) => p.nameZh));
          for (const batch of VERSIONED_ADDED_DEFAULT_IDS) {
            if (savedVersion < batch.version) {
              for (const addedId of batch.ids) {
                const defPoke = defMap.get(addedId);
                if (
                  defPoke &&
                  !existingIds.has(defPoke.id) &&
                  !existingNames.has(defPoke.nameZh)
                ) {
                  normalized.push(defPoke);
                  existingIds.add(defPoke.id);
                  existingNames.add(defPoke.nameZh);
                }
              }
            }
          }
          normalized.sort((a: RosterPokemon, b: RosterPokemon) => (a.order ?? 99) - (b.order ?? 99));
        }

        return { roster: normalized, rosterSource: inferredSource };
      }
    }

    // 2. 平滑迁移旧版 V1 数据
    const rawV1 = localStorage.getItem(LEGACY_ROSTER_KEY_V1);
    if (rawV1) {
      const parsedV1 = JSON.parse(rawV1);
      if (Array.isArray(parsedV1) && parsedV1.length > 0) {
        const defMap = new Map(DEFAULT_ROSTER.map((d) => [d.id, d]));
        const migrated = parsedV1
          .filter((item: RosterPokemon) => !item.isReserveTemplate)
          .map((item: RosterPokemon) =>
            normalizeRosterItem(item, defMap.get(item.id))
          );
        localStorage.removeItem(LEGACY_ROSTER_KEY_V1);
        return { roster: migrated, rosterSource: 'author' };
      }
    }
  } catch {
    // Ignore storage read errors
  }
  return { roster: DEFAULT_ROSTER, rosterSource: 'author' };
}

export function useAppStore() {
  const [initialState] = useState(loadInitialState);
  const [roster, setRoster] = useState<RosterPokemon[]>(initialState.roster);
  const [rosterSource, setRosterSource] = useState<RosterSource>(
    initialState.rosterSource
  );
  const [hasCustomizedRoster, setHasCustomizedRoster] = useState<boolean>(() => {
    try {
      if (localStorage.getItem(ROSTER_CUSTOMIZED_KEY) === '1') return true;
      return initialState.rosterSource === 'custom';
    } catch {
      return initialState.rosterSource === 'custom';
    }
  });
  const markRosterCustomized = useCallback(() => {
    setHasCustomizedRoster(true);
    try {
      localStorage.setItem(ROSTER_CUSTOMIZED_KEY, '1');
    } catch {
      // Ignore
    }
  }, []);
  const [undoSnapshot, setUndoSnapshot] = useState<{
    roster: RosterPokemon[];
    rosterSource: RosterSource;
  } | null>(null);

  // 默认选中「葡萄学院（《宝可梦 紫》）」，与深浅色模式彻底解耦、独立持久化
  const [gameVersion, setGameVersion] = useState<GameVersion>(() => {
    try {
      const saved = localStorage.getItem(ACADEMY_STORAGE_KEY);
      if (saved === 'scarlet' || saved === 'violet') return saved;
      return 'violet';
    } catch {
      return 'violet';
    }
  });

  // 默认使用清爽浅色模式（手机微信白天阅读清晰），独立 🌙/☀️ 按钮切换并持久化
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(DARK_MODE_STORAGE_KEY);
      if (saved === 'dark') return true;
      if (saved === 'light') return false;
      return false;
    } catch {
      return false;
    }
  });

  const [dismissedAdvisorIds, setDismissedAdvisorIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(ADVISOR_DISMISSED_KEY);
      if (raw) {
        const arr = JSON.parse(raw);
        if (Array.isArray(arr)) return arr.filter((x) => typeof x === 'string');
      }
    } catch {
      // Ignore
    }
    return [];
  });

  useEffect(() => {
    try {
      localStorage.setItem(
        ADVISOR_DISMISSED_KEY,
        JSON.stringify(dismissedAdvisorIds)
      );
    } catch {
      // Ignore
    }
  }, [dismissedAdvisorIds]);

  const dismissAdvisorCandidate = useCallback((id: string) => {
    setDismissedAdvisorIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
  }, []);

  const resetDismissedAdvisor = useCallback(() => {
    setDismissedAdvisorIds([]);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(
        ROSTER_STORAGE_KEY_V2,
        JSON.stringify({
          version: ROSTER_SCHEMA_VERSION,
          rosterSource,
          roster,
        })
      );
    } catch {
      // Ignore quota errors
    }
  }, [roster, rosterSource]);

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-academy', gameVersion);
    if (darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute(
        'content',
        darkMode
          ? gameVersion === 'violet'
            ? '#111320'
            : '#151218'
          : gameVersion === 'violet'
            ? '#f6f4fb'
            : '#f8f5f0'
      );
    }
    try {
      localStorage.setItem(ACADEMY_STORAGE_KEY, gameVersion);
      localStorage.setItem(DARK_MODE_STORAGE_KEY, darkMode ? 'dark' : 'light');
    } catch {
      // Ignore
    }
  }, [darkMode, gameVersion]);

  const togglePokemonEnabled = useCallback((id: string) => {
    setRoster((prev) =>
      prev.map((p) => (p.id === id ? { ...p, enabled: !p.enabled } : p))
    );
  }, []);

  const setOgerponMaskMode = useCallback((mode: OgerponMaskMode) => {
    setRoster((prev) =>
      prev.map((p) =>
        p.id === 'ogerpon-teal' ? { ...p, ogerponMaskMode: mode } : p
      )
    );
  }, []);

  const updatePokemon = useCallback(
    (updated: RosterPokemon) => {
      setRoster((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
      markRosterCustomized();
    },
    [markRosterCustomized]
  );

  const addCustomPokemon = useCallback(
    (newPoke: RosterPokemon) => {
      setRoster((prev) => {
        if (prev.length === 0) setRosterSource('custom');
        return [...prev, newPoke];
      });
      markRosterCustomized();
    },
    [markRosterCustomized]
  );

  /** 支持删除任意队员（含内置队员与自建队员） */
  const deletePokemon = useCallback(
    (id: string) => {
      setRoster((prev) => prev.filter((p) => p.id !== id));
      markRosterCustomized();
    },
    [markRosterCustomized]
  );

  /** 仅清除自建新增的队员 */
  const clearCustomOnly = useCallback(() => {
    setRoster((prev) => prev.filter((p) => !p.isCustom));
  }, []);

  /** 仅清除已停用的队员 */
  const clearDisabledOnly = useCallback(() => {
    setRoster((prev) => prev.filter((p) => p.enabled));
  }, []);

  /** 清空全部队伍列表（保存上一步快照以便撤销，并切为 custom 隔离后续更新） */
  const clearAllRoster = useCallback(() => {
    setUndoSnapshot({ roster, rosterSource });
    setRoster([]);
    setRosterSource('custom');
    markRosterCustomized();
  }, [roster, rosterSource, markRosterCustomized]);

  /** 批量追加队员（保存撤回快照，供头像网格快选「追加到当前队伍」使用） */
  const appendRosterBatch = useCallback(
    (additions: RosterPokemon[]) => {
      if (additions.length === 0) return;
      setUndoSnapshot({ roster, rosterSource });
      if (roster.length === 0) {
        setRosterSource('custom');
      }
      setRoster((prev) => [
        ...prev,
        ...additions.map((p, idx) => ({ ...p, order: prev.length + idx + 1 })),
      ]);
      markRosterCustomized();
    },
    [roster, rosterSource, markRosterCustomized]
  );

  /** 整队替换（保存撤回快照，供短口令码导入及头像快选「替换新建队伍」使用） */
  const replaceRosterBatch = useCallback(
    (nextRoster: RosterPokemon[], nextSource: RosterSource = 'custom') => {
      setUndoSnapshot({ roster, rosterSource });
      setRoster(nextRoster.map((p, idx) => ({ ...p, order: idx + 1 })));
      setRosterSource(nextSource);
      if (nextSource !== 'author') {
        markRosterCustomized();
      }
    },
    [roster, rosterSource, markRosterCustomized]
  );

  /** 清除本机所有修改缓存，一键带入/还原作者 30 只国家队 */
  const resetRoster = useCallback(() => {
    setUndoSnapshot({ roster, rosterSource });
    setRoster(DEFAULT_ROSTER);
    setRosterSource('author');
    try {
      localStorage.removeItem(ROSTER_STORAGE_KEY_V2);
      localStorage.removeItem(LEGACY_ROSTER_KEY_V1);
    } catch {
      // Ignore
    }
  }, [roster, rosterSource]);

  /** 撤销上一次「载入/清空/导入」整队替换 */
  const undoRosterReplace = useCallback(() => {
    if (!undoSnapshot) return;
    setRoster(undoSnapshot.roster);
    setRosterSource(undoSnapshot.rosterSource);
    setUndoSnapshot(null);
  }, [undoSnapshot]);

  const importRosterJson = useCallback(
    (jsonStr: string): { ok: boolean; message: string } => {
      try {
        const parsed = JSON.parse(jsonStr);
        const arr = Array.isArray(parsed) ? parsed : parsed?.roster;
        if (!Array.isArray(arr)) {
          return { ok: false, message: 'JSON 格式无效：未找到队伍数组数据' };
        }
        const valid = arr.every(
          (item) =>
            typeof item.id === 'string' &&
            typeof item.nameZh === 'string' &&
            Array.isArray(item.types) &&
            typeof item.teraType === 'string'
        );
        if (!valid) {
          return {
            ok: false,
            message: 'JSON 字段缺失：需包含 id、nameZh、types、teraType',
          };
        }
        const defMap = new Map(DEFAULT_ROSTER.map((d) => [d.id, d]));
        const normalized = arr
          .filter((item: RosterPokemon) => !item.isReserveTemplate)
          .map((item: RosterPokemon) =>
            normalizeRosterItem(item, defMap.get(item.id))
          );
        const importedSource: RosterSource =
          parsed?.rosterSource === 'author' ? 'author' : 'custom';
        setUndoSnapshot({ roster, rosterSource });
        setRoster(normalized);
        setRosterSource(importedSource);
        if (importedSource !== 'author') {
          markRosterCustomized();
        }
        return { ok: true, message: `已恢复 ${normalized.length} 只队伍数据` };
      } catch (e) {
        return {
          ok: false,
          message: `解析失败：${e instanceof Error ? e.message : '非法 JSON'}`,
        };
      }
    },
    [roster, rosterSource, markRosterCustomized]
  );

  const exportRosterJson = useCallback((): string => {
    return JSON.stringify(
      {
        app: '宝可梦 紫 · 我的队伍备份',
        version: 2,
        rosterSource,
        exportedAt: new Date().toISOString(),
        roster,
      },
      null,
      2
    );
  }, [roster, rosterSource]);

  return {
    roster,
    rosterSource,
    hasCustomizedRoster,
    canUndoRosterReplace: undoSnapshot !== null,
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
    appendRosterBatch,
    replaceRosterBatch,
    importRosterJson,
    exportRosterJson,
  };
}
