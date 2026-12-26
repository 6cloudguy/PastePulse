export interface AgentHandshake {
  type: 'handshake';
  version: string;
  os: string;
  cpuName: string;
  gpuName: string;
  isAdmin: boolean;
}

export interface ProcessEntry {
  pid: number;
  name: string;
  cpuPct: number;
  memMb: number;
}

export interface TelemetryTick {
  type: 'telemetry';
  ts: number;
  cpuUsagePct: number;
  cpuClockMHz: number | null;
  cpuTempC: number | null;
  coreTemps: Record<string, number>;
  coreDeltaC: number | null;
  cpuPowerW: number | null;
  fanRpm: number | null;
  gpuCoreTempC: number | null;
  gpuHotspotTempC: number | null;
  gpuPowerW: number | null;
  gpuUsagePct: number | null;
  ramUsedPct?: number;
  topProcesses: ProcessEntry[];
  stress?: { active: boolean; threads: number };
  sources: {
    cpuTemp: string | null;
    gpu: string | null;
  };
}

export interface ChartPoint {
  timeLabel: string;
  cpuTempC: number | null;
  gpuCoreTempC: number | null;
  cpuUsagePct: number;
  gpuPowerW: number | null;
}

export type ScanPresetKey = 'quick' | 'standard' | 'thorough';

export const SCAN_PRESETS: Record<
  ScanPresetKey,
  { label: string; idle: number; load: number; cool: number; total: number }
> = {
  quick: { label: '30s Quick', idle: 5, load: 17, cool: 8, total: 30 },
  standard: { label: '60s Standard', idle: 10, load: 35, cool: 15, total: 60 },
  thorough: { label: '120s Thorough', idle: 15, load: 75, cool: 30, total: 120 },
};
