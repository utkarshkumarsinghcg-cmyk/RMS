'use client';

import React, { useId, useMemo, useState } from 'react';
import { cn } from '@/lib/cn';

export interface ChartPoint {
  label: string;
  value: number;
  detail?: string;
}

export function BarChart({
  data,
  height = 220,
  formatValue = (v: number) => String(v),
  className,
  accentLast,
}: {
  data: ChartPoint[];
  height?: number;
  formatValue?: (value: number) => string;
  className?: string;
  accentLast?: boolean;
}) {
  const [active, setActive] = useState<number | null>(null);
  const max = Math.max(1, ...data.map((d) => d.value));
  const grid = 4;
  const width = 720;
  const padX = 26;
  const padTop = 18;
  const padBottom = 34;
  const innerW = width - padX * 2;
  const innerH = height - padTop - padBottom;
  const slot = innerW / Math.max(1, data.length);
  const barW = Math.min(34, slot * 0.52);

  const ticks = Array.from({ length: grid + 1 }).map((_, i) => (max / grid) * i);
  const current = active !== null ? data[active] : null;

  return (
    <div className={cn('relative', className)}>
      <div className="mb-2 flex h-6 items-baseline justify-between">
        <div className="text-[12px] text-muted">
          {current ? (
            <span className="inline-flex items-baseline gap-2">
              <span className="font-mono text-[13px] font-medium text-ink">{formatValue(current.value)}</span>
              <span>{current.label}</span>
              {current.detail && <span className="text-muted/80">· {current.detail}</span>}
            </span>
          ) : (
            <span>Hover a bar for the day's take</span>
          )}
        </div>
      </div>
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full" role="img" aria-label="Sales chart">
        {ticks.map((t, i) => {
          const y = padTop + innerH - (t / max) * innerH;
          return (
            <g key={i}>
              <line x1={padX} x2={width - padX} y1={y} y2={y} stroke="#DFDACD" strokeWidth="1" strokeDasharray={i === 0 ? '0' : '3 5'} />
              <text x={padX - 8} y={y + 3.5} textAnchor="end" fontSize="9" fill="#8A9089" fontFamily="inherit">
                {formatValue(t).replace(/\.00$/, '')}
              </text>
            </g>
          );
        })}
        {data.map((d, i) => {
          const h = (d.value / max) * innerH;
          const x = padX + slot * i + (slot - barW) / 2;
          const y = padTop + innerH - h;
          const isActive = active === i;
          const fill = accentLast && i === data.length - 1 ? '#C6861F' : isActive ? '#1C332B' : '#5C7250';
          return (
            <g key={`${d.label}-${i}`} onMouseEnter={() => setActive(i)} onMouseLeave={() => setActive(null)}>
              <rect x={padX + slot * i} y={padTop} width={slot} height={innerH} fill="transparent" />
              <rect
                x={x}
                y={y}
                width={barW}
                height={Math.max(2, h)}
                rx={Math.min(4, barW / 3)}
                fill={fill}
                opacity={active === null || isActive ? 1 : 0.55}
                style={{ transition: 'opacity 120ms ease' }}
              />
              <text
                x={x + barW / 2}
                y={height - 12}
                textAnchor="middle"
                fontSize="9.5"
                fill={isActive ? '#16211C' : '#8A9089'}
                fontFamily="inherit"
              >
                {d.label}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export function MiniBars({
  values,
  className,
  tone = 'sage',
}: {
  values: number[];
  className?: string;
  tone?: 'sage' | 'saffron' | 'ink';
}) {
  const max = Math.max(1, ...values);
  const color = tone === 'saffron' ? '#C6861F' : tone === 'ink' ? '#13251F' : '#5C7250';
  return (
    <div className={cn('flex h-9 items-end gap-[3px]', className)} aria-hidden>
      {values.map((v, i) => (
        <span
          key={i}
          className="w-full min-w-[3px] rounded-t-[2px]"
          style={{ height: `${Math.max(8, (v / max) * 100)}%`, background: color, opacity: 0.35 + (i / Math.max(1, values.length)) * 0.65 }}
        />
      ))}
    </div>
  );
}

export function Donut({
  segments,
  size = 132,
  thickness = 16,
  centerLabel,
  centerValue,
}: {
  segments: Array<{ label: string; value: number; color: string }>;
  size?: number;
  thickness?: number;
  centerLabel?: string;
  centerValue?: string;
}) {
  const id = useId();
  const total = segments.reduce((acc, s) => acc + s.value, 0);
  const radius = (size - thickness) / 2;
  const circumference = 2 * Math.PI * radius;
  const arcs = useMemo(() => {
    let offset = 0;
    return segments.map((s) => {
      const fraction = total > 0 ? s.value / total : 0;
      const dash = fraction * circumference;
      const arc = { ...s, dash, offset, fraction };
      offset += dash;
      return arc;
    });
  }, [segments, total, circumference]);

  return (
    <div className="flex items-center gap-5">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="shrink-0" role="img" aria-label="Breakdown">
        <g transform={`rotate(-90 ${size / 2} ${size / 2})`}>
          <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="#F2EFE6" strokeWidth={thickness} />
          {arcs.map((arc, i) => (
            <circle
              key={`${id}-${i}`}
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke={arc.color}
              strokeWidth={thickness}
              strokeDasharray={`${Math.max(0, arc.dash - 3)} ${circumference}`}
              strokeDashoffset={-arc.offset}
              strokeLinecap="butt"
            />
          ))}
        </g>
        {(centerValue || centerLabel) && (
          <g>
            {centerValue && (
              <text x={size / 2} y={size / 2 - 1} textAnchor="middle" fontSize="15" fontWeight="500" fill="#16211C" fontFamily="inherit">
                {centerValue}
              </text>
            )}
            {centerLabel && (
              <text x={size / 2} y={size / 2 + 14} textAnchor="middle" fontSize="8.5" fill="#8A9089" fontFamily="inherit">
                {centerLabel}
              </text>
            )}
          </g>
        )}
      </svg>
      <div className="min-w-0 space-y-2">
        {segments.map((s) => (
          <div key={s.label} className="flex items-center gap-2 text-[12px]">
            <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: s.color }} />
            <span className="text-muted">{s.label}</span>
            <span className="ml-auto font-mono text-[12px] text-ink">
              {total > 0 ? `${Math.round((s.value / total) * 100)}%` : '0%'}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function OccupancyMeter({ occupied, total }: { occupied: number; total: number }) {
  const pct = total > 0 ? Math.round((occupied / total) * 100) : 0;
  return (
    <div>
      <div className="flex items-end justify-between">
        <span className="font-display text-[30px] leading-none mono text-ink">{pct}%</span>
        <span className="text-[12px] text-muted">
          {occupied}/{total} seated
        </span>
      </div>
      <div className="mt-2 flex h-2 gap-1 overflow-hidden rounded-full bg-bone">
        {Array.from({ length: Math.max(total, 1) }).map((_, i) => (
          <span key={i} className={cn('h-full flex-1 rounded-full', i < occupied ? 'bg-saffron' : 'bg-line')} />
        ))}
      </div>
    </div>
  );
}

export function Sparkline({ values, width = 120, height = 36, color = '#5C7250' }: { values: number[]; width?: number; height?: number; color?: string }) {
  if (!values.length) return null;
  const max = Math.max(...values, 1);
  const min = Math.min(...values, 0);
  const range = max - min || 1;
  const points = values.map((v, i) => {
    const x = (i / Math.max(1, values.length - 1)) * width;
    const y = height - ((v - min) / range) * (height - 4) - 2;
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden className="overflow-visible">
      <polyline points={`0,${height} ${points.join(' ')} ${width},${height}`} fill={color} opacity="0.1" stroke="none" />
      <polyline points={points.join(' ')} fill="none" stroke={color} strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}
