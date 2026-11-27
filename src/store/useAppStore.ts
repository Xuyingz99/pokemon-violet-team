import { useState, useEffect, useCallback } from 'react';
import { RosterPokemon } from '../types/pokemon';
import { DEFAULT_ROSTER } from '../data/roster_default';

const ROSTER_STORAGE_KEY = 'pokemon_sv_violet_roster_v1';
const THEME_STORAGE_KEY = 'pokemon_sv_violet_theme_v1';

function normalizeRosterItem(item: RosterPokemon, fallback?: RosterPokemon): RosterPokemon {
  const merged = fallback ? { ...fallback, ...item } : item;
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

function mergeWithDefaultRoster(saved: RosterPokemon[]): RosterPokemon[] {
  if (!Array.isArray(saved) || saved.length === 0) {
    return DEFAULT_ROSTER;
  }
  const savedMap = new Map(saved.map((item) => [item.id, item]));
  const merged: RosterPokemon[] = [];

  // 保留默认顺序并合并用户自定义修改（自动补齐 V2 新增字段）
  for (const def of DEFAULT_ROSTER) {
    const userModified = savedMap.get(def.id);
    if (userModified) {
      merged.push(normalizeRosterItem(userModified, def));
      savedMap.delete(def.id);
    } else {
      merged.push(def);
    }
  }

  // 追加用户新增的自定义宝可梦（忽略旧版候补模板）
  for (const leftover of savedMap.values()) {
    if (leftover.isCustom && !leftover.isReserveTemplate) {
      merged.push(normalizeRosterItem(leftover));
    }
  }

  return merged;
}

export function useAppStore() {
  const [roster, setRoster] = useState<RosterPokemon[]>(() => {
    try {
      const raw = localStorage.getItem(ROSTER_STORAGE_KEY);
      if (!raw) return DEFAULT_ROSTER;
      const parsed = JSON.parse(raw);
      return mergeWithDefaultRoster(parsed);
    } catch {
      return DEFAULT_ROSTER;
    }
  });

  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      if (saved !== null) return saved === 'dark';
      return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
    } catch {
      return false;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(ROSTER_STORAGE_KEY, JSON.stringify(roster));
    } catch {
      // Ignore quota errors in restricted webviews
    }
  }, [roster]);

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(THEME_STORAGE_KEY, darkMode ? 'dark' : 'light');
    } catch {
      // Ignore
    }
  }, [darkMode]);

  const togglePokemonEnabled = useCallback((id: string) => {
    setRoster((prev) =>
      prev.map((p) => (p.id === id ? { ...p, enabled: !p.enabled } : p))
    );
  }, []);

  const updatePokemon = useCallback((updated: RosterPokemon) => {
    setRoster((prev) =>
      prev.map((p) => (p.id === updated.id ? updated : p))
    );
  }, []);

  const addCustomPokemon = useCallback((newPoke: RosterPokemon) => {
    setRoster((prev) => [...prev, newPoke]);
  }, []);

  const deleteCustomPokemon = useCallback((id: string) => {
    setRoster((prev) => prev.filter((p) => !(p.id === id && p.isCustom)));
  }, []);

  const resetRoster = useCallback(() => {
    setRoster(DEFAULT_ROSTER);
    try {
      localStorage.removeItem(ROSTER_STORAGE_KEY);
    } catch {
      // Ignore
    }
  }, []);

  const importRosterJson = useCallback((jsonStr: string): { ok: boolean; message: string } => {
    try {
      const parsed = JSON.parse(jsonStr);
      const arr = Array.isArray(parsed) ? parsed : parsed?.roster;
      if (!Array.isArray(arr) || arr.length === 0) {
        return { ok: false, message: 'JSON 格式无效：未找到国家队数组数据' };
      }
      const valid = arr.every(
        (item) =>
          typeof item.id === 'string' &&
          typeof item.nameZh === 'string' &&
          Array.isArray(item.types) &&
          typeof item.teraType === 'string'
      );
      if (!valid) {
        return { ok: false, message: 'JSON 字段缺失：需包含 id、nameZh、types、teraType' };
      }
      const merged = mergeWithDefaultRoster(arr);
      setRoster(merged);
      return { ok: true, message: `成功导入并恢复 ${merged.length} 只档案数据！` };
    } catch (e) {
      return {
        ok: false,
        message: `解析失败：${e instanceof Error ? e.message : '非法 JSON 文本'}`,
      };
    }
  }, []);

  const exportRosterJson = useCallback((): string => {
    return JSON.stringify(
      {
        app: '宝可梦 紫 · 国家队智能选人助手',
        version: 1,
        exportedAt: new Date().toISOString(),
        roster,
      },
      null,
      2
    );
  }, [roster]);

  return {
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
  };
}
