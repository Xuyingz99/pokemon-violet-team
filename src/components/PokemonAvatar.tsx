import React, { useEffect, useState } from 'react';
import pokedexData from '../data/pokedex_sv.json';
import { PokedexEntry, PokemonType, TeraType } from '../types/pokemon';
import { TYPE_META_MAP } from './TypeBadge';

export const BUILTIN_ROSTER_SPRITE_ID: Record<string, number> = {
  annihilape: 979,
  scizor: 212,
  kleavor: 900,
  'azumarill-fairy': 184,
  'azumarill-water': 184,
  ceruledge: 937,
  garchomp: 445,
  'iron-hands': 992,
  'ogerpon-teal': 1017,
  'ogerpon-wellspring': 10273,
  'ogerpon-hearthflame': 10274,
  'ogerpon-cornerstone': 10275,
  'urshifu-single': 892,
  'maushold-three': 10257,
  corviknight: 823,
  baxcalibur: 998,
  archaludon: 1018,
  'scizor-shiny': 212,
  'kingambit-shiny': 983,
  'umbreon-shiny': 197,
  'serperior-shiny': 497,
  groudon: 383,
  rayquaza: 384,
  gholdengo: 1000,
  armarouge: 936,
  miraidon: 1008,
  'iron-crown': 1023,
  'slowking-galar': 10172,
  'ursaluna-bloodmoon': 10272,
  'goodra-hisui': 10242,
  terapagos: 10276,
  pecharunt: 1025,
  'flutter-mane': 987,
  kyogre: 382,
  sylveon: 700,
  skeledirge: 911,
  hatterene: 858,
};

// 全量朱紫图鉴中文名 -> 本地立绘编号映射（普通与闪光两套立绘均100%内置于仓库 public/sprites/ 中！）
const SPRITE_ID_BY_NAME = new Map<string, number>();
for (const entry of pokedexData as PokedexEntry[]) {
  SPRITE_ID_BY_NAME.set(entry.nameZh, entry.spriteId);
}
SPRITE_ID_BY_NAME.set('三地鼠(阿罗拉)', 10106);
SPRITE_ID_BY_NAME.set('呆壳兽(伽勒尔)', 10165);
SPRITE_ID_BY_NAME.set('九尾(阿罗拉)', 10104);
SPRITE_ID_BY_NAME.set('雷丘(阿罗拉)', 10100);
SPRITE_ID_BY_NAME.set('厄诡椪', 1017);
SPRITE_ID_BY_NAME.set('闪光玛力露丽', 184);
SPRITE_ID_BY_NAME.set('水露露', 184);
SPRITE_ID_BY_NAME.set('最强烈咬陆鲨', 445);
SPRITE_ID_BY_NAME.set('一击流武道熊师', 892);
SPRITE_ID_BY_NAME.set('三只一家鼠', 10257);
SPRITE_ID_BY_NAME.set('闪光钢铠鸦', 823);
SPRITE_ID_BY_NAME.set('伽勒尔呆呆王', 10172);
SPRITE_ID_BY_NAME.set('洗翠黏美龙', 10242);
SPRITE_ID_BY_NAME.set('闪光巨钳螳螂', 212);
SPRITE_ID_BY_NAME.set('闪光仆刀将军', 983);

interface PokemonAvatarProps {
  rosterId?: string;
  spriteId?: number;
  isShiny?: boolean;
  nameZh: string;
  accentType?: PokemonType | TeraType;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export const PokemonAvatar: React.FC<PokemonAvatarProps> = ({
  rosterId,
  spriteId,
  isShiny = false,
  nameZh,
  accentType,
  size = 'md',
  className = '',
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  const resolvedSpriteId =
    spriteId ??
    (rosterId ? BUILTIN_ROSTER_SPRITE_ID[rosterId] : undefined) ??
    SPRITE_ID_BY_NAME.get(nameZh.trim());

  const effectiveShiny =
    isShiny ||
    rosterId === 'azumarill-fairy' ||
    rosterId === 'corviknight' ||
    rosterId === 'scizor-shiny' ||
    rosterId === 'kingambit-shiny' ||
    rosterId === 'umbreon-shiny' ||
    rosterId === 'serperior-shiny';

  useEffect(() => {
    setImgFailed(false);
  }, [resolvedSpriteId, effectiveShiny, nameZh]);

  const folder = effectiveShiny ? 'dex-shiny' : 'dex';
  const src = resolvedSpriteId
    ? `./sprites/${folder}/${resolvedSpriteId}.webp`
    : null;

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
      {/* 微透明精灵球底纹 */}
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

      {/* 闪光(异色)四角星微标 */}
      {effectiveShiny && (
        <svg
          viewBox="0 0 24 24"
          className="absolute top-0.5 right-0.5 z-20 w-3 h-3 text-amber-500 drop-shadow-sm pointer-events-none"
          fill="currentColor"
        >
          <path d="M12 2L14.2 9.8L22 12L14.2 14.2L12 22L9.8 14.2L2 12L9.8 9.8L12 2Z" />
        </svg>
      )}

      {src && !imgFailed ? (
        <img
          src={src}
          alt={nameZh}
          loading="lazy"
          onError={() => setImgFailed(true)}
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
