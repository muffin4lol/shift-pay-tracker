import React, { useState } from 'react';
import {
  Home, ShoppingCart, Bus, Coffee, Zap, HeartPulse, ShoppingBag, Tag,
  TrendingUp, Briefcase, RotateCcw, Sparkles, PlusCircle, Landmark,
  CreditCard, Wallet, ShieldCheck, ArrowUpRight, ArrowDownLeft, ArrowLeftRight,
} from 'lucide-react';

export const CATEGORY_ICON_MAP = {
  home: Home,
  'shopping-cart': ShoppingCart,
  bus: Bus,
  coffee: Coffee,
  zap: Zap,
  'heart-pulse': HeartPulse,
  'shopping-bag': ShoppingBag,
  tag: Tag,
  'trending-up': TrendingUp,
  briefcase: Briefcase,
  'rotate-ccw': RotateCcw,
  sparkles: Sparkles,
  'plus-circle': PlusCircle,
};

export function CategoryIcon({ name, size = 16, className = '' }) {
  const Icon = CATEGORY_ICON_MAP[name] || Tag;
  return <Icon size={size} strokeWidth={1.9} className={className} aria-hidden="true" />;
}

export function AccountIcon({ type, size = 16 }) {
  if (type === 'checking') return <Landmark size={size} strokeWidth={1.9} aria-hidden="true" />;
  if (type === 'credit') return <CreditCard size={size} strokeWidth={1.9} aria-hidden="true" />;
  if (type === 'savings') return <ShieldCheck size={size} strokeWidth={1.9} aria-hidden="true" />;
  return <Wallet size={size} strokeWidth={1.9} aria-hidden="true" />;
}

export function TxKindIcon({ kind, categoryIcon, size = 16 }) {
  if (kind === 'transfer') return <ArrowLeftRight size={size} strokeWidth={1.9} aria-hidden="true" />;
  if (kind === 'income' && !categoryIcon) return <ArrowDownLeft size={size} strokeWidth={1.9} aria-hidden="true" />;
  if (kind === 'expense' && !categoryIcon) return <ArrowUpRight size={size} strokeWidth={1.9} aria-hidden="true" />;
  return <CategoryIcon name={categoryIcon} size={size} />;
}

export const formatMoney = (minor, currency = 'EUR', opts = {}) => {
  const abs = Math.abs(minor) / 100;
  const formatted = new Intl.NumberFormat('en-IE', {
    style: 'currency',
    currency,
    minimumFractionDigits: opts.compact && minor % 100 === 0 ? 0 : 2,
    maximumFractionDigits: opts.compact && minor % 100 === 0 ? 0 : 2,
  }).format(abs);
  if (minor < 0) return `−${formatted}`;
  if (opts.plus && minor > 0) return `+${formatted}`;
  return formatted;
};

export function WealthAreaChart({ points = [], currency = 'EUR', height = 132, empty = false, id = 'area' }) {
  const [hoverIdx, setHoverIdx] = useState(null);
  const W = 360;
  const H = height;
  const padTop = 10;
  const padBot = 6;
  const padRight = 8;

  const vals = points.length ? points.map((p) => p.value) : [20, 28, 26, 36, 42, 48, 56, 68];
  const minV = empty ? 0 : Math.min(...vals, 0);
  const maxV = empty ? 100 : Math.max(...vals, minV + 100);
  const span = Math.max(1, maxV - minV);

  const coords = vals.map((v, i) => {
    const x = vals.length === 1 ? W - padRight : (i / (vals.length - 1)) * (W - padRight);
    const y = padTop + (1 - (v - minV) / span) * (H - padTop - padBot);
    return { x, y, v, label: points[i]?.label || '' };
  });

  const linePath = coords.map((c, i) => `${i === 0 ? 'M' : 'L'}${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
  const areaPath = `${linePath} L${coords[coords.length - 1].x.toFixed(1)},${H} L${coords[0].x.toFixed(1)},${H} Z`;
  const last = coords[coords.length - 1];
  const active = hoverIdx !== null && coords[hoverIdx] ? coords[hoverIdx] : null;
  const strokeColor = empty ? 'var(--mm-muted)' : 'var(--mm-inflow)';
  const gradId = `mm-grad-${id}`;

  return (
    <div className="mm-area-wrap" style={{ height }}>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="none"
        className="mm-area-svg"
        role="img"
        aria-label={empty ? 'No data yet' : 'Balance trend chart'}
        onMouseLeave={() => setHoverIdx(null)}
      >
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={strokeColor} stopOpacity={empty ? '0.16' : '0.32'} />
            <stop offset="100%" stopColor={strokeColor} stopOpacity="0.01" />
          </linearGradient>
        </defs>
        <path d={areaPath} fill={`url(#${gradId})`} />
        <path
          d={linePath}
          fill="none"
          stroke={strokeColor}
          strokeOpacity={empty ? 0.35 : 1}
          strokeWidth="2.4"
          vectorEffect="non-scaling-stroke"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {!empty && coords.map((c, i) => (
          <rect
            key={i}
            x={Math.max(0, c.x - W / (coords.length * 2))}
            y="0"
            width={W / coords.length}
            height={H}
            fill="transparent"
            onMouseEnter={() => setHoverIdx(i)}
          />
        ))}
      </svg>
      {!empty && (
        <span
          className="mm-area-dot"
          style={{
            left: `${((active || last).x / W) * 100}%`,
            top: `${((active || last).y / H) * 100}%`,
          }}
        />
      )}
      {active && !empty && (
        <div
          className="mm-chart-tooltip"
          style={{
            left: `${Math.min(82, Math.max(18, (active.x / W) * 100))}%`,
          }}
        >
          <span>{active.label}</span>
          <strong>{formatMoney(active.v, currency)}</strong>
        </div>
      )}
    </div>
  );
}

export function CashFlowBarsChart({ buckets = [], currency = 'EUR', height = 128, empty = false, showLegend = true }) {
  const [hoverIdx, setHoverIdx] = useState(null);
  const ghost = [
    { label: 'W1', inflow: 42, outflow: 26 },
    { label: 'W2', inflow: 74, outflow: 50 },
    { label: 'W3', inflow: 36, outflow: 56 },
    { label: 'W4', inflow: 86, outflow: 38 },
    { label: 'W5', inflow: 64, outflow: 70 },
    { label: 'W6', inflow: 94, outflow: 44 },
  ];
  const data = empty ? ghost : buckets;
  const maxV = Math.max(1, ...data.flatMap((b) => [b.inflow, b.outflow]));

  return (
    <div className="mm-bars-wrap">
      <div className={`mm-bars-stage${empty ? ' is-empty' : ''}`} style={{ height }}>
        {data.map((b, i) => (
          <div
            className="mm-bar-group"
            key={i}
            onMouseEnter={() => !empty && setHoverIdx(i)}
            onMouseLeave={() => setHoverIdx(null)}
            title={empty ? undefined : `${b.label}: In ${formatMoney(b.inflow, currency)} · Out ${formatMoney(b.outflow, currency)}`}
          >
            <div className="mm-bar-pair">
              <span
                className="mm-bar inflow"
                style={{ height: `${b.inflow > 0 ? Math.max(6, (b.inflow / maxV) * 100) : 0}%` }}
              />
              <span
                className="mm-bar outflow"
                style={{ height: `${b.outflow > 0 ? Math.max(6, (b.outflow / maxV) * 100) : 0}%` }}
              />
            </div>
            {hoverIdx === i && !empty && (
              <div className="mm-bar-tooltip">
                <span>{b.label}</span>
                <strong className="mm-in">{formatMoney(b.inflow, currency, { plus: true })}</strong>
                <strong className="mm-out">{formatMoney(-b.outflow, currency)}</strong>
              </div>
            )}
          </div>
        ))}
      </div>
      {showLegend && (
        <div className="mm-bars-legend">
          <span><i className="inflow" /> Inflow</span>
          <span><i className="outflow" /> Outflow</span>
        </div>
      )}
    </div>
  );
}

export function ExpensesDonutChart({ categories = [], currency = 'EUR', size = 186, showCallouts = true }) {
  const empty = !categories.length;
  const r = 68;
  const cx = 100;
  const cy = 100;
  const stroke = 28;
  const C = 2 * Math.PI * r;

  const display = empty
    ? [{ categoryId: 'e1', name: 'Empty', color: 'var(--mm-soft)', pct: 100, amount: 0 }]
    : categories.slice(0, 5);

  // Merge remainder beyond 5 into last slice if needed
  if (!empty && categories.length > 5) {
    const rest = categories.slice(5);
    const restAmt = rest.reduce((s, x) => s + x.amount, 0);
    const restPct = rest.reduce((s, x) => s + x.pct, 0);
    display.push({ categoryId: 'other', name: 'Other', color: '#8ea199', amount: restAmt, pct: restPct });
  }

  let cumulative = 0;
  const segments = display.map((item) => {
    const frac = Math.max(0, item.pct) / 100;
    const len = frac * C;
    const startAngle = -Math.PI / 2 + cumulative * 2 * Math.PI;
    const midAngle = startAngle + frac * Math.PI;
    const offset = -cumulative * C;
    cumulative += frac;
    const gap = display.length > 1 ? 2.5 : 0;
    return {
      ...item,
      dash: `${Math.max(0, len - gap)} ${C}`,
      offset,
      midX: Math.cos(midAngle),
      midY: Math.sin(midAngle),
    };
  });

  const boxW = showCallouts ? size + 128 : size;
  const boxH = showCallouts ? size + 64 : size;

  return (
    <div className="mm-donut-wrap" style={{ width: '100%', maxWidth: boxW, height: boxH }}>
      <div className="mm-donut-center" style={{ width: size, height: size }}>
        <svg viewBox="0 0 200 200" width={size} height={size} role="img" aria-label={empty ? 'No expenses yet' : 'Expense breakdown donut chart'}>
          {segments.map((s) => (
            <circle
              key={s.categoryId}
              cx={cx}
              cy={cy}
              r={r}
              fill="none"
              stroke={s.color}
              strokeWidth={stroke}
              strokeDasharray={s.dash}
              strokeDashoffset={s.offset}
              transform="rotate(-90 100 100)"
              opacity={empty ? 0.55 : 1}
            >
              {!empty && <title>{`${s.name}: ${formatMoney(s.amount, currency)} (${s.pct}%)`}</title>}
            </circle>
          ))}
        </svg>
        {showCallouts && !empty && segments.slice(0, 5).map((s) => {
          const dist = size / 2 + 24;
          const left = size / 2 + s.midX * dist;
          const top = size / 2 + s.midY * (size / 2 + 18);
          return (
            <span
              key={s.categoryId}
              className="mm-donut-pill"
              style={{ left, top }}
              title={`${s.name}: ${formatMoney(s.amount, currency)}`}
            >
              <i style={{ background: s.color }} />
              {s.pct}%
            </span>
          );
        })}
      </div>
    </div>
  );
}

export function LiquidWaveGauge({ spent = 0, budget = 0, currency = 'EUR', size = 216, onSetBudget }) {
  const hasBudget = budget > 0;
  const rawPct = hasBudget ? Math.round((spent / budget) * 100) : 0;
  const fillPct = hasBudget ? Math.min(100, Math.max(8, rawPct)) : 10;
  const over = hasBudget && spent > budget;
  const warn = hasBudget && rawPct >= 90 && !over;

  // Wave vertical position (0 at top, size at bottom)
  const topY = size * (1 - fillPct / 100);
  const backColor = over ? 'var(--mm-wave-over-back)' : warn ? 'var(--mm-wave-warn-back)' : 'var(--mm-wave-back)';
  const frontColor = over ? 'var(--mm-wave-over-front)' : warn ? 'var(--mm-wave-warn-front)' : 'var(--mm-wave-front)';

  return (
    <div className="mm-wave-shell" style={{ width: size, height: size }}>
      <svg className="mm-wave-svg" viewBox={`0 0 ${size} ${size}`} width={size} height={size} aria-hidden="true">
        <path
          d={`M0,${topY + 6} Q${size * 0.25},${topY - 12} ${size * 0.5},${topY + 4} T${size},${topY + 2} L${size},${size} L0,${size} Z`}
          fill={backColor}
        />
        <path
          d={`M0,${topY + 12} Q${size * 0.28},${topY - 6} ${size * 0.56},${topY + 12} T${size},${topY + 8} L${size},${size} L0,${size} Z`}
          fill={frontColor}
        />
      </svg>
      <div className={`mm-wave-label${hasBudget && fillPct >= 46 ? ' on-fill' : ''}${over ? ' is-over' : ''}`}>
        <span className="mm-wave-kicker">Spent</span>
        <strong>{formatMoney(spent, currency, { compact: true })}</strong>
        {hasBudget ? (
          <small>{rawPct}% of {formatMoney(budget, currency, { compact: true })}</small>
        ) : onSetBudget ? (
          <button type="button" className="mm-wave-cta" onClick={(e) => { e.stopPropagation(); onSetBudget(); }}>
            Set budget
          </button>
        ) : (
          <small>No budget set</small>
        )}
      </div>
    </div>
  );
}
