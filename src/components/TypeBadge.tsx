import React from 'react';
import { PokemonType, TeraType } from '../types/pokemon';

/**
 * 低饱和度、温和精致的属性视觉映射（莫兰迪矿石色圆章 + 矢量图标）
 */
export const TYPE_META_MAP: Record<
  TeraType,
  { slug: string; dotColor: string }
> = {
  一般: { slug: 'normal', dotColor: '#8B929A' },
  火: { slug: 'fire', dotColor: '#C86D51' },
  水: { slug: 'water', dotColor: '#5683C7' },
  电: { slug: 'electric', dotColor: '#C59B38' },
  草: { slug: 'grass', dotColor: '#5A9A74' },
  冰: { slug: 'ice', dotColor: '#5BA3B5' },
  格斗: { slug: 'fighting', dotColor: '#B85D5D' },
  毒: { slug: 'poison', dotColor: '#8B6BAE' },
  地面: { slug: 'ground', dotColor: '#AC7D54' },
  飞行: { slug: 'flying', dotColor: '#6A8EB8' },
  超能: { slug: 'psychic', dotColor: '#BE6E86' },
  虫: { slug: 'bug', dotColor: '#7D9B4E' },
  岩石: { slug: 'rock', dotColor: '#9C8E69' },
  幽灵: { slug: 'ghost', dotColor: '#696AA6' },
  龙: { slug: 'dragon', dotColor: '#5B6FB3' },
  恶: { slug: 'dark', dotColor: '#565B66' },
  钢: { slug: 'steel', dotColor: '#668294' },
  妖精: { slug: 'fairy', dotColor: '#BC79A4' },
  星晶: { slug: 'stellar', dotColor: '#6E6BC4' },
};

interface TypeIconProps {
  type: PokemonType | TeraType;
  size?: 'xs' | 'sm' | 'md';
}

export const TypeIcon: React.FC<TypeIconProps> = ({ type, size = 'sm' }) => {
  const meta = TYPE_META_MAP[type] ?? TYPE_META_MAP['一般'];
  const boxCls =
    size === 'xs'
      ? 'w-3.5 h-3.5 p-[2.5px]'
      : size === 'sm'
        ? 'w-4 h-4 p-[3px]'
        : 'w-5 h-5 p-[3.5px]';

  return (
    <span
      style={{ backgroundColor: meta.dotColor }}
      className={`inline-flex items-center justify-center rounded-full shrink-0 ${boxCls}`}
    >
      <img
        src={`./types/${meta.slug}.svg`}
        alt={type}
        className="w-full h-full object-contain brightness-0 invert select-none"
      />
    </span>
  );
};

interface TypeBadgeProps {
  type: PokemonType | TeraType;
  isTera?: boolean;
  size?: 'xs' | 'sm' | 'md';
}

export const TypeBadge: React.FC<TypeBadgeProps> = ({
  type,
  isTera = false,
  size = 'sm',
}) => {
  const sizeCls =
    size === 'xs'
      ? 'px-1.5 py-0.5 text-[11px] gap-1'
      : size === 'sm'
        ? 'px-2 py-0.5 text-xs gap-1.5'
        : 'px-2.5 py-1 text-sm gap-1.5';

  return (
    <span
      className={`inline-flex items-center rounded-md font-medium leading-tight whitespace-nowrap border ${sizeCls} ${
        isTera
          ? 'bg-slate-100 text-slate-800 border-slate-300/90 dark:bg-slate-800 dark:text-slate-100 dark:border-slate-600'
          : 'bg-slate-50 text-slate-600 border-slate-200/80 dark:bg-slate-800/60 dark:text-slate-300 dark:border-slate-700/70'
      }`}
    >
      <TypeIcon type={type} size="xs" />
      <span>{isTera ? `太晶${type}` : type}</span>
    </span>
  );
};
