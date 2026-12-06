import React from 'react';

interface BrandLogoProps {
  variant?: 'standalone' | 'horizontal';
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  variant = 'horizontal',
  size = 'md',
  className = '',
}) => {
  const iconSize = size === 'sm' ? 30 : size === 'lg' ? 48 : 38;
  const textSize = size === 'sm' ? 'text-sm' : size === 'lg' ? 'text-xl' : 'text-base';

  return (
    <div className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <svg
        width={iconSize}
        height={Math.round(iconSize * 0.84)}
        viewBox="0 0 240 200"
        fill="none"
        aria-label="Constitution UZ emblem"
        className="shrink-0"
      >
        <path d="M120 14L154 48L142 60L120 38L98 60L86 48L120 14Z" fill="#D4AF62" />
        <path d="M120 36L140 56L130 66L120 56L110 66L100 56L120 36Z" fill="#2563EB" />
        <path d="M120 60L131 73L120 86L109 73L120 60Z" fill="#D4AF62" />
        <path
          d="M108 75C97 62 79 56 61 61C34 68 20 96 24 123C28 150 51 167 80 165C95 164 109 167 120 177"
          className="stroke-[#102A43] dark:stroke-slate-100"
          strokeWidth="11"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M111 96C101 84 85 78 69 82C51 87 42 104 45 121C48 139 63 149 82 148C95 147 109 152 120 163"
          className="stroke-[#102A43] dark:stroke-slate-100"
          strokeWidth="8.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M120 154L120 182"
          className="stroke-[#102A43] dark:stroke-slate-100"
          strokeWidth="10"
          strokeLinecap="round"
        />
        <path
          d="M120 166C134 148 154 139 175 137V44C151 50 132 69 120 98V166Z"
          stroke="#2563EB"
          strokeWidth="8.5"
          strokeLinejoin="round"
        />
        <path
          d="M135 90V136M149 77V129M163 66V123"
          stroke="#2563EB"
          strokeWidth="7.5"
          strokeLinecap="round"
        />
        <path
          d="M120 169C140 156 164 150 193 150V66L175 74"
          stroke="#2563EB"
          strokeWidth="7.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M120 175C143 166 172 164 210 164V84L194 90"
          className="stroke-[#102A43] dark:stroke-slate-100"
          strokeWidth="8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>

      {variant === 'horizontal' && (
        <span className={`font-extrabold tracking-tight leading-none ${textSize}`}>
          <span className="text-[#102A43] dark:text-white">CONSTITUTION</span>{' '}
          <span className="text-[#D4AF62]">UZ</span>
        </span>
      )}
    </div>
  );
};
