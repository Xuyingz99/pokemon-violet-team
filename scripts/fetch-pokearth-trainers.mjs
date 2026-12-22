// 从 Serebii Pokéarth 下载帕底亚/北上乡/蓝莓学园所有区域页面 + 鬼面组专页
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const OUT = path.join(ROOT, 'scratch', 'trainers', 'pages');
fs.mkdirSync(OUT, { recursive: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const regions = ['paldea', 'kitakami', 'terarium'];
const tasks = [];
for (const reg of regions) {
  const idxHtml = fs.readFileSync(path.join(ROOT, 'scratch', 'trainers', `${reg}_index.shtml`), 'utf8');
  const hrefs = [...new Set([...idxHtml.matchAll(new RegExp(`/pokearth/${reg}/[a-z0-9_'-]+\\.shtml`, 'gi'))].map((m) => m[0]))]
    .filter((u) => !u.endsWith('/index.shtml'));
  for (const href of hrefs) tasks.push({ reg, href });
}
console.log('Total Pokéarth area pages:', tasks.length);

let done = 0;
let idx = 0;
const failed = [];
await Promise.all(
  Array.from({ length: 4 }, async () => {
    while (idx < tasks.length) {
      const t = tasks[idx++];
      const slug = path.basename(t.href);
      const outPath = path.join(OUT, `${t.reg}__${slug}`);
      if (fs.existsSync(outPath)) {
        done++;
        continue;
      }
      const url = `https://www.serebii.net${t.href}`;
      let ok = false;
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          const r = await fetch(url);
          if (!r.ok) throw new Error(`HTTP ${r.status}`);
          fs.writeFileSync(outPath, await r.text(), 'utf8');
          ok = true;
          break;
        } catch (e) {
          await sleep(400 * (attempt + 1));
        }
      }
      if (!ok) failed.push(url);
      done++;
      await sleep(100);
    }
  })
);
console.log('Downloaded:', done, 'Failed:', failed);
