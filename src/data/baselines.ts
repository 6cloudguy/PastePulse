import type {
  ContextQuiz,
  CoolingType,
  CpuArchitectureId,
  DeviceFormFactor,
  PasteAge,
} from '../types/diagnostics';

export interface FormFactorBaseline {
  id: DeviceFormFactor;
  label: string;
  shortLabel: string;
  description: string;
  expectedIdleTempC: [number, number];
  expectedLoadTempC: [number, number];
  warningLoadTempC: number;
  criticalLoadTempC: number;
  normalCoreDeltaC: number;
  warningCoreDeltaC: number;
  normalThrottleDropPct: number;
  warningThrottleDropPct: number;
  normalCPerW: number;
}

export interface CpuArchitectureSpec {
  id: CpuArchitectureId;
  label: string;
  shortLabel: string;
  tjMaxC: number;
  boostsToTjMaxByDesign: boolean;
  specNote: string;
  sourceLabel: string;
  normalCoreDeltaBonusC: number; // Hybrid P/E or multi-CCD chips naturally show wider idle/load spreads
}

export const CPU_ARCHITECTURES: Record<CpuArchitectureId, CpuArchitectureSpec> = {
  amd_ryzen_7000_9000: {
    id: 'amd_ryzen_7000_9000',
    label: 'AMD Ryzen 7000 / 8000 / 9000 Series',
    shortLabel: 'Ryzen 7000–9000',
    tjMaxC: 95,
    boostsToTjMaxByDesign: true,
    specNote: 'Precision Boost intentionally targets up to 95°C under sustained all-core load. Judge health by clocks, wattage, and core delta — not 95°C alone.',
    sourceLabel: 'AMD Official TjMax Spec (95°C; 89°C on 7000X3D)',
    normalCoreDeltaBonusC: 2,
  },
  amd_ryzen_3000_5000: {
    id: 'amd_ryzen_3000_5000',
    label: 'AMD Ryzen 3000 / 5000 Series',
    shortLabel: 'Ryzen 3000–5000',
    tjMaxC: 90,
    boostsToTjMaxByDesign: false,
    specNote: 'Rated 90°C TjMax (95°C on select 5600X/5800X SKUs). Sustained 90°C with dropping clocks usually indicates cooling saturation.',
    sourceLabel: 'AMD Official TjMax Spec (90–95°C)',
    normalCoreDeltaBonusC: 1,
  },
  intel_12_to_ultra: {
    id: 'intel_12_to_ultra',
    label: 'Intel Core 12th–14th Gen / Core Ultra',
    shortLabel: 'Intel 12th+ / Ultra',
    tjMaxC: 100,
    boostsToTjMaxByDesign: true,
    specNote: '100°C TjMax (105°C on select mobile HX chips). Hybrid P-core / E-core dies naturally show slightly larger core-to-core spreads.',
    sourceLabel: 'Intel ARK TjMax Spec (100°C)',
    normalCoreDeltaBonusC: 2,
  },
  intel_8_to_11: {
    id: 'intel_8_to_11',
    label: 'Intel Core 8th–11th Gen',
    shortLabel: 'Intel 8th–11th Gen',
    tjMaxC: 100,
    boostsToTjMaxByDesign: false,
    specNote: '100°C TjMax. Healthy desktop coolers generally keep sustained loads well under 85°C.',
    sourceLabel: 'Intel ARK TjMax Spec (100°C)',
    normalCoreDeltaBonusC: 0,
  },
  apple_or_other_mobile: {
    id: 'apple_or_other_mobile',
    label: 'ARM / Thin Mobile SoC',
    shortLabel: 'Mobile SoC',
    tjMaxC: 95,
    boostsToTjMaxByDesign: true,
    specNote: 'Designed for aggressive thermal envelopes in compact chassis; use CSV/power metrics when available.',
    sourceLabel: 'General Mobile Thermal Envelope',
    normalCoreDeltaBonusC: 1,
  },
  generic: {
    id: 'generic',
    label: 'Other / Not Sure',
    shortLabel: 'Generic CPU',
    tjMaxC: 95,
    boostsToTjMaxByDesign: false,
    specNote: 'Uses conservative 95°C TjMax fallback. Select your exact CPU family for tighter accuracy.',
    sourceLabel: 'Conservative Industry Fallback',
    normalCoreDeltaBonusC: 0,
  },
};

export const FORM_FACTOR_BASELINES: Record<DeviceFormFactor, FormFactorBaseline> = {
  desktop_tower: {
    id: 'desktop_tower',
    label: 'Desktop Tower (ATX / mATX)',
    shortLabel: 'Desktop Tower',
    description: 'Standard airflow case with dedicated CPU cooler.',
    expectedIdleTempC: [28, 42],
    expectedLoadTempC: [58, 78],
    warningLoadTempC: 83,
    criticalLoadTempC: 91,
    normalCoreDeltaC: 7,
    warningCoreDeltaC: 11,
    normalThrottleDropPct: 4,
    warningThrottleDropPct: 10,
    normalCPerW: 0.45,
  },
  desktop_sff: {
    id: 'desktop_sff',
    label: 'Compact / SFF Desktop',
    shortLabel: 'SFF Desktop',
    description: 'Small form factor case with tighter airflow.',
    expectedIdleTempC: [34, 48],
    expectedLoadTempC: [68, 86],
    warningLoadTempC: 89,
    criticalLoadTempC: 94,
    normalCoreDeltaC: 8,
    warningCoreDeltaC: 12,
    normalThrottleDropPct: 6,
    warningThrottleDropPct: 13,
    normalCPerW: 0.6,
  },
  gaming_laptop: {
    id: 'gaming_laptop',
    label: 'Gaming / Workstation Laptop',
    shortLabel: 'Gaming Laptop',
    description: 'High-wattage CPU/GPU sharing slim heatpipes.',
    expectedIdleTempC: [38, 55],
    expectedLoadTempC: [75, 92],
    warningLoadTempC: 93,
    criticalLoadTempC: 97,
    normalCoreDeltaC: 8,
    warningCoreDeltaC: 13,
    normalThrottleDropPct: 8,
    warningThrottleDropPct: 16,
    normalCPerW: 0.95,
  },
  ultrabook: {
    id: 'ultrabook',
    label: 'Thin & Light / Ultrabook',
    shortLabel: 'Ultrabook',
    description: 'Slim chassis designed to burst briefly then settle.',
    expectedIdleTempC: [35, 50],
    expectedLoadTempC: [72, 90],
    warningLoadTempC: 92,
    criticalLoadTempC: 96,
    normalCoreDeltaC: 9,
    warningCoreDeltaC: 14,
    normalThrottleDropPct: 12,
    warningThrottleDropPct: 22,
    normalCPerW: 1.4,
  },
  mini_pc: {
    id: 'mini_pc',
    label: 'Mini PC / All-in-One',
    shortLabel: 'Mini PC',
    description: 'Laptop-class cooling inside a compact desktop box.',
    expectedIdleTempC: [36, 52],
    expectedLoadTempC: [72, 88],
    warningLoadTempC: 90,
    criticalLoadTempC: 95,
    normalCoreDeltaC: 8,
    warningCoreDeltaC: 13,
    normalThrottleDropPct: 8,
    warningThrottleDropPct: 16,
    normalCPerW: 1.1,
  },
};

export const COOLING_LABELS: Record<CoolingType, string> = {
  air_stock: 'Stock / Basic Air Cooler',
  air_tower: 'Tower Air Cooler (Heatpipes)',
  aio_liquid: 'AIO Liquid Cooler',
  laptop_fans: 'Internal Laptop Heatpipes & Fans',
};

export const PASTE_AGE_LABELS: Record<PasteAge, string> = {
  under_1y: 'Less than 1 year',
  '1_to_2y': '1 – 2 years',
  '2_to_4y': '2 – 4 years',
  over_4y: 'Over 4 years / Never changed',
  unknown: 'Not sure / Bought used',
};

export const DEFAULT_CONTEXT: ContextQuiz = {
  deviceType: 'gaming_laptop',
  cpuArchitecture: 'generic',
  coolingType: 'laptop_fans',
  pasteAge: 'unknown',
  ambientTempC: 24,
  dustLevel: 'unknown',
  fanBehavior: 'quiet_normal',
  powerProfile: 'balanced',
  experiencesStutter: false,
  hotAtIdle: false,
  manualIdleTempC: null,
  manualLoadTempC: null,
  deviceLabel: '',
};
