import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const TERA_DIR = path.resolve(__dirname, '../public/types/tera');
fs.mkdirSync(TERA_DIR, { recursive: true });

const MAP = {
  1: 'normal', 2: 'fighting', 3: 'flying', 4: 'poison', 5: 'ground', 6: 'rock',
  7: 'bug', 8: 'ghost', 9: 'steel', 10: 'fire', 11: 'water', 12: 'grass',
  13: 'electric', 14: 'psychic', 15: 'ice', 16: 'dragon', 17: 'dark', 18: 'fairy', 19: 'stellar',
};

async function main() {
  await Promise.all(
    Object.entries(MAP).map(async ([id, slug]) => {
      const r = await fetch(
        `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/types/generation-ix/scarlet-violet/small/Tera/${id}.png`
      );
      if (r.ok) {
        fs.writeFileSync(path.join(TERA_DIR, `${slug}.png`), Buffer.from(await r.arrayBuffer()));
      }
    })
  );
  console.log('Downloaded all 19 official SV Tera Gem icons into public/types/tera/*.png');
}

main().catch(console.error);
