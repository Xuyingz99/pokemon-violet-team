import React, { useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Edit3,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  CapabilityTag,
  PokedexEntry,
  PokemonType,
  RosterPokemon,
  RosterRole,
  TeraType,
} from '../types/pokemon';
import { ALL_POKEMON_TYPES } from '../engine/typeChart';
import { searchPokedex } from '../engine/search';
import { TypeBadge } from './TypeBadge';
import { PokemonAvatar } from './PokemonAvatar';

interface RosterTabProps {
  roster: RosterPokemon[];
  pokedex: PokedexEntry[];
  onToggleEnabled: (id: string) => void;
  onUpdatePokemon: (updated: RosterPokemon) => void;
  onAddCustom: (newPoke: RosterPokemon) => void;
  onDeleteCustom: (id: string) => void;
  onReset: () => void;
  onImportJson: (jsonStr: string) => { ok: boolean; message: string };
  onExportJson: () => string;
}

const ALL_TERA_TYPES: TeraType[] = [...ALL_POKEMON_TYPES, '星晶'];

const ROLE_OPTIONS: { value: RosterRole; label: string }[] = [
  { value: 'physical_attacker', label: '物攻输出' },
  { value: 'special_attacker', label: '特攻输出' },
  { value: 'body_press_tank', label: '物防扑击' },
  { value: 'dedicated_support', label: '专职辅助' },
];

const CAPABILITY_TAG_OPTIONS: { id: CapabilityTag; label: string; desc: string }[] = [
  { id: 'pierce_def_down', label: '穿盾降防', desc: '如酸液炸弹/流光冲激' },
  { id: 'pierce_atk_down', label: '穿盾降攻', desc: '如泼冷水/广域破坏/大声咆哮' },
  { id: 'burn_immune', label: '免疫烧伤', desc: '如火系/热交换/水幕' },
  { id: 'status_immune', label: '免疫异常', desc: '如黄金之躯/清净之盐' },
  { id: 'sleep_terrain', label: '防睡场地', desc: '如电气场地/薄雾场地/草系免粉' },
  { id: 'multi_hit_breaker', label: '必中/多段破盾', desc: '如鼠数儿/迅子利刃/暗冥强击' },
  { id: 'contrary_boost', label: '唱反调自强化', desc: '如唱反调飞叶风暴/星晶爆发' },
];

const CAP_LABEL_MAP: Record<CapabilityTag, string> = {
  pierce_def_down: '穿盾降防',
  pierce_atk_down: '穿盾降攻',
  burn_immune: '免疫烧伤',
  status_immune: '免疫异常',
  sleep_terrain: '防睡场地',
  multi_hit_breaker: '必中/多段破盾',
  contrary_boost: '唱反调自强化',
};

export const RosterTab: React.FC<RosterTabProps> = ({
  roster,
  pokedex,
  onToggleEnabled,
  onUpdatePokemon,
  onAddCustom,
  onDeleteCustom,
  onReset,
  onImportJson,
  onExportJson,
}) => {
  const [filter, setFilter] = useState<'all' | 'physical' | 'special' | 'support'>('all');
  const [editingPoke, setEditingPoke] = useState<RosterPokemon | null>(null);
  const [isAddingNew, setIsAddingNew] = useState(false);
  const [showBackupModal, setShowBackupModal] = useState(false);
  const [backupText, setBackupText] = useState('');
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [dexLookupQuery, setDexLookupQuery] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const enabledCount = useMemo(() => roster.filter((p) => p.enabled).length, [roster]);

  const filteredList = useMemo(() => {
    return roster.filter((p) => {
      if (filter === 'support') return p.role === 'dedicated_support';
      if (filter === 'physical')
        return p.role === 'physical_attacker' || p.role === 'body_press_tank';
      if (filter === 'special') return p.role === 'special_attacker';
      return true;
    });
  }, [roster, filter]);

  const dexMatches = useMemo(
    () => searchPokedex(pokedex, dexLookupQuery, 6),
    [pokedex, dexLookupQuery]
  );

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 2800);
  };

  const openAddModal = () => {
    setIsAddingNew(true);
    setDexLookupQuery('');
    setEditingPoke({
      id: `custom-${Date.now()}`,
      order: roster.length + 1,
      nameZh: '',
      pinyinInitials: '',
      nameEn: 'Custom',
      enabled: true,
      isCustom: true,
      role: 'physical_attacker',
      damageClass: 'physical',
      capabilityTags: [],
      types: ['一般'],
      teraType: '一般',
      ability: '',
      evs: 'HP 252 / 物攻 252',
      item: '贝壳之铃',
      moves: ['', '', '', ''],
      coverageTypes: ['一般'],
      effectiveSpeedScore: 80,
      raidRotation: '强化或削弱 → 攒满太晶珠 → 开启太晶输出',
      npcStrategy: '根据属性克制联防上场',
      shortWarning: '注意规避克制属性',
      notes: ['本地新增队员'],
    });
  };

  const applyDexTemplate = (entry: PokedexEntry) => {
    if (!editingPoke) return;
    const preferSpecial = entry.baseStats.spa > entry.baseStats.atk;
    const mainTera: TeraType = entry.types[0] ?? '一般';
    const defaultAbility = entry.abilities[0] ?? '';

    const autoTags: CapabilityTag[] = [];
    if (
      entry.types.includes('火') ||
      entry.abilities.includes('热交换') ||
      entry.abilities.includes('水幕')
    ) {
      autoTags.push('burn_immune');
    }
    if (
      entry.abilities.includes('黄金之躯') ||
      entry.abilities.includes('清净之盐')
    ) {
      autoTags.push('status_immune');
    }
    if (
      entry.types.includes('草') ||
      entry.abilities.includes('强子引擎') ||
      entry.abilities.includes('电气制造者') ||
      entry.abilities.includes('薄雾制造者')
    ) {
      autoTags.push('sleep_terrain');
    }
    if (entry.abilities.includes('唱反调')) {
      autoTags.push('contrary_boost');
    }

    const nextRole: RosterRole = preferSpecial
      ? 'special_attacker'
      : 'physical_attacker';

    setEditingPoke({
      ...editingPoke,
      nameZh: entry.nameZh,
      pinyinInitials: entry.pinyinInitials,
      nameEn: entry.nameEn,
      types: entry.types,
      teraType: mainTera,
      role: nextRole,
      damageClass: preferSpecial ? 'special' : 'physical',
      usesBodyPress: false,
      capabilityTags: autoTags,
      ability: defaultAbility,
      evs: preferSpecial ? 'HP 252 / 特攻 252' : 'HP 252 / 物攻 252',
      coverageTypes: entry.types,
      effectiveSpeedScore: entry.baseStats.spe,
    });
    setDexLookupQuery('');
  };

  const handleRoleChange = (newRole: RosterRole) => {
    if (!editingPoke) return;
    const damageClass: 'physical' | 'special' =
      newRole === 'special_attacker' || newRole === 'dedicated_support'
        ? 'special'
        : 'physical';
    const defaultEvs =
      newRole === 'body_press_tank'
        ? 'HP 252 / 物防 252'
        : newRole === 'special_attacker'
          ? 'HP 252 / 特攻 252'
          : newRole === 'dedicated_support'
            ? 'HP 252 / 物防或特防 252'
            : 'HP 252 / 物攻 252';

    setEditingPoke({
      ...editingPoke,
      role: newRole,
      damageClass,
      usesBodyPress: newRole === 'body_press_tank',
      evs: editingPoke.isCustom ? defaultEvs : editingPoke.evs,
    });
  };

  const toggleCapTag = (tag: CapabilityTag) => {
    if (!editingPoke) return;
    const cur = editingPoke.capabilityTags ?? [];
    const next = cur.includes(tag)
      ? cur.filter((t) => t !== tag)
      : [...cur, tag];
    setEditingPoke({ ...editingPoke, capabilityTags: next });
  };

  const toggleEditBaseType = (t: PokemonType) => {
    if (!editingPoke) return;
    const cur = editingPoke.types;
    if (cur.includes(t)) {
      if (cur.length > 1) {
        setEditingPoke({ ...editingPoke, types: cur.filter((x) => x !== t) });
      }
    } else if (cur.length < 2) {
      setEditingPoke({ ...editingPoke, types: [...cur, t] });
    } else {
      setEditingPoke({ ...editingPoke, types: [cur[1], t] });
    }
  };

  const handleSaveEdit = () => {
    if (!editingPoke) return;
    if (!editingPoke.nameZh.trim()) {
      showToast('请输入宝可梦名称');
      return;
    }
    const cleanedMoves = editingPoke.moves.map((m) => m.trim() || '待配招');
    const updated: RosterPokemon = {
      ...editingPoke,
      moves: cleanedMoves,
      usesBodyPress: editingPoke.role === 'body_press_tank',
      damageClass:
        editingPoke.role === 'special_attacker' ? 'special' : 'physical',
      coverageTypes: Array.from(
        new Set<TeraType>([editingPoke.teraType, ...editingPoke.types])
      ),
    };
    if (isAddingNew) {
      onAddCustom(updated);
      showToast(`已新增 ${updated.nameZh}（保存在当前设备本地）`);
    } else {
      onUpdatePokemon(updated);
      showToast(`已保存 ${updated.nameZh}`);
    }
    setEditingPoke(null);
    setIsAddingNew(false);
  };

  const handleCopyJson = async () => {
    const json = onExportJson();
    setBackupText(json);
    try {
      await navigator.clipboard.writeText(json);
      showToast('已复制备份 JSON 到剪贴板');
    } catch {
      showToast('已生成 JSON，请全选复制');
    }
  };

  const handleDownloadJson = () => {
    const json = onExportJson();
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pokemon-sv-roster-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('已下载备份文件');
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = String(reader.result ?? '');
      const res = onImportJson(content);
      showToast(res.message);
      if (res.ok) setShowBackupModal(false);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-3 pb-6">
      {toastMsg && (
        <div className="fixed top-14 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-slate-800 text-white dark:bg-slate-100 dark:text-slate-900 text-xs font-medium shadow-md">
          {toastMsg}
        </div>
      )}

      {/* 顶部栏 */}
      <section className="rounded-2xl bg-white dark:bg-[#191d26] border border-slate-200/80 dark:border-slate-800 p-3.5 shadow-[0_1px_3px_rgba(0,0,0,0.03)] space-y-2.5">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              国家队名册（启用 {enabledCount} / 共 {roster.length} 只）
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              自定义修改保存在本机浏览器中，换设备可用备份导入迁移
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={openAddModal}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-slate-800 text-white dark:bg-slate-100 dark:text-slate-900 active:scale-95 transition"
            >
              <Plus className="w-3.5 h-3.5" />
              新增
            </button>
            <button
              type="button"
              onClick={() => {
                setBackupText(onExportJson());
                setShowBackupModal(true);
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200"
            >
              <Download className="w-3.5 h-3.5" />
              备份
            </button>
            <button
              type="button"
              onClick={() => {
                if (window.confirm('确认恢复为初始 23 只默认名单吗？')) {
                  onReset();
                  showToast('已恢复默认 23 只名单');
                }
              }}
              className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 bg-slate-100 dark:bg-slate-800"
              title="恢复默认"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {[
            { id: 'all', label: `全部(${roster.length})` },
            { id: 'physical', label: '物理 / 扑击' },
            { id: 'special', label: '特攻' },
            { id: 'support', label: '辅助' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id as typeof filter)}
              className={`px-3 py-1 rounded-full text-xs font-medium whitespace-nowrap transition ${
                filter === tab.id
                  ? 'bg-slate-800 text-white dark:bg-slate-100 dark:text-slate-900'
                  : 'bg-slate-100 dark:bg-[#12151c] text-slate-600 dark:text-slate-400'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </section>

      {/* 名册卡片列表 */}
      <section className="space-y-2">
        {filteredList.map((poke) => {
          const roleMeta =
            ROLE_OPTIONS.find((r) => r.value === poke.role) ?? ROLE_OPTIONS[0];
          return (
            <div
              key={poke.id}
              className={`rounded-xl border p-3 transition ${
                poke.enabled
                  ? 'bg-white dark:bg-[#191d26] border-slate-200/80 dark:border-slate-800'
                  : 'bg-slate-100/60 dark:bg-[#151820] border-dashed border-slate-300 dark:border-slate-800 opacity-65'
              }`}
            >
              <div className="flex items-start gap-3">
                <PokemonAvatar
                  rosterId={poke.id}
                  nameZh={poke.nameZh}
                  size="md"
                />

                <div className="flex-1 min-w-0 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                      <span className="text-xs font-mono text-slate-400">
                        #{poke.order}
                      </span>
                      <span className="font-bold text-sm text-slate-900 dark:text-white">
                        {poke.nameZh}
                      </span>
                      {poke.types.map((t) => (
                        <TypeBadge key={t} type={t} size="xs" />
                      ))}
                      <TypeBadge type={poke.teraType} isTera size="xs" />
                      <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                        {roleMeta.label}
                      </span>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setIsAddingNew(false);
                          setEditingPoke({
                            ...poke,
                            moves: [...poke.moves],
                            capabilityTags: [...(poke.capabilityTags ?? [])],
                          });
                        }}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                        title="编辑"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>

                      {poke.isCustom && (
                        <button
                          type="button"
                          onClick={() => {
                            if (window.confirm(`确定删除 ${poke.nameZh} 吗？`)) {
                              onDeleteCustom(poke.id);
                            }
                          }}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600"
                          title="删除"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}

                      <button
                        type="button"
                        role="switch"
                        aria-checked={poke.enabled}
                        onClick={() => onToggleEnabled(poke.id)}
                        className={`relative inline-flex h-5 w-9 shrink-0 rounded-full border-2 border-transparent transition-colors duration-200 ${
                          poke.enabled
                            ? 'bg-emerald-600/85'
                            : 'bg-slate-300 dark:bg-slate-700'
                        }`}
                      >
                        <span
                          className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow transition duration-200 ${
                            poke.enabled ? 'translate-x-4' : 'translate-x-0'
                          }`}
                        />
                      </button>
                    </div>
                  </div>

                  {poke.capabilityTags && poke.capabilityTags.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {poke.capabilityTags.map((ct) => (
                        <span
                          key={ct}
                          className="px-1.5 py-0.5 rounded bg-slate-100/90 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 text-[10px]"
                        >
                          {CAP_LABEL_MAP[ct] ?? ct}
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="text-[11px] text-slate-500 dark:text-slate-400 flex flex-wrap gap-x-2.5 gap-y-0.5">
                    <span>特性：{poke.ability}</span>
                    <span>努力值：{poke.evs}</span>
                    <span>道具：{poke.item}</span>
                  </div>

                  <div className="text-xs text-slate-600 dark:text-slate-300 truncate">
                    配招：{poke.moves.join(' · ')}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </section>

      {/* 编辑 / 新增弹窗 */}
      {editingPoke && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[1px] flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-t-2xl sm:rounded-2xl bg-white dark:bg-[#191d26] p-4 space-y-3 shadow-xl border border-slate-200/80 dark:border-slate-800">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
              <h3 className="font-bold text-sm">
                {isAddingNew ? '新增队员' : `编辑 · ${editingPoke.nameZh}`}
              </h3>
              <button
                type="button"
                onClick={() => setEditingPoke(null)}
                className="p-1 text-slate-400"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {isAddingNew && (
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  从图鉴检索自动填入基础属性与特性：
                </label>
                <input
                  type="text"
                  value={dexLookupQuery}
                  onChange={(e) => setDexLookupQuery(e.target.value)}
                  placeholder="输入中文或简拼查找 (如 波荡水 / 风妖精)..."
                  className="w-full px-3 py-2 rounded-lg text-xs bg-slate-100 dark:bg-[#12151c] border border-slate-200 dark:border-slate-700 focus:outline-none"
                />
                {dexMatches.length > 0 && (
                  <div className="flex flex-wrap gap-1 pt-1">
                    {dexMatches.map((d) => (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => applyDexTemplate(d)}
                        className="px-2 py-1 rounded bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs font-medium"
                      >
                        {d.nameZh} ({d.types.join('/')})
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div className="grid grid-cols-2 gap-2 text-xs">
              <div>
                <label className="font-medium text-slate-600 dark:text-slate-400 block mb-1">
                  名称
                </label>
                <input
                  type="text"
                  value={editingPoke.nameZh}
                  onChange={(e) =>
                    setEditingPoke({ ...editingPoke, nameZh: e.target.value })
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-[#12151c]"
                />
              </div>
              <div>
                <label className="font-medium text-slate-600 dark:text-slate-400 block mb-1">
                  角色定位
                </label>
                <select
                  value={editingPoke.role}
                  onChange={(e) => handleRoleChange(e.target.value as RosterRole)}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-[#12151c]"
                >
                  {ROLE_OPTIONS.map((r) => (
                    <option key={r.value} value={r.value}>
                      {r.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="text-xs space-y-1">
              <label className="font-medium text-slate-600 dark:text-slate-400 block">
                原属性（{editingPoke.types.join(' / ')}，最多 2 个）
              </label>
              <div className="flex flex-wrap gap-1">
                {ALL_POKEMON_TYPES.map((t) => {
                  const active = editingPoke.types.includes(t);
                  return (
                    <button
                      key={t}
                      type="button"
                      onClick={() => toggleEditBaseType(t)}
                      className={`px-2 py-0.5 rounded text-[11px] font-medium transition ${
                        active
                          ? 'bg-slate-800 text-white dark:bg-slate-200 dark:text-slate-900'
                          : 'bg-slate-100 dark:bg-[#12151c] text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {t}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <div>
                <label className="font-medium text-slate-600 dark:text-slate-400 block mb-1">
                  太晶属性
                </label>
                <select
                  value={editingPoke.teraType}
                  onChange={(e) =>
                    setEditingPoke({
                      ...editingPoke,
                      teraType: e.target.value as TeraType,
                    })
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-[#12151c]"
                >
                  {ALL_TERA_TYPES.map((t) => (
                    <option key={t} value={t}>
                      太晶{t}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="font-medium text-slate-600 dark:text-slate-400 block mb-1">
                  特性
                </label>
                <input
                  type="text"
                  value={editingPoke.ability}
                  onChange={(e) =>
                    setEditingPoke({ ...editingPoke, ability: e.target.value })
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-[#12151c]"
                />
              </div>
            </div>

            <div className="text-xs space-y-1.5">
              <label className="font-medium text-slate-600 dark:text-slate-400 block">
                特性与技能标签
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                {CAPABILITY_TAG_OPTIONS.map((opt) => {
                  const checked = editingPoke.capabilityTags?.includes(opt.id) ?? false;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => toggleCapTag(opt.id)}
                      className={`p-2 rounded-lg border text-left transition ${
                        checked
                          ? 'border-slate-700 bg-slate-100 dark:border-slate-300 dark:bg-slate-800 text-slate-900 dark:text-slate-100'
                          : 'border-slate-200/80 dark:border-slate-800 bg-slate-50/60 dark:bg-[#12151c] text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      <div className="font-semibold flex items-center justify-between">
                        <span>{opt.label}</span>
                        {checked && <Check className="w-3.5 h-3.5" />}
                      </div>
                      <div className="text-[10px] opacity-75 truncate">{opt.desc}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <div>
                <label className="font-medium text-slate-600 dark:text-slate-400 block mb-1">
                  努力值
                </label>
                <input
                  type="text"
                  value={editingPoke.evs}
                  onChange={(e) =>
                    setEditingPoke({ ...editingPoke, evs: e.target.value })
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-[#12151c]"
                />
              </div>
              <div>
                <label className="font-medium text-slate-600 dark:text-slate-400 block mb-1">
                  携带道具
                </label>
                <input
                  type="text"
                  value={editingPoke.item}
                  onChange={(e) =>
                    setEditingPoke({ ...editingPoke, item: e.target.value })
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-[#12151c]"
                />
              </div>
            </div>

            <div className="text-xs space-y-1">
              <label className="font-medium text-slate-600 dark:text-slate-400 block">
                4 个配招
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                {[0, 1, 2, 3].map((idx) => (
                  <input
                    key={idx}
                    type="text"
                    value={editingPoke.moves[idx] ?? ''}
                    placeholder={`招式 ${idx + 1}`}
                    onChange={(e) => {
                      const next = [...editingPoke.moves];
                      next[idx] = e.target.value;
                      setEditingPoke({ ...editingPoke, moves: next });
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-[#12151c]"
                  />
                ))}
              </div>
            </div>

            <div className="text-xs">
              <label className="font-medium text-slate-600 dark:text-slate-400 block mb-1">
                简要备注
              </label>
              <input
                type="text"
                value={editingPoke.shortWarning}
                onChange={(e) =>
                  setEditingPoke({ ...editingPoke, shortWarning: e.target.value })
                }
                className="w-full px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-[#12151c]"
              />
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingPoke(null)}
                className="flex-1 py-2.5 rounded-xl text-xs font-medium bg-slate-100 dark:bg-slate-800"
              >
                取消
              </button>
              <button
                type="button"
                onClick={handleSaveEdit}
                className="flex-1 py-2.5 rounded-xl text-xs font-medium bg-slate-800 text-white dark:bg-slate-100 dark:text-slate-900 inline-flex items-center justify-center gap-1"
              >
                <Check className="w-4 h-4" />
                保存
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 备份 / 恢复弹窗 */}
      {showBackupModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[1px] flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full max-w-md rounded-t-2xl sm:rounded-2xl bg-white dark:bg-[#191d26] p-4 space-y-3 shadow-xl border border-slate-200/80 dark:border-slate-800">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
              <h3 className="font-bold text-sm">备份与恢复</h3>
              <button
                type="button"
                onClick={() => setShowBackupModal(false)}
                className="p-1 text-slate-400"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              微信内可直接点击「复制 JSON」存入收藏笔记；换手机或清缓存后粘贴回来点击「恢复数据」即可。
            </p>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleCopyJson}
                className="py-2 px-3 rounded-xl text-xs font-medium bg-slate-800 text-white dark:bg-slate-100 dark:text-slate-900 inline-flex items-center justify-center gap-1.5"
              >
                <Copy className="w-3.5 h-3.5" />
                复制 JSON
              </button>
              <button
                type="button"
                onClick={handleDownloadJson}
                className="py-2 px-3 rounded-xl text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 inline-flex items-center justify-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                下载文件
              </button>
            </div>

            <textarea
              rows={6}
              value={backupText}
              onChange={(e) => setBackupText(e.target.value)}
              placeholder="在此粘贴备份的 JSON 文本..."
              className="w-full p-2.5 rounded-xl text-[11px] font-mono bg-slate-100 dark:bg-[#12151c] border border-slate-200 dark:border-slate-700 focus:outline-none"
            />

            <div className="grid grid-cols-2 gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleFileUpload}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="py-2.5 px-3 rounded-xl text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 inline-flex items-center justify-center gap-1.5"
              >
                <Upload className="w-3.5 h-3.5" />
                从文件导入
              </button>
              <button
                type="button"
                onClick={() => {
                  const res = onImportJson(backupText);
                  showToast(res.message);
                  if (res.ok) setShowBackupModal(false);
                }}
                className="py-2.5 px-3 rounded-xl text-xs font-medium bg-emerald-600 text-white inline-flex items-center justify-center gap-1.5"
              >
                <Check className="w-3.5 h-3.5" />
                恢复数据
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
