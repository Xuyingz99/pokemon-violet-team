import React from 'react';
import { PokemonType, TeraType } from '../types/pokemon';

export const TYPE_STYLE_MAP: Record<
  TeraType,
  { bg: string; text: string; ring: string; icon: string }
> = {
  一般: { bg: 'bg-stone-500', text: 'text-white', ring: 'ring-stone-400', icon: '⚪' },
  火: { bg: 'bg-orange-600', text: 'text-white', ring: 'ring-orange-400', icon: '🔥' },
  水: { bg: 'bg-blue-600', text: 'text-white', ring: 'ring-blue-400', icon: '💧' },
  电: { bg: 'bg-amber-500', text: 'text-slate-950', ring: 'ring-amber-300', icon: '⚡' },
  草: { bg: 'bg-emerald-600', text: 'text-white', ring: 'ring-emerald-400', icon: '🌿' },
  冰: { bg: 'bg-cyan-500', text: 'text-slate-950', ring: 'ring-cyan-300', icon: '❄️' },
  格斗: { bg: 'bg-red-700', text: 'text-white', ring: 'ring-red-400', icon: '🥊' },
  毒: { bg: 'bg-purple-600', text: 'text-white', ring: 'ring-purple-400', icon: '☠️' },
  地面: { bg: 'bg-amber-700', text: 'text-white', ring: 'ring-amber-500', icon: '⛰️' },
  飞行: { bg: 'bg-sky-500', text: 'text-white', ring: 'ring-sky-300', icon: '🪽' },
  超能: { bg: 'bg-pink-600', text: 'text-white', ring: 'ring-pink-400', icon: '🔮' },
  虫: { bg: 'bg-lime-600', text: 'text-white', ring: 'ring-lime-400', icon: '🪲' },
  岩石: { bg: 'bg-yellow-700', text: 'text-white', ring: 'ring-yellow-500', icon: '🪨' },
  幽灵: { bg: 'bg-indigo-700', text: 'text-white', ring: 'ring-indigo-400', icon: '👻' },
  龙: { bg: 'bg-violet-700', text: 'text-white', ring: 'ring-violet-400', icon: '🐉' },
  恶: { bg: 'bg-neutral-800', text: 'text-white', ring: 'ring-neutral-500', icon: '🌙' },
  钢: { bg: 'bg-slate-500', text: 'text-white', ring: 'ring-slate-300', icon: '⚙️' },
  妖精: { bg: 'bg-rose-400', text: 'text-slate-950', ring: 'ring-rose-300', icon: '✨' },
  星晶: {
    bg: 'bg-gradient-to-r from-pink-500 via-purple-500 to-cyan-500',
    text: 'text-white',
    ring: 'ring-purple-300',
    icon: '💎',
  },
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
  const style = TYPE_STYLE_MAP[type] ?? TYPE_STYLE_MAP['一般'];
  const sizeCls =
    size === 'xs'
      ? 'px-1.5 py-0.5 text-[11px]'
      : size === 'sm'
        ? 'px-2 py-0.5 text-xs'
        : 'px-2.5 py-1 text-sm';

  return (
    <span
      className={`inline-flex items-center gap-0.5 rounded-md font-bold leading-tight whitespace-nowrap shadow-sm ${style.bg} ${style.text} ${sizeCls} ${
        isTera ? 'ring-1 ring-white/70 dark:ring-white/40' : ''
      }`}
    >
      {isTera && <span className="text-[10px]">💎</span>}
      <span>{isTera ? `太晶${type}` : type}</span>
    </span>
  );
};
