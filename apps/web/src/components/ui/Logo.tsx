import React from 'react';

type LogoProps = {
  size?: number;
  showWord?: boolean;
  className?: string;
  wordClassName?: string;
  tone?: 'ink' | 'paper';
};

/**
 * Mise mark: a 3x3 "mise en place" grid with one live order dot in saffron.
 */
export function LogoMark({ size = 30, className = '', tone = 'ink' }: { size?: number; className?: string; tone?: 'ink' | 'paper' }) {
  const base = tone === 'paper' ? '#FBF9F3' : '#13251F';
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      role="img"
      aria-label="Mise"
      className={className}
    >
      <circle cx="8" cy="8" r="3" fill={base} />
      <circle cx="20" cy="8" r="3" fill={base} />
      <circle cx="32" cy="8" r="2.1" fill="#C6861F" />
      <circle cx="32" cy="8" r="5" stroke="#C6861F" strokeWidth="1.1" opacity="0.9" />
      <circle cx="8" cy="20" r="3" fill={base} />
      <circle cx="20" cy="20" r="3" fill={base} />
      <circle cx="32" cy="20" r="3" fill={base} />
      <circle cx="8" cy="32" r="3" fill={base} />
      <circle cx="20" cy="32" r="3" fill={base} />
      <circle cx="32" cy="32" r="3" fill={base} />
    </svg>
  );
}

export function Logo({
  size = 30,
  showWord = true,
  className = '',
  wordClassName = '',
  tone = 'ink',
}: LogoProps) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <LogoMark size={size} tone={tone} />
      {showWord && (
        <span
          className={`font-display text-[23px] leading-none tracking-[-0.035em] ${
            tone === 'paper' ? 'text-paper' : 'text-ink'
          } ${wordClassName}`}
        >
          Mise
        </span>
      )}
    </span>
  );
}
