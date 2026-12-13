export type AddressingMode = 'octal' | 'decimal';

export interface PlcPinSpec {
  address: string;
  direction: 'IN' | 'OUT';
  pinLabel: string; // e.g., "IN 0", "OUT 0"
  terminalIndex: number;
  bank: 'top' | 'bottom';
  hardwareSpec: string;
}

export interface PlcHardwareProfile {
  id: string;
  name: string;
  manufacturer: string;
  series: string;
  addressingMode: AddressingMode;
  inputPrefix: string;
  outputPrefix: string;
  auxPrefix: string;
  timerPrefix: string;
  counterPrefix: string;
  registerPrefix: string;
  ipAddress: string;
  commsLabel: string;
  inputPins: PlcPinSpec[];
  outputPins: PlcPinSpec[];
  topPowerLabels: string[];
  bottomPowerLabels: string[];
  ranges: {
    auxMax: number;
    timerMax: number;
    counterMax: number;
    registerMax: number;
  };
}

function buildOctalPins(count: number, prefix: 'X' | 'Y', direction: 'IN' | 'OUT', bank: 'top' | 'bottom', spec: string): PlcPinSpec[] {
  const pins: PlcPinSpec[] = [];
  for (let i = 0; i < count; i++) {
    const oct = i.toString(8);
    pins.push({
      address: `${prefix}${oct}`,
      direction,
      pinLabel: `${direction} ${oct}`,
      terminalIndex: i,
      bank,
      hardwareSpec: spec,
    });
  }
  return pins;
}

function buildSiemensPins(byteCount: number, prefix: 'I' | 'Q', direction: 'IN' | 'OUT', bank: 'top' | 'bottom', spec: string): PlcPinSpec[] {
  const pins: PlcPinSpec[] = [];
  let idx = 0;
  for (let b = 0; b < byteCount; b++) {
    const bits = b === 1 ? (prefix === 'I' ? 6 : 2) : 8;
    for (let bit = 0; bit < bits; bit++) {
      pins.push({
        address: `${prefix}${b}.${bit}`,
        direction,
        pinLabel: `${direction} ${b}.${bit}`,
        terminalIndex: idx++,
        bank,
        hardwareSpec: spec,
      });
    }
  }
  return pins;
}

export const BUILTIN_PLC_PROFILES: PlcHardwareProfile[] = [
  {
    id: 'fx5u-32mr-es',
    name: 'Mitsubishi FX5U-32MR/ES',
    manufacturer: 'Mitsubishi Electric',
    series: 'MELSEC iQ-F',
    addressingMode: 'octal',
    inputPrefix: 'X',
    outputPrefix: 'Y',
    auxPrefix: 'M',
    timerPrefix: 'T',
    counterPrefix: 'C',
    registerPrefix: 'D',
    ipAddress: '192.168.3.250',
    commsLabel: '10BASE-T/100BASE-TX',
    inputPins: buildOctalPins(16, 'X', 'IN', 'top', '24V DC Sink/Source (5mA)'),
    outputPins: buildOctalPins(16, 'Y', 'OUT', 'bottom', 'Relay Output 2A/pt (240VAC / 30VDC)'),
    topPowerLabels: ['L', 'N', 'S/S', '24V', '0V'],
    bottomPowerLabels: ['COM0', 'COM1', 'COM2', 'COM3', 'COM4'],
    ranges: {
      auxMax: 7679,
      timerMax: 511,
      counterMax: 255,
      registerMax: 7999,
    },
  },
  {
    id: 'fx5u-64mr-es',
    name: 'Mitsubishi FX5U-64MR/ES',
    manufacturer: 'Mitsubishi Electric',
    series: 'MELSEC iQ-F',
    addressingMode: 'octal',
    inputPrefix: 'X',
    outputPrefix: 'Y',
    auxPrefix: 'M',
    timerPrefix: 'T',
    counterPrefix: 'C',
    registerPrefix: 'D',
    ipAddress: '192.168.3.251',
    commsLabel: '10BASE-T/100BASE-TX',
    inputPins: buildOctalPins(32, 'X', 'IN', 'top', '24V DC Sink/Source (5mA)'),
    outputPins: buildOctalPins(32, 'Y', 'OUT', 'bottom', 'Relay Output 2A/pt (240VAC / 30VDC)'),
    topPowerLabels: ['L', 'N', 'S/S', '24V', '0V'],
    bottomPowerLabels: ['COM0', 'COM1', 'COM2', 'COM3', 'COM4'],
    ranges: {
      auxMax: 7679,
      timerMax: 511,
      counterMax: 255,
      registerMax: 7999,
    },
  },
  {
    id: 's7-1214c',
    name: 'Siemens S7-1200 CPU 1214C',
    manufacturer: 'Siemens',
    series: 'SIMATIC S7-1200',
    addressingMode: 'decimal',
    inputPrefix: 'I',
    outputPrefix: 'Q',
    auxPrefix: 'M',
    timerPrefix: 'T',
    counterPrefix: 'C',
    registerPrefix: 'MW',
    ipAddress: '192.168.0.1',
    commsLabel: 'PROFINET IO (100Mbps)',
    inputPins: buildSiemensPins(2, 'I', 'IN', 'top', '24V DC Sink/Source'),
    outputPins: buildSiemensPins(2, 'Q', 'OUT', 'bottom', 'Relay 2A/pt'),
    topPowerLabels: ['L1', 'N', 'PE', 'L+', 'M'],
    bottomPowerLabels: ['1L', '2L', '3L', 'M'],
    ranges: {
      auxMax: 4095,
      timerMax: 255,
      counterMax: 255,
      registerMax: 4095,
    },
  },
];

export function getPlcProfileById(id: string, customProfiles: PlcHardwareProfile[] = []): PlcHardwareProfile {
  return (
    BUILTIN_PLC_PROFILES.find((p) => p.id === id) ||
    customProfiles.find((p) => p.id === id) ||
    BUILTIN_PLC_PROFILES[0]
  );
}

export function findPinByAddress(profile: PlcHardwareProfile, address: string): PlcPinSpec | undefined {
  const norm = address.trim().toUpperCase();
  return (
    profile.inputPins.find((p) => p.address === norm) ||
    profile.outputPins.find((p) => p.address === norm)
  );
}

export function translateAddressBetweenProfiles(
  addr: string,
  fromProfile: PlcHardwareProfile,
  toProfile: PlcHardwareProfile
): string {
  const norm = addr.trim().toUpperCase();
  if (!norm || norm.startsWith('K') || norm.startsWith('H')) return norm;
  if (fromProfile.id === toProfile.id) return norm;

  const inIdx = fromProfile.inputPins.findIndex((p) => p.address === norm);
  if (inIdx >= 0) {
    return toProfile.inputPins[inIdx]?.address || toProfile.inputPins[inIdx % toProfile.inputPins.length]?.address || norm;
  }

  const outIdx = fromProfile.outputPins.findIndex((p) => p.address === norm);
  if (outIdx >= 0) {
    return toProfile.outputPins[outIdx]?.address || toProfile.outputPins[outIdx % toProfile.outputPins.length]?.address || norm;
  }

  if (norm.startsWith(fromProfile.registerPrefix)) {
    const suffix = norm.slice(fromProfile.registerPrefix.length);
    if (/^\d+$/.test(suffix)) {
      return `${toProfile.registerPrefix}${suffix}`;
    }
  }

  return norm;
}
