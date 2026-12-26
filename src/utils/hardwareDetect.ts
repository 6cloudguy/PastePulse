import { DEFAULT_CONTEXT } from '../data/baselines';
import type { ContextQuiz, CpuArchitectureId, DeviceFormFactor } from '../types/diagnostics';

export function detectHardwareContext(cpuName: string, gpuName: string): ContextQuiz {
  const cpu = (cpuName || '').toLowerCase();
  const gpu = (gpuName || '').toLowerCase();

  let cpuArchitecture: CpuArchitectureId = 'generic';
  if (/ryzen.*\b(7\d{3}|8\d{3}|9\d{3})(?:x3d|x|g|gt|u|hs|hx|h|f|\b)/.test(cpu)) {
    cpuArchitecture = 'amd_ryzen_7000_9000';
  } else if (/ryzen.*\b(3\d{3}|4\d{3}|5\d{3})(?:x3d|xt|x|g|gt|u|hs|hx|h|f|\b)/.test(cpu)) {
    cpuArchitecture = 'amd_ryzen_3000_5000';
  } else if (/intel.*(12th|13th|14th|core\s*ultra|\bi[3579]-1[234]\d{2})/.test(cpu)) {
    cpuArchitecture = 'intel_12_to_ultra';
  } else if (/intel.*(8th|9th|10th|11th|\bi[3579]-(?:8|9|10|11)\d{2})/.test(cpu)) {
    cpuArchitecture = 'intel_8_to_11';
  } else if (/\bapple\s*m\d|\bsnapdragon\b/.test(cpu)) {
    cpuArchitecture = 'apple_or_other_mobile';
  }

  let deviceType: DeviceFormFactor = 'desktop_tower';
  const isLaptopCpu = /([0-9]{4}(h|hx|hs|hk|u|p|g\d))|\blaptop\b|\bmobile\b/.test(cpu);
  const isLaptopGpu = /laptop|\bmax-q\b|\bmobile\b/.test(gpu);

  if (isLaptopCpu || isLaptopGpu) {
    deviceType = /\b(u|g\d|p)\b/.test(cpu) && !/rtx|gtx|rx\s*\d{4}/.test(gpu) ? 'ultrabook' : 'gaming_laptop';
  }

  return {
    ...DEFAULT_CONTEXT,
    cpuArchitecture,
    deviceType,
    coolingType: deviceType === 'desktop_tower' ? 'air_tower' : 'laptop_fans',
    deviceLabel: cpuName?.trim() || 'Connected PC',
  };
}
