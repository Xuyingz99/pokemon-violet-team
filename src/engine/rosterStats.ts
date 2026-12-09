import pokedexData from '../data/pokedex_sv.json';
import { BaseStats, NpcPokemon, PokedexEntry, RosterPokemon } from '../types/pokemon';
import { BUILTIN_ROSTER_SPRITE_ID } from '../components/PokemonAvatar';

/**
 * 统一的图鉴种族值解析：任何队员（内置 / 用户自建 / 厄诡椪面具展开形态）与 NPC 敌方宝可梦
 * 都能稳定拿到官方六维种族值，供太晶坑与 NPC 对战引擎做物特耐久、反伤及克制判定。
 */
const DEX = pokedexData as PokedexEntry[];
const BY_SPRITE = new Map<number, PokedexEntry>();
const BY_NAME = new Map<string, PokedexEntry>();
for (const e of DEX) {
  if (!BY_SPRITE.has(e.spriteId)) BY_SPRITE.set(e.spriteId, e);
  if (!BY_NAME.has(e.nameZh)) BY_NAME.set(e.nameZh, e);
}

const NAME_ALIAS: Record<string, string> = {
  水露露: '玛力露丽',
  闪光玛力露丽: '玛力露丽',
  最强烈咬陆鲨: '烈咬陆鲨',
  一击流武道熊师: '武道熊师',
  三只一家鼠: '一家鼠',
  闪光钢铠鸦: '钢铠鸦',
  伽勒尔呆呆王: '呆呆王(伽勒尔的样子)',
  赫月月月熊: '赫月月月熊',
  洗翠黏美龙: '黏美龙(洗翠的样子)',
};

function lookupByName(rawName: string): PokedexEntry | undefined {
  const clean = rawName.trim();
  const base = clean.replace(/[（(].*$/, '').trim();
  const mapped = NAME_ALIAS[clean] ?? NAME_ALIAS[base] ?? base.replace(/^闪光|^最强/, '');
  return (
    BY_NAME.get(clean) ??
    BY_NAME.get(mapped) ??
    DEX.find((d) => mapped.length >= 2 && d.nameZh.startsWith(mapped))
  );
}

export function getRosterBaseStats(p: RosterPokemon): BaseStats | null {
  const baseId = p.id.startsWith('ogerpon') ? 'ogerpon-teal' : p.id;
  const sid = p.spriteId ?? BUILTIN_ROSTER_SPRITE_ID[p.id] ?? BUILTIN_ROSTER_SPRITE_ID[baseId];
  const bySprite = sid ? BY_SPRITE.get(sid) : undefined;
  return (bySprite ?? lookupByName(p.nameZh))?.baseStats ?? null;
}

export function getNpcBaseStats(p: NpcPokemon): BaseStats | null {
  const bySprite = p.spriteId ? BY_SPRITE.get(p.spriteId) : undefined;
  return (bySprite ?? lookupByName(p.nameZh))?.baseStats ?? null;
}

/** 先制招式（无视速度线抢先出手，不含需场地前提的青草滑梯） */
const PRIORITY_MOVES = [
  '子弹拳',
  '神速',
  '水流喷射',
  '冰砾',
  '影子偷袭',
  '真空波',
  '电光一闪',
  '突袭',
  '音速拳',
  '飞水手里剑',
  '迅雷',
];

export function hasPriorityAttack(p: RosterPokemon): boolean {
  return p.moves.some((m) => PRIORITY_MOVES.some((pm) => m.includes(pm)));
}

/** 附带降能力效果的招式（会反向触发对手唱反调/好胜/不服输） */
const DROP_ATTACK_MOVES = [
  '猛扑',
  '魔法火焰',
  '大声咆哮',
  '广域破坏',
  '泼冷水',
  '虫之抵抗',
  '灵魂冲击',
  '酸液炸弹',
  '琉光冲激',
  '流光冲激',
  '冰冻之风',
  '重踏',
];
const DROP_STATUS_MOVES = ['刺耳声', '金属音', '假哭', '撒娇'];

export function getAntiDropClashingMoves(p: RosterPokemon): {
  attackDrops: string[];
  statusDrops: string[];
} {
  const attackDrops: string[] = [];
  const statusDrops: string[] = [];
  for (const raw of p.moves) {
    for (const part of raw.split('/').map((s) => s.trim())) {
      if (DROP_ATTACK_MOVES.some((m) => part.includes(m))) attackDrops.push(part);
      else if (DROP_STATUS_MOVES.some((m) => part.includes(m))) statusDrops.push(part);
    }
  }
  return { attackDrops, statusDrops };
}
