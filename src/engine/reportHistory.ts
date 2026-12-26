import type { DiagnosticReport } from '../types/diagnostics';

export interface SavedReportEntry {
  id: string;
  createdAt: string;
  deviceSummary: string;
  verdict: DiagnosticReport['verdict'];
  verdictTitle: string;
  healthScore: number;
  confidence: DiagnosticReport['confidence'];
  peakCpuTempC?: number;
  peakGpuTempC?: number;
  coreDeltaC?: number;
  rowCount?: number;
  report: DiagnosticReport;
}

const STORAGE_KEY = 'pastepulse_scan_history_v1';
const MAX_ENTRIES = 15;

export function loadReportHistory(): SavedReportEntry[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, MAX_ENTRIES) : [];
  } catch {
    return [];
  }
}

export function saveReportToHistory(report: DiagnosticReport): SavedReportEntry[] {
  const gpuTemps = (report.sensorLog?.samples ?? [])
    .map((s) => s.gpuCoreTempC)
    .filter((v): v is number => v !== undefined);

  const entry: SavedReportEntry = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    createdAt: report.createdAt,
    deviceSummary: report.deviceSummary,
    verdict: report.verdict,
    verdictTitle: report.verdictTitle,
    healthScore: report.healthScore,
    confidence: report.confidence,
    peakCpuTempC: report.sensorLog?.summary.maxTempC,
    peakGpuTempC: gpuTemps.length > 0 ? Math.max(...gpuTemps) : undefined,
    coreDeltaC: report.sensorLog?.summary.avgLoadCoreDeltaC,
    rowCount: report.sensorLog?.rowCount,
    report,
  };

  const next = [entry, ...loadReportHistory()].slice(0, MAX_ENTRIES);
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore quota errors
  }
  return next;
}

export function deleteReportFromHistory(id: string): SavedReportEntry[] {
  const next = loadReportHistory().filter((e) => e.id !== id);
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export function clearReportHistory(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}
