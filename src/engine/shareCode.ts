import movesData from '../data/moves_sv.json';
import pokedexData from '../data/pokedex_sv.json';
import { DEFAULT_ROSTER } from '../data/roster_default';
import { SV_HELD_ITEMS } from '../data/items_sv';
import {
  OgerponMaskMode,
  PokedexEntry,
  PokemonType,
  RosterPokemon,
  TeraType,
} from '../types/pokemon';
import { ALL_POKEMON_TYPES } from './typeChart';
import { MoveEntry, autoInferRosterBuild } from './moveIntelligence';
import type { RosterSource } from '../store/useAppStore';

export const SHARE_CODE_PREFIX = 'SVT1:';
const AUTHOR_PASSCODE = '1120210798';
const HEADER_MAGIC = 0xa7;
const CODEC_VERSION = 1;
const MAX_TEAM_SIZE = 180;

const ALL_TERA_LIST: TeraType[] = [...ALL_POKEMON_TYPES, '星晶'];
const TERA_TO_IDX = new Map<TeraType, number>(
  ALL_TERA_LIST.map((t, i) => [t, i])
);

const NATURES_LIST = [
  '固执',
  '内敛',
  '爽朗',
  '胆小',
  '淘气',
  '大胆',
  '慎重',
  '温和',
  '勇敢',
  '冷静',
  '悠闲',
  '狂妄',
  '开朗',
  '急躁',
  '天真',
  '怕寂寞',
  '调皮',
  '马虎',
  '稳重',
  '温顺',
  '勤奋',
  '坦率',
  '害羞',
  '浮躁',
  '认真',
];
const NATURE_TO_IDX = new Map<string, number>(
  NATURES_LIST.map((n, i) => [n, i])
);

const EV_SPREAD_DICT = [
  '暂未分配（自然成长）',
  'HP 252 / 物攻 252',
  'HP 252 / 特攻 252',
  'HP 252 / 物防 252',
  'HP 252 / 特防 252',
  '物攻 252 / 速度 252',
  '特攻 252 / 速度 252',
  '物防 252 / 特防 252',
  'HP 252 / 速度 252',
  '物攻 252 / 物防 252',
  '特攻 252 / 物防 252',
];
const EV_TO_IDX = new Map<string, number>(
  EV_SPREAD_DICT.map((e, i) => [e, i])
);

const OGERPON_MASK_LIST: (OgerponMaskMode | '')[] = [
  '',
  'auto',
  'teal',
  'wellspring',
  'hearthflame',
  'cornerstone',
];

// 物种字典：全图鉴 779 项 + 特殊形态立绘（如三只一家鼠 10257）
const EXTRA_SPECIES: PokedexEntry[] = [
  {
    id: 'maushold-three',
    dexNum: 925,
    spriteId: 10257,
    nameZh: '三只一家鼠',
    pinyinInitials: 'szyjs',
    nameEn: 'Maushold-Family of Three',
    types: ['一般'],
    baseStats: { hp: 74, atk: 75, def: 70, spa: 65, spd: 75, spe: 111 },
    abilities: ['友情防守', '颊囊', '技术高手'],
    hiddenAbility: '技术高手',
  },
];

const SPECIES_LIST: PokedexEntry[] = [
  ...(pokedexData as PokedexEntry[]),
  ...EXTRA_SPECIES,
];
const SPECIES_IDX_BY_SPRITE = new Map<number, number>();
const SPECIES_IDX_BY_NAME = new Map<string, number>();
SPECIES_LIST.forEach((entry, idx) => {
  if (!SPECIES_IDX_BY_SPRITE.has(entry.spriteId)) {
    SPECIES_IDX_BY_SPRITE.set(entry.spriteId, idx);
  }
  if (!SPECIES_IDX_BY_NAME.has(entry.nameZh)) {
    SPECIES_IDX_BY_NAME.set(entry.nameZh, idx);
  }
});

// 玩家常用简称形态对应标准物种别名（避免落入长 UTF-8 字符串）
const SHORT_VARIANT_DISPLAY_BY_SPRITE: Record<number, string> = {
  184: '水露露',
  892: '一击流武道熊师',
  10172: '伽勒尔呆呆王',
  10242: '洗翠黏美龙',
  10276: '太乐巴戈斯',
};

// 携带道具字典（最多 127 项，第 127 号留作自定义字符串转义）
const ITEM_DICT: string[] = [];
const ITEM_TO_IDX = new Map<string, number>();
for (const name of [
  ...SV_HELD_ITEMS.map((i) => i.name),
  '剩饭',
  '四面具可换',
  '贝壳之铃（联机可换节拍器）',
  '',
]) {
  if (!ITEM_TO_IDX.has(name) && ITEM_DICT.length < 126) {
    ITEM_TO_IDX.set(name, ITEM_DICT.length);
    ITEM_DICT.push(name);
  }
}

// 招式字典（886 官方招式 + 常用特殊文案，最多 1022 项）
const MOVE_DICT: string[] = [];
const MOVE_TO_IDX = new Map<string, number>();
for (const name of [
  ...(movesData as MoveEntry[]).map((m) => m.name),
  '太晶星晶爆发',
  '铠农炮',
  '待补充',
  '',
]) {
  if (!MOVE_TO_IDX.has(name) && MOVE_DICT.length < 1022) {
    MOVE_TO_IDX.set(name, MOVE_DICT.length);
    MOVE_DICT.push(name);
  }
}

const UTF8_ENC = new TextEncoder();
const UTF8_DEC = new TextDecoder();

class BitWriter {
  private bytes: number[] = [];
  private curByte = 0;
  private bitPos = 0;

  writeBits(val: number, bits: number): void {
    for (let i = bits - 1; i >= 0; i--) {
      const b = (val >>> i) & 1;
      this.curByte = (this.curByte << 1) | b;
      this.bitPos++;
      if (this.bitPos === 8) {
        this.bytes.push(this.curByte);
        this.curByte = 0;
        this.bitPos = 0;
      }
    }
  }

  writeString(str: string): void {
    const raw = UTF8_ENC.encode(str);
    const len = Math.min(255, raw.length);
    this.writeBits(len, 8);
    for (let i = 0; i < len; i++) {
      this.writeBits(raw[i], 8);
    }
  }

  finishWithCrc16(): Uint8Array {
    if (this.bitPos > 0) {
      this.bytes.push(this.curByte << (8 - this.bitPos));
      this.curByte = 0;
      this.bitPos = 0;
    }
    const crc = computeCrc16(this.bytes);
    this.bytes.push((crc >>> 8) & 0xff, crc & 0xff);
    return new Uint8Array(this.bytes);
  }
}

class BitReader {
  private byteIdx = 0;
  private bitIdx = 0;

  constructor(private readonly data: Uint8Array) {}

  readBits(bits: number): number {
    let val = 0;
    for (let i = 0; i < bits; i++) {
      if (this.byteIdx >= this.data.length) {
        throw new Error('口令码长度不完整或已被截断');
      }
      const b = (this.data[this.byteIdx] >>> (7 - this.bitIdx)) & 1;
      val = (val << 1) | b;
      this.bitIdx++;
      if (this.bitIdx === 8) {
        this.bitIdx = 0;
        this.byteIdx++;
      }
    }
    return val;
  }

  readString(): string {
    const len = this.readBits(8);
    const buf = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
      buf[i] = this.readBits(8);
    }
    return UTF8_DEC.decode(buf);
  }
}

function computeCrc16(bytes: ArrayLike<number>): number {
  let crc = 0xffff;
  for (let i = 0; i < bytes.length; i++) {
    crc ^= bytes[i] << 8;
    for (let b = 0; b < 8; b++) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return crc;
}

function toBase64Url(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(b64url: string): Uint8Array {
  const std = b64url.replace(/-/g, '+').replace(/_/g, '/');
  const pad = std.length % 4 === 0 ? '' : '='.repeat(4 - (std.length % 4));
  const bin = atob(std + pad);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    out[i] = bin.charCodeAt(i);
  }
  return out;
}

function resolveSpeciesIndex(poke: RosterPokemon): number {
  if (poke.spriteId !== undefined) {
    const bySprite = SPECIES_IDX_BY_SPRITE.get(poke.spriteId);
    if (bySprite !== undefined) return bySprite;
  }
  const cleanName = poke.nameZh.replace(/^闪光|^最强/, '').trim();
  const byExact =
    SPECIES_IDX_BY_NAME.get(poke.nameZh.trim()) ??
    SPECIES_IDX_BY_NAME.get(cleanName);
  if (byExact !== undefined) return byExact;
  return 1023;
}

/**
 * 将队伍列表编码为紧凑字典口令码（格式：SVT1:<Base64URL>）
 */
export function encodeTeamShareCode(
  roster: RosterPokemon[],
  rosterSource: RosterSource = 'custom'
): string {
  const list = roster
    .filter((p) => !p.isReserveTemplate)
    .slice(0, MAX_TEAM_SIZE);
  const w = new BitWriter();

  // Header: 8b magic + 4b version + 1b source + 3b reserved + 8b count
  w.writeBits(HEADER_MAGIC, 8);
  w.writeBits(CODEC_VERSION, 4);
  w.writeBits(rosterSource === 'author' ? 1 : 0, 1);
  w.writeBits(0, 3);
  w.writeBits(list.length, 8);

  for (const poke of list) {
    const specIdx = resolveSpeciesIndex(poke);
    w.writeBits(specIdx, 10);

    let spec: PokedexEntry | null = null;
    if (specIdx === 1023) {
      w.writeString(poke.nameZh);
      w.writeBits(Math.max(0, Math.min(65535, poke.spriteId ?? 0)), 16);
      const tCount = poke.types.length >= 2 ? 2 : 1;
      w.writeBits(tCount - 1, 1);
      for (let i = 0; i < tCount; i++) {
        w.writeBits(TERA_TO_IDX.get(poke.types[i]) ?? 0, 5);
      }
    } else {
      spec = SPECIES_LIST[specIdx];
      // 2-bit nameMode: 0=原名, 1=闪光+原名, 2=最强+原名或常见短译名, 3=自定义名称
      const trimmedName = poke.nameZh.trim();
      const shortVariant = SHORT_VARIANT_DISPLAY_BY_SPRITE[spec.spriteId];
      if (trimmedName === spec.nameZh) {
        w.writeBits(0, 2);
      } else if (trimmedName === `闪光${spec.nameZh}`) {
        w.writeBits(1, 2);
      } else if (
        trimmedName === `最强${spec.nameZh}` ||
        (shortVariant && trimmedName === shortVariant)
      ) {
        w.writeBits(2, 2);
      } else {
        w.writeBits(3, 2);
        w.writeString(trimmedName);
      }
    }

    // Flags: enabled(1) + isShiny(1) + isLv100(1) + hasNature(1)
    const lv = Math.max(1, Math.min(100, Math.round(poke.level ?? 100)));
    const isLv100 = lv === 100;
    const nat = (poke.nature ?? '').trim();
    const hasNature = nat.length > 0;

    w.writeBits(poke.enabled ? 1 : 0, 1);
    w.writeBits(poke.isShiny ? 1 : 0, 1);
    w.writeBits(isLv100 ? 1 : 0, 1);
    w.writeBits(hasNature ? 1 : 0, 1);

    if (!isLv100) {
      w.writeBits(lv, 7);
    }
    if (hasNature) {
      const natIdx = NATURE_TO_IDX.get(nat);
      if (natIdx !== undefined) {
        w.writeBits(natIdx, 5);
      } else {
        w.writeBits(31, 5);
        w.writeString(nat);
      }
    }

    // Ogerpon mask mode (only written if spriteId === 1017)
    if (spec && spec.spriteId === 1017) {
      const mIdx = Math.max(
        0,
        OGERPON_MASK_LIST.indexOf(poke.ogerponMaskMode ?? '')
      );
      w.writeBits(mIdx, 3);
    }

    // Tera Type (5 bits)
    w.writeBits(TERA_TO_IDX.get(poke.teraType) ?? 0, 5);

    // Ability (2 bits: 0..2 = spec.abilities[i], 3 = special/custom)
    const ab = poke.ability.trim();
    const abIdx = spec ? spec.abilities.indexOf(ab) : -1;
    if (abIdx >= 0 && abIdx <= 2) {
      w.writeBits(abIdx, 2);
    } else {
      w.writeBits(3, 2);
      if (ab === '太晶甲壳 → 归零化境') {
        w.writeBits(0, 1);
      } else {
        w.writeBits(1, 1);
        w.writeString(ab);
      }
    }

    // EV Spread (4 bits: 0..10 = standard dict, 15 = custom string)
    const ev = (poke.evs ?? '').trim();
    const evIdx = EV_TO_IDX.get(ev);
    if (evIdx !== undefined) {
      w.writeBits(evIdx, 4);
    } else {
      w.writeBits(15, 4);
      w.writeString(ev);
    }

    // Held Item
    const itemStr = (poke.item ?? '').trim();
    const singleItemIdx = ITEM_TO_IDX.get(itemStr);
    if (singleItemIdx !== undefined) {
      w.writeBits(1, 1);
      w.writeBits(singleItemIdx, 7);
    } else {
      w.writeBits(0, 1);
      const itemParts = itemStr.split(' / ').map((s) => s.trim());
      if (
        itemParts.length === 2 &&
        itemParts.every((p) => ITEM_TO_IDX.has(p))
      ) {
        w.writeBits(0, 2);
        w.writeBits(ITEM_TO_IDX.get(itemParts[0])!, 7);
        w.writeBits(ITEM_TO_IDX.get(itemParts[1])!, 7);
      } else if (
        itemParts.length === 3 &&
        itemParts.every((p) => ITEM_TO_IDX.has(p))
      ) {
        w.writeBits(1, 2);
        w.writeBits(ITEM_TO_IDX.get(itemParts[0])!, 7);
        w.writeBits(ITEM_TO_IDX.get(itemParts[1])!, 7);
        w.writeBits(ITEM_TO_IDX.get(itemParts[2])!, 7);
      } else {
        w.writeBits(2, 2);
        w.writeString(itemStr);
      }
    }

    // 4 Moves
    for (let mSlot = 0; mSlot < 4; mSlot++) {
      const mvStr = (poke.moves[mSlot] ?? '').trim();
      const singleMvIdx = MOVE_TO_IDX.get(mvStr);
      if (singleMvIdx !== undefined) {
        w.writeBits(1, 1);
        w.writeBits(singleMvIdx, 10);
      } else {
        w.writeBits(0, 1);
        const mvParts = mvStr.split(' / ').map((s) => s.trim());
        if (mvParts.length === 2 && mvParts.every((p) => MOVE_TO_IDX.has(p))) {
          w.writeBits(0, 2);
          w.writeBits(MOVE_TO_IDX.get(mvParts[0])!, 10);
          w.writeBits(MOVE_TO_IDX.get(mvParts[1])!, 10);
        } else if (
          mvParts.length === 3 &&
          mvParts.every((p) => MOVE_TO_IDX.has(p))
        ) {
          w.writeBits(1, 2);
          w.writeBits(MOVE_TO_IDX.get(mvParts[0])!, 10);
          w.writeBits(MOVE_TO_IDX.get(mvParts[1])!, 10);
          w.writeBits(MOVE_TO_IDX.get(mvParts[2])!, 10);
        } else {
          w.writeBits(2, 2);
          w.writeString(mvStr);
        }
      }
    }
  }

  return `${SHARE_CODE_PREFIX}${toBase64Url(w.finishWithCrc16())}`;
}

export type ShareCodeDecodeResult =
  | {
      ok: true;
      count: number;
      rosterSource: RosterSource;
      previewNames: string[];
      roster: RosterPokemon[];
    }
  | {
      ok: false;
      message: string;
    };

/**
 * 预校验并解析队伍短口令码（支持从带前后说明文字的微信聊天记录中自动提取 SVT1:...）
 */
export function decodeTeamShareCode(rawText: string): ShareCodeDecodeResult {
  const trimmed = rawText.trim();
  if (!trimmed) {
    return { ok: false, message: '请先粘贴短口令码' };
  }

  if (trimmed === AUTHOR_PASSCODE) {
    const cloned = DEFAULT_ROSTER.map((p) => ({
      ...p,
      moves: [...p.moves],
      coverageTypes: [...p.coverageTypes],
      subCoverageTypes: p.subCoverageTypes ? [...p.subCoverageTypes] : undefined,
      capabilityTags: [...p.capabilityTags],
      notes: [...p.notes],
    }));
    return {
      ok: true,
      count: cloned.length,
      rosterSource: 'author',
      previewNames: cloned.map((p) => p.nameZh),
      roster: cloned,
    };
  }

  const match = trimmed.match(/SVT1:([A-Za-z0-9_-]+)/);
  if (!match) {
    return {
      ok: false,
      message: '口令码格式无效：未识别到 SVT1: 版本前缀',
    };
  }

  let rawBytes: Uint8Array;
  try {
    rawBytes = fromBase64Url(match[1]);
  } catch {
    return { ok: false, message: '口令码字符损坏：Base64URL 解码失败' };
  }

  if (rawBytes.length < 4) {
    return { ok: false, message: '口令码过短，数据不完整' };
  }

  const payload = rawBytes.subarray(0, rawBytes.length - 2);
  const expectedCrc =
    (rawBytes[rawBytes.length - 2] << 8) | rawBytes[rawBytes.length - 1];
  const actualCrc = computeCrc16(payload);
  if (expectedCrc !== actualCrc) {
    return {
      ok: false,
      message: '口令码校验失败（可能复制漏字或被截断），请重新完整复制',
    };
  }

  try {
    const r = new BitReader(payload);
    const magic = r.readBits(8);
    const ver = r.readBits(4);
    const sourceBit = r.readBits(1);
    r.readBits(3); // reserved
    const count = r.readBits(8);

    if (magic !== HEADER_MAGIC || ver !== CODEC_VERSION) {
      return { ok: false, message: '不支持的口令码版本' };
    }
    if (count > MAX_TEAM_SIZE) {
      return { ok: false, message: `队伍数量异常（${count} 只），已拒绝导入` };
    }

    const usedIds = new Set<string>();
    const roster: RosterPokemon[] = [];

    for (let i = 0; i < count; i++) {
      const specIdx = r.readBits(10);
      let spec: PokedexEntry | null = null;
      let nameZh = '';
      let spriteId: number | undefined;
      let types: PokemonType[] = ['一般'];

      if (specIdx === 1023) {
        nameZh = r.readString();
        const rawSid = r.readBits(16);
        spriteId = rawSid > 0 ? rawSid : undefined;
        const tCount = r.readBits(1) + 1;
        types = [];
        for (let t = 0; t < tCount; t++) {
          const tVal = ALL_TERA_LIST[r.readBits(5)];
          types.push(tVal && tVal !== '星晶' ? tVal : '一般');
        }
      } else {
        spec = SPECIES_LIST[specIdx] ?? null;
        if (!spec) {
          return { ok: false, message: `口令码包含未知图鉴索引 #${specIdx}` };
        }
        spriteId = spec.spriteId;
        types = [...spec.types];
        const nameMode = r.readBits(2);
        if (nameMode === 0) {
          nameZh = spec.nameZh;
        } else if (nameMode === 1) {
          nameZh = `闪光${spec.nameZh}`;
        } else if (nameMode === 2) {
          nameZh =
            SHORT_VARIANT_DISPLAY_BY_SPRITE[spec.spriteId] ??
            `最强${spec.nameZh}`;
        } else {
          nameZh = r.readString();
        }
      }

      const enabled = r.readBits(1) === 1;
      const isShiny = r.readBits(1) === 1;
      const isLv100 = r.readBits(1) === 1;
      const hasNature = r.readBits(1) === 1;

      const level = isLv100 ? 100 : Math.max(1, Math.min(100, r.readBits(7)));
      let nature: string | undefined;
      if (hasNature) {
        const natIdx = r.readBits(5);
        nature = natIdx === 31 ? r.readString() : NATURES_LIST[natIdx];
      }

      let ogerponMaskMode: OgerponMaskMode | undefined;
      if (spec && spec.spriteId === 1017) {
        const mIdx = r.readBits(3);
        const modeVal = OGERPON_MASK_LIST[mIdx];
        if (modeVal) ogerponMaskMode = modeVal;
      }

      const teraType = ALL_TERA_LIST[r.readBits(5)] ?? '一般';

      const abCode = r.readBits(2);
      let ability = '';
      if (abCode < 3 && spec) {
        ability = spec.abilities[abCode] ?? spec.abilities[0] ?? '';
      } else {
        const isCustomAb = r.readBits(1) === 1;
        ability = isCustomAb ? r.readString() : '太晶甲壳 → 归零化境';
      }

      const evCode = r.readBits(4);
      const evs =
        evCode === 15
          ? r.readString()
          : EV_SPREAD_DICT[evCode] ?? 'HP 252 / 物攻 252';

      const isSingleItem = r.readBits(1) === 1;
      let item = '贝壳之铃';
      if (isSingleItem) {
        item = ITEM_DICT[r.readBits(7)] ?? '贝壳之铃';
      } else {
        const itemSub = r.readBits(2);
        if (itemSub === 0) {
          const i1 = ITEM_DICT[r.readBits(7)] ?? '';
          const i2 = ITEM_DICT[r.readBits(7)] ?? '';
          item = `${i1} / ${i2}`;
        } else if (itemSub === 1) {
          const i1 = ITEM_DICT[r.readBits(7)] ?? '';
          const i2 = ITEM_DICT[r.readBits(7)] ?? '';
          const i3 = ITEM_DICT[r.readBits(7)] ?? '';
          item = `${i1} / ${i2} / ${i3}`;
        } else {
          item = r.readString();
        }
      }

      const moves: string[] = [];
      for (let mSlot = 0; mSlot < 4; mSlot++) {
        const isSingleMv = r.readBits(1) === 1;
        if (isSingleMv) {
          moves.push(MOVE_DICT[r.readBits(10)] ?? '');
        } else {
          const mvSub = r.readBits(2);
          if (mvSub === 0) {
            const m1 = MOVE_DICT[r.readBits(10)] ?? '';
            const m2 = MOVE_DICT[r.readBits(10)] ?? '';
            moves.push(`${m1} / ${m2}`);
          } else if (mvSub === 1) {
            const m1 = MOVE_DICT[r.readBits(10)] ?? '';
            const m2 = MOVE_DICT[r.readBits(10)] ?? '';
            const m3 = MOVE_DICT[r.readBits(10)] ?? '';
            moves.push(`${m1} / ${m2} / ${m3}`);
          } else {
            moves.push(r.readString());
          }
        }
      }

      // 优先关联内置同物种+同太晶+闪光模板以复用战术摘要与固定 id（如 ogerpon-teal）
      const matchedDefault = DEFAULT_ROSTER.find(
        (d) =>
          !usedIds.has(d.id) &&
          d.spriteId === spriteId &&
          (spriteId === 1017 ||
            (d.teraType === teraType && Boolean(d.isShiny) === isShiny))
      );

      let id = matchedDefault?.id ?? '';
      if (!id) {
        if (spriteId === 1017 && !usedIds.has('ogerpon-teal')) {
          id = 'ogerpon-teal';
        } else {
          id = `share-${spriteId ?? 'custom'}-${i + 1}`;
        }
      }
      usedIds.add(id);

      const baseDraft: RosterPokemon = {
        id,
        order: i + 1,
        level,
        spriteId,
        isShiny,
        ogerponMaskMode,
        nameZh,
        pinyinInitials: spec?.pinyinInitials ?? matchedDefault?.pinyinInitials ?? '',
        nameEn: spec?.nameEn ?? matchedDefault?.nameEn ?? 'Custom',
        enabled,
        isCustom: !matchedDefault,
        role: matchedDefault?.role ?? 'physical_attacker',
        damageClass: matchedDefault?.damageClass ?? 'physical',
        usesBodyPress: matchedDefault?.usesBodyPress,
        capabilityTags: matchedDefault?.capabilityTags ?? [],
        types,
        teraType,
        ability,
        nature,
        evs,
        item,
        moves,
        coverageTypes: [teraType],
        friendlySpreadTypes: matchedDefault?.friendlySpreadTypes,
        hasSafeDoublesSpread: matchedDefault?.hasSafeDoublesSpread,
        effectiveSpeedScore:
          matchedDefault?.effectiveSpeedScore ?? spec?.baseStats.spe ?? 80,
        raidRotation:
          matchedDefault?.raidRotation ?? '强化或削弱 → 攒满太晶珠 → 开启太晶输出',
        npcStrategy: matchedDefault?.npcStrategy ?? '根据属性克制联防上场',
        shortWarning: matchedDefault?.shortWarning ?? '',
        notes: matchedDefault?.notes ?? [],
      };

      const finalPoke = autoInferRosterBuild(baseDraft, spec);
      roster.push({
        ...finalPoke,
        enabled,
        level,
        isShiny,
        ogerponMaskMode,
        // 若配招与内置模板完全一致，保留内置精细化覆盖面与备注
        ...(matchedDefault &&
        matchedDefault.moves.join('|') === moves.join('|') &&
        matchedDefault.ability === ability
          ? {
              coverageTypes: matchedDefault.coverageTypes,
              subCoverageTypes: matchedDefault.subCoverageTypes,
              shortWarning: matchedDefault.shortWarning,
            }
          : {}),
      });
    }

    return {
      ok: true,
      count: roster.length,
      rosterSource: sourceBit === 1 ? 'author' : 'custom',
      previewNames: roster.map((p) => p.nameZh),
      roster,
    };
  } catch (err) {
    return {
      ok: false,
      message:
        err instanceof Error ? err.message : '口令码数据损坏，无法解析',
    };
  }
}
