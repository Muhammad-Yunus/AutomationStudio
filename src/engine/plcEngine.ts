import type {
  CompilerDiagnostic,
  CustomInstructionDef,
  LadderChainItem,
  LadderInstructionNode,
  LadderProgramBlock,
  PlcRuntimeSnapshot,
} from './ladderTypes.ts';
import type { PlcHardwareProfile } from './plcProfiles.ts';

function parseConstantOrRegister(
  token: string | undefined,
  registers: Record<string, number>,
  counters: Record<string, { cv: number }>,
  timers?: Record<string, { etMs: number }>
): number {
  if (!token) return 0;
  const t = token.trim().toUpperCase();
  if (t.startsWith('K')) {
    const val = parseInt(t.slice(1), 10);
    return Number.isFinite(val) ? val : 0;
  }
  if (t.startsWith('H')) {
    const val = parseInt(t.slice(1), 16);
    return Number.isFinite(val) ? val : 0;
  }
  if (/^C\d+$/.test(t)) {
    return counters[t]?.cv ?? 0;
  }
  if (/^T\d+$/.test(t) && timers) {
    return Math.trunc((timers[t]?.etMs ?? 0) / 100);
  }
  if (/^-?\d+$/.test(t)) {
    return parseInt(t, 10);
  }
  return registers[t] ?? 0;
}

export function parseTimerPresetMs(preset: string | undefined, baseMs = 100): number {
  if (!preset) return 1000;
  const t = preset.trim().toUpperCase();
  if (t.startsWith('K')) {
    const k = parseInt(t.slice(1), 10);
    return Number.isFinite(k) && k > 0 ? k * baseMs : baseMs;
  }
  if (t.endsWith('S')) {
    const sec = parseFloat(t.slice(0, -1));
    return Number.isFinite(sec) && sec > 0 ? sec * 1000 : 1000;
  }
  const num = parseInt(t, 10);
  return Number.isFinite(num) && num > 0 ? num * baseMs : 1000;
}

function isLiteralToken(t: string): boolean {
  return /^K-?\d+$/.test(t) || /^H[0-9A-F]+$/.test(t) || /^-?\d+$/.test(t);
}

function offsetDeviceAddress(addr: string, delta: number): string {
  const m = addr.trim().toUpperCase().match(/^([A-Z]+)(\d+)$/);
  if (!m) return addr;
  const prefix = m[1];
  const isOctal = prefix === 'X' || prefix === 'Y';
  const base = isOctal ? 8 : 10;
  const parsed = parseInt(m[2], base);
  const next = Math.max(0, (Number.isFinite(parsed) ? parsed : 0) + delta);
  return `${prefix}${next.toString(base).toUpperCase()}`;
}

function expandDeviceRange(startAddr: string, endAddr: string, maxSpan = 64): string[] {
  const m1 = startAddr.trim().toUpperCase().match(/^([A-Z]+)(\d+)$/);
  const m2 = endAddr.trim().toUpperCase().match(/^([A-Z]+)(\d+)$/);
  if (!m1 || !m2 || m1[1] !== m2[1]) return [startAddr.trim().toUpperCase()];
  const prefix = m1[1];
  const isOctal = prefix === 'X' || prefix === 'Y';
  const base = isOctal ? 8 : 10;
  const s = parseInt(m1[2], base);
  const e = parseInt(m2[2], base);
  if (!Number.isFinite(s) || !Number.isFinite(e) || e < s) return [startAddr.trim().toUpperCase()];
  const out: string[] = [];
  const limit = Math.min(e, s + maxSpan);
  for (let i = s; i <= limit; i++) {
    out.push(`${prefix}${i.toString(base).toUpperCase()}`);
  }
  return out;
}

export function isValidDeviceAddress(addr: string, profile: PlcHardwareProfile): boolean {
  const t = addr.trim().toUpperCase();
  if (!t) return false;
  if (isLiteralToken(t)) return true;

  // FX5U Special Relays (SM400..), Special Registers (SD0..), Master Control Nest (N0..N7)
  if (/^SM\d+$/.test(t) || /^SD\d+$/.test(t) || /^N[0-7]$/.test(t)) return true;

  if (profile.inputPins.some((p) => p.address === t)) return true;
  if (profile.outputPins.some((p) => p.address === t)) return true;

  const auxRegex = new RegExp(`^${profile.auxPrefix}(\\d+)$`);
  const mMatch = t.match(auxRegex);
  if (mMatch) return Number(mMatch[1]) <= profile.ranges.auxMax;

  const tmrRegex = new RegExp(`^${profile.timerPrefix}(\\d+)$`);
  const tMatch = t.match(tmrRegex);
  if (tMatch) return Number(tMatch[1]) <= profile.ranges.timerMax;

  const cntRegex = new RegExp(`^${profile.counterPrefix}(\\d+)$`);
  const cMatch = t.match(cntRegex);
  if (cMatch) return Number(cMatch[1]) <= profile.ranges.counterMax;

  const regRegex = new RegExp(`^${profile.registerPrefix}(\\d+)$`);
  const dMatch = t.match(regRegex);
  if (dMatch) return Number(dMatch[1]) <= profile.ranges.registerMax;

  return false;
}

export function verifyLadderProgram(
  blocks: LadderProgramBlock[],
  profile: PlcHardwareProfile,
  customInstructions: CustomInstructionDef[] = []
): CompilerDiagnostic[] {
  const diagnostics: CompilerDiagnostic[] = [];
  const coilUsage = new Map<string, string[]>();
  let totalSteps = 0;

  const visitChain = (chain: LadderChainItem[], blockName: string, rungNum: string) => {
    for (const item of chain) {
      if (item.kind === 'parallel') {
        if (item.branches.length < 2) {
          diagnostics.push({
            id: `diag-${blockName}-${rungNum}-${item.id}`,
            severity: 'warning',
            blockName,
            rungNumber: rungNum,
            message: `Parallel OR branch has fewer than 2 lanes in Network ${rungNum}.`,
          });
        }
        item.branches.forEach((branch) => visitChain(branch, blockName, rungNum));
      } else {
        totalSteps++;
        const addr = String(item.address || '').trim().toUpperCase();
        const needsAddressCheck = ![
          'INV',
          'MEP',
          'MEF',
          'SM_ON',
          'SM_INIT',
          'SM_CLK',
          'STOP',
        ].includes(item.opcode);

        if (needsAddressCheck && !isValidDeviceAddress(addr, profile)) {
          diagnostics.push({
            id: `diag-addr-${item.id}`,
            severity: 'error',
            blockName,
            rungNumber: rungNum,
            nodeId: item.id,
            message: `Invalid operand "${item.address}" for ${profile.name} (${profile.addressingMode.toUpperCase()} I/O).`,
          });
        }

        if (item.operand2 && !isValidDeviceAddress(item.operand2, profile)) {
          diagnostics.push({
            id: `diag-op2-${item.id}`,
            severity: 'error',
            blockName,
            rungNumber: rungNum,
            nodeId: item.id,
            message: `Invalid destination/operand2 "${item.operand2}" in Network ${rungNum}.`,
          });
        }

        if (item.operand3 && !isValidDeviceAddress(item.operand3, profile)) {
          diagnostics.push({
            id: `diag-op3-${item.id}`,
            severity: 'error',
            blockName,
            rungNumber: rungNum,
            nodeId: item.id,
            message: `Invalid result register "${item.operand3}" in Network ${rungNum}.`,
          });
        }

        if (item.opcode === 'OUT') {
          const list = coilUsage.get(addr) || [];
          list.push(`${blockName}:${rungNum}`);
          coilUsage.set(addr, list);
        }

        if (item.opcode === 'CUSTOM' && item.customOpName) {
          const found = customInstructions.find((c) => c.opcodeName === item.customOpName);
          if (!found) {
            diagnostics.push({
              id: `diag-custom-${item.id}`,
              severity: 'error',
              blockName,
              rungNumber: rungNum,
              nodeId: item.id,
              message: `Unknown custom instruction "${item.customOpName}".`,
            });
          }
        }
      }
    }
  };

  for (const block of blocks) {
    for (const rung of block.rungs) {
      if (rung.chain.length === 0) {
        diagnostics.push({
          id: `diag-empty-${rung.id}`,
          severity: 'warning',
          blockName: block.name,
          rungNumber: rung.number,
          message: `Network ${rung.number} in ${block.name} is empty.`,
        });
      }
      visitChain(rung.chain, block.name, rung.number);
    }
  }

  for (const [addr, locs] of coilUsage.entries()) {
    if (locs.length > 1) {
      diagnostics.push({
        id: `diag-dup-${addr}`,
        severity: 'warning',
        blockName: locs[0].split(':')[0],
        message: `Double-coil assignment detected on ${addr} (${locs.join(', ')}). Last scan rung wins.`,
      });
    }
  }

  const errCount = diagnostics.filter((d) => d.severity === 'error').length;
  const warnCount = diagnostics.filter((d) => d.severity === 'warning').length;

  diagnostics.unshift(
    {
      id: 'diag-boot-1',
      severity: 'info',
      blockName: 'SYSTEM',
      message: `Automation Studio Target: ${profile.manufacturer} ${profile.name}`,
    },
    {
      id: 'diag-boot-2',
      severity: 'info',
      blockName: 'SYSTEM',
      message: `${profile.addressingMode === 'octal' ? 'Octal' : 'Decimal'} I/O Terminal Map Active: Inputs ${profile.inputPins[0]?.address}–${profile.inputPins[profile.inputPins.length - 1]?.address} (${profile.inputPins.length}pt) | Outputs ${profile.outputPins[0]?.address}–${profile.outputPins[profile.outputPins.length - 1]?.address} (${profile.outputPins.length}pt).`,
    },
    {
      id: 'diag-summary',
      severity: errCount > 0 ? 'error' : 'info',
      blockName: 'COMPILER',
      message: `Ladder Check Complete: ${totalSteps} Step(s), ${errCount} Error(s), ${warnCount} Warning(s).`,
    }
  );

  return diagnostics;
}

function clamp16(val: number): number {
  return Math.max(-32768, Math.min(32767, Math.trunc(val)));
}

export class PlcRuntimeEngine {
  public running = true;
  public scanCount = 0;
  public scanTimeMs = 12;
  public commsActive = false;
  public bits: Record<string, boolean> = {};
  public forcedInputs: Record<string, boolean> = {};
  public registers: Record<string, number> = { D10: 3000, MW10: 3000 };
  public timers: Record<string, { etMs: number; ptMs: number; q: boolean; active: boolean; prevIn: boolean }> = {};
  public counters: Record<string, { cv: number; pv: number; q: boolean; prevCu: boolean; prevCd: boolean }> = {};
  public energizedNodes: Record<string, boolean> = {};
  public energizedRungs: Record<string, boolean> = {};

  private prevBits: Record<string, boolean> = {};
  private prevRungTriggers: Record<string, boolean> = {};
  private pidIntegrals: Record<string, number> = {};
  private pidPrevErrors: Record<string, number> = {};
  private mcZoneEnabled = true;
  private haltedThisScan = false;
  private simTimeMs = 0;
  private safetyAddresses: string[] = ['X1', 'X4'];
  private faultAddresses: string[] = ['Y3', 'Q0.3'];

  constructor() {
    this.bits['X1'] = true;
    this.bits['X4'] = true;
    this.bits['SM400'] = true;
  }

  public configureIoAddresses(params: {
    safetyAddresses?: string[];
    faultAddresses?: string[];
    defaultSpeedReg?: string;
  }): void {
    if (params.safetyAddresses !== undefined) {
      this.safetyAddresses = params.safetyAddresses.map((s) => s.trim().toUpperCase());
      for (const addr of this.safetyAddresses) {
        if (this.bits[addr] === undefined) {
          this.bits[addr] = true;
        }
      }
    }
    if (params.faultAddresses !== undefined) {
      this.faultAddresses = params.faultAddresses.map((s) => s.trim().toUpperCase());
    }
    if (params.defaultSpeedReg) {
      const reg = params.defaultSpeedReg.trim().toUpperCase();
      if (this.registers[reg] === undefined) {
        this.registers[reg] = 3000;
      }
    }
  }

  public setInputBit(address: string, value: boolean, forced = false): void {
    const norm = address.trim().toUpperCase();
    this.bits[norm] = value;
    if (forced) {
      this.forcedInputs[norm] = value;
    }
  }

  public clearForce(address: string): void {
    delete this.forcedInputs[address.trim().toUpperCase()];
  }

  public setRegister(address: string, value: number): void {
    this.registers[address.trim().toUpperCase()] = Math.trunc(value);
  }

  public reset(): void {
    this.scanCount = 0;
    this.simTimeMs = 0;
    this.commsActive = false;
    const nextBits: Record<string, boolean> = { SM400: true };
    for (const addr of this.safetyAddresses) {
      nextBits[addr] = true;
    }
    this.bits = nextBits;
    this.forcedInputs = {};
    this.prevBits = {};
    this.prevRungTriggers = {};
    this.pidIntegrals = {};
    this.pidPrevErrors = {};
    this.timers = {};
    this.counters = {};
    this.registers = { D10: 3000, MW10: 3000 };
    this.energizedNodes = {};
    this.energizedRungs = {};
    this.mcZoneEnabled = true;
    this.haltedThisScan = false;
  }

  private readBit(addr: string): boolean {
    const key = addr.trim().toUpperCase();
    if (/^T\d+$/.test(key)) return Boolean(this.timers[key]?.q);
    if (/^C\d+$/.test(key)) return Boolean(this.counters[key]?.q);
    return Boolean(this.bits[key]);
  }

  private writeBit(addr: string, value: boolean): void {
    const key = addr.trim().toUpperCase();
    this.bits[key] = value;
  }

  private resetSingleDevice(addr: string): void {
    const key = addr.trim().toUpperCase();
    if (/^T\d+$/.test(key)) {
      if (this.timers[key]) {
        this.timers[key].etMs = 0;
        this.timers[key].q = false;
        this.timers[key].active = false;
      }
      this.bits[key] = false;
    } else if (/^C\d+$/.test(key)) {
      if (this.counters[key]) {
        this.counters[key].cv = 0;
        this.counters[key].q = false;
      }
      this.bits[key] = false;
    } else if (/^(D|MW|SD)\d+$/.test(key)) {
      this.registers[key] = 0;
    } else {
      this.writeBit(key, false);
    }
  }

  public stepScan(
    blocks: LadderProgramBlock[],
    dtMs: number,
    customInstructions: CustomInstructionDef[] = []
  ): PlcRuntimeSnapshot {
    const clampedDt = Math.min(Math.max(dtMs, 1), 100);
    this.energizedNodes = {};
    this.energizedRungs = {};
    this.commsActive = false;
    this.mcZoneEnabled = true;
    this.haltedThisScan = false;

    if (!this.running) {
      for (const key of Object.keys(this.bits)) {
        if (key.startsWith('Y') || key.startsWith('Q')) {
          this.bits[key] = false;
        }
      }
      return this.getSnapshot();
    }

    const t0 = performance.now();
    this.scanCount++;
    this.simTimeMs += clampedDt;

    // Update FX5U Special Relays (SM) & Special Registers (SD)
    const nowMs = this.simTimeMs;
    this.bits['SM400'] = true;
    this.bits['SM401'] = false;
    this.bits['SM402'] = this.scanCount === 1;
    this.bits['SM403'] = this.scanCount > 1;
    this.bits['SM411'] = Math.floor(nowMs / 100) % 2 === 0; // 0.2s pulse
    this.bits['SM412'] = Math.floor(nowMs / 500) % 2 === 0; // 1.0s clock pulse
    this.bits['SM413'] = Math.floor(nowMs / 1000) % 2 === 0; // 2.0s clock pulse
    this.registers['SD0'] = this.scanCount & 0x7fff;

    for (const [addr, val] of Object.entries(this.forcedInputs)) {
      this.bits[addr] = val;
    }

    for (const block of blocks) {
      if (this.haltedThisScan) break;
      for (const rung of block.rungs) {
        if (this.haltedThisScan) break;
        const powerOut = this.evaluateChain(rung.chain, this.mcZoneEnabled, clampedDt, customInstructions);
        this.energizedRungs[rung.id] = powerOut;
      }
    }

    this.prevBits = { ...this.bits };
    this.scanTimeMs = Math.max(0.4, Number((performance.now() - t0).toFixed(2)));

    return this.getSnapshot();
  }

  private evaluateChain(
    chain: LadderChainItem[],
    powerIn: boolean,
    dtMs: number,
    customInstructions: CustomInstructionDef[]
  ): boolean {
    let power = powerIn;
    for (const item of chain) {
      if (item.kind === 'parallel') {
        let anyBranchTrue = false;
        for (const branch of item.branches) {
          const branchOut = this.evaluateChain(branch, power, dtMs, customInstructions);
          if (branchOut) anyBranchTrue = true;
        }
        power = anyBranchTrue;
        this.energizedNodes[item.id] = power;
      } else {
        power = this.evaluateNode(item, power, dtMs, customInstructions);
      }
    }
    return power;
  }

  private evaluateNode(
    node: LadderInstructionNode,
    powerIn: boolean,
    dtMs: number,
    customInstructions: CustomInstructionDef[]
  ): boolean {
    const addr = node.address.trim().toUpperCase();
    const prevBit = Boolean(this.prevBits[addr]);
    const currBit = this.readBit(addr);
    let powerOut = false;

    switch (node.opcode) {
      // --- Contacts & Logic Flow ---
      case 'LD': {
        powerOut = powerIn && currBit;
        break;
      }
      case 'LDI': {
        powerOut = powerIn && !currBit;
        break;
      }
      case 'LDP': {
        powerOut = powerIn && currBit && !prevBit;
        break;
      }
      case 'LDF': {
        powerOut = powerIn && !currBit && prevBit;
        break;
      }
      case 'INV': {
        powerOut = !powerIn;
        break;
      }
      case 'MEP': {
        const prevTrig = Boolean(this.prevRungTriggers[node.id]);
        powerOut = powerIn && !prevTrig;
        this.prevRungTriggers[node.id] = powerIn;
        break;
      }
      case 'MEF': {
        const prevTrig = Boolean(this.prevRungTriggers[node.id]);
        powerOut = !powerIn && prevTrig;
        this.prevRungTriggers[node.id] = powerIn;
        break;
      }
      case 'SM_ON': {
        powerOut = powerIn && Boolean(this.bits['SM400']);
        break;
      }
      case 'SM_INIT': {
        powerOut = powerIn && Boolean(this.bits['SM402']);
        break;
      }
      case 'SM_CLK': {
        powerOut = powerIn && Boolean(this.bits['SM412']);
        break;
      }
      case 'LD_BIT': {
        const regVal = parseConstantOrRegister(addr, this.registers, this.counters, this.timers);
        const bitIdx = Math.max(0, Math.min(15, parseConstantOrRegister(node.preset, this.registers, this.counters)));
        powerOut = powerIn && ((regVal >> bitIdx) & 1) === 1;
        break;
      }

      // --- Inline Compare Contacts ---
      case 'LD_EQ':
      case 'LD_NEQ':
      case 'LD_GTE':
      case 'LD_GT':
      case 'LD_LTE':
      case 'LD_LT': {
        const left = parseConstantOrRegister(addr, this.registers, this.counters, this.timers);
        const right = parseConstantOrRegister(node.preset, this.registers, this.counters, this.timers);
        const cond =
          node.opcode === 'LD_EQ'
            ? left === right
            : node.opcode === 'LD_NEQ'
            ? left !== right
            : node.opcode === 'LD_GTE'
            ? left >= right
            : node.opcode === 'LD_GT'
            ? left > right
            : node.opcode === 'LD_LTE'
            ? left <= right
            : left < right;
        powerOut = powerIn && cond;
        break;
      }
      case 'LD_ZCP': {
        const val = parseConstantOrRegister(addr, this.registers, this.counters, this.timers);
        const low = parseConstantOrRegister(node.preset, this.registers, this.counters);
        const high = parseConstantOrRegister(node.operand2, this.registers, this.counters);
        powerOut = powerIn && val >= low && val <= high;
        break;
      }

      // --- Coils, Bit Control & Master Sequence ---
      case 'OUT': {
        this.writeBit(addr, powerIn);
        powerOut = powerIn;
        break;
      }
      case 'SET': {
        if (powerIn) this.writeBit(addr, true);
        powerOut = powerIn;
        break;
      }
      case 'RST': {
        if (powerIn) {
          this.resetSingleDevice(addr);
        }
        powerOut = powerIn;
        break;
      }
      case 'ZRST': {
        if (powerIn) {
          const endAddr = (node.operand2 || addr).trim().toUpperCase();
          for (const d of expandDeviceRange(addr, endAddr)) {
            this.resetSingleDevice(d);
          }
        }
        powerOut = powerIn;
        break;
      }
      case 'PLS': {
        const prevTrig = Boolean(this.prevRungTriggers[node.id]);
        this.writeBit(addr, powerIn && !prevTrig);
        this.prevRungTriggers[node.id] = powerIn;
        powerOut = powerIn;
        break;
      }
      case 'PLF': {
        const prevTrig = Boolean(this.prevRungTriggers[node.id]);
        this.writeBit(addr, !powerIn && prevTrig);
        this.prevRungTriggers[node.id] = powerIn;
        powerOut = powerIn;
        break;
      }
      case 'ALT':
      case 'FF': {
        const prevTrig = Boolean(this.prevRungTriggers[node.id]);
        if (powerIn && !prevTrig) {
          this.writeBit(addr, !currBit);
        }
        this.prevRungTriggers[node.id] = powerIn;
        powerOut = powerIn;
        break;
      }
      case 'BSET':
      case 'BRST': {
        if (powerIn) {
          const bitIdx = Math.max(0, Math.min(15, parseConstantOrRegister(node.preset, this.registers, this.counters)));
          const cur = this.registers[addr] ?? 0;
          const next = node.opcode === 'BSET' ? cur | (1 << bitIdx) : cur & ~(1 << bitIdx);
          this.registers[addr] = clamp16(next);
        }
        powerOut = powerIn;
        break;
      }
      case 'MC': {
        const mcBit = (node.operand2 || 'M100').trim().toUpperCase();
        this.writeBit(mcBit, powerIn);
        this.mcZoneEnabled = powerIn;
        powerOut = powerIn;
        break;
      }
      case 'MCR': {
        this.mcZoneEnabled = true;
        powerOut = true;
        break;
      }
      case 'STOP': {
        if (powerIn) {
          this.haltedThisScan = true;
        }
        powerOut = powerIn;
        break;
      }

      // --- Timers & Counters ---
      case 'TON':
      case 'TONH': {
        const baseMs = node.opcode === 'TONH' ? 10 : 100;
        const ptMs = parseTimerPresetMs(node.preset, baseMs);
        const state = this.timers[addr] || { etMs: 0, ptMs, q: false, active: false, prevIn: false };
        state.ptMs = ptMs;
        if (powerIn) {
          state.etMs = Math.min(ptMs, state.etMs + dtMs);
          state.q = state.etMs >= ptMs;
          state.active = true;
        } else {
          state.etMs = 0;
          state.q = false;
          state.active = false;
        }
        state.prevIn = powerIn;
        this.timers[addr] = state;
        this.bits[addr] = state.q;
        powerOut = state.q;
        break;
      }
      case 'TONR': {
        const ptMs = parseTimerPresetMs(node.preset, 100);
        const state = this.timers[addr] || { etMs: 0, ptMs, q: false, active: false, prevIn: false };
        state.ptMs = ptMs;
        if (powerIn) {
          state.etMs = Math.min(ptMs, state.etMs + dtMs);
          state.active = true;
        } else {
          state.active = false;
        }
        state.q = state.etMs >= ptMs;
        state.prevIn = powerIn;
        this.timers[addr] = state;
        this.bits[addr] = state.q;
        powerOut = state.q;
        break;
      }
      case 'TOF': {
        const ptMs = parseTimerPresetMs(node.preset, 100);
        const state = this.timers[addr] || { etMs: 0, ptMs, q: false, active: false, prevIn: false };
        state.ptMs = ptMs;
        if (powerIn) {
          state.etMs = 0;
          state.q = true;
          state.active = true;
        } else if (state.prevIn || (state.q && state.etMs < ptMs)) {
          state.etMs = Math.min(ptMs, state.etMs + dtMs);
          state.q = state.etMs < ptMs;
          state.active = state.q;
        } else {
          state.q = false;
          state.active = false;
        }
        state.prevIn = powerIn;
        this.timers[addr] = state;
        this.bits[addr] = state.q;
        powerOut = state.q;
        break;
      }
      case 'TP': {
        const ptMs = parseTimerPresetMs(node.preset, 100);
        const state = this.timers[addr] || { etMs: 0, ptMs, q: false, active: false, prevIn: false };
        state.ptMs = ptMs;
        if (powerIn && !state.prevIn && !state.q) {
          state.etMs = 0;
          state.q = true;
          state.active = true;
        } else if (state.q) {
          state.etMs += dtMs;
          if (state.etMs >= ptMs) {
            state.etMs = ptMs;
            state.q = false;
            state.active = false;
          }
        }
        state.prevIn = powerIn;
        this.timers[addr] = state;
        this.bits[addr] = state.q;
        powerOut = state.q;
        break;
      }
      case 'CTU': {
        const pv = Math.max(1, parseConstantOrRegister(node.preset, this.registers, this.counters));
        const state = this.counters[addr] || { cv: 0, pv, q: false, prevCu: false, prevCd: false };
        state.pv = pv;
        if (powerIn && !state.prevCu) {
          state.cv = Math.min(65535, state.cv + 1);
        }
        state.prevCu = powerIn;
        state.q = state.cv >= pv;
        this.counters[addr] = state;
        this.bits[addr] = state.q;
        powerOut = state.q;
        break;
      }
      case 'CTD': {
        const pv = Math.max(1, parseConstantOrRegister(node.preset, this.registers, this.counters));
        const state = this.counters[addr] || { cv: pv, pv, q: false, prevCu: false, prevCd: false };
        state.pv = pv;
        if (powerIn && !state.prevCd && state.cv > 0) {
          state.cv -= 1;
        }
        state.prevCd = powerIn;
        state.q = state.cv <= 0;
        this.counters[addr] = state;
        this.bits[addr] = state.q;
        powerOut = state.q;
        break;
      }
      case 'CTUD': {
        const pv = Math.max(1, parseConstantOrRegister(node.preset, this.registers, this.counters));
        const state = this.counters[addr] || { cv: 0, pv, q: false, prevCu: false, prevCd: false };
        state.pv = pv;
        const cdIn = node.operand2 ? this.readBit(node.operand2) : false;
        if (powerIn && !state.prevCu) {
          state.cv = Math.min(65535, state.cv + 1);
        }
        if (cdIn && !state.prevCd && state.cv > 0) {
          state.cv -= 1;
        }
        state.prevCu = powerIn;
        state.prevCd = cdIn;
        state.q = state.cv >= pv;
        this.counters[addr] = state;
        this.bits[addr] = state.q;
        powerOut = state.q;
        break;
      }
      case 'DHSC': {
        const pv = Math.max(1, parseConstantOrRegister(node.preset, this.registers, this.counters));
        const state = this.counters[addr] || { cv: 0, pv, q: false, prevCu: false, prevCd: false };
        state.pv = pv;
        const hwIn = node.operand2 ? this.readBit(node.operand2) : true;
        if (powerIn && hwIn && !state.prevCu) {
          state.cv += 1;
        } else if (powerIn && !node.operand2) {
          state.cv += 1;
        }
        state.prevCu = powerIn && hwIn;
        state.q = state.cv >= pv;
        this.counters[addr] = state;
        this.bits[addr] = state.q;
        powerOut = state.q;
        break;
      }

      // --- Arithmetic & Math ---
      case 'INC':
      case 'DEC': {
        const prevTrig = Boolean(this.prevRungTriggers[node.id]);
        if (powerIn && !prevTrig) {
          const cur = this.registers[addr] ?? 0;
          const next = node.opcode === 'INC' ? cur + 1 : cur - 1;
          this.registers[addr] = clamp16(next);
        }
        this.prevRungTriggers[node.id] = powerIn;
        powerOut = powerIn;
        break;
      }
      case 'NEG': {
        const prevTrig = Boolean(this.prevRungTriggers[node.id]);
        if (powerIn && !prevTrig) {
          this.registers[addr] = clamp16(-(this.registers[addr] ?? 0));
        }
        this.prevRungTriggers[node.id] = powerIn;
        powerOut = powerIn;
        break;
      }
      case 'ABS': {
        if (powerIn && node.operand2) {
          const val = parseConstantOrRegister(addr, this.registers, this.counters, this.timers);
          this.registers[node.operand2.trim().toUpperCase()] = clamp16(Math.abs(val));
        }
        powerOut = powerIn;
        break;
      }
      case 'SUM': {
        if (powerIn && node.operand2) {
          let val = parseConstantOrRegister(addr, this.registers, this.counters, this.timers) & 0xffff;
          let count = 0;
          while (val) {
            count += val & 1;
            val >>= 1;
          }
          this.registers[node.operand2.trim().toUpperCase()] = count;
        }
        powerOut = powerIn;
        break;
      }
      case 'MEAN': {
        if (powerIn && node.operand2) {
          const n = Math.max(1, Math.min(32, parseConstantOrRegister(node.preset || 'K4', this.registers, this.counters)));
          let total = 0;
          for (let i = 0; i < n; i++) {
            total += this.registers[offsetDeviceAddress(addr, i)] ?? 0;
          }
          this.registers[node.operand2.trim().toUpperCase()] = clamp16(Math.trunc(total / n));
        }
        powerOut = powerIn;
        break;
      }
      case 'LIMIT': {
        if (powerIn && node.operand3) {
          const val = parseConstantOrRegister(addr, this.registers, this.counters, this.timers);
          const low = parseConstantOrRegister(node.preset, this.registers, this.counters);
          const high = parseConstantOrRegister(node.operand2, this.registers, this.counters);
          const clamped = Math.max(Math.min(low, high), Math.min(Math.max(low, high), val));
          this.registers[node.operand3.trim().toUpperCase()] = clamp16(clamped);
        }
        powerOut = powerIn;
        break;
      }
      case 'ADD':
      case 'SUB':
      case 'MUL':
      case 'DIV':
      case 'MOD':
      case 'MIN':
      case 'MAX':
      case 'WAND':
      case 'WOR':
      case 'WXOR': {
        if (powerIn && node.operand3) {
          const a = parseConstantOrRegister(addr, this.registers, this.counters, this.timers);
          const b = parseConstantOrRegister(node.operand2, this.registers, this.counters, this.timers);
          let res = 0;
          if (node.opcode === 'ADD') res = a + b;
          else if (node.opcode === 'SUB') res = a - b;
          else if (node.opcode === 'MUL') res = a * b;
          else if (node.opcode === 'DIV') res = b !== 0 ? Math.trunc(a / b) : 0;
          else if (node.opcode === 'MOD') res = b !== 0 ? a % b : 0;
          else if (node.opcode === 'MIN') res = Math.min(a, b);
          else if (node.opcode === 'MAX') res = Math.max(a, b);
          else if (node.opcode === 'WAND') res = a & b;
          else if (node.opcode === 'WOR') res = a | b;
          else if (node.opcode === 'WXOR') res = a ^ b;
          this.registers[node.operand3.trim().toUpperCase()] = clamp16(res);
        }
        powerOut = powerIn;
        break;
      }
      case 'CMP': {
        if (powerIn && node.operand3) {
          const s1 = parseConstantOrRegister(addr, this.registers, this.counters, this.timers);
          const s2 = parseConstantOrRegister(node.operand2, this.registers, this.counters, this.timers);
          const base = node.operand3.trim().toUpperCase();
          this.writeBit(base, s1 > s2);
          this.writeBit(offsetDeviceAddress(base, 1), s1 === s2);
          this.writeBit(offsetDeviceAddress(base, 2), s1 < s2);
        }
        powerOut = powerIn;
        break;
      }
      case 'ZCP': {
        if (powerIn && node.operand3) {
          const low = parseConstantOrRegister(addr, this.registers, this.counters, this.timers);
          const high = parseConstantOrRegister(node.preset, this.registers, this.counters, this.timers);
          const val = parseConstantOrRegister(node.operand2, this.registers, this.counters, this.timers);
          const base = node.operand3.trim().toUpperCase();
          this.writeBit(base, val < low);
          this.writeBit(offsetDeviceAddress(base, 1), val >= low && val <= high);
          this.writeBit(offsetDeviceAddress(base, 2), val > high);
        }
        powerOut = powerIn;
        break;
      }

      // --- Data Transfer, Shift/Rotate & Bitwise ---
      case 'MOV': {
        if (powerIn && node.operand2) {
          const val = parseConstantOrRegister(addr, this.registers, this.counters, this.timers);
          this.registers[node.operand2.trim().toUpperCase()] = val;
        }
        powerOut = powerIn;
        break;
      }
      case 'DMOV': {
        if (powerIn && node.operand2) {
          const dst = node.operand2.trim().toUpperCase();
          const low = parseConstantOrRegister(addr, this.registers, this.counters, this.timers);
          const high = isLiteralToken(addr) ? 0 : this.registers[offsetDeviceAddress(addr, 1)] ?? 0;
          this.registers[dst] = low;
          this.registers[offsetDeviceAddress(dst, 1)] = high;
        }
        powerOut = powerIn;
        break;
      }
      case 'CML': {
        if (powerIn && node.operand2) {
          const val = parseConstantOrRegister(addr, this.registers, this.counters, this.timers);
          this.registers[node.operand2.trim().toUpperCase()] = clamp16(~val & 0xffff);
        }
        powerOut = powerIn;
        break;
      }
      case 'BMOV': {
        if (powerIn && node.operand2) {
          const count = Math.max(1, Math.min(16, parseConstantOrRegister(node.preset, this.registers, this.counters)));
          const dstBase = node.operand2.trim().toUpperCase();
          for (let i = 0; i < count; i++) {
            const sAddr = offsetDeviceAddress(addr, i);
            const dAddr = offsetDeviceAddress(dstBase, i);
            this.registers[dAddr] = this.registers[sAddr] ?? 0;
          }
        }
        powerOut = powerIn;
        break;
      }
      case 'FMOV': {
        if (powerIn && node.operand2) {
          const val = parseConstantOrRegister(addr, this.registers, this.counters, this.timers);
          const count = Math.max(1, Math.min(16, parseConstantOrRegister(node.preset, this.registers, this.counters)));
          const dstBase = node.operand2.trim().toUpperCase();
          for (let i = 0; i < count; i++) {
            this.registers[offsetDeviceAddress(dstBase, i)] = val;
          }
        }
        powerOut = powerIn;
        break;
      }
      case 'XCH': {
        const prevTrig = Boolean(this.prevRungTriggers[node.id]);
        if (powerIn && !prevTrig && node.operand2) {
          const bAddr = node.operand2.trim().toUpperCase();
          const tmp = this.registers[addr] ?? 0;
          this.registers[addr] = this.registers[bAddr] ?? 0;
          this.registers[bAddr] = tmp;
        }
        this.prevRungTriggers[node.id] = powerIn;
        powerOut = powerIn;
        break;
      }
      case 'SWAP': {
        const prevTrig = Boolean(this.prevRungTriggers[node.id]);
        if (powerIn && !prevTrig) {
          const cur = (this.registers[addr] ?? 0) & 0xffff;
          const swapped = ((cur & 0x00ff) << 8) | ((cur & 0xff00) >> 8);
          this.registers[addr] = swapped > 32767 ? swapped - 65536 : swapped;
        }
        this.prevRungTriggers[node.id] = powerIn;
        powerOut = powerIn;
        break;
      }
      case 'ROR':
      case 'ROL':
      case 'SFR':
      case 'SFL': {
        const prevTrig = Boolean(this.prevRungTriggers[node.id]);
        if (powerIn && !prevTrig) {
          const n = Math.max(0, Math.min(15, parseConstantOrRegister(node.preset || 'K1', this.registers, this.counters)));
          const cur = (this.registers[addr] ?? 0) & 0xffff;
          let next = cur;
          if (node.opcode === 'ROR') next = ((cur >>> n) | (cur << (16 - n))) & 0xffff;
          else if (node.opcode === 'ROL') next = ((cur << n) | (cur >>> (16 - n))) & 0xffff;
          else if (node.opcode === 'SFR') next = (cur >>> n) & 0xffff;
          else next = (cur << n) & 0xffff;
          this.registers[addr] = next > 32767 ? next - 65536 : next;
        }
        this.prevRungTriggers[node.id] = powerIn;
        powerOut = powerIn;
        break;
      }
      case 'SFTL':
      case 'SFTR': {
        const prevTrig = Boolean(this.prevRungTriggers[node.id]);
        if (powerIn && !prevTrig && node.operand2) {
          const len = Math.max(1, Math.min(32, parseConstantOrRegister(node.preset || 'K8', this.registers, this.counters)));
          const base = node.operand2.trim().toUpperCase();
          const inBit = this.readBit(addr);
          if (node.opcode === 'SFTL') {
            for (let i = len - 1; i > 0; i--) {
              this.writeBit(offsetDeviceAddress(base, i), this.readBit(offsetDeviceAddress(base, i - 1)));
            }
            this.writeBit(base, inBit);
          } else {
            for (let i = 0; i < len - 1; i++) {
              this.writeBit(offsetDeviceAddress(base, i), this.readBit(offsetDeviceAddress(base, i + 1)));
            }
            this.writeBit(offsetDeviceAddress(base, len - 1), inBit);
          }
        }
        this.prevRungTriggers[node.id] = powerIn;
        powerOut = powerIn;
        break;
      }
      case 'WSFR': {
        const prevTrig = Boolean(this.prevRungTriggers[node.id]);
        if (powerIn && !prevTrig && node.operand2) {
          const len = Math.max(1, Math.min(16, parseConstantOrRegister(node.preset || 'K4', this.registers, this.counters)));
          const base = node.operand2.trim().toUpperCase();
          for (let i = len - 1; i > 0; i--) {
            this.registers[offsetDeviceAddress(base, i)] = this.registers[offsetDeviceAddress(base, i - 1)] ?? 0;
          }
          this.registers[base] = parseConstantOrRegister(addr, this.registers, this.counters, this.timers);
        }
        this.prevRungTriggers[node.id] = powerIn;
        powerOut = powerIn;
        break;
      }
      case 'BCD': {
        if (powerIn && node.operand2) {
          const v = Math.max(0, Math.min(9999, parseConstantOrRegister(addr, this.registers, this.counters, this.timers)));
          const thousands = Math.trunc(v / 1000) % 10;
          const hundreds = Math.trunc(v / 100) % 10;
          const tens = Math.trunc(v / 10) % 10;
          const ones = v % 10;
          this.registers[node.operand2.trim().toUpperCase()] = (thousands << 12) | (hundreds << 8) | (tens << 4) | ones;
        }
        powerOut = powerIn;
        break;
      }
      case 'BIN': {
        if (powerIn && node.operand2) {
          const v = parseConstantOrRegister(addr, this.registers, this.counters, this.timers) & 0xffff;
          const bin =
            ((v >> 12) & 0xf) * 1000 +
            ((v >> 8) & 0xf) * 100 +
            ((v >> 4) & 0xf) * 10 +
            (v & 0xf);
          this.registers[node.operand2.trim().toUpperCase()] = bin;
        }
        powerOut = powerIn;
        break;
      }
      case 'DECO': {
        if (powerIn && node.operand2) {
          const idx = Math.max(0, Math.min(15, parseConstantOrRegister(addr, this.registers, this.counters, this.timers)));
          this.registers[node.operand2.trim().toUpperCase()] = clamp16(1 << idx);
        }
        powerOut = powerIn;
        break;
      }
      case 'ENCO': {
        if (powerIn && node.operand2) {
          const val = parseConstantOrRegister(addr, this.registers, this.counters, this.timers) & 0xffff;
          let pos = 0;
          for (let i = 15; i >= 0; i--) {
            if ((val >> i) & 1) {
              pos = i;
              break;
            }
          }
          this.registers[node.operand2.trim().toUpperCase()] = pos;
        }
        powerOut = powerIn;
        break;
      }

      // --- FX5U Built-In Analog, Motion & Industrial Comms ---
      case 'SCL': {
        if (powerIn && node.operand3) {
          const raw = parseConstantOrRegister(addr, this.registers, this.counters, this.timers);
          const engMax = parseConstantOrRegister(node.preset || 'K100', this.registers, this.counters);
          const rawMax = Math.max(1, parseConstantOrRegister(node.operand2 || 'K4000', this.registers, this.counters));
          const scaled = Math.round((Math.max(0, Math.min(rawMax, raw)) / rawMax) * engMax);
          this.registers[node.operand3.trim().toUpperCase()] = scaled;
        }
        powerOut = powerIn;
        break;
      }
      case 'SCL2': {
        if (powerIn && node.operand3) {
          const raw = parseConstantOrRegister(addr, this.registers, this.counters, this.timers);
          const offset = parseConstantOrRegister(node.preset || 'K0', this.registers, this.counters);
          const gainPct = parseConstantOrRegister(node.operand2 || 'K100', this.registers, this.counters);
          this.registers[node.operand3.trim().toUpperCase()] = clamp16(Math.round((raw - offset) * (gainPct / 1000)));
        }
        powerOut = powerIn;
        break;
      }
      case 'RAMP': {
        if (node.operand3) {
          const dst = node.operand3.trim().toUpperCase();
          const startVal = parseConstantOrRegister(addr, this.registers, this.counters);
          const endVal = parseConstantOrRegister(node.operand2 || 'K4500', this.registers, this.counters);
          const durationMs = Math.max(100, parseTimerPresetMs(node.preset || 'K30', 100));
          const cur = this.registers[dst] ?? startVal;
          const target = powerIn ? endVal : startVal;
          const stepDelta = Math.max(1, Math.abs(endVal - startVal) * (dtMs / durationMs));
          if (Math.abs(target - cur) <= stepDelta) {
            this.registers[dst] = target;
          } else {
            this.registers[dst] = Math.round(cur + Math.sign(target - cur) * stepDelta);
          }
        }
        powerOut = powerIn;
        break;
      }
      case 'PID': {
        if (powerIn && node.operand3) {
          const pv = parseConstantOrRegister(addr, this.registers, this.counters, this.timers);
          const sp = parseConstantOrRegister(node.preset || 'K65', this.registers, this.counters);
          const kp = Math.max(10, parseConstantOrRegister(node.operand2 || 'K240', this.registers, this.counters)) / 100;
          const err = sp - pv;
          const dtSec = dtMs / 1000;
          const integ = Math.max(-1500, Math.min(1500, (this.pidIntegrals[node.id] ?? 0) + err * dtSec * 35));
          const prevErr = this.pidPrevErrors[node.id] ?? err;
          const deriv = ((err - prevErr) / Math.max(0.01, dtSec)) * 0.25;
          this.pidIntegrals[node.id] = integ;
          this.pidPrevErrors[node.id] = err;
          const cv = Math.round(Math.max(0, Math.min(4000, err * kp * 42 + integ + deriv)));
          this.registers[node.operand3.trim().toUpperCase()] = cv;
        }
        powerOut = powerIn;
        break;
      }
      case 'RD3A': {
        if (powerIn && node.operand2) {
          const ch = parseConstantOrRegister(addr, this.registers, this.counters);
          const srcReg = ch === 2 ? 'D1' : 'D0';
          this.registers[node.operand2.trim().toUpperCase()] = this.registers[srcReg] ?? 0;
        }
        powerOut = powerIn;
        break;
      }
      case 'WR3A': {
        if (powerIn && node.operand2) {
          const ch = parseConstantOrRegister(addr, this.registers, this.counters);
          const val = parseConstantOrRegister(node.operand2, this.registers, this.counters);
          this.registers[ch === 2 ? 'SD6181' : 'SD6180'] = Math.max(0, Math.min(4000, val));
        }
        powerOut = powerIn;
        break;
      }
      case 'SPD': {
        const prevBitSpd = Boolean(this.prevBits[addr]);
        if (powerIn && node.operand2) {
          const reg = node.operand2.trim().toUpperCase();
          if (currBit && !prevBitSpd) {
            this.registers[reg] = Math.min(4000, (this.registers[reg] ?? 0) + 120);
          } else {
            this.registers[reg] = Math.max(0, Math.round((this.registers[reg] ?? 0) * 0.96));
          }
        }
        powerOut = powerIn;
        break;
      }
      case 'PLSY':
      case 'PLSR':
      case 'PWM': {
        const outAddr = (node.operand2 || 'Y0').trim().toUpperCase();
        if (powerIn) {
          const dutyOrFreq = parseConstantOrRegister(addr, this.registers, this.counters);
          this.writeBit(outAddr, dutyOrFreq > 0);
        } else {
          this.writeBit(outAddr, false);
        }
        powerOut = powerIn;
        break;
      }
      case 'DRVI':
      case 'DRVA':
      case 'ZRN': {
        const outAddr = (node.operand2 || 'Y0').trim().toUpperCase();
        const posReg = (node.operand3 || 'D34').trim().toUpperCase();
        if (powerIn) {
          const curPos = this.registers[posReg] ?? 0;
          if (node.opcode === 'ZRN') {
            const dog = node.preset ? this.readBit(node.preset) : false;
            if (dog || curPos <= 0) {
              this.registers[posReg] = 0;
              this.writeBit(outAddr, false);
            } else {
              this.registers[posReg] = Math.max(0, curPos - 50);
              this.writeBit(outAddr, true);
            }
          } else if (node.opcode === 'DRVA') {
            const target = parseConstantOrRegister(addr, this.registers, this.counters);
            const delta = Math.abs(target - curPos);
            if (delta <= 40) {
              this.registers[posReg] = target;
              this.writeBit(outAddr, false);
            } else {
              this.registers[posReg] = curPos + Math.sign(target - curPos) * 40;
              this.writeBit(outAddr, true);
            }
          } else {
            const prevTrig = Boolean(this.prevRungTriggers[node.id]);
            const dist = parseConstantOrRegister(addr, this.registers, this.counters);
            if (!prevTrig) {
              this.registers[posReg] = clamp16(curPos + dist);
            }
            this.writeBit(outAddr, true);
          }
        } else {
          this.writeBit(outAddr, false);
        }
        this.prevRungTriggers[node.id] = powerIn;
        powerOut = powerIn;
        break;
      }
      case 'MTR': {
        if (powerIn && node.operand3) {
          const base = node.operand3.trim().toUpperCase();
          this.writeBit(base, this.readBit(addr));
        }
        powerOut = powerIn;
        break;
      }
      case 'ADPRW':
      case 'IVCK':
      case 'IVDR':
      case 'SPSOCSND':
      case 'SPSOCRCV':
      case 'CCLINK': {
        if (powerIn) {
          this.commsActive = true;
          if (node.opcode === 'IVCK' && node.operand2) {
            this.registers[node.operand2.trim().toUpperCase()] = this.registers['D10'] ?? 0;
          }
        }
        powerOut = powerIn;
        break;
      }
      case 'CUSTOM': {
        const customDef = customInstructions.find((c) => c.opcodeName === node.customOpName);
        if (customDef) {
          const mode = customDef.operationMode || 'ADD_OFFSET';
          if (customDef.role === 'coil') {
            if (mode === 'LATCH_SET') {
              if (powerIn) this.writeBit(addr, true);
            } else {
              this.writeBit(addr, powerIn);
            }
            powerOut = powerIn;
          } else if (customDef.role === 'contact') {
            if (mode === 'THRESH_GTE') {
              const src = parseConstantOrRegister(addr, this.registers, this.counters, this.timers);
              const k = parseConstantOrRegister(node.preset || customDef.defaultPreset, this.registers, this.counters);
              powerOut = powerIn && src >= k;
            } else {
              powerOut = powerIn && currBit;
            }
          } else {
            const dest = (node.operand2 || addr).trim().toUpperCase();
            if (powerIn) {
              const src = parseConstantOrRegister(addr, this.registers, this.counters, this.timers);
              const k = parseConstantOrRegister(node.preset || customDef.defaultPreset, this.registers, this.counters);
              let outVal = src + k;
              if (mode === 'SUB_OFFSET') outVal = src - k;
              else if (mode === 'MUL_SCALE') outVal = src * k;
              else if (mode === 'DIV_SCALE') outVal = k !== 0 ? Math.trunc(src / k) : 0;
              else if (mode === 'CLAMP_MAX') outVal = Math.min(src, k);
              this.registers[dest] = clamp16(outVal);
            }
            powerOut = powerIn;
          }
        } else {
          powerOut = powerIn;
        }
        break;
      }
    }

    this.energizedNodes[node.id] = powerOut;
    return powerOut;
  }

  public getSnapshot(): PlcRuntimeSnapshot {
    const timersCopy: PlcRuntimeSnapshot['timers'] = {};
    for (const [k, v] of Object.entries(this.timers)) {
      timersCopy[k] = { etMs: v.etMs, ptMs: v.ptMs, q: v.q, active: v.active };
    }
    const countersCopy: PlcRuntimeSnapshot['counters'] = {};
    for (const [k, v] of Object.entries(this.counters)) {
      countersCopy[k] = { cv: v.cv, pv: v.pv, q: v.q };
    }

    return {
      running: this.running,
      scanCount: this.scanCount,
      scanTimeMs: this.scanTimeMs,
      commsActive: this.commsActive,
      faultActive: this.faultAddresses.some((addr) => Boolean(this.bits[addr])),
      bits: { ...this.bits },
      registers: { ...this.registers },
      timers: timersCopy,
      counters: countersCopy,
      energizedNodes: { ...this.energizedNodes },
      energizedRungs: { ...this.energizedRungs },
    };
  }
}
