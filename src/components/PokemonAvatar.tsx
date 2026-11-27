import React, { useEffect, useState } from 'react';
import pokedexData from '../data/pokedex_sv.json';
import { PokedexEntry, PokemonType, TeraType } from '../types/pokemon';
import { TYPE_META_MAP } from './TypeBadge';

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
  'ogerpon-wellspring',
  'ogerpon-hearthflame',
  'ogerpon-cornerstone',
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

// 全量 779 只朱紫宝可梦名称 -> 官方立绘编号映射（确保用户日后新加任何朱紫宝可梦均自动显示高清立绘！）
const SPRITE_ID_BY_NAME = new Map<string, number>();
for (const entry of pokedexData as PokedexEntry[]) {
  SPRITE_ID_BY_NAME.set(entry.nameZh, entry.spriteId);
}
SPRITE_ID_BY_NAME.set('三地鼠(阿罗拉)', 10106);
SPRITE_ID_BY_NAME.set('呆壳兽(伽勒尔)', 10165);
SPRITE_ID_BY_NAME.set('九尾(阿罗拉)', 10104);
SPRITE_ID_BY_NAME.set('雷丘(阿罗拉)', 10100);
SPRITE_ID_BY_NAME.set('厄诡椪', 1017);

const CDN_BASES = [
  'https://fastly.jsdelivr.net/gh/PokeAPI/sprites@master/sprites/pokemon/other/official-artwork',
  'https://testingcf.jsdelivr.net/gh/PokeAPI/sprites@master/sprites/pokemon/other/official-artwork',
  'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork',
];

interface PokemonAvatarProps {
  rosterId?: string;
  spriteId?: number;
  nameZh: string;
  accentType?: PokemonType | TeraType;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export const PokemonAvatar: React.FC<PokemonAvatarProps> = ({
  rosterId,
  spriteId,
  nameZh,
  accentType,
  size = 'md',
  className = '',
}) => {
  const [cdnIndex, setCdnIndex] = useState(0);
  const [allFailed, setAllFailed] = useState(false);

  const isLocal = Boolean(rosterId && LOCAL_ROSTER_IDS.has(rosterId));
  const resolvedSpriteId = spriteId ?? SPRITE_ID_BY_NAME.get(nameZh.trim());

  useEffect(() => {
    setCdnIndex(0);
    setAllFailed(false);
  }, [rosterId, resolvedSpriteId, nameZh]);

  let src: string | null = null;
  if (isLocal) {
    src = `./sprites/roster/${rosterId}.png`;
  } else if (resolvedSpriteId && cdnIndex < CDN_BASES.length) {
    src = `${CDN_BASES[cdnIndex]}/${resolvedSpriteId}.png`;
  }

  const handleImgError = () => {
    if (!isLocal && resolvedSpriteId && cdnIndex + 1 < CDN_BASES.length) {
      setCdnIndex((prev) => prev + 1);
    } else {
      setAllFailed(true);
    }
  };

  const pedestalCls = accentType
    ? TYPE_META_MAP[accentType]?.pedestalBg ?? TYPE_META_MAP['一般'].pedestalBg
    : 'bg-gradient-to-br from-[#f4f3ff] to-[#eef2fa] dark:from-[#222033] dark:to-[#1a1d28]';

  const sizeCls =
    size === 'sm'
      ? 'w-9 h-9 p-0.5 rounded-lg'
      : size === 'md'
        ? 'w-12 h-12 p-1 rounded-xl'
        : 'w-14 h-14 p-1.5 rounded-2xl';

  return (
    <div
      className={`relative shrink-0 flex items-center justify-center border border-black/[0.06] dark:border-white/[0.08] overflow-hidden ${pedestalCls} ${sizeCls} ${className}`}
    >
      {/* 精致微透明精灵球底纹装饰 */}
      <svg
        viewBox="0 0 24 24"
        className="absolute -right-2 -bottom-2 w-8 h-8 text-slate-900/[0.04] dark:text-white/[0.05] pointer-events-none"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      >
        <circle cx="12" cy="12" r="9" />
        <line x1="3" y1="12" x2="21" y2="12" />
        <circle cx="12" cy="12" r="3" />
      </svg>

      {src && !allFailed ? (
        <img
          src={src}
          alt={nameZh}
          loading="lazy"
          onError={handleImgError}
          className="relative z-10 w-full h-full object-contain drop-shadow-[0_2px_3px_rgba(0,0,0,0.12)] select-none"
        />
      ) : (
        <svg
          viewBox="0 0 24 24"
          className="relative z-10 w-5 h-5 text-indigo-400/70 dark:text-indigo-300/60"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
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
