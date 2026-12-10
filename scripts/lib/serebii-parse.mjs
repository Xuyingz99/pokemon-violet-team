// Serebii《朱/紫》单宠页面「Locations」表解析器
// 输出：{ base:{S,V}, ttm:{S,V}, tid:{S,V}, biomes:{paldea,kitakami,terarium}, locTables:n }
// 每个单元 cell = { areas:[], fixed:[], raids:[], texts:[] }（均为 Serebii 原文英文）

const ENT = { '&eacute;': 'é', '&amp;': '&', '&nbsp;': ' ', '&#8212;': '—', '&quot;': '"', '&#39;': "'", '&apos;': "'" };
function decode(s) {
  return s.replace(/&[a-z#0-9]+;/gi, (m) => ENT[m] ?? m);
}
function stripTags(s) {
  return decode(s.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
}

export function parseCell(inner) {
  const cell = { areas: [], fixed: [], raids: [], texts: [] };
  const parts = inner.split(/<br\s*\/?>/i);
  for (const part of parts) {
    const links = [...part.matchAll(/<a [^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/gi)].map(
      (m) => ({ href: m[1], text: stripTags(m[2]) })
    );
    const plain = stripTags(part);
    if (!plain) continue;
    if (/^Fixed:/i.test(plain)) {
      cell.fixed.push(...links.map((l) => l.text));
    } else if (/^Tera Raid Battles:/i.test(plain)) {
      cell.raids.push(...links.map((l) => l.text));
    } else if (links.length && links.every((l) => /\/pokearth\//.test(l.href))) {
      cell.areas.push(...links.map((l) => l.text));
    } else {
      cell.texts.push(plain);
    }
  }
  return cell;
}

export function parseLocationTable(html) {
  const clean = html
    .replace(/<script[\s\S]*?<\/script>/g, '')
    .replace(/<style[\s\S]*?<\/style>/g, '');
  const locTables = (clean.match(/<a name="location"><\/a>/g) ?? []).length;
  const s = clean.indexOf('<a name="location"></a>');
  const out = {
    base: {},
    ttm: {},
    tid: {},
    biomes: {},
    locTables,
    found: s >= 0,
  };
  if (s < 0) return out;
  const e = clean.indexOf('</table>', s);
  const table = clean.slice(s, e);
  const rows = [...table.matchAll(/<tr>([\s\S]*?)<\/tr>/gi)].map((m) => m[1]);
  let cur = 'base';
  let left = 0;
  for (const row of rows) {
    if (/class="fooevo"/.test(row)) continue;
    if (/class="fooza/.test(row)) continue;
    const bio = row.match(/class="fooblack"[^>]*>([^<]*)<\/td>\s*<td class="fooinfo"[^>]*>([\s\S]*?)<\/td>/i);
    if (bio) {
      const label = stripTags(bio[1]);
      const vals = stripTags(bio[2]).split(/,\s*/).filter(Boolean);
      if (/Paldea/i.test(label)) out.biomes.paldea = vals;
      else if (/Kitakami/i.test(label)) out.biomes.kitakami = vals;
      else if (/Terarium/i.test(label)) out.biomes.terarium = vals;
      continue;
    }
    const lab = row.match(/<td class="(ttm|tid)"/);
    if (lab) {
      cur = lab[1];
      left = 2;
    }
    const ver = row.match(/<td class="(scarlet|violet)"[^>]*>[^<]*<\/td>\s*<td class="fooinfo"[^>]*>([\s\S]*?)<\/td>/i);
    if (!ver) continue;
    const v = ver[1] === 'scarlet' ? 'S' : 'V';
    out[cur][v] = parseCell(ver[2]);
    if (left > 0) {
      left--;
      if (left === 0) cur = 'base';
    }
  }
  return out;
}

export function stripForText(s) {
  return stripTags(s);
}
