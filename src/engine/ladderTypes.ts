export type InstructionCategory =
  | 'contacts'
  | 'coils'
  | 'timers'
  | 'math'
  | 'data'
  | 'fx5u'
  | 'custom';

export type InstructionOpcode =
  | 'LD'
  | 'LDI'
  | 'LDP'
  | 'LDF'
  | 'INV'
  | 'MEP'
  | 'MEF'
  | 'SM_ON'
  | 'SM_INIT'
  | 'SM_CLK'
  | 'LD_BIT'
  | 'LD_EQ'
  | 'LD_NEQ'
  | 'LD_GTE'
  | 'LD_GT'
  | 'LD_LTE'
  | 'LD_LT'
  | 'LD_ZCP'
  | 'OUT'
  | 'SET'
  | 'RST'
  | 'ZRST'
  | 'PLS'
  | 'PLF'
  | 'ALT'
  | 'FF'
  | 'BSET'
  | 'BRST'
  | 'MC'
  | 'MCR'
  | 'STOP'
  | 'TON'
  | 'TONH'
  | 'TOF'
  | 'TP'
  | 'TONR'
  | 'CTU'
  | 'CTD'
  | 'CTUD'
  | 'DHSC'
  | 'INC'
  | 'DEC'
  | 'ADD'
  | 'SUB'
  | 'MUL'
  | 'DIV'
  | 'MOD'
  | 'NEG'
  | 'ABS'
  | 'MIN'
  | 'MAX'
  | 'LIMIT'
  | 'MEAN'
  | 'SUM'
  | 'CMP'
  | 'ZCP'
  | 'MOV'
  | 'DMOV'
  | 'CML'
  | 'BMOV'
  | 'FMOV'
  | 'XCH'
  | 'SWAP'
  | 'WAND'
  | 'WOR'
  | 'WXOR'
  | 'ROR'
  | 'ROL'
  | 'SFR'
  | 'SFL'
  | 'SFTL'
  | 'SFTR'
  | 'WSFR'
  | 'BCD'
  | 'BIN'
  | 'DECO'
  | 'ENCO'
  | 'SPD'
  | 'PLSY'
  | 'PLSR'
  | 'DRVI'
  | 'DRVA'
  | 'ZRN'
  | 'PWM'
  | 'MTR'
  | 'SCL'
  | 'SCL2'
  | 'RAMP'
  | 'PID'
  | 'RD3A'
  | 'WR3A'
  | 'ADPRW'
  | 'IVCK'
  | 'IVDR'
  | 'SPSOCSND'
  | 'SPSOCRCV'
  | 'CCLINK'
  | 'CUSTOM';

export interface LadderInstructionNode {
  id: string;
  kind: 'instruction';
  opcode: InstructionOpcode;
  customOpName?: string;
  address: string; // Primary operand e.g. X0, Y0, T0, D10, C0
  preset?: string; // Timer/Counter preset e.g. K12 or K100, or Compare/Scale constant
  operand2?: string; // Second operand e.g. D2, K3000, or end range
  operand3?: string; // Destination operand for 3-arg math/PID/SCL/CMP e.g. D4, M20
  comment?: string;
}

export interface LadderParallelGroup {
  id: string;
  kind: 'parallel';
  branches: LadderChainItem[][]; // Multiple parallel paths (OR branches)
}

export type LadderChainItem = LadderInstructionNode | LadderParallelGroup;

export interface LadderRung {
  id: string;
  number: string; // e.g. "0000"
  comment: string;
  chain: LadderChainItem[];
}

export interface LadderProgramBlock {
  id: string;
  name: string; // e.g. "MAIN_OB1", "VFD_RS485"
  language: 'LD';
  rungs: LadderRung[];
}

export interface SymbolicLabel {
  address: string;
  tagName: string;
  description: string;
  pinBinding?: string; // Factory I/O tag binding e.g. "Conveyor_Belt_M1"
  dataType: 'BIT' | 'WORD' | 'TIMER' | 'COUNTER';
}

export type CustomOperationMode =
  | 'ADD_OFFSET'
  | 'SUB_OFFSET'
  | 'MUL_SCALE'
  | 'DIV_SCALE'
  | 'CLAMP_MAX'
  | 'THRESH_GTE'
  | 'LATCH_SET';

export interface CustomInstructionDef {
  id: string;
  opcodeName: string;
  label: string;
  role: 'contact' | 'coil' | 'function';
  operationMode?: CustomOperationMode;
  description: string;
  expression: string; // e.g., "SRC + K -> DST"
  defaultPreset?: string;
}

export interface CompilerDiagnostic {
  id: string;
  severity: 'info' | 'warning' | 'error';
  blockName: string;
  rungNumber?: string;
  nodeId?: string;
  message: string;
}

export interface PlcRuntimeSnapshot {
  running: boolean;
  scanCount: number;
  scanTimeMs: number;
  commsActive: boolean;
  faultActive: boolean;
  bits: Record<string, boolean>;
  registers: Record<string, number>;
  timers: Record<string, { etMs: number; ptMs: number; q: boolean; active: boolean }>;
  counters: Record<string, { cv: number; pv: number; q: boolean }>;
  energizedNodes: Record<string, boolean>;
  energizedRungs: Record<string, boolean>;
}
