import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Download,
  Gauge,
  Info,
  Printer,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { CauseLikelihood, DiagnosticReport, SignalSeverity, VerdictCategory } from '../types/diagnostics';

interface ReportViewProps {
  report: DiagnosticReport;
  onBack: () => void;
}

const VERDICT_STYLES: Record<
  VerdictCategory,
  { badge: string; border: string; ring: string; tint: string }
> = {
  healthy: {
    badge: 'bg-[#e6f4ea] text-[#137333] border-[#ceead6]',
    border: 'border-l-4 border-l-[#1e8e3e]',
    ring: '#1e8e3e',
    tint: 'text-[#137333]',
  },
  normal_boost: {
    badge: 'bg-[#e8f0fe] text-[#1967d2] border-[#d2e3fc]',
    border: 'border-l-4 border-l-[#1a73e8]',
    ring: '#1a73e8',
    tint: 'text-[#1967d2]',
  },
  monitor: {
    badge: 'bg-[#fef7e0] text-[#b06000] border-[#fde293]',
    border: 'border-l-4 border-l-[#e37400]',
    ring: '#e37400',
    tint: 'text-[#b06000]',
  },
  dust_airflow: {
    badge: 'bg-[#fef7e0] text-[#b06000] border-[#fde293]',
    border: 'border-l-4 border-l-[#e37400]',
    ring: '#e37400',
    tint: 'text-[#b06000]',
  },
  background_load: {
    badge: 'bg-[#f3e8fd] text-[#681da8] border-[#e9d2fd]',
    border: 'border-l-4 border-l-[#8430ce]',
    ring: '#8430ce',
    tint: 'text-[#681da8]',
  },
  paste_likely: {
    badge: 'bg-[#fce8e6] text-[#c5221f] border-[#fad2cf]',
    border: 'border-l-4 border-l-[#d93025]',
    ring: '#d93025',
    tint: 'text-[#c5221f]',
  },
  fan_pump_issue: {
    badge: 'bg-[#fce8e6] text-[#a50e0e] border-[#f6aea9]',
    border: 'border-l-4 border-l-[#c5221f]',
    ring: '#c5221f',
    tint: 'text-[#a50e0e]',
  },
  inconclusive: {
    badge: 'bg-[#f1f3f4] text-[#5f6368] border-[#dadce0]',
    border: 'border-l-4 border-l-[#80868b]',
    ring: '#80868b',
    tint: 'text-[#5f6368]',
  },
};

const CAUSE_COLORS: Record<CauseLikelihood['id'], string> = {
  paste: '#d93025',
  dust: '#e37400',
  background: '#8430ce',
  fan_pump: '#a50e0e',
  ambient_boost: '#1a73e8',
};

function severityIcon(sev: SignalSeverity) {
  if (sev === 'good') return <CheckCircle2 className="h-4 w-4 shrink-0 text-[#1e8e3e]" />;
  if (sev === 'warn') return <AlertTriangle className="h-4 w-4 shrink-0 text-[#e37400]" />;
  if (sev === 'critical') return <XCircle className="h-4 w-4 shrink-0 text-[#d93025]" />;
  return <Info className="h-4 w-4 shrink-0 text-[#1a73e8]" />;
}

function severityBg(sev: SignalSeverity) {
  switch (sev) {
    case 'good':
      return 'border-[#ceead6] bg-[#f6fbf7]';
    case 'warn':
      return 'border-[#fde293] bg-[#fffdf5]';
    case 'critical':
      return 'border-[#fad2cf] bg-[#fef7f6]';
    default:
      return 'border-[#dadce0] bg-[#f8f9fa]';
  }
}

export function ReportView({ report, onBack }: ReportViewProps) {
  const style = VERDICT_STYLES[report.verdict];
  const radius = 48;
  const circumference = 2 * Math.PI * radius;
  const dashOffset =
    report.verdict === 'inconclusive' ? circumference : circumference * (1 - report.healthScore / 100);

  const exportJson = () => {
    const payload = {
      generatedBy: 'PastePulse',
      createdAt: report.createdAt,
      device: report.deviceSummary,
      cpuArchitecture: report.cpuArchLabel,
      tjMaxC: report.tjMaxC,
      healthScore: report.verdict === 'inconclusive' ? null : report.healthScore,
      scoreAttribution: report.scoreAttribution,
      confidence: report.confidence,
      verdict: report.verdict,
      verdictTitle: report.verdictTitle,
      verdictSummary: report.verdictSummary,
      causes: report.causes,
      signals: report.signals,
      actions: report.actions,
      sensorMetadata: report.sensorLog?.metadata,
      sensorSummary: report.sensorLog?.summary,
    };

    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pastepulse-report-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const coreBarData =
    report.sensorLog && report.sensorLog.summary.coreNames.length >= 2
      ? report.sensorLog.summary.coreNames.map((name, i) => ({
          name,
          avgLoad: Math.round(report.sensorLog!.summary.coreAvgLoadTemps[i] * 10) / 10,
        }))
      : [];
  const minCoreAvg = coreBarData.length > 0 ? Math.min(...coreBarData.map((d) => d.avgLoad)) : 0;

  const timelineSamples = (() => {
    const raw = report.sensorLog?.samples ?? [];
    if (raw.length <= 180) return raw;
    const step = Math.ceil(raw.length / 180);
    return raw.filter((_, i) => i % step === 0 || i === raw.length - 1);
  })();

  return (
    <div className="space-y-6 pb-12">
      {/* Toolbar */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#dadce0] bg-white px-3.5 py-2 text-xs font-medium text-[#3c4043] hover:bg-[#f1f3f4]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to scanner
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={exportJson}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#dadce0] bg-white px-3.5 py-2 text-xs font-medium text-[#3c4043] hover:bg-[#f1f3f4]"
          >
            <Download className="h-3.5 w-3.5 text-[#1a73e8]" />
            Export JSON
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#1a73e8] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#1557b0]"
          >
            <Printer className="h-3.5 w-3.5" />
            Print / PDF
          </button>
        </div>
      </div>

      {/* Executive Verdict Card */}
      <div className={`surface-card flex flex-col items-start gap-6 p-6 sm:flex-row sm:items-center sm:p-7 ${style.border}`}>
        <div className="relative flex h-28 w-28 shrink-0 items-center justify-center">
          <svg className="h-full w-full -rotate-90" viewBox="0 0 116 116">
            <circle cx="58" cy="58" r={radius} fill="none" stroke="#e8eaed" strokeWidth="9" />
            <circle
              cx="58"
              cy="58"
              r={radius}
              fill="none"
              stroke={style.ring}
              strokeWidth="9"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
              className="transition-all duration-700"
            />
          </svg>
          <div className="absolute text-center">
            <div className="font-mono text-2xl font-semibold text-[#202124] tabular-nums">
              {report.verdict === 'inconclusive' ? '—' : report.healthScore}
            </div>
            <div className="text-[10px] font-medium uppercase tracking-wider text-[#5f6368]">
              {report.verdict === 'inconclusive' ? 'N/A' : 'Score'}
            </div>
          </div>
        </div>

        <div className="flex-1 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${style.badge}`}>
              Diagnostic Report
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border border-[#dadce0] bg-[#f8f9fa] px-2.5 py-0.5 text-[11px] font-medium text-[#5f6368]">
              <ShieldCheck className="h-3.5 w-3.5 text-[#1a73e8]" />
              Confidence: {report.confidence}
            </span>
            <span className="rounded-full border border-[#dadce0] bg-[#f8f9fa] px-2.5 py-0.5 font-mono text-[11px] text-[#5f6368]">
              TjMax {report.tjMaxC}°C
            </span>
          </div>

          <h1 className="text-2xl font-semibold tracking-tight text-[#202124]">{report.verdictTitle}</h1>
          <p className="max-w-2xl text-sm leading-relaxed text-[#5f6368]">{report.verdictSummary}</p>
          <div className="pt-1 text-xs text-[#80868b]">
            {report.deviceSummary} · Ambient {report.context.ambientTempC}°C
            {report.sensorLog && (
              <>
                {' '}
                · {report.sensorLog.rowCount} samples (n={report.sensorLog.metadata.idleSampleCount} idle, n=
                {report.sensorLog.metadata.loadSampleCount} load)
              </>
            )}
          </div>
        </div>
      </div>

      {/* Scan Summary + Root Cause Grid */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="surface-card p-5">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#202124]">
            <Gauge className="h-4 w-4 text-[#1a73e8]" />
            Scan Summary
          </div>
          <p className="mt-1 text-xs text-[#5f6368]">
            {report.scoreAttribution?.hardwareNotes ?? `${report.cpuArchLabel} (${report.tjMaxC}°C TjMax)`}
          </p>
          <div className="mt-4 grid grid-cols-2 gap-2.5">
            <div className="rounded-lg border border-[#dadce0] bg-[#f8f9fa] px-3 py-2.5">
              <div className="text-[10px] font-medium uppercase tracking-wide text-[#5f6368]">Idle avg</div>
              <div className="mt-0.5 font-mono text-base font-semibold text-[#202124] tabular-nums">
                {report.sensorLog?.summary.idleTempAvgC !== undefined
                  ? `${report.sensorLog.summary.idleTempAvgC.toFixed(1)}°C`
                  : '—'}
              </div>
            </div>
            <div className="rounded-lg border border-[#dadce0] bg-[#f8f9fa] px-3 py-2.5">
              <div className="text-[10px] font-medium uppercase tracking-wide text-[#5f6368]">Load avg</div>
              <div className="mt-0.5 font-mono text-base font-semibold text-[#202124] tabular-nums">
                {report.sensorLog?.summary.loadTempAvgC !== undefined
                  ? `${report.sensorLog.summary.loadTempAvgC.toFixed(1)}°C`
                  : '—'}
              </div>
            </div>
            <div className="rounded-lg border border-[#dadce0] bg-[#f8f9fa] px-3 py-2.5">
              <div className="text-[10px] font-medium uppercase tracking-wide text-[#5f6368]">Peak CPU</div>
              <div className="mt-0.5 font-mono text-base font-semibold text-[#202124] tabular-nums">
                {report.sensorLog?.summary.maxTempC !== undefined
                  ? `${report.sensorLog.summary.maxTempC.toFixed(1)}°C`
                  : '—'}
              </div>
            </div>
            <div className="rounded-lg border border-[#dadce0] bg-[#f8f9fa] px-3 py-2.5">
              <div className="text-[10px] font-medium uppercase tracking-wide text-[#5f6368]">Risk pts</div>
              <div className="mt-0.5 font-mono text-base font-semibold text-[#202124] tabular-nums">
                {report.scoreAttribution ? `${report.scoreAttribution.measuredPenalty} pts` : '—'}
              </div>
            </div>
          </div>
        </div>

        <div className="surface-card p-5 lg:col-span-2">
          <h2 className="text-sm font-semibold text-[#202124]">Root-Cause Likelihood</h2>
          <p className="mt-0.5 text-xs text-[#5f6368]">Relative probability inferred from measured thermal signatures</p>
          <div className="mt-4 space-y-3">
            {[...report.causes]
              .sort((a, b) => b.score - a.score)
              .map((cause) => (
                <div key={cause.id} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[#202124]">
                      {cause.label}
                      <span className="ml-2 hidden font-normal text-[#80868b] sm:inline">{cause.note}</span>
                    </span>
                    <span className="font-mono font-semibold text-[#202124] tabular-nums">{cause.score}%</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-[#e8eaed]">
                    <div
                      className="h-full rounded-full transition-all duration-700"
                      style={{
                        width: `${Math.max(cause.score > 0 ? 2 : 0, cause.score)}%`,
                        backgroundColor: CAUSE_COLORS[cause.id] ?? '#1a73e8',
                      }}
                    />
                  </div>
                </div>
              ))}
          </div>
        </div>
      </div>

      {/* Telemetry Charts */}
      {report.sensorLog && timelineSamples.length > 0 && (
        <div className={`grid grid-cols-1 gap-5 ${coreBarData.length > 0 ? 'lg:grid-cols-2' : ''}`}>
          <div className="surface-card p-5">
            <h2 className="text-sm font-semibold text-[#202124]">Temperature, Usage &amp; Power Timeline</h2>
            <p className="mb-4 text-xs text-[#5f6368]">Recorded directly from hardware sensors during the scan</p>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={timelineSamples} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e8eaed" />
                  <XAxis dataKey="timeLabel" stroke="#80868b" tick={{ fontSize: 11, fill: '#5f6368' }} />
                  <YAxis stroke="#80868b" tick={{ fontSize: 11, fill: '#5f6368' }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#ffffff',
                      borderColor: '#dadce0',
                      borderRadius: '8px',
                      boxShadow: '0 2px 6px rgba(60,64,67,0.12)',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <ReferenceLine
                    y={report.tjMaxC}
                    stroke="#c5221f"
                    strokeDasharray="4 4"
                    label={{ value: `TjMax ${report.tjMaxC}°C`, position: 'insideTopRight', fill: '#c5221f', fontSize: 10 }}
                  />
                  <Area type="monotone" dataKey="cpuTempC" name="CPU Temp (°C)" stroke="#d93025" fill="#d93025" fillOpacity={0.08} strokeWidth={2} />
                  <Line type="monotone" dataKey="gpuCoreTempC" name="GPU Temp (°C)" stroke="#1a73e8" strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="cpuPowerW" name="CPU Power (W)" stroke="#e37400" strokeWidth={1.6} dot={false} />
                  <Line type="monotone" dataKey="cpuUsagePct" name="CPU Usage (%)" stroke="#681da8" strokeWidth={1.5} dot={false} strokeDasharray="4 3" />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>

          {coreBarData.length > 0 && (
            <div className="surface-card p-5">
              <div className="mb-4 flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-[#202124]">Per-Core Average Load Temp</h2>
                  <p className="text-xs text-[#5f6368]">Wide spreads indicate uneven paste coverage or pressure</p>
                </div>
                {report.sensorLog.summary.avgLoadCoreDeltaC !== undefined && (
                  <span className="rounded-full bg-[#f1f3f4] px-2.5 py-1 font-mono text-xs font-medium text-[#202124]">
                    Δ {report.sensorLog.summary.avgLoadCoreDeltaC.toFixed(1)}°C
                  </span>
                )}
              </div>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={coreBarData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e8eaed" />
                    <XAxis dataKey="name" stroke="#80868b" tick={{ fontSize: 10, fill: '#5f6368' }} />
                    <YAxis domain={['dataMin - 5', 'dataMax + 5']} stroke="#80868b" tick={{ fontSize: 11, fill: '#5f6368' }} unit="°" />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#ffffff',
                        borderColor: '#dadce0',
                        borderRadius: '8px',
                        fontSize: '12px',
                      }}
                      formatter={(v: unknown) => [`${Number(v).toFixed(1)}°C`, 'Avg load temp']}
                    />
                    <Bar dataKey="avgLoad" radius={[4, 4, 0, 0]}>
                      {coreBarData.map((entry, idx) => {
                        const diff = entry.avgLoad - minCoreAvg;
                        const fill = diff >= 11 ? '#d93025' : diff >= 6 ? '#e37400' : '#1a73e8';
                        return <Cell key={`cell-${idx}`} fill={fill} />;
                      })}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Evidence & Signals */}
      <div className="surface-card p-6">
        <h2 className="text-sm font-semibold text-[#202124]">Evidence &amp; Signal Checks</h2>
        <p className="mt-0.5 text-xs text-[#5f6368]">Every finding includes its target threshold and data provenance</p>
        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
          {report.signals.map((sig) => (
            <div key={sig.id} className={`rounded-lg border p-4 ${severityBg(sig.severity)}`}>
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  {severityIcon(sig.severity)}
                  <span className="text-xs font-semibold text-[#202124]">{sig.title}</span>
                </div>
                <span className="font-mono text-xs font-semibold text-[#202124] tabular-nums">{sig.value}</span>
              </div>
              <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#5f6368]">
                <span>Target: {sig.threshold}</span>
                {sig.provenance && (
                  <span className="rounded border border-[#dadce0] bg-white px-1.5 py-0.5 text-[10px] font-medium text-[#5f6368]">
                    {sig.provenance}
                  </span>
                )}
              </div>
              <p className="mt-2 text-xs leading-relaxed text-[#3c4043]">{sig.explanation}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Recommended Actions */}
      <div className="surface-card p-6">
        <h2 className="text-sm font-semibold text-[#202124]">Recommended Next Steps</h2>
        <div className="mt-4 divide-y divide-[#e8eaed]">
          {report.actions.map((action, idx) => (
            <div key={idx} className="flex items-start gap-3 py-3.5 first:pt-0 last:pb-0">
              <span
                className={`mt-0.5 shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                  action.priority === 'high'
                    ? 'bg-[#fce8e6] text-[#c5221f]'
                    : action.priority === 'medium'
                      ? 'bg-[#fef7e0] text-[#b06000]'
                      : 'bg-[#e6f4ea] text-[#137333]'
                }`}
              >
                {action.priority}
              </span>
              <div>
                <div className="text-sm font-medium text-[#202124]">{action.title}</div>
                <p className="mt-0.5 text-xs leading-relaxed text-[#5f6368]">{action.detail}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
