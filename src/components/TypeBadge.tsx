import React from 'react';
import { PokemonType, TeraType } from '../types/pokemon';

export interface TypeVisualTheme {
  slug: string;
  dotColor: string;
  pillCls: string;
  pedestalBg: string;
}

export const TYPE_META_MAP: Record<TeraType, TypeVisualTheme> = {
  一般: {
    slug: 'normal',
    dotColor: '#8A929E',
    pillCls:
      'bg-[#f2f3f5] text-[#505866] border-[#d9dde3] dark:bg-[#252830] dark:text-[#cbd0d9] dark:border-[#393e4a]',
    pedestalBg:
      'bg-gradient-to-br from-[#f3f4f6] to-[#e7e9ee] dark:from-[#23262f] dark:to-[#1b1e26]',
  },
  火: {
    slug: 'fire',
    dotColor: '#D96B4B',
    pillCls:
      'bg-[#fff1ec] text-[#a64124] border-[#f5cabe] dark:bg-[#311e1a] dark:text-[#f5ab94] dark:border-[#593329]',
    pedestalBg:
      'bg-gradient-to-br from-[#fff2ed] to-[#fde3d8] dark:from-[#2f1d19] dark:to-[#211717]',
  },
  水: {
    slug: 'water',
    dotColor: '#4E82CF',
    pillCls:
      'bg-[#edf5ff] text-[#2658a3] border-[#c2dbfb] dark:bg-[#1a2638] dark:text-[#9dc3fa] dark:border-[#2d456b]',
    pedestalBg:
      'bg-gradient-to-br from-[#eef6ff] to-[#dcebff] dark:from-[#1a2538] dark:to-[#161c29]',
  },
  电: {
    slug: 'electric',
    dotColor: '#CFA02D',
    pillCls:
      'bg-[#fef8e6] text-[#8a6208] border-[#f4df9d] dark:bg-[#302916] dark:text-[#f5d57a] dark:border-[#574922]',
    pedestalBg:
      'bg-gradient-to-br from-[#fff9e6] to-[#fcefca] dark:from-[#2e2716] dark:to-[#1e1d17]',
  },
  草: {
    slug: 'grass',
    dotColor: '#4E9E70',
    pillCls:
      'bg-[#ecf8f1] text-[#236b42] border-[#bce4cc] dark:bg-[#182d22] dark:text-[#92dfb2] dark:border-[#2a523d]',
    pedestalBg:
      'bg-gradient-to-br from-[#edf9f2] to-[#d9f1e3] dark:from-[#182c22] dark:to-[#151f1b]',
  },
  冰: {
    slug: 'ice',
    dotColor: '#4DA6BA',
    pillCls:
      'bg-[#ebfafd] text-[#1c6b7d] border-[#bae6ef] dark:bg-[#172b31] dark:text-[#92deed] dark:border-[#294f59]',
    pedestalBg:
      'bg-gradient-to-br from-[#edfafd] to-[#d7f2f7] dark:from-[#172a30] dark:to-[#151e24]',
  },
  格斗: {
    slug: 'fighting',
    dotColor: '#C45656',
    pillCls:
      'bg-[#fdf0f0] text-[#9c3636] border-[#f2c4c4] dark:bg-[#301b1d] dark:text-[#f2a0a0] dark:border-[#572e31]',
    pedestalBg:
      'bg-gradient-to-br from-[#fef0f0] to-[#fadddd] dark:from-[#2e1a1c] dark:to-[#1f171a]',
  },
  毒: {
    slug: 'poison',
    dotColor: '#8D65B5',
    pillCls:
      'bg-[#f5effc] text-[#663c91] border-[#dbc9f2] dark:bg-[#281e36] dark:text-[#cfaef5] dark:border-[#493463]',
    pedestalBg:
      'bg-gradient-to-br from-[#f6f0fd] to-[#eadff9] dark:from-[#271d34] dark:to-[#1b1826]',
  },
  地面: {
    slug: 'ground',
    dotColor: '#B87D4B',
    pillCls:
      'bg-[#fbf3ea] text-[#875326] border-[#ecd1b4] dark:bg-[#2e2319] dark:text-[#ebbc8f] dark:border-[#543f2b]',
    pedestalBg:
      'bg-gradient-to-br from-[#fcf4eb] to-[#f6e6d4] dark:from-[#2d2218] dark:to-[#1e1b18]',
  },
  飞行: {
    slug: 'flying',
    dotColor: '#648EC2',
    pillCls:
      'bg-[#eff5fc] text-[#315f94] border-[#c5dbf4] dark:bg-[#1b2636] dark:text-[#a6c9f2] dark:border-[#304766]',
    pedestalBg:
      'bg-gradient-to-br from-[#f0f6fd] to-[#dfecfa] dark:from-[#1b2534] dark:to-[#161c26]',
  },
  超能: {
    slug: 'psychic',
    dotColor: '#C96584',
    pillCls:
      'bg-[#fdf0f4] text-[#9e3858] border-[#f4c4d3] dark:bg-[#301b24] dark:text-[#f2a2bc] dark:border-[#572f40]',
    pedestalBg:
      'bg-gradient-to-br from-[#fef0f5] to-[#fadde7] dark:from-[#2e1a23] dark:to-[#1f171d]',
  },
  虫: {
    slug: 'bug',
    dotColor: '#7B9E46',
    pillCls:
      'bg-[#f3f8ea] text-[#4c6e1e] border-[#d1e4b1] dark:bg-[#222b18] dark:text-[#bde089] dark:border-[#3d4f29]',
    pedestalBg:
      'bg-gradient-to-br from-[#f4f9eb] to-[#e5f1d1] dark:from-[#212a17] dark:to-[#191f17]',
  },
  岩石: {
    slug: 'rock',
    dotColor: '#A19064',
    pillCls:
      'bg-[#f7f4ec] text-[#706035] border-[#e2d8bd] dark:bg-[#2a261c] dark:text-[#dfd0a6] dark:border-[#4d4531]',
    pedestalBg:
      'bg-gradient-to-br from-[#f8f5ed] to-[#eee7d5] dark:from-[#29251b] dark:to-[#1c1b18]',
  },
  幽灵: {
    slug: 'ghost',
    dotColor: '#6966B0',
    pillCls:
      'bg-[#f2f1fc] text-[#48448a] border-[#ceccf0] dark:bg-[#212036] dark:text-[#b8b5f2] dark:border-[#3c3963]',
    pedestalBg:
      'bg-gradient-to-br from-[#f3f2fc] to-[#e4e2f8] dark:from-[#212036] dark:to-[#181926]',
  },
  龙: {
    slug: 'dragon',
    dotColor: '#566BC2',
    pillCls:
      'bg-[#eef1fd] text-[#384b9e] border-[#c4cdf7] dark:bg-[#1c2238] dark:text-[#a8b6f7] dark:border-[#323e69]',
    pedestalBg:
      'bg-gradient-to-br from-[#eff2fd] to-[#dfe4fa] dark:from-[#1c2137] dark:to-[#161a28]',
  },
  恶: {
    slug: 'dark',
    dotColor: '#565B68',
    pillCls:
      'bg-[#eff0f3] text-[#3c414d] border-[#cfd3dc] dark:bg-[#22252e] dark:text-[#c5cad6] dark:border-[#3a3f4d]',
    pedestalBg:
      'bg-gradient-to-br from-[#f0f1f4] to-[#e2e5eb] dark:from-[#22252d] dark:to-[#181a21]',
  },
  钢: {
    slug: 'steel',
    dotColor: '#628399',
    pillCls:
      'bg-[#eef4f8] text-[#3a596e] border-[#c4d7e3] dark:bg-[#1c2730] dark:text-[#a5c6db] dark:border-[#314757]',
    pedestalBg:
      'bg-gradient-to-br from-[#eff5f8] to-[#ddeaf2] dark:from-[#1c262f] dark:to-[#161c24]',
  },
  妖精: {
    slug: 'fairy',
    dotColor: '#C772A8',
    pillCls:
      'bg-[#fdf0f8] text-[#963b75] border-[#f4c5e1] dark:bg-[#301c2b] dark:text-[#f2a7d6] dark:border-[#57314d]',
    pedestalBg:
      'bg-gradient-to-br from-[#fef0f8] to-[#faddf0] dark:from-[#2e1b29] dark:to-[#1f1720]',
  },
  星晶: {
    slug: 'stellar',
    dotColor: '#6C63CC',
    pillCls:
      'bg-gradient-to-r from-[#f3f0ff] via-[#eef6ff] to-[#fdf2f8] text-[#4c439e] border-[#cfc9f7] dark:from-[#262040] dark:via-[#1c283b] dark:to-[#2e1e30] dark:text-[#cbc4ff] dark:border-[#49407a]',
    pedestalBg:
      'bg-gradient-to-br from-[#f2efff] via-[#edf6ff] to-[#fceff7] dark:from-[#26203d] dark:to-[#1a2233]',
  },
};

interface TypeIconProps {
  type: PokemonType | TeraType;
  size?: 'xs' | 'sm' | 'md' | 'lg';
}

/** 第九世代朱紫标准圆形原属性 SVG 徽章（全彩色官方矢量图，仅星晶叠加底座底色） */
export const TypeIcon: React.FC<TypeIconProps> = ({ type, size = 'sm' }) => {
  const meta = TYPE_META_MAP[type] ?? TYPE_META_MAP['一般'];
  const sizeCls =
    size === 'xs'
      ? 'w-3.5 h-3.5'
      : size === 'sm'
        ? 'w-4 h-4'
        : size === 'md'
          ? 'w-5 h-5'
          : 'w-6 h-6';

  if (meta.slug === 'stellar') {
    return (
      <span
        style={{ backgroundColor: meta.dotColor }}
        className={`inline-flex items-center justify-center rounded-full shrink-0 p-[2.5px] shadow-[0_1px_2px_rgba(0,0,0,0.15)] ${sizeCls}`}
      >
        <img
          src="./types/stellar.svg"
          alt={type}
          className="w-full h-full object-contain select-none"
        />
      </span>
    );
  }

  return (
    <img
      src={`./types/${meta.slug}.svg`}
      alt={type}
      className={`${sizeCls} rounded-full object-contain shrink-0 shadow-[0_1px_2px_rgba(0,0,0,0.15)] select-none`}
    />
  );
};

interface TeraGemIconProps {
  type: PokemonType | TeraType;
  size?: 'xs' | 'sm' | 'md' | 'lg';
}

/** 《宝可梦 朱／紫》游戏内原版六角晶面太晶坑宝石图标 */
export const TeraGemIcon: React.FC<TeraGemIconProps> = ({
  type,
  size = 'sm',
}) => {
  const meta = TYPE_META_MAP[type] ?? TYPE_META_MAP['一般'];
  const sizeCls =
    size === 'xs'
      ? 'w-4 h-4'
      : size === 'sm'
        ? 'w-5 h-5'
        : size === 'md'
          ? 'w-6 h-6'
          : 'w-7 h-7';

  return (
    <img
      src={`./types/tera/${meta.slug}.png`}
      alt={`太晶${type}`}
      className={`${sizeCls} object-contain shrink-0 drop-shadow-[0_1px_1.5px_rgba(0,0,0,0.18)] select-none`}
    />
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
  const meta = TYPE_META_MAP[type] ?? TYPE_META_MAP['一般'];
  const sizeCls =
    size === 'xs'
      ? 'px-1.5 py-0.5 text-[11px] gap-1'
      : size === 'sm'
        ? 'px-2 py-0.5 text-xs gap-1.5'
        : 'px-2.5 py-1 text-sm gap-1.5';

  return (
    <span
      className={`inline-flex items-center rounded-md leading-tight whitespace-nowrap border ${sizeCls} ${
        meta.pillCls
      } ${isTera ? 'font-semibold' : 'font-medium'}`}
    >
      {isTera ? (
        <TeraGemIcon type={type} size="xs" />
      ) : (
        <TypeIcon type={type} size="xs" />
      )}
      <span>{isTera ? `太晶${type}` : type}</span>
    </span>
  );
};
