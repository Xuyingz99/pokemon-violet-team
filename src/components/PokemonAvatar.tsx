import React, { useState } from 'react';
import pokedexData from '../data/pokedex_sv.json';
import { PokedexEntry } from '../types/pokemon';

const LOCAL_ROSTER_IDS = new Set([
  'annihilape',
  'scizor',
  'kleavor',
  'azumarill-fairy',
  'azumarill-water',
  'ceruledge',
  'garchomp',
  'iron-hands',
  'ogerpon-teal',
  'urshifu-single',
  'maushold-three',
  'corviknight',
  'baxcalibur',
  'gholdengo',
  'armarouge',
  'miraidon',
  'iron-crown',
  'slowking-galar',
  'ursaluna-bloodmoon',
  'goodra-hisui',
  'terapagos',
  'pecharunt',
  'flutter-mane',
]);

// 按中文名快速匹配图鉴 spriteId（用于 NPC 阵容与自定义新增队员自动匹配官方立绘）
const SPRITE_ID_BY_NAME = new Map<string, number>();
for (const entry of pokedexData as PokedexEntry[]) {
  SPRITE_ID_BY_NAME.set(entry.nameZh, entry.spriteId);
}
// 补充 NPC 特殊简称别名映射
SPRITE_ID_BY_NAME.set('三地鼠(阿罗拉)', 10106);
SPRITE_ID_BY_NAME.set('呆壳兽(伽勒尔)', 10165);
SPRITE_ID_BY_NAME.set('九尾(阿罗拉)', 10104);
SPRITE_ID_BY_NAME.set('雷丘(阿罗拉)', 10100);

interface PokemonAvatarProps {
  rosterId?: string;
  spriteId?: number;
  nameZh: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export const PokemonAvatar: React.FC<PokemonAvatarProps> = ({
  rosterId,
  spriteId,
  nameZh,
  size = 'md',
  className = '',
}) => {
  const [failed, setFailed] = useState(false);

  const resolvedSpriteId = spriteId ?? SPRITE_ID_BY_NAME.get(nameZh);
  let src: string | null = null;

  if (rosterId && LOCAL_ROSTER_IDS.has(rosterId)) {
    src = `./sprites/roster/${rosterId}.png`;
  } else if (resolvedSpriteId) {
    src = `https://fastly.jsdelivr.net/gh/PokeAPI/sprites@master/sprites/pokemon/other/official-artwork/${resolvedSpriteId}.png`;
  }

  const sizeCls =
    size === 'sm'
      ? 'w-8 h-8 p-0.5 rounded-lg'
      : size === 'md'
        ? 'w-11 h-11 p-1 rounded-xl'
        : 'w-14 h-14 p-1.5 rounded-2xl';

  return (
    <div
      className={`shrink-0 flex items-center justify-center bg-slate-100/80 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/60 overflow-hidden ${sizeCls} ${className}`}
    >
      {src && !failed ? (
        <img
          src={src}
          alt={nameZh}
          loading="lazy"
          onError={() => setFailed(true)}
          className="w-full h-full object-contain select-none"
        />
      ) : (
        <svg
          viewBox="0 0 24 24"
          className="w-5 h-5 text-slate-400 dark:text-slate-500"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
        >
          <circle cx="12" cy="12" r="9" />
          <line x1="3" y1="12" x2="9" y2="12" />
          <line x1="15" y1="12" x2="21" y2="12" />
          <circle cx="12" cy="12" r="3" />
        </svg>
      )}
    </div>
  );
};
