import { describe, expect, it } from 'vitest';
import { DEFAULT_CONTEXT } from '../../data/baselines';
import { detectHardwareContext } from '../../utils/hardwareDetect';
import { buildSensorLog, parseCsvString } from '../csvParser';
import { compareSensorLogs, diagnoseSensorLog } from '../diagnosticEngine';

describe('hardwareDetect', () => {
  it('detects Intel 12th gen gaming laptop automatically', () => {
    const ctx = detectHardwareContext(
      '12th Gen Intel(R) Core(TM) i5-12450H',
      'NVIDIA GeForce RTX 3050 6GB Laptop GPU',
    );
    expect(ctx.cpuArchitecture).toBe('intel_12_to_ultra');
    expect(ctx.deviceType).toBe('gaming_laptop');
  });

  it('detects AMD Ryzen 7000 desktop tower automatically', () => {
    const ctx = detectHardwareContext('AMD Ryzen 7 7800X3D 8-Core Processor', 'NVIDIA GeForce RTX 4080');
    expect(ctx.cpuArchitecture).toBe('amd_ryzen_7000_9000');
    expect(ctx.deviceType).toBe('desktop_tower');
  });
});

describe('csvParser', () => {
  it('parses EU semicolon CSV with decimal commas, multilingual flags, and strips summary footers', () => {
    const euCsv = [
      'Time;CPU (Tctl/Tdie) [°C];Core 0 [°C];Core 1 [°C];CPU PPT [W];Total CPU Usage [%];CPU Fan [RPM];CPU Thermal Throttling',
      '12:00:00;42,5;41,2;42,0;18,4;5,0;1100;Nein',
      '12:00:02;43,1;41,5;42,3;19,1;4,5;1120;Nein',
      '12:00:04;93,5;92,0;94,1;128,6;98,2;2150;Nein',
      '12:00:06;94,2;92,6;94,8;129,4;99,1;2200;Nein',
      '12:00:08;94,5;93,0;95,0;127,9;98,5;2220;Nein',
      '12:00:10;94,1;92,8;94,7;128,2;99,0;2230;Nein',
      '12:00:12;46,0;44,5;45,2;20,0;5,2;1400;Nein',
      '12:00:14;44,0;43,0;43,6;18,5;4,8;1200;Nein',
      'Average;75,2;73,8;75,2;81,3;64,3;1702;Nein',
      'Maximum;94,5;93,0;95,0;129,4;99,1;2230;Nein',
    ].join('\n');

    const { log } = parseCsvString(euCsv, 'eu_ryzen.csv', 24);
    expect(log.metadata.delimiter).toBe(';');
    expect(log.metadata.decimalCommaDetected).toBe(true);
    expect(log.rowCount).toBe(8);
    expect(log.metadata.strippedRows).toBe(2);
    expect(log.summary.maxTempC).toBeCloseTo(94.5, 1);
    expect(log.summary.avgLoadCoreDeltaC).toBeCloseTo(2.05, 1);
  });
});

describe('diagnosticEngine', () => {
  it('refuses to declare healthy when CPU temperature sensors are missing', () => {
    const headers = ['Time', 'CPU Package [°C]', 'Total CPU Usage [%]', 'GPU Temperature [°C]'];
    const rows = [
      { Time: '00:00:00', 'CPU Package [°C]': '', 'Total CPU Usage [%]': '8', 'GPU Temperature [°C]': '47' },
      { Time: '00:00:02', 'CPU Package [°C]': '', 'Total CPU Usage [%]': '9', 'GPU Temperature [°C]': '48' },
      { Time: '00:00:10', 'CPU Package [°C]': '', 'Total CPU Usage [%]': '92', 'GPU Temperature [°C]': '60' },
      { Time: '00:00:20', 'CPU Package [°C]': '', 'Total CPU Usage [%]': '7', 'GPU Temperature [°C]': '49' },
    ];
    const log = buildSensorLog(rows, headers, 'no_cpu_temp.csv', 24);
    const report = diagnoseSensorLog(DEFAULT_CONTEXT, log);
    expect(report.verdict).toBe('inconclusive');
    expect(report.confidence).toBe('Inconclusive (Re-test)');
  });

  it('flags elevated idle temperature + rapid spikes accurately and avoids citing unmeasured core delta', () => {
    const ctx = {
      ...detectHardwareContext('12th Gen Intel(R) Core(TM) i5-12450H', 'NVIDIA GeForce RTX 3050 6GB Laptop GPU'),
      ambientTempC: 24,
    };
    const headers = ['Time', 'CPU Package [°C]', 'Total CPU Usage [%]', 'GPU Temperature [°C]'];
    const rows = [
      { Time: '00:00:00', 'CPU Package [°C]': '71.1', 'Total CPU Usage [%]': '11', 'GPU Temperature [°C]': '58' },
      { Time: '00:00:02', 'CPU Package [°C]': '71.1', 'Total CPU Usage [%]': '12', 'GPU Temperature [°C]': '58' },
      { Time: '00:00:04', 'CPU Package [°C]': '71.1', 'Total CPU Usage [%]': '10', 'GPU Temperature [°C]': '59' },
      { Time: '00:00:06', 'CPU Package [°C]': '89.0', 'Total CPU Usage [%]': '85', 'GPU Temperature [°C]': '68' },
      { Time: '00:00:08', 'CPU Package [°C]': '94.0', 'Total CPU Usage [%]': '92', 'GPU Temperature [°C]': '72' },
      { Time: '00:00:10', 'CPU Package [°C]': '72.0', 'Total CPU Usage [%]': '12', 'GPU Temperature [°C]': '60' },
    ];
    const log = buildSensorLog(rows, headers, 'hot_idle.csv', 24);
    const report = diagnoseSensorLog(ctx, log);
    expect(report.verdict).toBe('paste_likely');
    expect(report.verdictSummary.toLowerCase()).not.toContain('core-to-core spread');
    expect(report.verdictSummary.toLowerCase()).not.toContain('°c/w');
  });

  it('recognizes Ryzen 7000–9000 normal boost-to-TjMax behavior with tight core deltas', () => {
    const headers = [
      'Time',
      'CPU (Tctl/Tdie) [°C]',
      'Core 0 [°C]',
      'Core 1 [°C]',
      'CPU PPT [W]',
      'Total CPU Usage [%]',
      'CPU Fan [RPM]',
      'CPU Thermal Throttling',
    ];
    const rows = [
      { Time: '00:00:00', 'CPU (Tctl/Tdie) [°C]': '41', 'Core 0 [°C]': '40', 'Core 1 [°C]': '41', 'CPU PPT [W]': '18', 'Total CPU Usage [%]': '5', 'CPU Fan [RPM]': '1100', 'CPU Thermal Throttling': 'No' },
      { Time: '00:00:02', 'CPU (Tctl/Tdie) [°C]': '42', 'Core 0 [°C]': '41', 'Core 1 [°C]': '42', 'CPU PPT [W]': '19', 'Total CPU Usage [%]': '4', 'CPU Fan [RPM]': '1120', 'CPU Thermal Throttling': 'No' },
      { Time: '00:00:06', 'CPU (Tctl/Tdie) [°C]': '93', 'Core 0 [°C]': '92', 'Core 1 [°C]': '94', 'CPU PPT [W]': '130', 'Total CPU Usage [%]': '98', 'CPU Fan [RPM]': '2200', 'CPU Thermal Throttling': 'No' },
      { Time: '00:00:10', 'CPU (Tctl/Tdie) [°C]': '94', 'Core 0 [°C]': '93', 'Core 1 [°C]': '95', 'CPU PPT [W]': '132', 'Total CPU Usage [%]': '99', 'CPU Fan [RPM]': '2250', 'CPU Thermal Throttling': 'No' },
      { Time: '00:00:14', 'CPU (Tctl/Tdie) [°C]': '45', 'Core 0 [°C]': '44', 'Core 1 [°C]': '45', 'CPU PPT [W]': '20', 'Total CPU Usage [%]': '5', 'CPU Fan [RPM]': '1300', 'CPU Thermal Throttling': 'No' },
      { Time: '00:00:18', 'CPU (Tctl/Tdie) [°C]': '42', 'Core 0 [°C]': '41', 'Core 1 [°C]': '42', 'CPU PPT [W]': '18', 'Total CPU Usage [%]': '4', 'CPU Fan [RPM]': '1150', 'CPU Thermal Throttling': 'No' },
    ];
    const log = buildSensorLog(rows, headers, 'ryzen_boost.csv', 24);
    const ctx = {
      ...detectHardwareContext('AMD Ryzen 7 7800X3D', 'RTX 4080'),
      ambientTempC: 24,
      pasteAge: 'under_1y' as const,
      dustLevel: 'clean' as const,
    };
    const report = diagnoseSensorLog(ctx, log);
    expect(report.verdict).toBe('normal_boost');
  });

  it('computes exact Before vs After comparison deltas', () => {
    const headers = ['Time', 'CPU Package [°C]', 'Total CPU Usage [%]'];
    const before = buildSensorLog(
      [
        { Time: '00:00:00', 'CPU Package [°C]': '70', 'Total CPU Usage [%]': '10' },
        { Time: '00:00:02', 'CPU Package [°C]': '70', 'Total CPU Usage [%]': '10' },
        { Time: '00:00:04', 'CPU Package [°C]': '95', 'Total CPU Usage [%]': '90' },
        { Time: '00:00:06', 'CPU Package [°C]': '95', 'Total CPU Usage [%]': '90' },
      ],
      headers,
      'before.csv',
      24,
    );
    const after = buildSensorLog(
      [
        { Time: '00:00:00', 'CPU Package [°C]': '48', 'Total CPU Usage [%]': '10' },
        { Time: '00:00:02', 'CPU Package [°C]': '48', 'Total CPU Usage [%]': '10' },
        { Time: '00:00:04', 'CPU Package [°C]': '68', 'Total CPU Usage [%]': '90' },
        { Time: '00:00:06', 'CPU Package [°C]': '68', 'Total CPU Usage [%]': '90' },
      ],
      headers,
      'after.csv',
      24,
    );

    const cmp = compareSensorLogs(before, after, 24, 24);
    expect(cmp.metrics.find((m) => m.id === 'idle_temp')?.delta).toBeCloseTo(-22, 1);
    expect(cmp.metrics.find((m) => m.id === 'load_temp')?.delta).toBeCloseTo(-27, 1);
    expect(cmp.outcome).toBe('improved');
  });
});
