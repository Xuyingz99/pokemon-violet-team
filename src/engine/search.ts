import { PokedexEntry, NpcTrainer } from '../types/pokemon';

/**
 * 支持简体中文模糊匹配 + 拼音首字母简拼匹配（含多别名简拼）+ 英文名/图鉴号检索
 * 例如输入 "txw" 或 "天蝎" 秒出 "天蝎王"，输入 "lyls" 秒出 "烈咬陆鲨"，输入 "xcnml" 秒出 "黏美龙(洗翠的样子)"
 */
export function searchPokedex(
  entries: PokedexEntry[],
  rawQuery: string,
  limit = 12
): PokedexEntry[] {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return [];

  const scored: { entry: PokedexEntry; score: number }[] = [];

  for (const entry of entries) {
    const zh = entry.nameZh.toLowerCase();
    const pyList = entry.pinyinInitials.toLowerCase().split(',');
    const en = entry.nameEn.toLowerCase();
    const dexStr = String(entry.dexNum);

    let score = 0;

    if (zh === q || pyList.some((py) => py === q)) {
      score = 100;
    } else if (zh.startsWith(q)) {
      score = 92 - Math.min(zh.length, 10);
    } else if (pyList.some((py) => py.startsWith(q))) {
      const bestLen = Math.min(...pyList.filter((py) => py.startsWith(q)).map((p) => p.length));
      score = 84 - Math.min(bestLen, 10);
    } else if (zh.includes(q)) {
      score = 72 - zh.indexOf(q);
    } else if (pyList.some((py) => py.includes(q))) {
      score = 62;
    } else if (en.startsWith(q)) {
      score = 50;
    } else if (dexStr === q) {
      score = 48;
    } else if (en.includes(q)) {
      score = 35;
    }

    if (score > 0) {
      scored.push({ entry, score });
    }
  }

  scored.sort((a, b) => b.score - a.score || a.entry.dexNum - b.entry.dexNum);
  return scored.slice(0, limit).map((s) => s.entry);
}

/**
 * NPC 列表搜索（支持中文姓名、常见同音别名如“紫芋”->“紫竽”、头衔、简拼、使用宝可梦名检索）
 */
export function filterNpcs(
  trainers: NpcTrainer[],
  category: string,
  rawQuery: string
): NpcTrainer[] {
  const q = rawQuery.trim().toLowerCase();
  const normalizedQ = q.replace(/紫芋/g, '紫竽');
  return trainers.filter((t) => {
    if (category === 'blueberry') {
      if (t.category !== 'bb_elite4' && t.category !== 'bb_core') return false;
    } else if (category !== 'all' && t.category !== category) return false;
    if (!q) return true;
    if (t.nameZh.toLowerCase().includes(q) || t.nameZh.toLowerCase().includes(normalizedQ)) {
      return true;
    }
    if (t.aliases?.some((a) => a.toLowerCase().includes(q))) return true;
    if (
      t.pinyinInitials
        .toLowerCase()
        .split(',')
        .some((py) => py.includes(q))
    ) {
      return true;
    }
    if (t.title.toLowerCase().includes(q)) return true;
    if (t.subGroup && t.subGroup.toLowerCase().includes(q)) return true;
    if (t.team.some((p) => p.nameZh.toLowerCase().includes(q))) return true;
    return false;
  });
}
