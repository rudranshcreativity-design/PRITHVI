import type { AlertSeverity, ProvenanceLabel } from '../../types/prithvi';

export function ProvenanceText({ label }: { label: ProvenanceLabel }) {
  const color =
    label === 'OBSERVED'
      ? 'text-emerald-300'
      : label === 'INFERRED'
        ? 'text-cyan-300'
        : label === 'PLANNED'
          ? 'text-violet-300'
          : 'text-amber-300';

  return (
    <span className={`font-mono text-[10px] font-semibold tracking-[0.08em] uppercase ${color}`}>
      {label}
    </span>
  );
}

export function SeverityText({ severity }: { severity: AlertSeverity }) {
  if (severity === 'Critical') {
    return <span className="text-xs font-semibold text-rose-300">✖ Critical</span>;
  }
  if (severity === 'Warning') {
    return <span className="text-xs font-semibold text-amber-300">▲ Warning</span>;
  }
  if (severity === 'Watch') {
    return <span className="text-xs font-semibold text-yellow-200">◆ Watch</span>;
  }
  if (severity === 'Advisory') {
    return <span className="text-xs font-semibold text-sky-300">● Advisory</span>;
  }
  return <span className="text-xs font-semibold text-emerald-300">○ Informational</span>;
}

export function SectionHeader({
  title,
  subtitle,
  provenance,
  right,
}: {
  title: string;
  subtitle?: string;
  provenance?: ProvenanceLabel;
  right?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between border-b border-white/10 pb-4 mb-5">
      <div className="min-w-0 space-y-1.5">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] font-medium text-slate-300/90">
          <span className="tracking-wide text-slate-200">PRITHVI Intelligence</span>
          {provenance && (
            <>
              <span className="text-slate-500" aria-hidden="true">·</span>
              <ProvenanceText label={provenance} />
            </>
          )}
        </div>
        <h1 className="text-2xl sm:text-[28px] font-semibold tracking-tight text-white leading-tight text-balance">
          {title}
        </h1>
        {subtitle && (
          <p className="text-[13px] sm:text-sm text-slate-300/85 max-w-2xl leading-relaxed">
            {subtitle}
          </p>
        )}
      </div>
      {right && <div className="flex flex-wrap items-center gap-2 shrink-0">{right}</div>}
    </div>
  );
}

const TONE_STYLES = {
  neutral: {
    val: 'text-white',
    glow: 'radial-gradient(circle at 85% 15%, rgba(148, 163, 184, 0.14), transparent 58%)',
    border: 'hover:border-slate-400/40',
  },
  safe: {
    val: 'text-emerald-300',
    glow: 'radial-gradient(circle at 85% 15%, rgba(16, 185, 129, 0.18), transparent 58%)',
    border: 'hover:border-emerald-400/45',
  },
  warn: {
    val: 'text-amber-300',
    glow: 'radial-gradient(circle at 85% 15%, rgba(245, 158, 11, 0.18), transparent 58%)',
    border: 'hover:border-amber-400/45',
  },
  critical: {
    val: 'text-rose-300',
    glow: 'radial-gradient(circle at 85% 15%, rgba(244, 63, 94, 0.20), transparent 58%)',
    border: 'hover:border-rose-400/45',
  },
  accent: {
    val: 'text-sky-300',
    glow: 'radial-gradient(circle at 85% 15%, rgba(56, 189, 248, 0.20), transparent 58%)',
    border: 'hover:border-sky-400/45',
  },
} as const;

export function MetricBlock({
  label,
  value,
  unit,
  delta,
  tone = 'neutral',
}: {
  label: string;
  value: string | number;
  unit?: string;
  delta?: string;
  tone?: 'neutral' | 'safe' | 'warn' | 'critical' | 'accent';
}) {
  const s = TONE_STYLES[tone];

  return (
    <div
      className={`relative overflow-hidden prithvi-panel rounded-xl px-4 py-4 prithvi-card-hover ${s.border}`}
    >
      <div className="absolute inset-0 pointer-events-none" style={{ background: s.glow }} aria-hidden="true" />
      <div className="relative">
        <div className="text-[11px] font-medium text-slate-300/90 leading-snug">{label}</div>
        <div className="flex items-baseline gap-1.5 mt-1.5">
          <span className={`font-mono tabular-nums text-2xl sm:text-[26px] font-semibold tracking-tight leading-none ${s.val}`}>
            {value}
          </span>
          {unit && <span className="font-mono text-xs text-slate-400">{unit}</span>}
        </div>
        {delta && <div className="text-[11px] text-slate-400 mt-2 leading-snug">{delta}</div>}
      </div>
    </div>
  );
}
