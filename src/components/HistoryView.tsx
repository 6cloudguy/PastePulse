import { ArrowDownRight, ArrowRight, ArrowUpRight, GitCompareArrows, History, Minus, Trash2, X } from 'lucide-react';
import { useState } from 'react';
import { compareSensorLogs } from '../engine/diagnosticEngine';
import type { SavedReportEntry } from '../engine/reportHistory';
import type { ComparisonReport, DiagnosticReport, VerdictCategory } from '../types/diagnostics';

interface HistoryViewProps {
  entries: SavedReportEntry[];
  onOpenReport: (report: DiagnosticReport) => void;
  onDelete: (id: string) => void;
  onClearAll: () => void;
  onGoScan: () => void;
}

const BADGE_CLASSES: Record<VerdictCategory, string> = {
  healthy: 'bg-[#e6f4ea] text-[#137333] border-[#ceead6]',
  normal_boost: 'bg-[#e8f0fe] text-[#1967d2] border-[#d2e3fc]',
  monitor: 'bg-[#fef7e0] text-[#b06000] border-[#fde293]',
  dust_airflow: 'bg-[#fef7e0] text-[#b06000] border-[#fde293]',
  background_load: 'bg-[#f3e8fd] text-[#681da8] border-[#e9d2fd]',
  paste_likely: 'bg-[#fce8e6] text-[#c5221f] border-[#fad2cf]',
  fan_pump_issue: 'bg-[#fce8e6] text-[#a50e0e] border-[#f6aea9]',
  inconclusive: 'bg-[#f1f3f4] text-[#5f6368] border-[#dadce0]',
};

export function HistoryView({ entries, onOpenReport, onDelete, onClearAll, onGoScan }: HistoryViewProps) {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [comparison, setComparison] = useState<ComparisonReport | null>(null);

  const toggleSelect = (id: string) => {
    setComparison(null);
    setSelectedIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 2) return [prev[1], id];
      return [...prev, id];
    });
  };

  const handleCompare = () => {
    if (selectedIds.length !== 2) return;
    const first = entries.find((e) => e.id === selectedIds[0]);
    const second = entries.find((e) => e.id === selectedIds[1]);
    if (!first?.report.sensorLog || !second?.report.sensorLog) return;

    // Older scan = Before, newer scan = After
    const [before, after] =
      new Date(first.createdAt).getTime() <= new Date(second.createdAt).getTime()
        ? [first, second]
        : [second, first];

    setComparison(
      compareSensorLogs(
        before.report.sensorLog!,
        after.report.sensorLog!,
        before.report.context.ambientTempC,
        after.report.context.ambientTempC,
      ),
    );
  };

  return (
    <div className="space-y-6 pb-12">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[#202124] sm:text-2xl">Scan History</h1>
          <p className="mt-1 text-sm text-[#5f6368]">
            Stored locally in your browser. Select any two scans to compare before and after servicing.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {selectedIds.length === 2 && (
            <button
              type="button"
              onClick={handleCompare}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#1a73e8] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#1557b0]"
            >
              <GitCompareArrows className="h-3.5 w-3.5" />
              Compare selected (2)
            </button>
          )}
          {entries.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setSelectedIds([]);
                setComparison(null);
                onClearAll();
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#dadce0] bg-white px-3.5 py-2 text-xs font-medium text-[#3c4043] hover:border-[#f6aea9] hover:bg-[#fce8e6] hover:text-[#c5221f]"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear all
            </button>
          )}
        </div>
      </div>

      {/* Inline Before / After Comparison Card */}
      {comparison && (
        <div className="surface-card overflow-hidden border-l-4 border-l-[#1a73e8]">
          <div className="flex items-start justify-between gap-4 border-b border-[#e8eaed] bg-[#f8f9fa] px-5 py-4">
            <div>
              <div className="text-[11px] font-medium uppercase tracking-wide text-[#1a73e8]">
                Before vs. After Comparison
              </div>
              <h2 className="mt-0.5 text-base font-semibold text-[#202124]">{comparison.summaryTitle}</h2>
              <p className="mt-0.5 text-xs text-[#5f6368]">{comparison.summaryText}</p>
            </div>
            <button
              type="button"
              onClick={() => setComparison(null)}
              aria-label="Close comparison"
              className="rounded-md p-1 text-[#5f6368] hover:bg-[#e8eaed]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#e8eaed] text-[11px] font-medium text-[#5f6368]">
                <tr>
                  <th className="px-5 py-2.5">Metric</th>
                  <th className="px-4 py-2.5 text-right">Before</th>
                  <th className="px-4 py-2.5 text-right">After</th>
                  <th className="px-5 py-2.5 text-right">Change</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f1f3f4]">
                {comparison.metrics
                  .filter((m) => m.before !== undefined || m.after !== undefined)
                  .map((m) => {
                    const fmt = (v: number | undefined) => {
                      if (v === undefined) return '—';
                      return m.unit === '°C/W'
                        ? v.toFixed(3)
                        : m.unit === '°C/s'
                          ? v.toFixed(2)
                          : v.toFixed(1);
                    };
                    const hasDelta = m.delta !== undefined;
                    const isGood = hasDelta ? (m.lowerIsBetter ? m.delta! < -0.05 : m.delta! > 0.05) : false;
                    const isBad = hasDelta ? (m.lowerIsBetter ? m.delta! > 0.05 : m.delta! < -0.05) : false;
                    return (
                      <tr key={m.id}>
                        <td className="px-5 py-2.5 font-medium text-[#202124]">
                          {m.label} <span className="font-normal text-[#80868b]">({m.unit})</span>
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono text-[#5f6368] tabular-nums">
                          {fmt(m.before)}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono text-[#202124] tabular-nums">
                          {fmt(m.after)}
                        </td>
                        <td className="px-5 py-2.5 text-right font-mono font-semibold tabular-nums">
                          {hasDelta ? (
                            <span
                              className={`inline-flex items-center gap-0.5 ${
                                isGood ? 'text-[#137333]' : isBad ? 'text-[#c5221f]' : 'text-[#5f6368]'
                              }`}
                            >
                              {m.delta! > 0 ? (
                                <ArrowUpRight className="h-3.5 w-3.5" />
                              ) : m.delta! < 0 ? (
                                <ArrowDownRight className="h-3.5 w-3.5" />
                              ) : (
                                <Minus className="h-3.5 w-3.5" />
                              )}
                              {m.delta! > 0 ? '+' : ''}
                              {fmt(m.delta)} {m.unit}
                            </span>
                          ) : (
                            <span className="text-[#80868b]">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {entries.length === 0 ? (
        <div className="surface-card p-12 text-center">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-[#f1f3f4] text-[#5f6368]">
            <History className="h-5 w-5" />
          </div>
          <h2 className="mt-4 text-base font-semibold text-[#202124]">No scans recorded yet</h2>
          <p className="mt-1 text-sm text-[#5f6368]">
            Run a live scan to save a baseline and track changes after cleaning or repasting.
          </p>
          <button
            type="button"
            onClick={onGoScan}
            className="mt-5 inline-flex items-center gap-1.5 rounded-lg bg-[#1a73e8] px-4 py-2 text-sm font-medium text-white hover:bg-[#1557b0]"
          >
            Go to Scanner <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      ) : (
        <div className="surface-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#dadce0] bg-[#f8f9fa] text-[11px] font-medium text-[#5f6368]">
                <tr>
                  <th className="w-10 px-4 py-3 text-center">Cmp</th>
                  <th className="px-4 py-3">Date &amp; device</th>
                  <th className="px-4 py-3">Verdict</th>
                  <th className="px-4 py-3 text-right">Peak CPU</th>
                  <th className="px-4 py-3 text-right">Peak GPU</th>
                  <th className="px-4 py-3 text-right">Core Δ</th>
                  <th className="px-4 py-3 text-right">Score</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e8eaed]">
                {entries.map((e) => {
                  const checked = selectedIds.includes(e.id);
                  const canCompare = Boolean(e.report.sensorLog);
                  return (
                    <tr key={e.id} className={`transition ${checked ? 'bg-[#e8f0fe]/40' : 'hover:bg-[#f8f9fa]'}`}>
                      <td className="px-4 py-3.5 text-center">
                        <input
                          type="checkbox"
                          disabled={!canCompare}
                          checked={checked}
                          onChange={() => toggleSelect(e.id)}
                          aria-label={`Select scan ${e.id} for comparison`}
                          className="h-4 w-4 rounded border-[#dadce0] accent-[#1a73e8]"
                        />
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5">
                        <div className="font-medium text-[#202124]">
                          {new Date(e.createdAt).toLocaleDateString()} ·{' '}
                          {new Date(e.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </div>
                        <div className="truncate text-[11px] text-[#80868b]">{e.deviceSummary}</div>
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-block whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${BADGE_CLASSES[e.verdict]}`}
                        >
                          {e.verdictTitle}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono text-[#3c4043] tabular-nums">
                        {e.peakCpuTempC !== undefined ? `${e.peakCpuTempC.toFixed(1)}°C` : '—'}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono text-[#3c4043] tabular-nums">
                        {e.peakGpuTempC !== undefined ? `${e.peakGpuTempC.toFixed(0)}°C` : '—'}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono text-[#3c4043] tabular-nums">
                        {e.coreDeltaC !== undefined ? `${e.coreDeltaC.toFixed(1)}°C` : '—'}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono font-semibold text-[#202124] tabular-nums">
                        {e.verdict === 'inconclusive' ? '—' : `${e.healthScore}/100`}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onOpenReport(e.report)}
                            className="rounded-md border border-[#dadce0] bg-white px-3 py-1 text-xs font-medium text-[#1a73e8] hover:bg-[#e8f0fe]"
                          >
                            Open
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedIds((prev) => prev.filter((x) => x !== e.id));
                              onDelete(e.id);
                            }}
                            aria-label="Delete scan"
                            className="rounded-md p-1.5 text-[#80868b] hover:bg-[#fce8e6] hover:text-[#c5221f]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
