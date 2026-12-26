import Papa from 'papaparse';
import type { CsvParseMetadata, DetectedColumns, ParsedSensorLog, SensorSample } from '../types/diagnostics';

export interface ParsedCsvBundle {
  log: ParsedSensorLog;
  rawRows: Record<string, string>[];
}

function detectDelimiter(csvText: string): ',' | ';' | '\t' {
  const firstLines = csvText.split(/\r?\n/).slice(0, 5).join('\n');
  const commas = (firstLines.match(/,/g) ?? []).length;
  const semis = (firstLines.match(/;/g) ?? []).length;
  const tabs = (firstLines.match(/\t/g) ?? []).length;
  if (semis > commas && semis >= tabs) return ';';
  if (tabs > commas && tabs > semis) return '\t';
  return ',';
}

function detectDecimalComma(rows: Record<string, string>[]): boolean {
  let commaDecimals = 0;
  let dotDecimals = 0;
  for (const row of rows.slice(0, 25)) {
    for (const v of Object.values(row)) {
      const s = String(v ?? '').trim();
      if (/^-?\d+,\d{1,3}$/.test(s)) commaDecimals += 1;
      else if (/^-?\d+\.\d{1,3}$/.test(s)) dotDecimals += 1;
    }
  }
  return commaDecimals > dotDecimals && commaDecimals >= 3;
}

function toNumber(raw: unknown, useDecimalComma: boolean): number | undefined {
  if (raw === null || raw === undefined) return undefined;
  let str = String(raw).trim();
  if (!str) return undefined;

  // Handle locale formatting safely:
  // - If EU decimal comma detected: strip dot thousands separators, replace comma with dot
  // - Else: strip comma thousands separators
  if (useDecimalComma) {
    str = str.replace(/\./g, '').replace(',', '.');
  } else {
    str = str.replace(/,(?=\d{3}(?:\D|$))/g, '');
  }

  const match = str.match(/-?\d+(?:\.\d+)?/);
  if (!match) return undefined;
  const n = Number(match[0]);
  return Number.isFinite(n) ? n : undefined;
}

function toBool(raw: unknown): boolean | undefined {
  if (raw === null || raw === undefined) return undefined;
  const s = String(raw).trim().toLowerCase();
  if (!s) return undefined;
  // Support multilingual HWInfo Yes/No exports (EN, DE, FR, ES, PT, IT)
  if (['yes', 'true', '1', 'active', 'ja', 'oui', 'sí', 'si', 'sim'].includes(s)) return true;
  if (['no', 'false', '0', 'inactive', 'nein', 'non', 'não', 'nao'].includes(s)) return false;
  return undefined;
}

function avg(arr: number[]): number | undefined {
  if (arr.length === 0) return undefined;
  return arr.reduce((a, b) => a + b, 0) / arr.length;
}

function parseTimestampSec(
  row: Record<string, string>,
  timeCol: string | undefined,
  idx: number,
  prevSec: number,
): number {
  if (!timeCol) return idx * 2;
  const raw = String(row[timeCol] ?? '').trim();
  if (!raw) return idx === 0 ? 0 : prevSec + 2;

  const hms = raw.match(/(\d{1,2}):(\d{2}):(\d{2})(?:[.,](\d+))?/);
  if (hms) {
    const h = Number(hms[1]);
    const m = Number(hms[2]);
    const s = Number(hms[3]);
    const ms = hms[4] ? Number(`0.${hms[4]}`) : 0;
    return h * 3600 + m * 60 + s + ms;
  }

  const num = Number(raw.replace(',', '.'));
  if (Number.isFinite(num)) return num;
  return idx === 0 ? 0 : prevSec + 2;
}

export function detectColumns(headers: string[]): DetectedColumns {
  const clean = headers.map((h) => h.trim()).filter(Boolean);

  const findFirst = (patterns: RegExp[], exclude?: RegExp) =>
    clean.find((h) => patterns.some((p) => p.test(h)) && (!exclude || !exclude.test(h)));

  const time = findFirst([/^time$/i, /timestamp/i, /date.*time/i, /^elapsed/i]);

  const cpuTempExclude =
    /distance|tjmax|limit|critical|throttl|offset|min|max|gpu|nvme|ssd|drive|pch|vrm|motherboard|ambient|system|dimm|ram|battery/i;
  const cpuTemp =
    findFirst(
      [
        /cpu\s*package.*\[?[°cC]+\]?/i,
        /cpu\s*\(tctl\/tdie\)/i,
        /cpu\s*die\s*\(average\)/i,
        /core\s*max/i,
        /cpu\s*temp/i,
        /package\s*temp/i,
        /^cpu\s*package$/i,
        /\/temperature\/0/i,
      ],
      cpuTempExclude,
    ) ?? findFirst([/\bcpu\b.*(°c|\[c\]|temp)/i], cpuTempExclude);

  const coreTempExclude =
    /distance|tjmax|limit|throttl|usage|util|clock|vid|power|gpu|effective|offset|critical|max|avg|average|package|ratio|voltage|core\s*#?\d+\s*clock/i;
  const coreTemps = clean.filter((h) => {
    if (coreTempExclude.test(h)) return false;
    const isCoreName =
      /(?:^|\b)(?:p-?core|e-?core|core)\s*#?\d+(?:\s*t\d+)?\b/i.test(h) ||
      /cpu\s*core\s*#?\d+/i.test(h) ||
      /ccd\d*\s*temp/i.test(h);
    const looksLikeTemp = /(°c|\[c\]|temp|temperature|\bc\b)/i.test(h) || !/(%|w|mhz|ghz|rpm|v)/i.test(h);
    return isCoreName && looksLikeTemp;
  });

  const cpuPower = findFirst(
    [
      /cpu\s*package\s*power/i,
      /cpu\s*ppt\b/i,
      /cpu\s*package.*\[?w\]?/i,
      /cpu\s*power/i,
      /package\s*power/i,
      /socket\s*power/i,
    ],
    /gpu|limit|pl1|pl2|ratio|throttl|core\s*voltage|memory|dram/i,
  );

  const cpuUsage = findFirst(
    [
      /total\s*cpu\s*usage/i,
      /cpu\s*total\s*\[?%\]?/i,
      /cpu\s*usage/i,
      /cpu\s*utilization/i,
      /processor\s*utility/i,
    ],
    /gpu|memory|ram|disk|core\s*#?\d+/i,
  );

  const cpuClock = findFirst(
    [
      /core\s*clocks?\s*\(avg\)/i,
      /core\s*effective\s*clocks?\s*\(avg\)/i,
      /cpu\s*clock/i,
      /p-?core\s*0\s*clock/i,
      /core\s*0\s*clock/i,
    ],
    /gpu|memory|bus|ratio|uncore|ring/i,
  );

  const fanRpm = findFirst(
    [
      /cpu\s*fan/i,
      /^cpu\s*\[?rpm\]?/i,
      /aio\s*pump/i,
      /pump\s*\[?rpm\]?/i,
      /fan\s*1\b.*rpm/i,
      /\bfan\b.*\[?rpm\]?/i,
    ],
    /gpu|control|duty|%/i,
  );

  const gpuHotspotTemp = findFirst(
    [/gpu\s*hot\s*spot/i, /hot\s*spot\s*temp/i, /hotspot/i],
    /limit|throttl|memory/i,
  );

  const gpuCoreTemp = findFirst(
    [/gpu\s*temperature/i, /gpu\s*core\s*temp/i, /gpu\s*temp/i, /^gpu\s*core\b.*\[?°?c\]?/i],
    /hot\s*spot|hotspot|memory|vram|junction|limit|throttl/i,
  );

  const gpuUsage = findFirst(
    [/gpu\s*core\s*load/i, /gpu\s*usage/i, /gpu\s*utilization/i, /gpu\s*d3d\s*usage/i],
    /memory|vram|video|bus/i,
  );

  const throttling = findFirst([
    /cpu\s*thermal\s*throttling/i,
    /core\s*thermal\s*throttling/i,
    /package.*ring\s*thermal\s*throttling/i,
    /thermal\s*throttl/i,
    /\bprochot\b/i,
  ]);

  return {
    time,
    cpuTemp,
    coreTemps: coreTemps.slice(0, 32),
    cpuPower,
    cpuUsage,
    cpuClock,
    fanRpm,
    gpuCoreTemp,
    gpuHotspotTemp,
    gpuUsage,
    throttling,
  };
}

function detectSourceType(headers: string[], fileName: string): ParsedSensorLog['sourceType'] {
  const joined = `${fileName} ${headers.join(' ')}`.toLowerCase();
  if (joined.includes('hwinfo') || joined.includes('[°c]') || joined.includes('thermal throttling')) {
    return 'hwinfo';
  }
  if (
    joined.includes('librehardwaremonitor') ||
    joined.includes('openhardwaremonitor') ||
    joined.includes('/intelcpu/') ||
    joined.includes('/amdcpu/')
  ) {
    return 'librehardwaremonitor';
  }
  return 'generic_csv';
}

function isNonDataRow(row: Record<string, string>, cols: DetectedColumns): boolean {
  const vals = Object.values(row);
  if (vals.length === 0) return true;
  const firstNonEmpty = vals.find((v) => String(v ?? '').trim().length > 0);
  if (!firstNonEmpty) return true;
  const lowered = firstNonEmpty.trim().toLowerCase();
  // Strip repeated HWInfo header rows and trailing summary footer rows
  if (
    lowered === 'date' ||
    lowered === 'time' ||
    lowered.startsWith('average') ||
    lowered.startsWith('minimum') ||
    lowered.startsWith('maximum')
  ) {
    return true;
  }
  if (cols.cpuTemp && String(row[cols.cpuTemp] ?? '').includes('°C')) return true;
  return false;
}

export async function readFileWithEncoding(
  file: File,
): Promise<{ text: string; encoding: 'utf-8' | 'windows-1252' }> {
  const buf = await file.arrayBuffer();
  try {
    const utf8 = new TextDecoder('utf-8', { fatal: true }).decode(buf);
    return { text: utf8.replace(/^\uFEFF/, ''), encoding: 'utf-8' };
  } catch {
    // HWInfo64 on Windows frequently writes Windows-1252 / ISO-8859-1 for degree symbols (°C)
    const win1252 = new TextDecoder('windows-1252').decode(buf);
    return { text: win1252, encoding: 'windows-1252' };
  }
}

export function buildSensorLog(
  rawRows: Record<string, string>[],
  headers: string[],
  sourceName: string,
  ambientTempC = 24,
  options?: {
    columnOverrides?: Partial<DetectedColumns>;
    encoding?: 'utf-8' | 'windows-1252';
    delimiter?: ',' | ';' | '\t';
  },
): ParsedSensorLog {
  const autoCols = detectColumns(headers);
  const cols: DetectedColumns = {
    ...autoCols,
    ...options?.columnOverrides,
    coreTemps: options?.columnOverrides?.coreTemps ?? autoCols.coreTemps,
  };

  const validRows = rawRows.filter((row) => !isNonDataRow(row, cols));
  const strippedRows = rawRows.length - validRows.length;
  const decimalCommaDetected = detectDecimalComma(validRows);

  let startSec: number | null = null;
  let prevRawSec = 0;

  const samples: SensorSample[] = validRows.map((row, idx) => {
    const rawSec = parseTimestampSec(row, cols.time, idx, prevRawSec);
    prevRawSec = rawSec;
    if (startSec === null) startSec = rawSec;
    let timestampSec = rawSec - startSec;
    if (timestampSec < 0) timestampSec += 86400;

    const coreTempsC = cols.coreTemps
      .map((c) => toNumber(row[c], decimalCommaDetected))
      .filter((v): v is number => v !== undefined && v > 0 && v < 130);

    const coreDeltaC =
      coreTempsC.length >= 2 ? Math.max(...coreTempsC) - Math.min(...coreTempsC) : undefined;

    const rawCpuTemp = cols.cpuTemp ? toNumber(row[cols.cpuTemp], decimalCommaDetected) : undefined;
    const cpuTempC =
      rawCpuTemp !== undefined && rawCpuTemp > 0 && rawCpuTemp < 130
        ? rawCpuTemp
        : coreTempsC.length > 0
          ? Math.max(...coreTempsC)
          : undefined;

    const gpuCoreTempC = cols.gpuCoreTemp ? toNumber(row[cols.gpuCoreTemp], decimalCommaDetected) : undefined;
    const gpuHotspotTempC = cols.gpuHotspotTemp
      ? toNumber(row[cols.gpuHotspotTemp], decimalCommaDetected)
      : undefined;
    const gpuHotspotDeltaC =
      gpuCoreTempC !== undefined && gpuHotspotTempC !== undefined && gpuHotspotTempC >= gpuCoreTempC
        ? gpuHotspotTempC - gpuCoreTempC
        : undefined;

    const mins = Math.floor(timestampSec / 60);
    const secs = Math.floor(timestampSec % 60);
    const timeLabel = `${mins}:${String(secs).padStart(2, '0')}`;

    return {
      timestampSec,
      timeLabel,
      cpuTempC,
      coreTempsC: coreTempsC.length > 0 ? coreTempsC : undefined,
      coreDeltaC,
      cpuPowerW: cols.cpuPower ? toNumber(row[cols.cpuPower], decimalCommaDetected) : undefined,
      cpuUsagePct: cols.cpuUsage ? toNumber(row[cols.cpuUsage], decimalCommaDetected) : undefined,
      cpuClockMHz: cols.cpuClock ? toNumber(row[cols.cpuClock], decimalCommaDetected) : undefined,
      fanRpm: cols.fanRpm ? toNumber(row[cols.fanRpm], decimalCommaDetected) : undefined,
      gpuCoreTempC,
      gpuHotspotTempC,
      gpuHotspotDeltaC,
      gpuUsagePct: cols.gpuUsage ? toNumber(row[cols.gpuUsage], decimalCommaDetected) : undefined,
      throttling: cols.throttling ? toBool(row[cols.throttling]) : undefined,
    };
  });

  const withCpuTemp = samples.filter((s) => s.cpuTempC !== undefined);
  const usages = samples.map((s) => s.cpuUsagePct).filter((v): v is number => v !== undefined);
  const powers = samples.map((s) => s.cpuPowerW).filter((v): v is number => v !== undefined);

  let idleSamples: SensorSample[] = [];
  let loadSamples: SensorSample[] = [];
  let classificationMethod: CsvParseMetadata['classificationMethod'] = 'insufficient';

  if (usages.length >= 6) {
    classificationMethod = 'cpu_usage';
    idleSamples = samples.filter((s) => (s.cpuUsagePct ?? 100) <= 20);
    loadSamples = samples.filter((s) => (s.cpuUsagePct ?? 0) >= 60);
    if (idleSamples.length < 2) {
      const sorted = [...samples].sort((a, b) => (a.cpuUsagePct ?? 0) - (b.cpuUsagePct ?? 0));
      idleSamples = sorted.slice(0, Math.max(1, Math.floor(sorted.length * 0.2)));
    }
    if (loadSamples.length < 2) {
      const sorted = [...samples].sort((a, b) => (b.cpuUsagePct ?? 0) - (a.cpuUsagePct ?? 0));
      loadSamples = sorted.slice(0, Math.max(1, Math.floor(sorted.length * 0.3)));
    }
  } else if (powers.length >= 6) {
    classificationMethod = 'cpu_power';
    const pMin = Math.min(...powers);
    const pMax = Math.max(...powers);
    const span = pMax - pMin;
    idleSamples = samples.filter((s) => (s.cpuPowerW ?? pMax) <= pMin + span * 0.25);
    loadSamples = samples.filter((s) => (s.cpuPowerW ?? pMin) >= pMin + span * 0.65);
  } else if (withCpuTemp.length >= 4) {
    classificationMethod = 'cpu_temp_quartile';
    const sorted = [...withCpuTemp].sort((a, b) => (a.cpuTempC ?? 0) - (b.cpuTempC ?? 0));
    idleSamples = sorted.slice(0, Math.max(1, Math.floor(sorted.length * 0.25)));
    loadSamples = sorted.slice(Math.floor(sorted.length * 0.7));
  }

  const allTemps = withCpuTemp.map((s) => s.cpuTempC as number);
  const idleTempAvgC = avg(idleSamples.map((s) => s.cpuTempC).filter((v): v is number => v !== undefined));
  const loadTempAvgC = avg(loadSamples.map((s) => s.cpuTempC).filter((v): v is number => v !== undefined));
  const idlePowerAvgW = avg(idleSamples.map((s) => s.cpuPowerW).filter((v): v is number => v !== undefined));
  const loadPowerAvgW = avg(loadSamples.map((s) => s.cpuPowerW).filter((v): v is number => v !== undefined));
  const idleUsageAvgPct = avg(idleSamples.map((s) => s.cpuUsagePct).filter((v): v is number => v !== undefined));
  const loadUsageAvgPct = avg(loadSamples.map((s) => s.cpuUsagePct).filter((v): v is number => v !== undefined));

  const coreDeltasLoad = loadSamples.map((s) => s.coreDeltaC).filter((v): v is number => v !== undefined);
  const coreDeltasAll = samples.map((s) => s.coreDeltaC).filter((v): v is number => v !== undefined);
  const maxCoreDeltaC = coreDeltasAll.length > 0 ? Math.max(...coreDeltasAll) : undefined;
  const avgLoadCoreDeltaC = avg(coreDeltasLoad.length > 0 ? coreDeltasLoad : coreDeltasAll);

  const gpuDeltasLoad = samples.map((s) => s.gpuHotspotDeltaC).filter((v): v is number => v !== undefined);
  const maxGpuHotspotDeltaC = gpuDeltasLoad.length > 0 ? Math.max(...gpuDeltasLoad) : undefined;
  const avgLoadGpuHotspotDeltaC = avg(gpuDeltasLoad);

  let maxSpikeRateCPerSec = 0;
  let peakIdx = 0;
  let peakTemp = -Infinity;
  for (let i = 0; i < samples.length; i++) {
    const t = samples[i].cpuTempC;
    if (t !== undefined && t > peakTemp) {
      peakTemp = t;
      peakIdx = i;
    }
    if (i > 0) {
      const prev = samples[i - 1];
      const curr = samples[i];
      const dt = curr.timestampSec - prev.timestampSec;
      if (dt > 0 && dt <= 10 && prev.cpuTempC !== undefined && curr.cpuTempC !== undefined) {
        const rate = (curr.cpuTempC - prev.cpuTempC) / dt;
        if (rate > maxSpikeRateCPerSec) maxSpikeRateCPerSec = rate;
      }
    }
  }

  let cooldownRateCPerSec: number | undefined;
  if (Number.isFinite(peakTemp) && samples.length > 3) {
    let lastPeakIdx = peakIdx;
    for (let i = samples.length - 1; i >= peakIdx; i--) {
      const t = samples[i].cpuTempC;
      if (t !== undefined && t >= peakTemp - 2) {
        lastPeakIdx = i;
        break;
      }
    }
    if (lastPeakIdx < samples.length - 2) {
      const peakSec = samples[lastPeakIdx].timestampSec;
      const startTemp = samples[lastPeakIdx].cpuTempC ?? peakTemp;
      const afterWindow = samples
        .slice(lastPeakIdx + 1)
        .find((s) => s.timestampSec - peakSec >= 10 && s.cpuTempC !== undefined);
      const tail = afterWindow ?? samples[samples.length - 1];
      if (tail && tail.cpuTempC !== undefined && tail.timestampSec > peakSec) {
        const drop = startTemp - tail.cpuTempC;
        if (drop >= 4) {
          cooldownRateCPerSec = drop / (tail.timestampSec - peakSec);
        }
      }
    }
  }

  const throttleKnown = samples.filter((s) => s.throttling !== undefined);
  const throttleEventsPct =
    throttleKnown.length > 0
      ? (throttleKnown.filter((s) => s.throttling === true).length / throttleKnown.length) * 100
      : undefined;

  const fanValues = samples.map((s) => s.fanRpm).filter((v): v is number => v !== undefined);
  const maxFanRpm = fanValues.length > 0 ? Math.max(...fanValues) : undefined;
  const avgLoadFanRpm = avg(loadSamples.map((s) => s.fanRpm).filter((v): v is number => v !== undefined));
  const highTempFans = samples
    .filter((s) => (s.cpuTempC ?? 0) >= 82 && s.fanRpm !== undefined)
    .map((s) => s.fanRpm as number);
  const minHighTempFanRpm = highTempFans.length > 0 ? Math.min(...highTempFans) : undefined;

  const thermalResistanceCPerW =
    loadTempAvgC !== undefined && loadPowerAvgW !== undefined && loadPowerAvgW >= 10
      ? Math.max(0, (loadTempAvgC - ambientTempC) / loadPowerAvgW)
      : undefined;

  const coreNames = cols.coreTemps.map((name, idx) => {
    const m = name.match(/(p-?core|e-?core|core)\s*#?\d+(?:\s*t\d+)?/i);
    return m ? m[0].replace(/\s+/g, ' ') : `Core ${idx}`;
  });
  const coreMaxTemps: number[] = [];
  const coreAvgLoadTemps: number[] = [];
  for (let c = 0; c < cols.coreTemps.length; c++) {
    const colName = cols.coreTemps[c];
    const allCoreVals = validRows
      .map((r) => toNumber(r[colName], decimalCommaDetected))
      .filter((v): v is number => v !== undefined && v > 0 && v < 130);
    coreMaxTemps.push(allCoreVals.length > 0 ? Math.max(...allCoreVals) : 0);

    const loadCoreVals = loadSamples
      .map((s) => s.coreTempsC?.[c])
      .filter((v): v is number => v !== undefined && v > 0);
    coreAvgLoadTemps.push(avg(loadCoreVals) ?? avg(allCoreVals) ?? 0);
  }

  const durationSec = samples.length > 1 ? samples[samples.length - 1].timestampSec - samples[0].timestampSec : 0;

  return {
    sourceName,
    sourceType: detectSourceType(headers, sourceName),
    rowCount: samples.length,
    durationSec,
    detectedColumns: cols,
    allColumns: headers.map((h) => h.trim()).filter(Boolean),
    samples,
    metadata: {
      encoding: options?.encoding ?? 'utf-8',
      delimiter: options?.delimiter ?? ',',
      strippedRows,
      idleSampleCount: idleSamples.length,
      loadSampleCount: loadSamples.length,
      classificationMethod,
      decimalCommaDetected,
      rawPreviewRows: validRows.slice(0, 5),
    },
    summary: {
      idleTempAvgC,
      loadTempAvgC,
      maxTempC: allTemps.length > 0 ? Math.max(...allTemps) : undefined,
      minTempC: allTemps.length > 0 ? Math.min(...allTemps) : undefined,
      idlePowerAvgW,
      loadPowerAvgW,
      idleUsageAvgPct,
      loadUsageAvgPct,
      maxCoreDeltaC,
      avgLoadCoreDeltaC,
      maxGpuHotspotDeltaC,
      avgLoadGpuHotspotDeltaC,
      maxSpikeRateCPerSec: maxSpikeRateCPerSec > 0 ? maxSpikeRateCPerSec : undefined,
      cooldownRateCPerSec,
      throttleEventsPct,
      maxFanRpm,
      avgLoadFanRpm,
      minHighTempFanRpm,
      thermalResistanceCPerW,
      coreNames,
      coreMaxTemps,
      coreAvgLoadTemps,
    },
  };
}

export function parseCsvString(
  csvText: string,
  sourceName: string,
  ambientTempC = 24,
  encoding: 'utf-8' | 'windows-1252' = 'utf-8',
): ParsedCsvBundle {
  const delimiter = detectDelimiter(csvText);
  const parsed = Papa.parse<Record<string, string>>(csvText.trim(), {
    header: true,
    delimiter,
    skipEmptyLines: true,
    transformHeader: (h) => h.trim(),
  });

  const headers = (parsed.meta.fields ?? []).map((h) => h.trim()).filter(Boolean);
  const rawRows = parsed.data ?? [];
  if (headers.length < 2 || rawRows.length < 2) {
    throw new Error('CSV file must have a header row and at least 2 telemetry rows.');
  }

  const log = buildSensorLog(rawRows, headers, sourceName, ambientTempC, { encoding, delimiter });
  return { log, rawRows };
}
