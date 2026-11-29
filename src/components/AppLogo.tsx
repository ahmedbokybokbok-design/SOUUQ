import React from 'react';

interface AppLogoProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  showSubtitle?: boolean;
  subtitle?: string;
  variant?: 'light' | 'dark' | 'icon-only';
  className?: string;
}

export const AppLogo: React.FC<AppLogoProps> = ({
  size = 'md',
  showSubtitle = true,
  subtitle = 'سوق الصيدليات والمخازن المعتمد',
  variant = 'light',
  className = ''
}) => {
  const sizeMap = {
    sm: {
      box: 'w-8 h-8',
      iconSize: 'w-4 h-4',
      title: 'text-sm font-black',
      sub: 'text-[9px]',
    },
    md: {
      box: 'w-10 h-10',
      iconSize: 'w-5 h-5',
      title: 'text-base font-black',
      sub: 'text-[10px]',
    },
    lg: {
      box: 'w-12 h-12',
      iconSize: 'w-6 h-6',
      title: 'text-xl font-black',
      sub: 'text-xs',
    },
    xl: {
      box: 'w-16 h-16',
      iconSize: 'w-8 h-8',
      title: 'text-2xl font-black',
      sub: 'text-sm',
    }
  };

  const currentSize = sizeMap[size];

  const titleColor = variant === 'dark' ? 'text-white' : 'text-slate-900';
  const subtitleColor = variant === 'dark' ? 'text-purple-200' : 'text-purple-700 font-semibold';

  return (
    <div className={`flex items-center gap-2.5 select-none ${className}`} dir="rtl">
      {/* Modern Purple-Teal Emblem with Medical Cross & Pill */}
      <div
        className={`${currentSize.box} relative shrink-0 rounded-2xl bg-gradient-to-br from-purple-600 via-purple-700 to-indigo-800 p-0.5 shadow-md shadow-purple-600/20 flex items-center justify-center overflow-hidden border border-purple-400/30 transition-transform duration-200 hover:scale-105`}
      >
        {/* Glow overlay */}
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(20,184,166,0.45),transparent_65%)]" />

        {/* Vector Medical & Pharmacy Emblem */}
        <svg
          viewBox="0 0 48 48"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="w-full h-full p-1.5 drop-shadow-xs relative z-10"
        >
          {/* Subtle medical crescent / orbit */}
          <path
            d="M12 24C12 17.3726 17.3726 12 24 12C28.2571 12 31.9961 14.2144 34.1374 17.5583"
            stroke="#2DD4BF"
            strokeWidth="2.5"
            strokeLinecap="round"
          />

          {/* Capsule angled */}
          <g transform="rotate(-35 24 24)">
            {/* Upper half (white) */}
            <path
              d="M18 24C18 20.6863 20.6863 18 24 18C27.3137 18 30 20.6863 30 24L18 24Z"
              fill="#FFFFFF"
            />
            {/* Lower half (teal accent) */}
            <path
              d="M18 24L30 24C30 27.3137 27.3137 30 24 30C20.6863 30 18 27.3137 18 24Z"
              fill="#14B8A6"
            />
            {/* Pill seam */}
            <line x1="17.5" y1="24" x2="30.5" y2="24" stroke="#0D9488" strokeWidth="1" />
          </g>

          {/* Center pure white medical cross */}
          <g transform="translate(24, 24)">
            <rect x="-1" y="-3.5" width="2" height="7" rx="0.5" fill="#FFFFFF" />
            <rect x="-3.5" y="-1" width="7" height="2" rx="0.5" fill="#FFFFFF" />
          </g>
        </svg>
      </div>

      {variant !== 'icon-only' && (
        <div className="flex flex-col text-right leading-none">
          <div className="flex items-center gap-1.5">
            <span className={`${currentSize.title} ${titleColor} tracking-tight font-['Tajawal',sans-serif]`}>
              سوق الدواء
            </span>
            <span className="w-1.5 h-1.5 rounded-full bg-teal-500 inline-block animate-pulse" />
          </div>
          {showSubtitle && (
            <span className={`${currentSize.sub} ${subtitleColor} mt-0.5 tracking-normal hidden sm:inline`}>
              {subtitle}
            </span>
          )}
        </div>
      )}
    </div>
  );
};
