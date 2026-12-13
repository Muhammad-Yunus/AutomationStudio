import type { AutomationProjectData } from './defaultProject.ts';
import { DEFAULT_LABELS, DEFAULT_PROGRAM_BLOCKS } from './defaultProject.ts';
import type { SymbolicLabel } from './ladderTypes.ts';

export type PresetDifficulty = 'Basic' | 'Intermediate' | 'Advanced';

export interface PresetProjectSpec {
  id: string;
  code: string;
  title: string;
  difficulty: PresetDifficulty;
  category: string;
  factoryExtensionId: string;
  factoryName: string;
  plcModelId: string;
  summary: string;
  featuredOpcodes: string[];
  buildProject: () => AutomationProjectData;
}

const sortingDosingLabels = (extra: SymbolicLabel[] = []): SymbolicLabel[] => [
  ...structuredClone(DEFAULT_LABELS.filter((l) => !['T0', 'C0'].includes(l.address))),
  ...extra,
];

const controlBenchLabels = (extra: SymbolicLabel[] = []): SymbolicLabel[] => [
  { address: 'X0', tagName: 'Start_PB', description: 'Green Start / Forward Jog Pushbutton (NO)', pinBinding: 'Plant_Start_PB', dataType: 'BIT' },
  { address: 'X1', tagName: 'Stop_PB', description: 'Red Stop Pushbutton (NC, 1=Idle, 0=Pressed)', pinBinding: 'Plant_Stop_PB', dataType: 'BIT' },
  { address: 'X2', tagName: 'Aux_PB_A', description: 'Aux Selector A: Reverse / Hand Switch (X2)', pinBinding: 'Aux_Selector_A', dataType: 'BIT' },
  { address: 'X3', tagName: 'Aux_PB_B', description: 'Aux Selector B: High-Speed 50Hz Switch (X3)', pinBinding: 'Aux_Selector_B', dataType: 'BIT' },
  { address: 'X4', tagName: 'E_Stop_OK', description: 'Safety Relay E-Stop Loop Healthy (NC, 1=Safe, 0=Trip)', pinBinding: 'Safety_EStop_Loop', dataType: 'BIT' },
  { address: 'X5', tagName: 'Motor_OL', description: 'Motor Thermal Overload Fault (0=Healthy, 1=Trip)', pinBinding: 'Motor_M1_OL_Fault', dataType: 'BIT' },
  { address: 'X6', tagName: 'Shaft_Enc', description: 'Motor Shaft Optical Encoder Pulse (X6)', pinBinding: 'Encoder_Pulse_X6', dataType: 'BIT' },
  { address: 'Y0', tagName: 'Motor_K1', description: 'Main Contactor K1 Forward Drive (Y0)', pinBinding: 'Conveyor_Belt_M1', dataType: 'BIT' },
  { address: 'Y1', tagName: 'Reverse_Y1', description: 'Reverse Contactor K2 / Amber Beacon (Y1)', pinBinding: 'Reverse_Or_Aux_Y1', dataType: 'BIT' },
  { address: 'Y2', tagName: 'Brake_Y2', description: 'Electromagnetic Brake Release / Blue Lamp (Y2)', pinBinding: 'Brake_Or_Solenoid_Y2', dataType: 'BIT' },
  { address: 'Y3', tagName: 'Fault_Red', description: 'Red Fault Stack Light (Y3)', pinBinding: 'Alarm_Stack_Red', dataType: 'BIT' },
  { address: 'Y4', tagName: 'Run_Green', description: 'Green Run Pilot Indicator (Y4)', pinBinding: 'Run_Stack_Green', dataType: 'BIT' },
  { address: 'D10', tagName: 'Motor_Hz', description: 'VFD Frequency Reference (3000=30Hz, 5000=50Hz)', pinBinding: 'VFD_Speed_Reference', dataType: 'WORD' },
  ...extra,
];

const rotaryLabels = (extra: SymbolicLabel[] = []): SymbolicLabel[] => [
  { address: 'X0', tagName: 'Start_PB', description: 'Cell Start Pushbutton (NO)', pinBinding: 'Plant_Start_PB', dataType: 'BIT' },
  { address: 'X1', tagName: 'Stop_PB', description: 'Cell Stop Pushbutton (NC, 1=Idle, 0=Pressed)', pinBinding: 'Plant_Stop_PB', dataType: 'BIT' },
  { address: 'X2', tagName: 'At_Press', description: 'Part At Press Station Sensor', pinBinding: 'Table_Index_Home', dataType: 'BIT' },
  { address: 'X3', tagName: 'Press_BDC', description: 'Press Bottom Limit Switch', pinBinding: 'Press_Down_LS', dataType: 'BIT' },
  { address: 'X4', tagName: 'Light_Curt', description: 'Safety Light Curtain Healthy (NC, 1=Safe, 0=Trip)', pinBinding: 'Safety_EStop_Loop', dataType: 'BIT' },
  { address: 'X5', tagName: 'Servo_OL', description: 'Rotary Servo Overload (0=Healthy, 1=Trip)', pinBinding: 'Motor_M1_OL_Fault', dataType: 'BIT' },
  { address: 'X6', tagName: 'Eject_Cnt', description: 'Exit Chute Optical Sensor', pinBinding: 'Part_Eject_Count', dataType: 'BIT' },
  { address: 'Y0', tagName: 'Table_Rot', description: 'Rotary Indexing Table Drive', pinBinding: 'Rotary_Drive_Y0', dataType: 'BIT' },
  { address: 'Y1', tagName: 'Press_Ram', description: 'Pneumatic Stamping Cylinder', pinBinding: 'Press_Ram_Y1', dataType: 'BIT' },
  { address: 'Y2', tagName: 'Eject_Arm', description: 'Finished Part Eject Cylinder', pinBinding: 'Eject_Pusher_Y2', dataType: 'BIT' },
  { address: 'Y3', tagName: 'Fault_Red', description: 'Cell Red Fault Beacon', pinBinding: 'Alarm_Stack_Red', dataType: 'BIT' },
  { address: 'Y4', tagName: 'Run_Green', description: 'Cell Green Running Beacon', pinBinding: 'Run_Stack_Green', dataType: 'BIT' },
  { address: 'D10', tagName: 'Index_Hz', description: 'Rotary Angular Speed', pinBinding: 'VFD_Speed_Reference', dataType: 'WORD' },
  { address: 'D34', tagName: 'Servo_Pos', description: 'Servo Angle Register', pinBinding: 'Servo_Pos_Target', dataType: 'WORD' },
  ...extra,
];

export const PRESET_PROJECTS: PresetProjectSpec[] = [
  // 01. Basic: Direct Pushbutton Jog (No Seal-In) & Full Control Bench I/O
  {
    id: 'preset-01-direct-io-lamp',
    code: '01',
    title: 'Direct Pushbutton Jog & Motor Bench I/O',
    difficulty: 'Basic',
    category: 'Simple Discrete I/O',
    factoryExtensionId: 'control-bench-3d',
    factoryName: 'Industrial Control Panel & Motor Bench 3D',
    plcModelId: 'fx5u-32mr-es',
    summary: 'Pure momentary Jog control (no seal-in latch): hold X0 for Forward (Y0) or X2 for Reverse (Y1), X3 selects 30/50 Hz (D10), Y2 releases brake, X6 counts revs (C0), and X1/X4/X5 guard safety.',
    featuredOpcodes: ['LD', 'LDI', 'MOV', 'CTU'],
    buildProject: () => ({
      name: '01_Direct_IO_Pushbutton.plcproj',
      plcModelId: 'fx5u-32mr-es',
      factoryExtensionId: 'control-bench-3d',
      labels: controlBenchLabels([
        { address: 'C0', tagName: 'Rev_Count', description: 'Shaft Optical Encoder Revolutions', dataType: 'COUNTER' },
      ]),
      customInstructions: [],
      programBlocks: [
        {
          id: 'blk-01-main',
          name: 'MAIN_OB1',
          language: 'LD',
          rungs: [
            {
              id: 'r01-0000',
              number: '0000',
              comment: 'Direct Jog Forward (NO Latch): Hold X0 with NC Stop (X1=1), E-Stop (X4=1), No OL (X5=0) -> Y0',
              chain: [
                { id: 'n01-x0', kind: 'instruction', opcode: 'LD', address: 'X0' },
                { id: 'n01-x1', kind: 'instruction', opcode: 'LD', address: 'X1' },
                { id: 'n01-x4', kind: 'instruction', opcode: 'LD', address: 'X4' },
                { id: 'n01-x5', kind: 'instruction', opcode: 'LDI', address: 'X5' },
                { id: 'n01-y1-ni', kind: 'instruction', opcode: 'LDI', address: 'Y1' },
                { id: 'n01-y0', kind: 'instruction', opcode: 'OUT', address: 'Y0' },
              ],
            },
            {
              id: 'r01-0001',
              number: '0001',
              comment: 'Direct Jog Reverse (NO Latch): Hold Aux_PB_A (X2) Mutually Interlocked With Y0 -> Y1',
              chain: [
                { id: 'n01-x2-r', kind: 'instruction', opcode: 'LD', address: 'X2' },
                { id: 'n01-x1-r', kind: 'instruction', opcode: 'LD', address: 'X1' },
                { id: 'n01-x4-r', kind: 'instruction', opcode: 'LD', address: 'X4' },
                { id: 'n01-x5-r', kind: 'instruction', opcode: 'LDI', address: 'X5' },
                { id: 'n01-y0-ni', kind: 'instruction', opcode: 'LDI', address: 'Y0' },
                { id: 'n01-y1', kind: 'instruction', opcode: 'OUT', address: 'Y1' },
              ],
            },
            {
              id: 'r01-0002',
              number: '0002',
              comment: 'Release Electromagnetic Brake Caliper & Blue Pilot (Y2) While Motor Energized',
              chain: [
                {
                  id: 'par-01-brk',
                  kind: 'parallel',
                  branches: [
                    [{ id: 'n01-y0-b', kind: 'instruction', opcode: 'LD', address: 'Y0' }],
                    [{ id: 'n01-y1-b', kind: 'instruction', opcode: 'LD', address: 'Y1' }],
                  ],
                },
                { id: 'n01-y2', kind: 'instruction', opcode: 'OUT', address: 'Y2' },
              ],
            },
            {
              id: 'r01-0003',
              number: '0003',
              comment: 'Green Run Stack Indicator (Y4) Active During Forward or Reverse Jog',
              chain: [
                {
                  id: 'par-01-lamp',
                  kind: 'parallel',
                  branches: [
                    [{ id: 'n01-y0-run', kind: 'instruction', opcode: 'LD', address: 'Y0' }],
                    [{ id: 'n01-y1-run', kind: 'instruction', opcode: 'LD', address: 'Y1' }],
                  ],
                },
                { id: 'n01-y4', kind: 'instruction', opcode: 'OUT', address: 'Y4' },
              ],
            },
            {
              id: 'r01-0004',
              number: '0004',
              comment: 'Normal 30.0 Hz Speed Reference (MOV K3000 -> D10) When Aux_PB_B (X3) OFF',
              chain: [
                { id: 'n01-x3-lo', kind: 'instruction', opcode: 'LDI', address: 'X3' },
                { id: 'n01-mov-30', kind: 'instruction', opcode: 'MOV', address: 'K3000', operand2: 'D10' },
              ],
            },
            {
              id: 'r01-0005',
              number: '0005',
              comment: 'High-Speed 50.0 Hz Reference (MOV K5000 -> D10) When Aux_PB_B (X3) ON',
              chain: [
                { id: 'n01-x3-hi', kind: 'instruction', opcode: 'LD', address: 'X3' },
                { id: 'n01-mov-50', kind: 'instruction', opcode: 'MOV', address: 'K5000', operand2: 'D10' },
              ],
            },
            {
              id: 'r01-0006',
              number: '0006',
              comment: 'Count Shaft Optical Encoder Pulses (LDP X6 -> CTU C0 K20)',
              chain: [
                { id: 'n01-x6', kind: 'instruction', opcode: 'LDP', address: 'X6' },
                { id: 'n01-c0', kind: 'instruction', opcode: 'CTU', address: 'C0', preset: 'K20' },
              ],
            },
            {
              id: 'r01-0007',
              number: '0007',
              comment: 'Reset Encoder Counter C0 When NC Stop Pushbutton Pressed (LDI X1)',
              chain: [
                { id: 'n01-x1-rst', kind: 'instruction', opcode: 'LDI', address: 'X1' },
                { id: 'n01-c0-rst', kind: 'instruction', opcode: 'RST', address: 'C0' },
              ],
            },
            {
              id: 'r01-0008',
              number: '0008',
              comment: 'Thermal Overload Red Fault Beacon (Y3) Active When X5 = 1',
              chain: [
                { id: 'n01-x5-flt', kind: 'instruction', opcode: 'LD', address: 'X5' },
                { id: 'n01-y3', kind: 'instruction', opcode: 'OUT', address: 'Y3' },
              ],
            },
          ],
        },
      ],
    }),
  },

  // 02. Basic: 3-Wire Motor Seal-In Starter
  {
    id: 'preset-02-motor-seal-in',
    code: '02',
    title: '3-Wire Motor Seal-In & E-Stop Interlock',
    difficulty: 'Basic',
    category: 'Motor Control',
    factoryExtensionId: 'control-bench-3d',
    factoryName: 'Industrial Control Panel & Motor Bench 3D',
    plcModelId: 'fx5u-32mr-es',
    summary: 'Classic 3-wire latching starter holding Y0 via OR seal-in branch, NC Stop X1, E-Stop X4, Brake release Y2, 30/50 Hz speed selector X3 (D10), and shaft counter C0.',
    featuredOpcodes: ['LD', 'LDI', 'MOV', 'CTU'],
    buildProject: () => ({
      name: '02_Motor_SealIn_Interlock.plcproj',
      plcModelId: 'fx5u-32mr-es',
      factoryExtensionId: 'control-bench-3d',
      labels: controlBenchLabels([{ address: 'C0', tagName: 'Rev_Count', description: 'Motor Shaft Revolutions', dataType: 'COUNTER' }]),
      customInstructions: [],
      programBlocks: [
        {
          id: 'blk-02-main',
          name: 'MAIN_OB1',
          language: 'LD',
          rungs: [
            {
              id: 'r02-0000',
              number: '0000',
              comment: 'Motor Contactor K1 (Y0) 3-Wire Seal-In with NC Stop (X1), E-Stop (X4) & OL (X5)',
              chain: [
                {
                  id: 'par-02-start',
                  kind: 'parallel',
                  branches: [
                    [{ id: 'n02-x0', kind: 'instruction', opcode: 'LD', address: 'X0' }],
                    [{ id: 'n02-y0-seal', kind: 'instruction', opcode: 'LD', address: 'Y0' }],
                  ],
                },
                { id: 'n02-x1', kind: 'instruction', opcode: 'LD', address: 'X1' },
                { id: 'n02-x4', kind: 'instruction', opcode: 'LD', address: 'X4' },
                { id: 'n02-x5', kind: 'instruction', opcode: 'LDI', address: 'X5' },
                { id: 'n02-y0', kind: 'instruction', opcode: 'OUT', address: 'Y0' },
              ],
            },
            {
              id: 'r02-0001',
              number: '0001',
              comment: 'Electromagnetic Brake Release Solenoid (Y2) & Blue Pilot While Running',
              chain: [
                { id: 'n02-y0-b', kind: 'instruction', opcode: 'LD', address: 'Y0' },
                { id: 'n02-y2', kind: 'instruction', opcode: 'OUT', address: 'Y2' },
              ],
            },
            {
              id: 'r02-0002',
              number: '0002',
              comment: 'Green Run Beacon (Y4) While Contactor Y0 Latched',
              chain: [
                { id: 'n02-y0-g', kind: 'instruction', opcode: 'LD', address: 'Y0' },
                { id: 'n02-y4', kind: 'instruction', opcode: 'OUT', address: 'Y4' },
              ],
            },
            {
              id: 'r02-0003',
              number: '0003',
              comment: 'Aux Amber Beacon (Y1) on Aux_PB_A (X2) or Batch Target Reached (C0)',
              chain: [
                {
                  id: 'par-02-aux',
                  kind: 'parallel',
                  branches: [
                    [{ id: 'n02-x2-a', kind: 'instruction', opcode: 'LD', address: 'X2' }],
                    [{ id: 'n02-c0-a', kind: 'instruction', opcode: 'LD', address: 'C0' }],
                  ],
                },
                { id: 'n02-y0-a', kind: 'instruction', opcode: 'LD', address: 'Y0' },
                { id: 'n02-y1', kind: 'instruction', opcode: 'OUT', address: 'Y1' },
              ],
            },
            {
              id: 'r02-0004',
              number: '0004',
              comment: 'Normal 30.0 Hz Reference (D10=K3000) When Aux_PB_B (X3) OFF',
              chain: [
                { id: 'n02-x3-lo', kind: 'instruction', opcode: 'LDI', address: 'X3' },
                { id: 'n02-mov-30', kind: 'instruction', opcode: 'MOV', address: 'K3000', operand2: 'D10' },
              ],
            },
            {
              id: 'r02-0005',
              number: '0005',
              comment: 'High-Speed 50.0 Hz Reference (D10=K5000) When Aux_PB_B (X3) ON',
              chain: [
                { id: 'n02-x3-hi', kind: 'instruction', opcode: 'LD', address: 'X3' },
                { id: 'n02-mov-50', kind: 'instruction', opcode: 'MOV', address: 'K5000', operand2: 'D10' },
              ],
            },
            {
              id: 'r02-0006',
              number: '0006',
              comment: 'Count Motor Shaft Encoder Pulses (LDP X6 -> CTU C0 K25)',
              chain: [
                { id: 'n02-x6', kind: 'instruction', opcode: 'LDP', address: 'X6' },
                { id: 'n02-c0', kind: 'instruction', opcode: 'CTU', address: 'C0', preset: 'K25' },
              ],
            },
            {
              id: 'r02-0007',
              number: '0007',
              comment: 'Reset Revolution Counter C0 on NC Stop Pressed (LDI X1)',
              chain: [
                { id: 'n02-x1-rst', kind: 'instruction', opcode: 'LDI', address: 'X1' },
                { id: 'n02-c0-rst', kind: 'instruction', opcode: 'RST', address: 'C0' },
              ],
            },
            {
              id: 'r02-0008',
              number: '0008',
              comment: 'Overload Red Fault Indicator (Y3)',
              chain: [
                { id: 'n02-x5-a', kind: 'instruction', opcode: 'LD', address: 'X5' },
                { id: 'n02-y3', kind: 'instruction', opcode: 'OUT', address: 'Y3' },
              ],
            },
          ],
        },
      ],
    }),
  },

  // 03. Basic: Two-Hand Anti-Tie-Down Safety Relay
  {
    id: 'preset-03-two-hand-safety',
    code: '03',
    title: 'Two-Hand Anti-Tie-Down Safety Relay',
    difficulty: 'Basic',
    category: 'Machine Safety',
    factoryExtensionId: 'control-bench-3d',
    factoryName: 'Industrial Control Panel & Motor Bench 3D',
    plcModelId: 'fx5u-32mr-es',
    summary: 'Requires operator to actuate both Start (X0) and Aux Hand B (X2) within 0.5s (TON T0 K5) to energize output Y0, preventing single-button bypass.',
    featuredOpcodes: ['TON', 'LDI', 'SET', 'RST'],
    buildProject: () => ({
      name: '03_TwoHand_Safety_Relay.plcproj',
      plcModelId: 'fx5u-32mr-es',
      factoryExtensionId: 'control-bench-3d',
      labels: controlBenchLabels([
        { address: 'T0', tagName: 'Window_Tmr', description: '0.5s Simultaneous Anti-Tie-Down Window', dataType: 'TIMER' },
        { address: 'M0', tagName: 'Tie_Fault', description: 'Single-Hand Timeout Lockout', dataType: 'BIT' },
        { address: 'C0', tagName: 'Rev_Count', description: 'Shaft Optical Encoder Revolutions', dataType: 'COUNTER' },
      ]),
      customInstructions: [],
      programBlocks: [
        {
          id: 'blk-03-main',
          name: 'MAIN_OB1',
          language: 'LD',
          rungs: [
            {
              id: 'r03-0000',
              number: '0000',
              comment: 'Start 0.5s Window Timer When Either Hand Switch Is Held Alone',
              chain: [
                {
                  id: 'par-03-one',
                  kind: 'parallel',
                  branches: [
                    [{ id: 'n03-x0-a', kind: 'instruction', opcode: 'LD', address: 'X0' }],
                    [{ id: 'n03-x2-a', kind: 'instruction', opcode: 'LD', address: 'X2' }],
                  ],
                },
                { id: 'n03-t0', kind: 'instruction', opcode: 'TON', address: 'T0', preset: 'K5' },
              ],
            },
            {
              id: 'r03-0001',
              number: '0001',
              comment: 'Latch Anti-Tie-Down Lockout (M0) If Timer Expires Before Both Pressed',
              chain: [
                { id: 'n03-t0-q', kind: 'instruction', opcode: 'LD', address: 'T0' },
                { id: 'n03-y0-ni', kind: 'instruction', opcode: 'LDI', address: 'Y0' },
                { id: 'n03-m0-set', kind: 'instruction', opcode: 'SET', address: 'M0' },
              ],
            },
            {
              id: 'r03-0002',
              number: '0002',
              comment: 'Clear Anti-Tie-Down Lockout When Both Hands Released',
              chain: [
                { id: 'n03-x0-r', kind: 'instruction', opcode: 'LDI', address: 'X0' },
                { id: 'n03-x2-r', kind: 'instruction', opcode: 'LDI', address: 'X2' },
                { id: 'n03-m0-rst', kind: 'instruction', opcode: 'RST', address: 'M0' },
              ],
            },
            {
              id: 'r03-0003',
              number: '0003',
              comment: 'Energize Motor (Y0) Only When Both Hands Active, Safe & Overload Healthy',
              chain: [
                { id: 'n03-x0-b', kind: 'instruction', opcode: 'LD', address: 'X0' },
                { id: 'n03-x2-b', kind: 'instruction', opcode: 'LD', address: 'X2' },
                { id: 'n03-x1-b', kind: 'instruction', opcode: 'LD', address: 'X1' },
                { id: 'n03-x4-b', kind: 'instruction', opcode: 'LD', address: 'X4' },
                { id: 'n03-x5-b', kind: 'instruction', opcode: 'LDI', address: 'X5' },
                { id: 'n03-m0-ni', kind: 'instruction', opcode: 'LDI', address: 'M0' },
                { id: 'n03-y0', kind: 'instruction', opcode: 'OUT', address: 'Y0' },
              ],
            },
            {
              id: 'r03-0004',
              number: '0004',
              comment: 'Release Electromagnetic Brake Solenoid (Y2) While Two-Hand Output Y0 Active',
              chain: [
                { id: 'n03-y0-b', kind: 'instruction', opcode: 'LD', address: 'Y0' },
                { id: 'n03-y2', kind: 'instruction', opcode: 'OUT', address: 'Y2' },
              ],
            },
            {
              id: 'r03-0005',
              number: '0005',
              comment: 'Amber Anti-Tie-Down Lockout Indicator (Y1)',
              chain: [
                { id: 'n03-m0-a', kind: 'instruction', opcode: 'LD', address: 'M0' },
                { id: 'n03-y1', kind: 'instruction', opcode: 'OUT', address: 'Y1' },
              ],
            },
            {
              id: 'r03-0006',
              number: '0006',
              comment: 'Green Run Pilot Lamp (Y4) While Two-Hand Output Y0 Active',
              chain: [
                { id: 'n03-y0-g', kind: 'instruction', opcode: 'LD', address: 'Y0' },
                { id: 'n03-y4', kind: 'instruction', opcode: 'OUT', address: 'Y4' },
              ],
            },
            {
              id: 'r03-0007',
              number: '0007',
              comment: 'Normal 30.0 Hz Reference (K3000 -> D10) When Aux_PB_B (X3) OFF',
              chain: [
                { id: 'n03-x3-lo', kind: 'instruction', opcode: 'LDI', address: 'X3' },
                { id: 'n03-mov-30', kind: 'instruction', opcode: 'MOV', address: 'K3000', operand2: 'D10' },
              ],
            },
            {
              id: 'r03-0008',
              number: '0008',
              comment: 'High-Speed 50.0 Hz Reference When Aux_PB_B (X3) ON',
              chain: [
                { id: 'n03-x3-hi', kind: 'instruction', opcode: 'LD', address: 'X3' },
                { id: 'n03-mov-50', kind: 'instruction', opcode: 'MOV', address: 'K5000', operand2: 'D10' },
              ],
            },
            {
              id: 'r03-0009',
              number: '0009',
              comment: 'Shaft Optical Encoder Revolution Counter (LDP X6 -> CTU C0 K20)',
              chain: [
                { id: 'n03-x6', kind: 'instruction', opcode: 'LDP', address: 'X6' },
                { id: 'n03-c0', kind: 'instruction', opcode: 'CTU', address: 'C0', preset: 'K20' },
              ],
            },
            {
              id: 'r03-0010',
              number: '0010',
              comment: 'Reset Revolution Counter on NC Stop Pressed (LDI X1)',
              chain: [
                { id: 'n03-x1-rst', kind: 'instruction', opcode: 'LDI', address: 'X1' },
                { id: 'n03-c0-rst', kind: 'instruction', opcode: 'RST', address: 'C0' },
              ],
            },
            {
              id: 'r03-0011',
              number: '0011',
              comment: 'Alarm Red Beacon on Lockout M0 or Thermal Overload X5',
              chain: [
                {
                  id: 'par-03-red',
                  kind: 'parallel',
                  branches: [
                    [{ id: 'n03-m0-r', kind: 'instruction', opcode: 'LD', address: 'M0' }],
                    [{ id: 'n03-x5-r', kind: 'instruction', opcode: 'LD', address: 'X5' }],
                  ],
                },
                { id: 'n03-y3', kind: 'instruction', opcode: 'OUT', address: 'Y3' },
              ],
            },
          ],
        },
      ],
    }),
  },

  // 04. Basic: Toggle Flip-Flop (ALT) & Dual-Timer Tower Beacon
  {
    id: 'preset-04-toggle-flash-beacon',
    code: '04',
    title: 'Pushbutton Flip-Flop (ALT) & Clock Tower',
    difficulty: 'Basic',
    category: 'Sequential Lighting',
    factoryExtensionId: 'control-bench-3d',
    factoryName: 'Industrial Control Panel & Motor Bench 3D',
    plcModelId: 'fx5u-32mr-es',
    summary: 'Alternate flip-flop (ALT) lets a single Start PB (X0) toggle motor Y0 ON/OFF, while FX5U 1Hz clock SM_CLK drives flashing amber Y1 and pulsed blue lamp Y2.',
    featuredOpcodes: ['ALT', 'SM_CLK', 'TON', 'OUT'],
    buildProject: () => ({
      name: '04_Toggle_ALT_Tower_Beacon.plcproj',
      plcModelId: 'fx5u-32mr-es',
      factoryExtensionId: 'control-bench-3d',
      labels: controlBenchLabels([
        { address: 'M0', tagName: 'Toggle_Run', description: 'Alternate Flip-Flop Motor Latch', dataType: 'BIT' },
        { address: 'T0', tagName: 'Blue_Dly', description: 'Blue Pilot / Brake Settling Delay', dataType: 'TIMER' },
        { address: 'C0', tagName: 'Rev_Count', description: 'Shaft Optical Encoder Revolutions', dataType: 'COUNTER' },
      ]),
      customInstructions: [],
      programBlocks: [
        {
          id: 'blk-04-main',
          name: 'MAIN_OB1',
          language: 'LD',
          rungs: [
            {
              id: 'r04-0000',
              number: '0000',
              comment: 'Single-Pushbutton Alternate Flip-Flop Toggle (X0 -> ALT M0)',
              chain: [
                { id: 'n04-x0', kind: 'instruction', opcode: 'LD', address: 'X0' },
                { id: 'n04-alt', kind: 'instruction', opcode: 'ALT', address: 'M0' },
              ],
            },
            {
              id: 'r04-0001',
              number: '0001',
              comment: 'Reset Toggle Latch on NC Stop Pressed (LDI X1), E-Stop Drop (LDI X4) or Overload (X5)',
              chain: [
                {
                  id: 'par-04-rst',
                  kind: 'parallel',
                  branches: [
                    [{ id: 'n04-x1', kind: 'instruction', opcode: 'LDI', address: 'X1' }],
                    [{ id: 'n04-x4-ni', kind: 'instruction', opcode: 'LDI', address: 'X4' }],
                    [{ id: 'n04-x5-rst', kind: 'instruction', opcode: 'LD', address: 'X5' }],
                  ],
                },
                { id: 'n04-m0-rst', kind: 'instruction', opcode: 'RST', address: 'M0' },
              ],
            },
            {
              id: 'r04-0002',
              number: '0002',
              comment: 'Motor Drive (Y0) Follows Flip-Flop State M0 With Safety Interlocks',
              chain: [
                { id: 'n04-m0-y0', kind: 'instruction', opcode: 'LD', address: 'M0' },
                { id: 'n04-x1-run', kind: 'instruction', opcode: 'LD', address: 'X1' },
                { id: 'n04-x4-run', kind: 'instruction', opcode: 'LD', address: 'X4' },
                { id: 'n04-x5-run', kind: 'instruction', opcode: 'LDI', address: 'X5' },
                { id: 'n04-y0', kind: 'instruction', opcode: 'OUT', address: 'Y0' },
              ],
            },
            {
              id: 'r04-0003',
              number: '0003',
              comment: '1Hz FX5U Clock (SM_CLK) Pulses Amber Beacon Y1 While Motor Y0 or Test X2 Active',
              chain: [
                {
                  id: 'par-04-amber',
                  kind: 'parallel',
                  branches: [
                    [{ id: 'n04-y0-a', kind: 'instruction', opcode: 'LD', address: 'Y0' }],
                    [{ id: 'n04-x2-a', kind: 'instruction', opcode: 'LD', address: 'X2' }],
                  ],
                },
                { id: 'n04-clk', kind: 'instruction', opcode: 'SM_CLK', address: 'SM412' },
                { id: 'n04-y1', kind: 'instruction', opcode: 'OUT', address: 'Y1' },
              ],
            },
            {
              id: 'r04-0004',
              number: '0004',
              comment: 'Blue Ready Lamp & Brake Solenoid (Y2) After 1.0s Settling Timer (TON T0 K10)',
              chain: [
                { id: 'n04-y0-b', kind: 'instruction', opcode: 'LD', address: 'Y0' },
                { id: 'n04-t0', kind: 'instruction', opcode: 'TON', address: 'T0', preset: 'K10' },
                { id: 'n04-y2', kind: 'instruction', opcode: 'OUT', address: 'Y2' },
              ],
            },
            {
              id: 'r04-0005',
              number: '0005',
              comment: 'Green Run Pilot Indicator (Y4) While Motor Active',
              chain: [
                { id: 'n04-y0-g', kind: 'instruction', opcode: 'LD', address: 'Y0' },
                { id: 'n04-y4', kind: 'instruction', opcode: 'OUT', address: 'Y4' },
              ],
            },
            {
              id: 'r04-0006',
              number: '0006',
              comment: 'Normal 30.0 Hz Speed Reference (D10=K3000) When Aux_PB_B (X3) OFF',
              chain: [
                { id: 'n04-x3-lo', kind: 'instruction', opcode: 'LDI', address: 'X3' },
                { id: 'n04-mov-30', kind: 'instruction', opcode: 'MOV', address: 'K3000', operand2: 'D10' },
              ],
            },
            {
              id: 'r04-0007',
              number: '0007',
              comment: 'High-Speed 50.0 Hz Reference (D10=K5000) When Aux_PB_B (X3) ON',
              chain: [
                { id: 'n04-x3-hi', kind: 'instruction', opcode: 'LD', address: 'X3' },
                { id: 'n04-mov-50', kind: 'instruction', opcode: 'MOV', address: 'K5000', operand2: 'D10' },
              ],
            },
            {
              id: 'r04-0008',
              number: '0008',
              comment: 'Count Shaft Optical Encoder Pulses (LDP X6 -> CTU C0 K20)',
              chain: [
                { id: 'n04-x6', kind: 'instruction', opcode: 'LDP', address: 'X6' },
                { id: 'n04-c0', kind: 'instruction', opcode: 'CTU', address: 'C0', preset: 'K20' },
              ],
            },
            {
              id: 'r04-0009',
              number: '0009',
              comment: 'Reset Encoder Counter C0 on NC Stop Pressed (LDI X1)',
              chain: [
                { id: 'n04-x1-rst', kind: 'instruction', opcode: 'LDI', address: 'X1' },
                { id: 'n04-c0-rst', kind: 'instruction', opcode: 'RST', address: 'C0' },
              ],
            },
            {
              id: 'r04-0010',
              number: '0010',
              comment: 'Thermal Overload Red Fault Beacon (Y3)',
              chain: [
                { id: 'n04-x5-flt', kind: 'instruction', opcode: 'LD', address: 'X5' },
                { id: 'n04-y3', kind: 'instruction', opcode: 'OUT', address: 'Y3' },
              ],
            },
          ],
        },
      ],
    }),
  },

  // 05. Basic: Forward / Reverse Motor Contactor Interlock
  {
    id: 'preset-05-fwd-rev-interlock',
    code: '05',
    title: 'Reversing Contactor Mutual Interlock',
    difficulty: 'Basic',
    category: 'Motor Control',
    factoryExtensionId: 'control-bench-3d',
    factoryName: 'Industrial Control Panel & Motor Bench 3D',
    plcModelId: 'fx5u-32mr-es',
    summary: 'Mutual electrical interlock prevents Forward (Y0) and Reverse (Y1) contactors from energizing simultaneously, with 0.5s TOF off-delay changeover dead-time.',
    featuredOpcodes: ['LD', 'LDI', 'TOF', 'OUT'],
    buildProject: () => ({
      name: '05_Fwd_Rev_Motor_Interlock.plcproj',
      plcModelId: 'fx5u-32mr-es',
      factoryExtensionId: 'control-bench-3d',
      labels: controlBenchLabels([
        { address: 'M0', tagName: 'Fwd_Req', description: 'Latched Forward Direction Request', dataType: 'BIT' },
        { address: 'M1', tagName: 'Rev_Req', description: 'Latched Reverse Direction Request', dataType: 'BIT' },
        { address: 'T0', tagName: 'Fwd_Inhibit', description: '0.5s Post-Reverse Dead-Time Before Forward', dataType: 'TIMER' },
        { address: 'T1', tagName: 'Rev_Inhibit', description: '0.5s Post-Forward Dead-Time Before Reverse', dataType: 'TIMER' },
        { address: 'C0', tagName: 'Rev_Count', description: 'Shaft Optical Encoder Revolutions', dataType: 'COUNTER' },
      ]),
      customInstructions: [],
      programBlocks: [
        {
          id: 'blk-05-main',
          name: 'MAIN_OB1',
          language: 'LD',
          rungs: [
            {
              id: 'r05-0000',
              number: '0000',
              comment: 'Forward Request Latch (M0) Cleared by Stop, E-Stop, Overload or Reverse PB (X2)',
              chain: [
                {
                  id: 'par-05-fwdreq',
                  kind: 'parallel',
                  branches: [
                    [{ id: 'n05-x0', kind: 'instruction', opcode: 'LD', address: 'X0' }],
                    [{ id: 'n05-m0-s', kind: 'instruction', opcode: 'LD', address: 'M0' }],
                  ],
                },
                { id: 'n05-x1', kind: 'instruction', opcode: 'LD', address: 'X1' },
                { id: 'n05-x2-ni', kind: 'instruction', opcode: 'LDI', address: 'X2' },
                { id: 'n05-x4', kind: 'instruction', opcode: 'LD', address: 'X4' },
                { id: 'n05-x5-f', kind: 'instruction', opcode: 'LDI', address: 'X5' },
                { id: 'n05-m0', kind: 'instruction', opcode: 'OUT', address: 'M0' },
              ],
            },
            {
              id: 'r05-0001',
              number: '0001',
              comment: 'Reverse Request Latch (M1) Cleared by Stop, E-Stop, Overload or Forward PB (X0)',
              chain: [
                {
                  id: 'par-05-revreq',
                  kind: 'parallel',
                  branches: [
                    [{ id: 'n05-x2', kind: 'instruction', opcode: 'LD', address: 'X2' }],
                    [{ id: 'n05-m1-s', kind: 'instruction', opcode: 'LD', address: 'M1' }],
                  ],
                },
                { id: 'n05-x1-r', kind: 'instruction', opcode: 'LD', address: 'X1' },
                { id: 'n05-x0-ni', kind: 'instruction', opcode: 'LDI', address: 'X0' },
                { id: 'n05-x4-r', kind: 'instruction', opcode: 'LD', address: 'X4' },
                { id: 'n05-x5-r', kind: 'instruction', opcode: 'LDI', address: 'X5' },
                { id: 'n05-m1', kind: 'instruction', opcode: 'OUT', address: 'M1' },
              ],
            },
            {
              id: 'r05-0002',
              number: '0002',
              comment: '0.5s Reverse-to-Forward Off-Delay Inhibit (LD Y1 -> TOF T0 K5)',
              chain: [
                { id: 'n05-y1-tof', kind: 'instruction', opcode: 'LD', address: 'Y1' },
                { id: 'n05-t0', kind: 'instruction', opcode: 'TOF', address: 'T0', preset: 'K5' },
              ],
            },
            {
              id: 'r05-0002b',
              number: '0003',
              comment: '0.5s Forward-to-Reverse Off-Delay Inhibit (LD Y0 -> TOF T1 K5)',
              chain: [
                { id: 'n05-y0-tof', kind: 'instruction', opcode: 'LD', address: 'Y0' },
                { id: 'n05-t1', kind: 'instruction', opcode: 'TOF', address: 'T1', preset: 'K5' },
              ],
            },
            {
              id: 'r05-0003',
              number: '0004',
              comment: 'Forward Contactor K1 (Y0) Active When M0=1, T0 Clear & Reverse Contactor Y1 Open',
              chain: [
                { id: 'n05-m0-go', kind: 'instruction', opcode: 'LD', address: 'M0' },
                { id: 'n05-t0-ni', kind: 'instruction', opcode: 'LDI', address: 'T0' },
                { id: 'n05-y1-ni', kind: 'instruction', opcode: 'LDI', address: 'Y1' },
                { id: 'n05-y0', kind: 'instruction', opcode: 'OUT', address: 'Y0' },
              ],
            },
            {
              id: 'r05-0004',
              number: '0005',
              comment: 'Reverse Contactor K2 (Y1) Waits 0.5s Off-Delay Dead-Time T1 After Y0 Opens',
              chain: [
                { id: 'n05-m1-go', kind: 'instruction', opcode: 'LD', address: 'M1' },
                { id: 'n05-t1-ni', kind: 'instruction', opcode: 'LDI', address: 'T1' },
                { id: 'n05-y0-ni', kind: 'instruction', opcode: 'LDI', address: 'Y0' },
                { id: 'n05-y1', kind: 'instruction', opcode: 'OUT', address: 'Y1' },
              ],
            },
            {
              id: 'r05-0005',
              number: '0005',
              comment: 'Mechanical Holding Brake Release (Y2) While Either Contactor Active',
              chain: [
                {
                  id: 'par-05-brk',
                  kind: 'parallel',
                  branches: [
                    [{ id: 'n05-y0-b', kind: 'instruction', opcode: 'LD', address: 'Y0' }],
                    [{ id: 'n05-y1-b', kind: 'instruction', opcode: 'LD', address: 'Y1' }],
                  ],
                },
                { id: 'n05-y2', kind: 'instruction', opcode: 'OUT', address: 'Y2' },
              ],
            },
            {
              id: 'r05-0006',
              number: '0006',
              comment: 'Green Run Pilot Indicator (Y4) While Either Contactor Active',
              chain: [
                {
                  id: 'par-05-run',
                  kind: 'parallel',
                  branches: [
                    [{ id: 'n05-y0-g', kind: 'instruction', opcode: 'LD', address: 'Y0' }],
                    [{ id: 'n05-y1-g', kind: 'instruction', opcode: 'LD', address: 'Y1' }],
                  ],
                },
                { id: 'n05-y4', kind: 'instruction', opcode: 'OUT', address: 'Y4' },
              ],
            },
            {
              id: 'r05-0007',
              number: '0007',
              comment: 'Normal 30.0 Hz Speed Reference (D10=K3000) When Aux_PB_B (X3) OFF',
              chain: [
                { id: 'n05-x3-lo', kind: 'instruction', opcode: 'LDI', address: 'X3' },
                { id: 'n05-mov-30', kind: 'instruction', opcode: 'MOV', address: 'K3000', operand2: 'D10' },
              ],
            },
            {
              id: 'r05-0008',
              number: '0008',
              comment: 'High-Speed 50.0 Hz Reference (D10=K5000) When Aux_PB_B (X3) ON',
              chain: [
                { id: 'n05-x3-hi', kind: 'instruction', opcode: 'LD', address: 'X3' },
                { id: 'n05-mov-50', kind: 'instruction', opcode: 'MOV', address: 'K5000', operand2: 'D10' },
              ],
            },
            {
              id: 'r05-0009',
              number: '0009',
              comment: 'Count Shaft Encoder Revolutions (LDP X6 -> CTU C0 K20)',
              chain: [
                { id: 'n05-x6', kind: 'instruction', opcode: 'LDP', address: 'X6' },
                { id: 'n05-c0', kind: 'instruction', opcode: 'CTU', address: 'C0', preset: 'K20' },
              ],
            },
            {
              id: 'r05-0010',
              number: '0010',
              comment: 'Reset Revolution Counter on NC Stop Pressed (LDI X1)',
              chain: [
                { id: 'n05-x1-rst', kind: 'instruction', opcode: 'LDI', address: 'X1' },
                { id: 'n05-c0-rst', kind: 'instruction', opcode: 'RST', address: 'C0' },
              ],
            },
            {
              id: 'r05-0011',
              number: '0011',
              comment: 'Overload Red Beacon (Y3)',
              chain: [
                { id: 'n05-x5', kind: 'instruction', opcode: 'LD', address: 'X5' },
                { id: 'n05-y3', kind: 'instruction', opcode: 'OUT', address: 'Y3' },
              ],
            },
          ],
        },
      ],
    }),
  },

  // 06. Basic: Batch Tote Counter & Auto-Stop Line
  {
    id: 'preset-06-batch-counter',
    code: '06',
    title: 'Batch Tote Counter & Auto-Stop Conveyor',
    difficulty: 'Basic',
    category: 'Counting & Batching',
    factoryExtensionId: 'sorting-dosing-plant',
    factoryName: 'Sorting & Dosing Plant 3D',
    plcModelId: 'fx5u-32mr-es',
    summary: 'Counts exiting totes on X6 with rising-edge CTU (K5 target), halts belt automatically upon completion, and resets cleanly on fresh Start.',
    featuredOpcodes: ['LDP', 'CTU', 'RST', 'OUT'],
    buildProject: () => ({
      name: '06_Batch_Counter_AutoStop.plcproj',
      plcModelId: 'fx5u-32mr-es',
      factoryExtensionId: 'sorting-dosing-plant',
      labels: sortingDosingLabels([
        { address: 'C0', tagName: 'Sorted_Count', description: 'Batch Tote Up-Counter', dataType: 'COUNTER' },
        { address: 'M0', tagName: 'Batch_Done', description: '5-Piece Batch Target Reached', dataType: 'BIT' },
      ]),
      customInstructions: [],
      programBlocks: [
        {
          id: 'blk-06-main',
          name: 'MAIN_OB1',
          language: 'LD',
          rungs: [
            {
              id: 'r06-0000',
              number: '0000',
              comment: 'Reset Batch Counter C0 on Fresh Start Pushbutton Edge',
              chain: [
                { id: 'n06-x0-rst', kind: 'instruction', opcode: 'LDP', address: 'X0' },
                { id: 'n06-c0-rst', kind: 'instruction', opcode: 'RST', address: 'C0' },
              ],
            },
            {
              id: 'r06-0001',
              number: '0001',
              comment: 'Conveyor Run Latch — Automatically Stops when C0 Batch Target Done',
              chain: [
                {
                  id: 'par-06-run',
                  kind: 'parallel',
                  branches: [
                    [{ id: 'n06-x0', kind: 'instruction', opcode: 'LD', address: 'X0' }],
                    [{ id: 'n06-y0-seal', kind: 'instruction', opcode: 'LD', address: 'Y0' }],
                  ],
                },
                { id: 'n06-x1', kind: 'instruction', opcode: 'LD', address: 'X1' },
                { id: 'n06-x4', kind: 'instruction', opcode: 'LD', address: 'X4' },
                { id: 'n06-x5', kind: 'instruction', opcode: 'LDI', address: 'X5' },
                { id: 'n06-c0-nc', kind: 'instruction', opcode: 'LDI', address: 'C0' },
                { id: 'n06-y0', kind: 'instruction', opcode: 'OUT', address: 'Y0' },
              ],
            },
            {
              id: 'r06-0002',
              number: '0002',
              comment: 'Station A Liquid Dosing Solenoid (Y1) on Sensor A (X2)',
              chain: [
                { id: 'n06-y0-d', kind: 'instruction', opcode: 'LD', address: 'Y0' },
                { id: 'n06-x2', kind: 'instruction', opcode: 'LD', address: 'X2' },
                { id: 'n06-y1', kind: 'instruction', opcode: 'OUT', address: 'Y1' },
              ],
            },
            {
              id: 'r06-0003',
              number: '0003',
              comment: 'Station B Reject Pusher (Y2) on Orange Tote Sensor (X3)',
              chain: [
                { id: 'n06-y0-r', kind: 'instruction', opcode: 'LD', address: 'Y0' },
                { id: 'n06-x3', kind: 'instruction', opcode: 'LD', address: 'X3' },
                { id: 'n06-y2', kind: 'instruction', opcode: 'OUT', address: 'Y2' },
              ],
            },
            {
              id: 'r06-0004',
              number: '0004',
              comment: 'Exit Photoeye Rising Edge (X6) Increments Up-Counter C0 (Target K5)',
              chain: [
                { id: 'n06-x6', kind: 'instruction', opcode: 'LDP', address: 'X6' },
                { id: 'n06-c0', kind: 'instruction', opcode: 'CTU', address: 'C0', preset: 'K5' },
              ],
            },
            {
              id: 'r06-0005',
              number: '0005',
              comment: 'Latch Batch_Done Bit (M0) on Target Count (C0)',
              chain: [
                { id: 'n06-c0-q', kind: 'instruction', opcode: 'LD', address: 'C0' },
                { id: 'n06-m0-out', kind: 'instruction', opcode: 'OUT', address: 'M0' },
              ],
            },
            {
              id: 'r06-0006',
              number: '0006',
              comment: 'Drive Conveyor VFD Speed Reference (MOV K3000 -> D10) & Green Beacon (Y4)',
              chain: [
                { id: 'n06-y0-g', kind: 'instruction', opcode: 'LD', address: 'Y0' },
                { id: 'n06-mov-v', kind: 'instruction', opcode: 'MOV', address: 'K3000', operand2: 'D10' },
                { id: 'n06-y4', kind: 'instruction', opcode: 'OUT', address: 'Y4' },
              ],
            },
            {
              id: 'r06-0007',
              number: '0007',
              comment: 'Thermal Overload Fault Alarm Beacon (Y3)',
              chain: [
                { id: 'n06-x5-flt', kind: 'instruction', opcode: 'LD', address: 'X5' },
                { id: 'n06-y3', kind: 'instruction', opcode: 'OUT', address: 'Y3' },
              ],
            },
          ],
        },
      ],
    }),
  },

  // 07. Basic: Timed Dosing Station
  {
    id: 'preset-07-dosing-timer',
    code: '07',
    title: 'Timed Liquid Dosing & Valve Pulse',
    difficulty: 'Basic',
    category: 'Dosing & Filling',
    factoryExtensionId: 'sorting-dosing-plant',
    factoryName: 'Sorting & Dosing Plant 3D',
    plcModelId: 'fx5u-32mr-es',
    summary: 'Uses On-Delay (TON) and Fixed-Pulse (TP) IEC timers to wait for tote centering under Station A before metering liquid via solenoid Y1.',
    featuredOpcodes: ['TON', 'TP', 'LDP', 'OUT'],
    buildProject: () => ({
      name: '07_Dosing_Timer_StationA.plcproj',
      plcModelId: 'fx5u-32mr-es',
      factoryExtensionId: 'sorting-dosing-plant',
      labels: sortingDosingLabels([
        { address: 'T0', tagName: 'Dosing_Tmr', description: 'Station A Centering Debounce Timer (0.3s)', dataType: 'TIMER' },
        { address: 'T1', tagName: 'Valve_Pulse', description: 'Fixed 0.8s Solenoid Open Pulse', dataType: 'TIMER' },
        { address: 'C0', tagName: 'Sorted_Count', description: 'Total Dosed Tote Counter', dataType: 'COUNTER' },
      ]),
      customInstructions: [],
      programBlocks: [
        {
          id: 'blk-07-main',
          name: 'MAIN_OB1',
          language: 'LD',
          rungs: [
            {
              id: 'r07-0000',
              number: '0000',
              comment: 'Conveyor Drive Seal-In Latch with Safety Interlock',
              chain: [
                {
                  id: 'par-07-m1',
                  kind: 'parallel',
                  branches: [
                    [{ id: 'n07-x0', kind: 'instruction', opcode: 'LD', address: 'X0' }],
                    [{ id: 'n07-y0-l', kind: 'instruction', opcode: 'LD', address: 'Y0' }],
                  ],
                },
                { id: 'n07-x1', kind: 'instruction', opcode: 'LD', address: 'X1' },
                { id: 'n07-x4', kind: 'instruction', opcode: 'LD', address: 'X4' },
                { id: 'n07-x5', kind: 'instruction', opcode: 'LDI', address: 'X5' },
                { id: 'n07-y0', kind: 'instruction', opcode: 'OUT', address: 'Y0' },
              ],
            },
            {
              id: 'r07-0001',
              number: '0001',
              comment: 'Centering Debounce (TON T0 K3) -> Fixed Dosing Pulse (TP T1 K8)',
              chain: [
                { id: 'n07-y0-chk', kind: 'instruction', opcode: 'LD', address: 'Y0' },
                { id: 'n07-x2', kind: 'instruction', opcode: 'LD', address: 'X2' },
                { id: 'n07-t0', kind: 'instruction', opcode: 'TON', address: 'T0', preset: 'K3' },
                { id: 'n07-t1', kind: 'instruction', opcode: 'TP', address: 'T1', preset: 'K8' },
              ],
            },
            {
              id: 'r07-0002',
              number: '0002',
              comment: 'Energize Liquid Dosing ElectroValve (Y1) During Pulse T1',
              chain: [
                { id: 'n07-y0-v', kind: 'instruction', opcode: 'LD', address: 'Y0' },
                { id: 'n07-t1-q', kind: 'instruction', opcode: 'LD', address: 'T1' },
                { id: 'n07-y1', kind: 'instruction', opcode: 'OUT', address: 'Y1' },
              ],
            },
            {
              id: 'r07-0003',
              number: '0003',
              comment: 'Station B Pneumatic Reject Pusher (Y2) on Vision Sensor (X3)',
              chain: [
                { id: 'n07-y0-r', kind: 'instruction', opcode: 'LD', address: 'Y0' },
                { id: 'n07-x3', kind: 'instruction', opcode: 'LD', address: 'X3' },
                { id: 'n07-y2', kind: 'instruction', opcode: 'OUT', address: 'Y2' },
              ],
            },
            {
              id: 'r07-0004',
              number: '0004',
              comment: 'Count Exiting Dosed Totes (LDP X6 -> CTU C0 K10)',
              chain: [
                { id: 'n07-x6-c', kind: 'instruction', opcode: 'LDP', address: 'X6' },
                { id: 'n07-c0-c', kind: 'instruction', opcode: 'CTU', address: 'C0', preset: 'K10' },
              ],
            },
            {
              id: 'r07-0005',
              number: '0005',
              comment: 'Reset Tote Counter C0 When NC Stop Pressed (LDI X1)',
              chain: [
                { id: 'n07-x1-rst', kind: 'instruction', opcode: 'LDI', address: 'X1' },
                { id: 'n07-c0-rst', kind: 'instruction', opcode: 'RST', address: 'C0' },
              ],
            },
            {
              id: 'r07-0006',
              number: '0006',
              comment: 'Write Conveyor Speed Reference (MOV K3000 -> D10) & Green Run Beacon (Y4)',
              chain: [
                { id: 'n07-y0-g', kind: 'instruction', opcode: 'LD', address: 'Y0' },
                { id: 'n07-mov-v', kind: 'instruction', opcode: 'MOV', address: 'K3000', operand2: 'D10' },
                { id: 'n07-y4', kind: 'instruction', opcode: 'OUT', address: 'Y4' },
              ],
            },
            {
              id: 'r07-0007',
              number: '0007',
              comment: 'Thermal Overload Alarm Output (Y3)',
              chain: [
                { id: 'n07-x5-flt', kind: 'instruction', opcode: 'LD', address: 'X5' },
                { id: 'n07-y3', kind: 'instruction', opcode: 'OUT', address: 'Y3' },
              ],
            },
          ],
        },
      ],
    }),
  },

  // 08. Intermediate: Dual-Station Sorting & Dosing (Default Factory Cell)
  {
    id: 'preset-08-sorting-dosing-line',
    code: '08',
    title: 'Dual-Station Sorting, Dosing & Modbus VFD',
    difficulty: 'Intermediate',
    category: 'Sorting & Vision',
    factoryExtensionId: 'sorting-dosing-plant',
    factoryName: 'Sorting & Dosing Plant 3D',
    plcModelId: 'fx5u-32mr-es',
    summary: 'Complete dual-station batching cell combining timed dosing, pneumatic color-reject diversion, RS-485 Modbus VFD speed control, and exit counting.',
    featuredOpcodes: ['TON', 'MOV', 'ADPRW', 'CTU'],
    buildProject: () => ({
      name: '08_Batching_Line01.plcproj',
      plcModelId: 'fx5u-32mr-es',
      factoryExtensionId: 'sorting-dosing-plant',
      programBlocks: structuredClone(DEFAULT_PROGRAM_BLOCKS),
      labels: structuredClone(DEFAULT_LABELS),
      customInstructions: [],
    }),
  },

  // 09. Intermediate: Dual-Speed VFD Ramp & Cycle Counter
  {
    id: 'preset-09-dualspeed-vfd-line',
    code: '09',
    title: 'Dual-Speed VFD Ramp & Cycle Counter',
    difficulty: 'Intermediate',
    category: 'VFD Motion & Comms',
    factoryExtensionId: 'sorting-dosing-plant',
    factoryName: 'Sorting & Dosing Plant 3D',
    plcModelId: 'fx5u-32mr-es',
    summary: 'Smoothly ramps VFD frequency between 45.0 Hz transport and 18.0 Hz dosing speed using RAMP + ADPRW Modbus RTU + INC dosing cycle tally.',
    featuredOpcodes: ['RAMP', 'ADPRW', 'INC', 'OUT'],
    buildProject: () => ({
      name: '09_DualSpeed_VFD_Ramp.plcproj',
      plcModelId: 'fx5u-32mr-es',
      factoryExtensionId: 'sorting-dosing-plant',
      labels: sortingDosingLabels([
        { address: 'C0', tagName: 'Sorted_Count', description: 'Total Sorted Tote Counter', dataType: 'COUNTER' },
        { address: 'D2', tagName: 'Dose_Cycles', description: 'Total Dosing Valve Activations', dataType: 'WORD' },
      ]),
      customInstructions: [],
      programBlocks: [
        {
          id: 'blk-09-main',
          name: 'MAIN_OB1',
          language: 'LD',
          rungs: [
            {
              id: 'r09-0000',
              number: '0000',
              comment: 'Main Conveyor Motor Seal-In & E-Stop Interlock',
              chain: [
                {
                  id: 'par-09-m1',
                  kind: 'parallel',
                  branches: [
                    [{ id: 'n09-x0', kind: 'instruction', opcode: 'LD', address: 'X0' }],
                    [{ id: 'n09-y0-l', kind: 'instruction', opcode: 'LD', address: 'Y0' }],
                  ],
                },
                { id: 'n09-x1', kind: 'instruction', opcode: 'LD', address: 'X1' },
                { id: 'n09-x4', kind: 'instruction', opcode: 'LD', address: 'X4' },
                { id: 'n09-x5', kind: 'instruction', opcode: 'LDI', address: 'X5' },
                { id: 'n09-y0', kind: 'instruction', opcode: 'OUT', address: 'Y0' },
              ],
            },
            {
              id: 'r09-0001',
              number: '0001',
              comment: 'Ramp VFD Speed Smoothly Between 45.0 Hz (X2 Clear) & 18.0 Hz (Dosing)',
              chain: [
                { id: 'n09-y0-r', kind: 'instruction', opcode: 'LD', address: 'Y0' },
                { id: 'n09-x2-ni', kind: 'instruction', opcode: 'LDI', address: 'X2' },
                { id: 'n09-ramp', kind: 'instruction', opcode: 'RAMP', address: 'K1800', preset: 'K8', operand2: 'K4500', operand3: 'D10' },
              ],
            },
            {
              id: 'r09-0002',
              number: '0002',
              comment: 'Station A Dosing Solenoid (Y1)',
              chain: [
                { id: 'n09-y0-d', kind: 'instruction', opcode: 'LD', address: 'Y0' },
                { id: 'n09-x2-d', kind: 'instruction', opcode: 'LD', address: 'X2' },
                { id: 'n09-y1', kind: 'instruction', opcode: 'OUT', address: 'Y1' },
              ],
            },
            {
              id: 'r09-0003',
              number: '0003',
              comment: 'Increment Dose Cycle Word Register D2 on Rising Solenoid Pulse',
              chain: [
                { id: 'n09-y1-p', kind: 'instruction', opcode: 'LDP', address: 'Y1' },
                { id: 'n09-inc-d2', kind: 'instruction', opcode: 'INC', address: 'D2' },
              ],
            },
            {
              id: 'r09-0004',
              number: '0004',
              comment: 'Orange Tote Reject Pusher (Y2)',
              chain: [
                { id: 'n09-y0-s', kind: 'instruction', opcode: 'LD', address: 'Y0' },
                { id: 'n09-x3', kind: 'instruction', opcode: 'LD', address: 'X3' },
                { id: 'n09-y2', kind: 'instruction', opcode: 'OUT', address: 'Y2' },
              ],
            },
            {
              id: 'r09-0005',
              number: '0005',
              comment: 'Modbus RTU Ch1 Drive Poll (ADPRW D10)',
              chain: [
                { id: 'n09-y0-c', kind: 'instruction', opcode: 'LD', address: 'Y0' },
                { id: 'n09-adprw', kind: 'instruction', opcode: 'ADPRW', address: 'D10', preset: 'H01', operand2: 'H06' },
              ],
            },
            {
              id: 'r09-0006',
              number: '0006',
              comment: 'Count Exiting Totes (LDP X6 -> CTU C0 K10)',
              chain: [
                { id: 'n09-x6-c', kind: 'instruction', opcode: 'LDP', address: 'X6' },
                { id: 'n09-c0-c', kind: 'instruction', opcode: 'CTU', address: 'C0', preset: 'K10' },
              ],
            },
            {
              id: 'r09-0007',
              number: '0007',
              comment: 'Green Run Stack Beacon (Y4)',
              chain: [
                { id: 'n09-y0-g', kind: 'instruction', opcode: 'LD', address: 'Y0' },
                { id: 'n09-y4', kind: 'instruction', opcode: 'OUT', address: 'Y4' },
              ],
            },
            {
              id: 'r09-0008',
              number: '0008',
              comment: 'Thermal Overload Fault Alarm Beacon (Y3)',
              chain: [
                { id: 'n09-x5-flt', kind: 'instruction', opcode: 'LD', address: 'X5' },
                { id: 'n09-y3', kind: 'instruction', opcode: 'OUT', address: 'Y3' },
              ],
            },
          ],
        },
      ],
    }),
  },

  // 10. Intermediate: High-Speed Bottling & Cap Inspection
  {
    id: 'preset-10-bottling-cap-inspect',
    code: '10',
    title: 'High-Speed Bottling & Cap Defect Line',
    difficulty: 'Intermediate',
    category: 'Bottling & Packaging',
    factoryExtensionId: 'bottling-fill-line',
    factoryName: 'Bottling & Cap Inspection Line 3D',
    plcModelId: 'fx5u-32mr-es',
    summary: 'High-speed bottle filling with fixed TP nozzle pulse, TOF extended diverter stroke for uncapped bottles, and SPD exit throughput telemetry.',
    featuredOpcodes: ['TP', 'TOF', 'SPD', 'CTU'],
    buildProject: () => ({
      name: '10_HighSpeed_Bottling_CapInspect.plcproj',
      plcModelId: 'fx5u-32mr-es',
      factoryExtensionId: 'bottling-fill-line',
      labels: [
        { address: 'X0', tagName: 'Start_PB', description: 'Bottling Start PB (NO)', pinBinding: 'Plant_Start_PB', dataType: 'BIT' },
        { address: 'X1', tagName: 'Stop_PB', description: 'Bottling Stop PB (NC)', pinBinding: 'Plant_Stop_PB', dataType: 'BIT' },
        { address: 'X2', tagName: 'Fill_Sensor', description: 'Fill Nozzle Bottle Sensor', pinBinding: 'Bottle_Fill_Sensor', dataType: 'BIT' },
        { address: 'X3', tagName: 'Cap_Defect', description: 'Missing Cap Vision Detector', pinBinding: 'Cap_Defect_Sensor', dataType: 'BIT' },
        { address: 'X4', tagName: 'E_Stop_OK', description: 'Safety Relay Loop Healthy', pinBinding: 'Safety_EStop_Loop', dataType: 'BIT' },
        { address: 'X5', tagName: 'Drive_OL', description: 'Conveyor Drive Thermal Fault', pinBinding: 'Motor_M1_OL_Fault', dataType: 'BIT' },
        { address: 'X6', tagName: 'Bottle_Exit', description: 'Exit Conveyor Counter Sensor', pinBinding: 'Bottle_Exit_Count', dataType: 'BIT' },
        { address: 'Y0', tagName: 'Bottle_Belt', description: 'Bottling Conveyor Drive', pinBinding: 'Conveyor_Drive_M1', dataType: 'BIT' },
        { address: 'Y1', tagName: 'Fill_Valve', description: 'Bottle Fill Head Solenoid', pinBinding: 'Fill_Head_Valve_Y1', dataType: 'BIT' },
        { address: 'Y2', tagName: 'Reject_Arm', description: 'Defective Bottle Diverter Arm', pinBinding: 'Reject_Arm_Y2', dataType: 'BIT' },
        { address: 'Y3', tagName: 'Fault_Beacon', description: 'Bottling Line Alarm Beacon', pinBinding: 'Alarm_Stack_Red', dataType: 'BIT' },
        { address: 'Y4', tagName: 'Run_Green', description: 'Line Running Green Light', pinBinding: 'Run_Stack_Green', dataType: 'BIT' },
        { address: 'D10', tagName: 'VFD_Speed_Hz', description: 'Bottling Speed Reference', pinBinding: 'VFD_Speed_Reference', dataType: 'WORD' },
        { address: 'D30', tagName: 'Line_BPM', description: 'High-Speed Pulse Density Rate', dataType: 'WORD' },
        { address: 'T0', tagName: 'Fill_Pulse', description: '0.6s Fixed Fill Nozzle Timer', dataType: 'TIMER' },
        { address: 'T1', tagName: 'Reject_Hold', description: '0.4s Diverter Off-Delay Timer', dataType: 'TIMER' },
        { address: 'C0', tagName: 'Case_Count', description: '24-Bottle Case Counter', dataType: 'COUNTER' },
      ],
      customInstructions: [],
      programBlocks: [
        {
          id: 'blk-10b-main',
          name: 'MAIN_OB1',
          language: 'LD',
          rungs: [
            {
              id: 'r10b-0000',
              number: '0000',
              comment: 'Bottling Conveyor Drive Latch & Safety Loop',
              chain: [
                {
                  id: 'par-10b-m1',
                  kind: 'parallel',
                  branches: [
                    [{ id: 'n10b-x0', kind: 'instruction', opcode: 'LD', address: 'X0' }],
                    [{ id: 'n10b-y0-l', kind: 'instruction', opcode: 'LD', address: 'Y0' }],
                  ],
                },
                { id: 'n10b-x1', kind: 'instruction', opcode: 'LD', address: 'X1' },
                { id: 'n10b-x4', kind: 'instruction', opcode: 'LD', address: 'X4' },
                { id: 'n10b-x5', kind: 'instruction', opcode: 'LDI', address: 'X5' },
                { id: 'n10b-y0', kind: 'instruction', opcode: 'OUT', address: 'Y0' },
              ],
            },
            {
              id: 'r10b-0001',
              number: '0001',
              comment: 'Fixed-Time Liquid Fill Pulse (TP T0 K6) -> Fill Head Solenoid Y1',
              chain: [
                { id: 'n10b-y0-f', kind: 'instruction', opcode: 'LD', address: 'Y0' },
                { id: 'n10b-x2', kind: 'instruction', opcode: 'LD', address: 'X2' },
                { id: 'n10b-t0', kind: 'instruction', opcode: 'TP', address: 'T0', preset: 'K6' },
                { id: 'n10b-y1', kind: 'instruction', opcode: 'OUT', address: 'Y1' },
              ],
            },
            {
              id: 'r10b-0002',
              number: '0002',
              comment: 'Extended Pneumatic Reject Arm Hold (TOF T1 K4) on Missing Cap',
              chain: [
                { id: 'n10b-y0-r', kind: 'instruction', opcode: 'LD', address: 'Y0' },
                { id: 'n10b-x3', kind: 'instruction', opcode: 'LD', address: 'X3' },
                { id: 'n10b-t1', kind: 'instruction', opcode: 'TOF', address: 'T1', preset: 'K4' },
                { id: 'n10b-y2', kind: 'instruction', opcode: 'OUT', address: 'Y2' },
              ],
            },
            {
              id: 'r10b-0003',
              number: '0003',
              comment: 'High-Speed Bottle Throughput (SPD X6 -> D30)',
              chain: [
                { id: 'n10b-y0-s', kind: 'instruction', opcode: 'LD', address: 'Y0' },
                { id: 'n10b-spd', kind: 'instruction', opcode: 'SPD', address: 'X6', preset: 'K1000', operand2: 'D30' },
              ],
            },
            {
              id: 'r10b-0004',
              number: '0004',
              comment: '24-Bottle Case Production Counter (CTU C0 K24)',
              chain: [
                { id: 'n10b-x6-c', kind: 'instruction', opcode: 'LDP', address: 'X6' },
                { id: 'n10b-c0', kind: 'instruction', opcode: 'CTU', address: 'C0', preset: 'K24' },
              ],
            },
            {
              id: 'r10b-0005',
              number: '0005',
              comment: 'Command Bottling VFD Speed (MOV K3200 -> D10) & Line Running Beacon (Y4)',
              chain: [
                { id: 'n10b-y0-g', kind: 'instruction', opcode: 'LD', address: 'Y0' },
                { id: 'n10b-mov-v', kind: 'instruction', opcode: 'MOV', address: 'K3200', operand2: 'D10' },
                { id: 'n10b-y4', kind: 'instruction', opcode: 'OUT', address: 'Y4' },
              ],
            },
            {
              id: 'r10b-0006',
              number: '0006',
              comment: 'Bottling Drive Thermal Overload Alarm (Y3)',
              chain: [
                { id: 'n10b-x5-flt', kind: 'instruction', opcode: 'LD', address: 'X5' },
                { id: 'n10b-y3', kind: 'instruction', opcode: 'OUT', address: 'Y3' },
              ],
            },
          ],
        },
      ],
    }),
  },

  // 11. Intermediate: 3-Axis Gantry Pick & Place Palletizer
  {
    id: 'preset-11-gantry-pick-place',
    code: '11',
    title: '3-Axis Gantry Pick & Place Palletizer',
    difficulty: 'Intermediate',
    category: 'Robotics & Palletizing',
    factoryExtensionId: 'pick-place-palletizer',
    factoryName: 'Gantry Pick & Place Palletizer 3D',
    plcModelId: 'fx5u-32mr-es',
    summary: 'Sequential SFC-style Ladder step state machine (M0–M2) orchestrating infeed belt, Z-axis vacuum gripper, X-bridge shuttle, and 2-tier pallet counter.',
    featuredOpcodes: ['SET', 'ZRST', 'TON', 'CTU'],
    buildProject: () => ({
      name: '11_Gantry_PickPlace_Palletizer.plcproj',
      plcModelId: 'fx5u-32mr-es',
      factoryExtensionId: 'pick-place-palletizer',
      labels: [
        { address: 'X0', tagName: 'Start_PB', description: 'Palletizer Start PB (NO)', pinBinding: 'Plant_Start_PB', dataType: 'BIT' },
        { address: 'X1', tagName: 'Stop_PB', description: 'Palletizer Stop PB (NC)', pinBinding: 'Plant_Stop_PB', dataType: 'BIT' },
        { address: 'X2', tagName: 'Part_Ready', description: 'Infeed Optical Part Ready', pinBinding: 'Part_At_PickZone', dataType: 'BIT' },
        { address: 'X3', tagName: 'Over_Pallet', description: 'Gantry Over Pallet Sensor', pinBinding: 'Gantry_At_Pallet', dataType: 'BIT' },
        { address: 'X4', tagName: 'E_Stop_OK', description: 'Safety Light Curtain Healthy', pinBinding: 'Safety_EStop_Loop', dataType: 'BIT' },
        { address: 'X5', tagName: 'Servo_OL', description: 'Gantry Overload Trip', pinBinding: 'Motor_M1_OL_Fault', dataType: 'BIT' },
        { address: 'X6', tagName: 'Placed_Pulse', description: 'Pallet Drop Completion Sensor', pinBinding: 'Pallet_Placed_Count', dataType: 'BIT' },
        { address: 'Y0', tagName: 'Infeed_Belt', description: 'Infeed Conveyor Drive', pinBinding: 'Infeed_Belt_M1', dataType: 'BIT' },
        { address: 'Y1', tagName: 'Z_Vacuum', description: 'Z-Axis Down & Vacuum Suction', pinBinding: 'Gantry_Z_Vacuum_Y1', dataType: 'BIT' },
        { address: 'Y2', tagName: 'X_Shuttle', description: 'X-Axis Shuttle to Pallet', pinBinding: 'Gantry_X_Shuttle_Y2', dataType: 'BIT' },
        { address: 'Y3', tagName: 'Fault_Beacon', description: 'Cell Red Alarm Beacon', pinBinding: 'Alarm_Stack_Red', dataType: 'BIT' },
        { address: 'Y4', tagName: 'Run_Green', description: 'Cell Green Running Beacon', pinBinding: 'Run_Stack_Green', dataType: 'BIT' },
        { address: 'M0', tagName: 'Auto_Run', description: 'Cell Automatic Cycle Active', dataType: 'BIT' },
        { address: 'M1', tagName: 'Step_Grip', description: 'Step 1: Z-Grip Part at Infeed', dataType: 'BIT' },
        { address: 'M2', tagName: 'Step_Carry', description: 'Step 2: X-Traverse to Pallet', dataType: 'BIT' },
        { address: 'D10', tagName: 'Belt_Hz', description: 'Infeed Belt VFD Frequency', pinBinding: 'VFD_Speed_Reference', dataType: 'WORD' },
        { address: 'T0', tagName: 'Vac_Dwell', description: '0.6s Vacuum Seal Settling Timer', dataType: 'TIMER' },
        { address: 'T1', tagName: 'Drop_Dwell', description: '0.6s Pallet Drop Settling Timer', dataType: 'TIMER' },
        { address: 'C0', tagName: 'Pallet_Cnt', description: 'Crates Placed onto Pallet', dataType: 'COUNTER' },
      ],
      customInstructions: [],
      programBlocks: [
        {
          id: 'blk-11-main',
          name: 'MAIN_OB1',
          language: 'LD',
          rungs: [
            {
              id: 'r11-0000',
              number: '0000',
              comment: 'Cell Automatic Cycle Seal-In (M0) with Safety Light Curtain',
              chain: [
                {
                  id: 'par-11-auto',
                  kind: 'parallel',
                  branches: [
                    [{ id: 'n11-x0', kind: 'instruction', opcode: 'LD', address: 'X0' }],
                    [{ id: 'n11-m0-l', kind: 'instruction', opcode: 'LD', address: 'M0' }],
                  ],
                },
                { id: 'n11-x1', kind: 'instruction', opcode: 'LD', address: 'X1' },
                { id: 'n11-x4', kind: 'instruction', opcode: 'LD', address: 'X4' },
                { id: 'n11-x5', kind: 'instruction', opcode: 'LDI', address: 'X5' },
                { id: 'n11-m0', kind: 'instruction', opcode: 'OUT', address: 'M0' },
              ],
            },
            {
              id: 'r11-000a',
              number: '0001',
              comment: 'Reset Gantry Sequence Steps (ZRST M1..M2) When Cycle Stopped or Interlock Trips',
              chain: [
                { id: 'n11-m0-off', kind: 'instruction', opcode: 'LDI', address: 'M0' },
                { id: 'n11-zrst-off', kind: 'instruction', opcode: 'ZRST', address: 'M1', operand2: 'M2' },
              ],
            },
            {
              id: 'r11-0001',
              number: '0001',
              comment: 'Run Infeed Belt (Y0) & Set Belt VFD Reference (D10=K3200) While Not Carrying',
              chain: [
                { id: 'n11-m0-b', kind: 'instruction', opcode: 'LD', address: 'M0' },
                { id: 'n11-m2-ni', kind: 'instruction', opcode: 'LDI', address: 'M2' },
                { id: 'n11-mov-v', kind: 'instruction', opcode: 'MOV', address: 'K3200', operand2: 'D10' },
                { id: 'n11-y0', kind: 'instruction', opcode: 'OUT', address: 'Y0' },
              ],
            },
            {
              id: 'r11-0002',
              number: '0002',
              comment: 'Step 1: Latch Z-Grip (M1) When Part Arrives & Bridge Is Home',
              chain: [
                { id: 'n11-m0-s1', kind: 'instruction', opcode: 'LD', address: 'M0' },
                { id: 'n11-x2-s1', kind: 'instruction', opcode: 'LD', address: 'X2' },
                { id: 'n11-x3-home', kind: 'instruction', opcode: 'LDI', address: 'X3' },
                { id: 'n11-m1-set', kind: 'instruction', opcode: 'SET', address: 'M1' },
              ],
            },
            {
              id: 'r11-0003',
              number: '0003',
              comment: 'Wait 0.8s for Bridge Return & Vacuum Seal (TON T0 K8) -> Advance to X-Traverse Step (M2)',
              chain: [
                { id: 'n11-m1-t0', kind: 'instruction', opcode: 'LD', address: 'M1' },
                { id: 'n11-t0', kind: 'instruction', opcode: 'TON', address: 'T0', preset: 'K8' },
                { id: 'n11-m2-set', kind: 'instruction', opcode: 'SET', address: 'M2' },
              ],
            },
            {
              id: 'r11-0004',
              number: '0004',
              comment: 'Hold Vacuum Gripper (Y1) Throughout Grip & Traverse Steps (M1 OR M2)',
              chain: [
                {
                  id: 'par-11-vac',
                  kind: 'parallel',
                  branches: [
                    [{ id: 'n11-m1-v', kind: 'instruction', opcode: 'LD', address: 'M1' }],
                    [{ id: 'n11-m2-v', kind: 'instruction', opcode: 'LD', address: 'M2' }],
                  ],
                },
                { id: 'n11-m0-v', kind: 'instruction', opcode: 'LD', address: 'M0' },
                { id: 'n11-y1', kind: 'instruction', opcode: 'OUT', address: 'Y1' },
              ],
            },
            {
              id: 'r11-0005',
              number: '0005',
              comment: 'Drive Gantry X-Shuttle (Y2) Over to Output Pallet During Step M2',
              chain: [
                { id: 'n11-m0-x', kind: 'instruction', opcode: 'LD', address: 'M0' },
                { id: 'n11-m2-x', kind: 'instruction', opcode: 'LD', address: 'M2' },
                { id: 'n11-y2', kind: 'instruction', opcode: 'OUT', address: 'Y2' },
              ],
            },
            {
              id: 'r11-0006',
              number: '0006',
              comment: 'Over Pallet Settled (T1 K6) -> Release Vacuum & Zone Reset Cycle Bits',
              chain: [
                { id: 'n11-m2-d', kind: 'instruction', opcode: 'LD', address: 'M2' },
                { id: 'n11-x3-d', kind: 'instruction', opcode: 'LD', address: 'X3' },
                { id: 'n11-t1', kind: 'instruction', opcode: 'TON', address: 'T1', preset: 'K6' },
                { id: 'n11-zrst', kind: 'instruction', opcode: 'ZRST', address: 'M1', operand2: 'M2' },
              ],
            },
            {
              id: 'r11-0007',
              number: '0007',
              comment: 'Count Completed Pallet Drops (CTU C0 K8)',
              chain: [
                { id: 'n11-x6-p', kind: 'instruction', opcode: 'LDP', address: 'X6' },
                { id: 'n11-c0-p', kind: 'instruction', opcode: 'CTU', address: 'C0', preset: 'K8' },
              ],
            },
            {
              id: 'r11-0008',
              number: '0008',
              comment: 'Cell Green Running Beacon (Y4)',
              chain: [
                { id: 'n11-m0-g', kind: 'instruction', opcode: 'LD', address: 'M0' },
                { id: 'n11-y4', kind: 'instruction', opcode: 'OUT', address: 'Y4' },
              ],
            },
            {
              id: 'r11-0009',
              number: '0009',
              comment: 'Servo Overload Fault Red Beacon (Y3)',
              chain: [
                { id: 'n11-x5-flt', kind: 'instruction', opcode: 'LD', address: 'X5' },
                { id: 'n11-y3', kind: 'instruction', opcode: 'OUT', address: 'Y3' },
              ],
            },
          ],
        },
      ],
    }),
  },

  // 12. Intermediate: Rotary Indexing & Stamping Press Cell
  {
    id: 'preset-12-rotary-press-cell',
    code: '12',
    title: 'Rotary Indexing & Stamping Press Sequence',
    difficulty: 'Intermediate',
    category: 'Assembly & Forming',
    factoryExtensionId: 'rotary-press-cell',
    factoryName: 'Rotary Indexing & Stamping Press 3D',
    plcModelId: 'fx5u-32mr-es',
    summary: 'Coordinates a 6-station rotary indexer (Y0) with stationary dwell at Press (X2), pneumatic stamping ram (Y1) via TP/TON, automatic eject cylinder (Y2), and exit counter C0.',
    featuredOpcodes: ['TP', 'LDP', 'LDF', 'CTU'],
    buildProject: () => ({
      name: '12_Rotary_Index_Stamping_Press.plcproj',
      plcModelId: 'fx5u-32mr-es',
      factoryExtensionId: 'rotary-press-cell',
      labels: rotaryLabels([
        { address: 'M0', tagName: 'Cell_Auto', description: 'Rotary Cell Automatic Run Latch', dataType: 'BIT' },
        { address: 'M10', tagName: 'Station_Done', description: 'Current Nest Stamped — Index Next Pocket', dataType: 'BIT' },
        { address: 'T0', tagName: 'Press_Dwell', description: 'Stamping Hold Timer (0.6s)', dataType: 'TIMER' },
        { address: 'T1', tagName: 'Eject_Pulse', description: 'Eject Cylinder Pulse (0.6s)', dataType: 'TIMER' },
        { address: 'C0', tagName: 'Stamped_Qty', description: 'Finished Stamped Parts', dataType: 'COUNTER' },
      ]).filter((l) => l.address !== 'D34'),
      customInstructions: [],
      programBlocks: [
        {
          id: 'blk-12-main',
          name: 'MAIN_OB1',
          language: 'LD',
          rungs: [
            {
              id: 'r12-0000',
              number: '0000',
              comment: 'Cell Automatic Run Latch (M0) with NC Stop, Safety Light Curtain & Overload',
              chain: [
                {
                  id: 'par-12-m0',
                  kind: 'parallel',
                  branches: [
                    [{ id: 'n12-x0', kind: 'instruction', opcode: 'LD', address: 'X0' }],
                    [{ id: 'n12-m0-l', kind: 'instruction', opcode: 'LD', address: 'M0' }],
                  ],
                },
                { id: 'n12-x1', kind: 'instruction', opcode: 'LD', address: 'X1' },
                { id: 'n12-x4', kind: 'instruction', opcode: 'LD', address: 'X4' },
                { id: 'n12-x5', kind: 'instruction', opcode: 'LDI', address: 'X5' },
                { id: 'n12-m0', kind: 'instruction', opcode: 'OUT', address: 'M0' },
              ],
            },
            {
              id: 'r12-0001',
              number: '0001',
              comment: 'Index Rotary Table (Y0) Between Stations; Dwell Stationary When Part at Press (!X2 OR M10)',
              chain: [
                {
                  id: 'par-12-idx',
                  kind: 'parallel',
                  branches: [
                    [{ id: 'n12-x2-ni', kind: 'instruction', opcode: 'LDI', address: 'X2' }],
                    [{ id: 'n12-m10-ok', kind: 'instruction', opcode: 'LD', address: 'M10' }],
                  ],
                },
                { id: 'n12-m0-y0', kind: 'instruction', opcode: 'LD', address: 'M0' },
                { id: 'n12-y0', kind: 'instruction', opcode: 'OUT', address: 'Y0' },
              ],
            },
            {
              id: 'r12-0002',
              number: '0002',
              comment: 'Fire Pneumatic Press Ram (Y1) During Dwell at Press Station (X2 & !M10 -> TP T0 K6)',
              chain: [
                { id: 'n12-m0-p', kind: 'instruction', opcode: 'LD', address: 'M0' },
                { id: 'n12-x2', kind: 'instruction', opcode: 'LD', address: 'X2' },
                { id: 'n12-m10-ni', kind: 'instruction', opcode: 'LDI', address: 'M10' },
                { id: 'n12-t0', kind: 'instruction', opcode: 'TP', address: 'T0', preset: 'K6' },
                { id: 'n12-y1', kind: 'instruction', opcode: 'OUT', address: 'Y1' },
              ],
            },
            {
              id: 'r12-0003',
              number: '0003',
              comment: 'Pulse Finished-Part Eject Cylinder (Y2) on Press Down Confirmation (X3 -> TP T1 K6)',
              chain: [
                { id: 'n12-m0-e', kind: 'instruction', opcode: 'LD', address: 'M0' },
                { id: 'n12-x3', kind: 'instruction', opcode: 'LD', address: 'X3' },
                { id: 'n12-t1', kind: 'instruction', opcode: 'TP', address: 'T1', preset: 'K6' },
                { id: 'n12-y2', kind: 'instruction', opcode: 'OUT', address: 'Y2' },
              ],
            },
            {
              id: 'r12-0004',
              number: '0004',
              comment: 'Mark Station Complete (SET M10) When Press Pulse T0 Finishes (LDF T0) While At Press',
              chain: [
                { id: 'n12-m0-d', kind: 'instruction', opcode: 'LD', address: 'M0' },
                { id: 'n12-x2-d', kind: 'instruction', opcode: 'LD', address: 'X2' },
                { id: 'n12-t0-f', kind: 'instruction', opcode: 'LDF', address: 'T0' },
                { id: 'n12-m10-set', kind: 'instruction', opcode: 'SET', address: 'M10' },
              ],
            },
            {
              id: 'r12-0005',
              number: '0005',
              comment: 'Clear Station_Done (RST M10) Once Part Clears Press Sensor (LDF X2) or Auto Stops',
              chain: [
                {
                  id: 'par-12-rst10',
                  kind: 'parallel',
                  branches: [
                    [{ id: 'n12-x2-f', kind: 'instruction', opcode: 'LDF', address: 'X2' }],
                    [{ id: 'n12-m0-off', kind: 'instruction', opcode: 'LDI', address: 'M0' }],
                  ],
                },
                { id: 'n12-m10-rst', kind: 'instruction', opcode: 'RST', address: 'M10' },
              ],
            },
            {
              id: 'r12-0006',
              number: '0006',
              comment: 'Count Finished Stamped Parts at Exit Chute (LDP X6 -> CTU C0 K20)',
              chain: [
                { id: 'n12-x6', kind: 'instruction', opcode: 'LDP', address: 'X6' },
                { id: 'n12-c0', kind: 'instruction', opcode: 'CTU', address: 'C0', preset: 'K20' },
              ],
            },
            {
              id: 'r12-0007',
              number: '0007',
              comment: 'Reset Batch Counter C0 on Fresh Start Edge (LDP X0)',
              chain: [
                { id: 'n12-x0-rst', kind: 'instruction', opcode: 'LDP', address: 'X0' },
                { id: 'n12-c0-rst', kind: 'instruction', opcode: 'RST', address: 'C0' },
              ],
            },
            {
              id: 'r12-0008',
              number: '0008',
              comment: 'Command Rotary Index Velocity (MOV K3000 -> D10) & Green Beacon (Y4)',
              chain: [
                { id: 'n12-m0-g', kind: 'instruction', opcode: 'LD', address: 'M0' },
                { id: 'n12-mov-v', kind: 'instruction', opcode: 'MOV', address: 'K3000', operand2: 'D10' },
                { id: 'n12-y4', kind: 'instruction', opcode: 'OUT', address: 'Y4' },
              ],
            },
            {
              id: 'r12-0009',
              number: '0009',
              comment: 'Overload Red Fault Beacon (Y3)',
              chain: [
                { id: 'n12-x5-f', kind: 'instruction', opcode: 'LD', address: 'X5' },
                { id: 'n12-y3', kind: 'instruction', opcode: 'OUT', address: 'Y3' },
              ],
            },
          ],
        },
      ],
    }),
  },

  // 13. Intermediate: Bit-Shift Conveyor Tracking (SFTL) & Bit Flags (BSET/BRST)
  {
    id: 'preset-13-sftl-conveyor-tracking',
    code: '13',
    title: 'Bit-Shift Tote Tracking (SFTL) & Flags',
    difficulty: 'Intermediate',
    category: 'Shift Register Tracking',
    factoryExtensionId: 'sorting-dosing-plant',
    factoryName: 'Sorting & Dosing Plant 3D',
    plcModelId: 'fx5u-32mr-es',
    summary: 'Latches Station A tote arrivals into SFTL bit-shift register (M10–M13) clocked by 1Hz belt pulses, packs live zone & conveyor flags into word D20 via BSET/BRST, and gates sorter output using LD_BIT.',
    featuredOpcodes: ['SFTL', 'BSET', 'BRST', 'LD_BIT'],
    buildProject: () => ({
      name: '13_BitShift_SFTL_Tracking.plcproj',
      plcModelId: 'fx5u-32mr-es',
      factoryExtensionId: 'sorting-dosing-plant',
      labels: sortingDosingLabels([
        { address: 'M9', tagName: 'ZoneA_Latch', description: 'Station A Arrival Captured for Next Shift Clock', dataType: 'BIT' },
        { address: 'M10', tagName: 'Shift_Bit0', description: 'Conveyor Zone 0 Bit (Station A)', dataType: 'BIT' },
        { address: 'M11', tagName: 'Shift_Bit1', description: 'Conveyor Zone 1 Bit (Mid-Belt)', dataType: 'BIT' },
        { address: 'M12', tagName: 'Shift_Bit2', description: 'Conveyor Zone 2 Bit (Approach Station B)', dataType: 'BIT' },
        { address: 'M13', tagName: 'Shift_Bit3', description: 'Conveyor Zone 3 Bit (Exit Zone)', dataType: 'BIT' },
        { address: 'D20', tagName: 'Zone_Flags', description: 'Bit-Packed Zone Status Word (BSET/BRST)', dataType: 'WORD' },
        { address: 'C0', tagName: 'Sorted_Count', description: 'Total Tracked Exit Totes', dataType: 'COUNTER' },
      ]),
      customInstructions: [],
      programBlocks: [
        {
          id: 'blk-13-main',
          name: 'MAIN_OB1',
          language: 'LD',
          rungs: [
            {
              id: 'r13-0000',
              number: '0000',
              comment: 'Conveyor Motor Run Latch & Safety Interlock',
              chain: [
                {
                  id: 'par-13-m1',
                  kind: 'parallel',
                  branches: [
                    [{ id: 'n13-x0', kind: 'instruction', opcode: 'LD', address: 'X0' }],
                    [{ id: 'n13-y0-l', kind: 'instruction', opcode: 'LD', address: 'Y0' }],
                  ],
                },
                { id: 'n13-x1', kind: 'instruction', opcode: 'LD', address: 'X1' },
                { id: 'n13-x4', kind: 'instruction', opcode: 'LD', address: 'X4' },
                { id: 'n13-x5', kind: 'instruction', opcode: 'LDI', address: 'X5' },
                { id: 'n13-y0', kind: 'instruction', opcode: 'OUT', address: 'Y0' },
              ],
            },
            {
              id: 'r13-0001',
              number: '0001',
              comment: 'Capture Station A Tote Arrival (LDP X2 -> SET M9) for Deterministic Belt Shift',
              chain: [
                { id: 'n13-y0-c', kind: 'instruction', opcode: 'LD', address: 'Y0' },
                { id: 'n13-x2-p', kind: 'instruction', opcode: 'LDP', address: 'X2' },
                { id: 'n13-m9-set', kind: 'instruction', opcode: 'SET', address: 'M9' },
              ],
            },
            {
              id: 'r13-0002',
              number: '0002',
              comment: 'Shift Zone Register (SFTL M9 -> M10..M13) on 1Hz Conveyor Clock (SM_CLK)',
              chain: [
                { id: 'n13-y0-s', kind: 'instruction', opcode: 'LD', address: 'Y0' },
                { id: 'n13-clk-s', kind: 'instruction', opcode: 'SM_CLK', address: 'SM412' },
                { id: 'n13-sftl', kind: 'instruction', opcode: 'SFTL', address: 'M9', preset: 'K4', operand2: 'M10' },
              ],
            },
            {
              id: 'r13-0003',
              number: '0003',
              comment: 'Clear Arrival Capture Bit M9 After 1Hz Shift Pulse (RST M9)',
              chain: [
                { id: 'n13-y0-r9', kind: 'instruction', opcode: 'LD', address: 'Y0' },
                { id: 'n13-clk-r9', kind: 'instruction', opcode: 'SM_CLK', address: 'SM412' },
                { id: 'n13-m9-rst', kind: 'instruction', opcode: 'RST', address: 'M9' },
              ],
            },
            {
              id: 'r13-0004',
              number: '0004',
              comment: 'Pack Conveyor Active Flag Into D20.0 (BSET D20 K0) & Clear on Stop (BRST)',
              chain: [
                { id: 'n13-y0-b', kind: 'instruction', opcode: 'LD', address: 'Y0' },
                { id: 'n13-bset', kind: 'instruction', opcode: 'BSET', address: 'D20', preset: 'K0' },
              ],
            },
            {
              id: 'r13-0005',
              number: '0005',
              comment: 'Reset Bit 0 of Status Word D20 When Conveyor Stopped (BRST D20 K0)',
              chain: [
                { id: 'n13-y0-nb', kind: 'instruction', opcode: 'LDI', address: 'Y0' },
                { id: 'n13-brst', kind: 'instruction', opcode: 'BRST', address: 'D20', preset: 'K0' },
              ],
            },
            {
              id: 'r13-0006',
              number: '0006',
              comment: 'Mirror Shifted Zone 0 Bit M10 Into D20.1 (BSET / BRST)',
              chain: [
                { id: 'n13-m10-b', kind: 'instruction', opcode: 'LD', address: 'M10' },
                { id: 'n13-bset1', kind: 'instruction', opcode: 'BSET', address: 'D20', preset: 'K1' },
              ],
            },
            {
              id: 'r13-0007',
              number: '0007',
              comment: 'Clear Zone 0 Bit D20.1 When Zone Empty (LDI M10 -> BRST D20 K1)',
              chain: [
                { id: 'n13-m10-nb', kind: 'instruction', opcode: 'LDI', address: 'M10' },
                { id: 'n13-brst1', kind: 'instruction', opcode: 'BRST', address: 'D20', preset: 'K1' },
              ],
            },
            {
              id: 'r13-0007b',
              number: '0008',
              comment: 'Mirror Zone 1..3 Bits (M11..M13) Into Telemetry Word D20.2..D20.4 (BSET)',
              chain: [
                { id: 'n13-m11-b', kind: 'instruction', opcode: 'LD', address: 'M11' },
                { id: 'n13-bset2', kind: 'instruction', opcode: 'BSET', address: 'D20', preset: 'K2' },
              ],
            },
            {
              id: 'r13-0007c',
              number: '0009',
              comment: 'Clear Zone 1 Telemetry Bit D20.2 When Empty (LDI M11 -> BRST)',
              chain: [
                { id: 'n13-m11-nb', kind: 'instruction', opcode: 'LDI', address: 'M11' },
                { id: 'n13-brst2', kind: 'instruction', opcode: 'BRST', address: 'D20', preset: 'K2' },
              ],
            },
            {
              id: 'r13-0007d',
              number: '0010',
              comment: 'Mirror Zone 2 Bit M12 Into D20.3 (BSET)',
              chain: [
                { id: 'n13-m12-b', kind: 'instruction', opcode: 'LD', address: 'M12' },
                { id: 'n13-bset3', kind: 'instruction', opcode: 'BSET', address: 'D20', preset: 'K3' },
              ],
            },
            {
              id: 'r13-0007e',
              number: '0011',
              comment: 'Clear Zone 2 Telemetry Bit D20.3 (LDI M12 -> BRST)',
              chain: [
                { id: 'n13-m12-nb', kind: 'instruction', opcode: 'LDI', address: 'M12' },
                { id: 'n13-brst3', kind: 'instruction', opcode: 'BRST', address: 'D20', preset: 'K3' },
              ],
            },
            {
              id: 'r13-0007f',
              number: '0012',
              comment: 'Mirror Exit Zone 3 Bit M13 Into D20.4 (BSET)',
              chain: [
                { id: 'n13-m13-b', kind: 'instruction', opcode: 'LD', address: 'M13' },
                { id: 'n13-bset4', kind: 'instruction', opcode: 'BSET', address: 'D20', preset: 'K4' },
              ],
            },
            {
              id: 'r13-0007g',
              number: '0013',
              comment: 'Clear Exit Zone 3 Telemetry Bit D20.4 (LDI M13 -> BRST)',
              chain: [
                { id: 'n13-m13-nb', kind: 'instruction', opcode: 'LDI', address: 'M13' },
                { id: 'n13-brst4', kind: 'instruction', opcode: 'BRST', address: 'D20', preset: 'K4' },
              ],
            },
            {
              id: 'r13-0008',
              number: '0008',
              comment: 'Activate Dosing Valve Y1 at Station A (X2)',
              chain: [
                { id: 'n13-y0-d', kind: 'instruction', opcode: 'LD', address: 'Y0' },
                { id: 'n13-x2-d', kind: 'instruction', opcode: 'LD', address: 'X2' },
                { id: 'n13-y1', kind: 'instruction', opcode: 'OUT', address: 'Y1' },
              ],
            },
            {
              id: 'r13-0009',
              number: '0009',
              comment: 'Drive Pneumatic Reject Sorter (Y2) Gated by Packed Running Flag D20.0 & Vision X3',
              chain: [
                { id: 'n13-d20-bit0', kind: 'instruction', opcode: 'LD_BIT', address: 'D20', preset: 'K0' },
                { id: 'n13-x3-r', kind: 'instruction', opcode: 'LD', address: 'X3' },
                { id: 'n13-y2', kind: 'instruction', opcode: 'OUT', address: 'Y2' },
              ],
            },
            {
              id: 'r13-0010',
              number: '0010',
              comment: 'Count Tracked Totes at Exit Photoeye (LDP X6 -> CTU C0 K12)',
              chain: [
                { id: 'n13-x6', kind: 'instruction', opcode: 'LDP', address: 'X6' },
                { id: 'n13-c0', kind: 'instruction', opcode: 'CTU', address: 'C0', preset: 'K12' },
              ],
            },
            {
              id: 'r13-0011',
              number: '0011',
              comment: 'Set Tracking Conveyor VFD Speed (MOV K3000 -> D10) & Green Beacon (Y4)',
              chain: [
                { id: 'n13-y0-g', kind: 'instruction', opcode: 'LD', address: 'Y0' },
                { id: 'n13-mov-v', kind: 'instruction', opcode: 'MOV', address: 'K3000', operand2: 'D10' },
                { id: 'n13-y4', kind: 'instruction', opcode: 'OUT', address: 'Y4' },
              ],
            },
            {
              id: 'r13-0012',
              number: '0012',
              comment: 'Thermal Overload Fault Alarm Beacon (Y3)',
              chain: [
                { id: 'n13-x5-flt', kind: 'instruction', opcode: 'LD', address: 'X5' },
                { id: 'n13-y3', kind: 'instruction', opcode: 'OUT', address: 'Y3' },
              ],
            },
          ],
        },
      ],
    }),
  },

  // 14. Intermediate: 10ms High-Speed Packaging (TONH) & Up/Down Net Counter (CTUD)
  {
    id: 'preset-14-highspeed-tonh-ctud',
    code: '14',
    title: '10ms Precision Filling & Net Up/Down Yield',
    difficulty: 'Intermediate',
    category: 'High-Speed Packaging',
    factoryExtensionId: 'bottling-fill-line',
    factoryName: 'Bottling & Cap Inspection Line 3D',
    plcModelId: 'fx5u-32mr-es',
    summary: 'Uses 10ms high-speed timer TONH for repeatable precision fill cutoff and bidirectional CTUD counter computing net good bottles minus missing-cap rejects.',
    featuredOpcodes: ['TONH', 'CTUD', 'LD_GTE', 'OUT'],
    buildProject: () => ({
      name: '14_HighSpeed_TONH_CTUD_Yield.plcproj',
      plcModelId: 'fx5u-32mr-es',
      factoryExtensionId: 'bottling-fill-line',
      labels: [
        { address: 'X0', tagName: 'Start_PB', description: 'Line Start PB (NO)', pinBinding: 'Plant_Start_PB', dataType: 'BIT' },
        { address: 'X1', tagName: 'Stop_PB', description: 'Line Stop PB (NC)', pinBinding: 'Plant_Stop_PB', dataType: 'BIT' },
        { address: 'X2', tagName: 'Fill_Sensor', description: 'Fill Head Bottle Sensor', pinBinding: 'Bottle_Fill_Sensor', dataType: 'BIT' },
        { address: 'X3', tagName: 'Cap_Defect', description: 'Missing Cap Vision Check', pinBinding: 'Cap_Defect_Sensor', dataType: 'BIT' },
        { address: 'X4', tagName: 'E_Stop_OK', description: 'Safety Relay Loop Healthy', pinBinding: 'Safety_EStop_Loop', dataType: 'BIT' },
        { address: 'X5', tagName: 'Drive_OL', description: 'Drive Overload Contact', pinBinding: 'Motor_M1_OL_Fault', dataType: 'BIT' },
        { address: 'X6', tagName: 'Bottle_Exit', description: 'Good Bottle Exit Sensor', pinBinding: 'Bottle_Exit_Count', dataType: 'BIT' },
        { address: 'Y0', tagName: 'Bottle_Belt', description: 'Bottling Conveyor Drive', pinBinding: 'Conveyor_Drive_M1', dataType: 'BIT' },
        { address: 'Y1', tagName: 'Fill_Valve', description: '10ms Precision Fill Valve', pinBinding: 'Fill_Head_Valve_Y1', dataType: 'BIT' },
        { address: 'Y2', tagName: 'Reject_Arm', description: 'Uncapped Bottle Diverter', pinBinding: 'Reject_Arm_Y2', dataType: 'BIT' },
        { address: 'Y3', tagName: 'Fault_Beacon', description: 'Alarm Red Beacon', pinBinding: 'Alarm_Stack_Red', dataType: 'BIT' },
        { address: 'Y4', tagName: 'Run_Green', description: 'Line Running Green Light', pinBinding: 'Run_Stack_Green', dataType: 'BIT' },
        { address: 'M50', tagName: 'Batch_Goal_OK', description: 'Net Yield Goal (>=12) Flag', dataType: 'BIT' },
        { address: 'D10', tagName: 'VFD_Speed', description: 'High-Speed Bottling Frequency', pinBinding: 'VFD_Speed_Reference', dataType: 'WORD' },
        { address: 'T1', tagName: 'Reject_Hold', description: '0.4s Diverter Off-Delay Timer', dataType: 'TIMER' },
        { address: 'T2', tagName: 'Fill_10ms', description: '10ms Precision Delay Timer', dataType: 'TIMER' },
        { address: 'C2', tagName: 'Net_Yield', description: 'Up/Down Net Good Bottles', dataType: 'COUNTER' },
      ],
      customInstructions: [],
      programBlocks: [
        {
          id: 'blk-14-main',
          name: 'MAIN_OB1',
          language: 'LD',
          rungs: [
            {
              id: 'r14-0000',
              number: '0000',
              comment: 'High-Speed Conveyor Run Latch',
              chain: [
                {
                  id: 'par-14-m1',
                  kind: 'parallel',
                  branches: [
                    [{ id: 'n14-x0', kind: 'instruction', opcode: 'LD', address: 'X0' }],
                    [{ id: 'n14-y0-l', kind: 'instruction', opcode: 'LD', address: 'Y0' }],
                  ],
                },
                { id: 'n14-x1', kind: 'instruction', opcode: 'LD', address: 'X1' },
                { id: 'n14-x4', kind: 'instruction', opcode: 'LD', address: 'X4' },
                { id: 'n14-x5', kind: 'instruction', opcode: 'LDI', address: 'X5' },
                { id: 'n14-y0', kind: 'instruction', opcode: 'OUT', address: 'Y0' },
              ],
            },
            {
              id: 'r14-0001',
              number: '0001',
              comment: '10ms Precision Fill Delay (TONH T2 K15 = 150ms) -> Fill Valve Y1',
              chain: [
                { id: 'n14-y0-f', kind: 'instruction', opcode: 'LD', address: 'Y0' },
                { id: 'n14-x2', kind: 'instruction', opcode: 'LD', address: 'X2' },
                { id: 'n14-tonh', kind: 'instruction', opcode: 'TONH', address: 'T2', preset: 'K15' },
                { id: 'n14-y1', kind: 'instruction', opcode: 'OUT', address: 'Y1' },
              ],
            },
            {
              id: 'r14-0002',
              number: '0002',
              comment: 'Reject Uncapped Bottles (TOF T1 K4 -> Y2)',
              chain: [
                { id: 'n14-y0-r', kind: 'instruction', opcode: 'LD', address: 'Y0' },
                { id: 'n14-x3', kind: 'instruction', opcode: 'LD', address: 'X3' },
                { id: 'n14-tof', kind: 'instruction', opcode: 'TOF', address: 'T1', preset: 'K4' },
                { id: 'n14-y2', kind: 'instruction', opcode: 'OUT', address: 'Y2' },
              ],
            },
            {
              id: 'r14-0003',
              number: '0003',
              comment: 'Bidirectional Net Yield Counter (CU=X6, CD=X3, Target K12)',
              chain: [
                { id: 'n14-x6', kind: 'instruction', opcode: 'LDP', address: 'X6' },
                { id: 'n14-ctud', kind: 'instruction', opcode: 'CTUD', address: 'C2', preset: 'K12', operand2: 'X3' },
              ],
            },
            {
              id: 'r14-0004',
              number: '0004',
              comment: 'Net Yield Target Reached Inline Compare (C2 >= 12 -> M50)',
              chain: [
                { id: 'n14-gte', kind: 'instruction', opcode: 'LD_GTE', address: 'C2', preset: 'K12' },
                { id: 'n14-m50', kind: 'instruction', opcode: 'OUT', address: 'M50' },
              ],
            },
            {
              id: 'r14-0005',
              number: '0005',
              comment: 'High-Speed 42.0 Hz Reference (MOV K4200 -> D10) & Line Green Beacon (Y4)',
              chain: [
                { id: 'n14-y0-g', kind: 'instruction', opcode: 'LD', address: 'Y0' },
                { id: 'n14-mov-v', kind: 'instruction', opcode: 'MOV', address: 'K4200', operand2: 'D10' },
                { id: 'n14-y4', kind: 'instruction', opcode: 'OUT', address: 'Y4' },
              ],
            },
            {
              id: 'r14-0006',
              number: '0006',
              comment: 'Thermal Overload Fault Alarm Beacon (Y3)',
              chain: [
                { id: 'n14-x5-flt', kind: 'instruction', opcode: 'LD', address: 'X5' },
                { id: 'n14-y3', kind: 'instruction', opcode: 'OUT', address: 'Y3' },
              ],
            },
          ],
        },
      ],
    }),
  },

  // 15. Advanced: Closed-Loop Analog Level SCL + PID Controller
  {
    id: 'preset-15-tank-pid-analog',
    code: '15',
    title: 'Closed-Loop Tank Level Analog SCL & PID',
    difficulty: 'Advanced',
    category: 'Process & PID',
    factoryExtensionId: 'process-tank-pid',
    factoryName: 'PID Reactor & Process Tank 3D',
    plcModelId: 'fx5u-32mr-es',
    summary: 'Real closed-loop analog reactor control: scales 12-bit tank level raw counts (D0) to 0–100% via SCL, regulates intake pump flow via PID toward 65% SP, and guards high-level drain.',
    featuredOpcodes: ['SCL', 'PID', 'LD_GT', 'OUT'],
    buildProject: () => ({
      name: '15_Tank_Level_Analog_SCL_PID.plcproj',
      plcModelId: 'fx5u-32mr-es',
      factoryExtensionId: 'process-tank-pid',
      labels: [
        { address: 'X0', tagName: 'Start_PB', description: 'Process Auto Start PB (NO)', pinBinding: 'Plant_Start_PB', dataType: 'BIT' },
        { address: 'X1', tagName: 'Stop_PB', description: 'Process Stop PB (NC)', pinBinding: 'Plant_Stop_PB', dataType: 'BIT' },
        { address: 'X2', tagName: 'Low_Level', description: 'Low Tank Level Switch (<22%)', pinBinding: 'Tank_Low_Level_SW', dataType: 'BIT' },
        { address: 'X3', tagName: 'High_Level', description: 'High Tank Level Switch (>85%)', pinBinding: 'Tank_High_Level_SW', dataType: 'BIT' },
        { address: 'X4', tagName: 'E_Stop_OK', description: 'Safety Relay Interlock Healthy', pinBinding: 'Safety_EStop_Loop', dataType: 'BIT' },
        { address: 'X5', tagName: 'Pump_OL', description: 'Feed Pump Thermal Overload', pinBinding: 'Motor_M1_OL_Fault', dataType: 'BIT' },
        { address: 'Y0', tagName: 'Feed_Pump', description: 'Proportional Feed Intake Pump', pinBinding: 'Feed_Pump_M1', dataType: 'BIT' },
        { address: 'Y1', tagName: 'Agitator', description: 'Reactor Impeller Motor', pinBinding: 'Mixer_Agitator_Y1', dataType: 'BIT' },
        { address: 'Y2', tagName: 'Drain_Valve', description: 'High-Level Relief Drain Valve', pinBinding: 'Drain_Valve_Y2', dataType: 'BIT' },
        { address: 'Y3', tagName: 'Alarm_Red', description: 'Reactor High / Overload Beacon', pinBinding: 'Alarm_Stack_Red', dataType: 'BIT' },
        { address: 'Y4', tagName: 'Run_Green', description: 'Reactor PID Auto Running Light', pinBinding: 'Run_Stack_Green', dataType: 'BIT' },
        { address: 'D0', tagName: 'Lvl_Raw_AI', description: '12-bit Level Transmitter (0..4000)', pinBinding: 'Analog_Level_Raw', dataType: 'WORD' },
        { address: 'D20', tagName: 'Lvl_Pct_PV', description: 'Scaled Tank Level (0..100%)', dataType: 'WORD' },
        { address: 'D10', tagName: 'Pump_PID_CV', description: 'PID Pump Flow Command (0..4000)', pinBinding: 'VFD_Speed_Reference', dataType: 'WORD' },
      ],
      customInstructions: [],
      programBlocks: [
        {
          id: 'blk-15-main',
          name: 'MAIN_OB1',
          language: 'LD',
          rungs: [
            {
              id: 'r15-0000',
              number: '0000',
              comment: 'Process Auto Mode Seal-In (Y0 Intake Pump Enable + E-Stop Check)',
              chain: [
                {
                  id: 'par-15-m1',
                  kind: 'parallel',
                  branches: [
                    [{ id: 'n15-x0', kind: 'instruction', opcode: 'LD', address: 'X0' }],
                    [{ id: 'n15-y0-l', kind: 'instruction', opcode: 'LD', address: 'Y0' }],
                  ],
                },
                { id: 'n15-x1', kind: 'instruction', opcode: 'LD', address: 'X1' },
                { id: 'n15-x4', kind: 'instruction', opcode: 'LD', address: 'X4' },
                { id: 'n15-x5', kind: 'instruction', opcode: 'LDI', address: 'X5' },
                { id: 'n15-y0', kind: 'instruction', opcode: 'OUT', address: 'Y0' },
              ],
            },
            {
              id: 'r15-0001',
              number: '0001',
              comment: 'Continuously Scale FX5U Built-in Analog Ch1 (D0 0..4000 -> D20 0..100%)',
              chain: [
                { id: 'n15-sm-s', kind: 'instruction', opcode: 'SM_ON', address: 'SM400' },
                { id: 'n15-scl', kind: 'instruction', opcode: 'SCL', address: 'D0', preset: 'K100', operand2: 'K4000', operand3: 'D20' },
              ],
            },
            {
              id: 'r15-0002',
              number: '0002',
              comment: 'Closed-Loop PID Controller Holding 65% Level Setpoint -> CV D10',
              chain: [
                { id: 'n15-y0-p', kind: 'instruction', opcode: 'LD', address: 'Y0' },
                { id: 'n15-pid', kind: 'instruction', opcode: 'PID', address: 'D20', preset: 'K65', operand2: 'K240', operand3: 'D10' },
              ],
            },
            {
              id: 'r15-0002b',
              number: '0003',
              comment: 'Zero Pump Speed Reference (D10=0) When Feed Pump Stopped',
              chain: [
                { id: 'n15-y0-off', kind: 'instruction', opcode: 'LDI', address: 'Y0' },
                { id: 'n15-mov-0', kind: 'instruction', opcode: 'MOV', address: 'K0', operand2: 'D10' },
              ],
            },
            {
              id: 'r15-0003',
              number: '0003',
              comment: 'Run Overhead Impeller Agitator (Y1) When Not Low-Level (LDI X2) & Depth > 20%',
              chain: [
                { id: 'n15-y0-a', kind: 'instruction', opcode: 'LD', address: 'Y0' },
                { id: 'n15-x2-ni', kind: 'instruction', opcode: 'LDI', address: 'X2' },
                { id: 'n15-gt-20', kind: 'instruction', opcode: 'LD_GT', address: 'D20', preset: 'K20' },
                { id: 'n15-y1', kind: 'instruction', opcode: 'OUT', address: 'Y1' },
              ],
            },
            {
              id: 'r15-0004',
              number: '0004',
              comment: 'High-Level Relief Drain Valve (Y2) Above 80% Reactor Fill',
              chain: [
                { id: 'n15-gt-80', kind: 'instruction', opcode: 'LD_GT', address: 'D20', preset: 'K80' },
                { id: 'n15-y2', kind: 'instruction', opcode: 'OUT', address: 'Y2' },
              ],
            },
            {
              id: 'r15-0005',
              number: '0005',
              comment: 'Reactor PID Auto Running Green Beacon (Y4)',
              chain: [
                { id: 'n15-y0-g', kind: 'instruction', opcode: 'LD', address: 'Y0' },
                { id: 'n15-y4', kind: 'instruction', opcode: 'OUT', address: 'Y4' },
              ],
            },
            {
              id: 'r15-0006',
              number: '0006',
              comment: 'Reactor High-Level or Pump Overload Alarm Beacon (Y3)',
              chain: [
                {
                  id: 'par-15-alm',
                  kind: 'parallel',
                  branches: [
                    [{ id: 'n15-x3-hi', kind: 'instruction', opcode: 'LD', address: 'X3' }],
                    [{ id: 'n15-x5-ol', kind: 'instruction', opcode: 'LD', address: 'X5' }],
                  ],
                },
                { id: 'n15-y3', kind: 'instruction', opcode: 'OUT', address: 'Y3' },
              ],
            },
          ],
        },
      ],
    }),
  },

  // 16. Advanced: Master Control Zone Safety (MC/MCR) & Servo Positioning (DRVA/ZRN)
  {
    id: 'preset-16-mc-mcr-servo-press',
    code: '16',
    title: 'Safety Zone (MC/MCR) & Servo Positioning',
    difficulty: 'Advanced',
    category: 'Servo Motion & Safety',
    factoryExtensionId: 'rotary-press-cell',
    factoryName: 'Rotary Indexing & Stamping Press 3D',
    plcModelId: 'fx5u-32mr-es',
    summary: 'Uses FX5U Master Control Zone (MC/MCR) gated by safety light curtain X4, with cyclic 60° DRVA servo indexing (D36 -> D34), station stamping/eject interlock, and ZRN home return on Stop.',
    featuredOpcodes: ['MC', 'MCR', 'DRVA', 'ZRN'],
    buildProject: () => ({
      name: '16_MC_MCR_Servo_Positioning.plcproj',
      plcModelId: 'fx5u-32mr-es',
      factoryExtensionId: 'rotary-press-cell',
      labels: rotaryLabels([
        { address: 'M0', tagName: 'Zone_Safe', description: 'Master Control Zone Active Bit', dataType: 'BIT' },
        { address: 'M1', tagName: 'Auto_Latch', description: 'Rotary Servo Auto Latch', dataType: 'BIT' },
        { address: 'M2', tagName: 'Homing_Pulse', description: 'ZRN Zero Home Return Drive Active', dataType: 'BIT' },
        { address: 'M3', tagName: 'Index_Move', description: 'DRVA Absolute Index Drive Active', dataType: 'BIT' },
        { address: 'M10', tagName: 'Station_Done', description: 'Current Nest Stamped Ready for Next 60° Index', dataType: 'BIT' },
        { address: 'D36', tagName: 'Index_Target', description: 'Commanded 60° Servo Target (0..3600 pulses)', dataType: 'WORD' },
        { address: 'T0', tagName: 'Press_Dwell', description: 'Stamping Press Hold Pulse (0.6s)', dataType: 'TIMER' },
        { address: 'T1', tagName: 'Eject_Pulse', description: 'Eject Cylinder Pulse (0.6s)', dataType: 'TIMER' },
        { address: 'C0', tagName: 'Stamped_Qty', description: 'Stamped Parts Counter', dataType: 'COUNTER' },
      ]),
      customInstructions: [],
      programBlocks: [
        {
          id: 'blk-16-main',
          name: 'MAIN_OB1',
          language: 'LD',
          rungs: [
            {
              id: 'r16-0000',
              number: '0000',
              comment: 'Open Master Control Safety Zone (MC N0 M0) When Light Curtain X4 Healthy & OL OK',
              chain: [
                { id: 'n16-x4', kind: 'instruction', opcode: 'LD', address: 'X4' },
                { id: 'n16-x5', kind: 'instruction', opcode: 'LDI', address: 'X5' },
                { id: 'n16-mc', kind: 'instruction', opcode: 'MC', address: 'N0', operand2: 'M0' },
              ],
            },
            {
              id: 'r16-0001',
              number: '0001',
              comment: 'Servo Auto Cycle Latch (M1) With NC Stop PB (LD X1)',
              chain: [
                {
                  id: 'par-16-m1',
                  kind: 'parallel',
                  branches: [
                    [{ id: 'n16-x0', kind: 'instruction', opcode: 'LD', address: 'X0' }],
                    [{ id: 'n16-m1-l', kind: 'instruction', opcode: 'LD', address: 'M1' }],
                  ],
                },
                { id: 'n16-x1-run', kind: 'instruction', opcode: 'LD', address: 'X1' },
                { id: 'n16-m1', kind: 'instruction', opcode: 'OUT', address: 'M1' },
              ],
            },
            {
              id: 'r16-0002',
              number: '0002',
              comment: 'Wrap 360° Modulo Zero (D34 >= 3600 -> Reset D34=0, D36=0) Seamlessly Before Next Step',
              chain: [
                { id: 'n16-gte-3600', kind: 'instruction', opcode: 'LD_GTE', address: 'D34', preset: 'K3600' },
                { id: 'n16-mov-d34z', kind: 'instruction', opcode: 'MOV', address: 'K0', operand2: 'D34' },
                { id: 'n16-mov-d36z', kind: 'instruction', opcode: 'MOV', address: 'K0', operand2: 'D36' },
              ],
            },
            {
              id: 'r16-0003',
              number: '0003',
              comment: 'Step Next 60° Index Target (ADD D36 K600 -> D36) When Position Reached & Ready',
              chain: [
                {
                  id: 'par-16-rdy',
                  kind: 'parallel',
                  branches: [
                    [{ id: 'n16-x2-ni', kind: 'instruction', opcode: 'LDI', address: 'X2' }],
                    [{ id: 'n16-m10-ok', kind: 'instruction', opcode: 'LD', address: 'M10' }],
                  ],
                },
                { id: 'n16-m1-s', kind: 'instruction', opcode: 'LD', address: 'M1' },
                { id: 'n16-at-tgt', kind: 'instruction', opcode: 'LD_EQ', address: 'D34', preset: 'D36' },
                { id: 'n16-mep-idx', kind: 'instruction', opcode: 'MEP', address: 'M1' },
                { id: 'n16-add-600', kind: 'instruction', opcode: 'ADD', address: 'D36', operand2: 'K600', operand3: 'D36' },
              ],
            },
            {
              id: 'r16-0004',
              number: '0004',
              comment: 'Absolute Servo Positioning (DRVA D36 -> M3 / D34) & Velocity (MOV K3600 -> D10)',
              chain: [
                { id: 'n16-m1-d', kind: 'instruction', opcode: 'LD', address: 'M1' },
                { id: 'n16-mov-v', kind: 'instruction', opcode: 'MOV', address: 'K3600', operand2: 'D10' },
                { id: 'n16-drva', kind: 'instruction', opcode: 'DRVA', address: 'D36', operand2: 'M3', operand3: 'D34' },
              ],
            },
            {
              id: 'r16-0005',
              number: '0005',
              comment: 'Zero Home Return (ZRN) While Auto Stopped (LDI M1 -> M2 / D34 & Reset Target D36)',
              chain: [
                { id: 'n16-m1-hom', kind: 'instruction', opcode: 'LDI', address: 'M1' },
                { id: 'n16-mov-t0', kind: 'instruction', opcode: 'MOV', address: 'K0', operand2: 'D36' },
                { id: 'n16-zrn', kind: 'instruction', opcode: 'ZRN', address: 'K0', operand2: 'M2', operand3: 'D34' },
              ],
            },
            {
              id: 'r16-0006',
              number: '0006',
              comment: 'Drive Rotary Servo Table Y0 During DRVA Index (M3) or ZRN Homing (M2)',
              chain: [
                {
                  id: 'par-16-rot',
                  kind: 'parallel',
                  branches: [
                    [{ id: 'n16-m3-y0', kind: 'instruction', opcode: 'LD', address: 'M3' }],
                    [{ id: 'n16-m2-y0', kind: 'instruction', opcode: 'LD', address: 'M2' }],
                  ],
                },
                { id: 'n16-y0', kind: 'instruction', opcode: 'OUT', address: 'Y0' },
              ],
            },
            {
              id: 'r16-0007',
              number: '0007',
              comment: 'Fire Pneumatic Press Ram (Y1) at Station Sensor X2 When Servo Stopped (TP T0 K6)',
              chain: [
                { id: 'n16-m1-p', kind: 'instruction', opcode: 'LD', address: 'M1' },
                { id: 'n16-x2', kind: 'instruction', opcode: 'LD', address: 'X2' },
                { id: 'n16-m3-ni', kind: 'instruction', opcode: 'LDI', address: 'M3' },
                { id: 'n16-m10-ni', kind: 'instruction', opcode: 'LDI', address: 'M10' },
                { id: 'n16-t0', kind: 'instruction', opcode: 'TP', address: 'T0', preset: 'K6' },
                { id: 'n16-y1', kind: 'instruction', opcode: 'OUT', address: 'Y1' },
              ],
            },
            {
              id: 'r16-0008',
              number: '0008',
              comment: 'Pulse Finished-Part Eject Cylinder (Y2) on Press Down Confirmation (X3)',
              chain: [
                { id: 'n16-m1-e', kind: 'instruction', opcode: 'LD', address: 'M1' },
                { id: 'n16-x3', kind: 'instruction', opcode: 'LD', address: 'X3' },
                { id: 'n16-t1', kind: 'instruction', opcode: 'TP', address: 'T1', preset: 'K6' },
                { id: 'n16-y2', kind: 'instruction', opcode: 'OUT', address: 'Y2' },
              ],
            },
            {
              id: 'r16-0009',
              number: '0009',
              comment: 'Latch Station_Done (SET M10) When Stamp Pulse Completes (LDF T0)',
              chain: [
                { id: 'n16-m1-sd', kind: 'instruction', opcode: 'LD', address: 'M1' },
                { id: 'n16-x2-sd', kind: 'instruction', opcode: 'LD', address: 'X2' },
                { id: 'n16-t0-f', kind: 'instruction', opcode: 'LDF', address: 'T0' },
                { id: 'n16-m10-set', kind: 'instruction', opcode: 'SET', address: 'M10' },
              ],
            },
            {
              id: 'r16-0010',
              number: '0010',
              comment: 'Clear Station_Done (RST M10) Once Part Exits Press Sensor or Auto Stops',
              chain: [
                {
                  id: 'par-16-rst10',
                  kind: 'parallel',
                  branches: [
                    [{ id: 'n16-x2-f', kind: 'instruction', opcode: 'LDF', address: 'X2' }],
                    [{ id: 'n16-m1-off', kind: 'instruction', opcode: 'LDI', address: 'M1' }],
                  ],
                },
                { id: 'n16-m10-rst', kind: 'instruction', opcode: 'RST', address: 'M10' },
              ],
            },
            {
              id: 'r16-0011',
              number: '0011',
              comment: 'Count Finished Ejected Parts (LDP X6 -> CTU C0 K10)',
              chain: [
                { id: 'n16-x6-c', kind: 'instruction', opcode: 'LDP', address: 'X6' },
                { id: 'n16-c0-c', kind: 'instruction', opcode: 'CTU', address: 'C0', preset: 'K10' },
              ],
            },
            {
              id: 'r16-0012',
              number: '0012',
              comment: 'Cell Green Running Beacon (Y4) While Servo Auto Active',
              chain: [
                { id: 'n16-m1-g', kind: 'instruction', opcode: 'LD', address: 'M1' },
                { id: 'n16-y4', kind: 'instruction', opcode: 'OUT', address: 'Y4' },
              ],
            },
            {
              id: 'r16-0013',
              number: '0013',
              comment: 'Close Master Control Zone (MCR N0)',
              chain: [
                { id: 'n16-mcr', kind: 'instruction', opcode: 'MCR', address: 'N0' },
              ],
            },
            {
              id: 'r16-0014',
              number: '0014',
              comment: 'Outside MC Zone: Safety Curtain Drop or Overload Fault Beacon (Y3)',
              chain: [
                {
                  id: 'par-16-flt',
                  kind: 'parallel',
                  branches: [
                    [{ id: 'n16-x4-f', kind: 'instruction', opcode: 'LDI', address: 'X4' }],
                    [{ id: 'n16-x5-f', kind: 'instruction', opcode: 'LD', address: 'X5' }],
                  ],
                },
                { id: 'n16-y3', kind: 'instruction', opcode: 'OUT', address: 'Y3' },
              ],
            },
          ],
        },
      ],
    }),
  },

  // 17. Advanced: Analog Conditioning, Averaging (MEAN) & Clamping (LIMIT)
  {
    id: 'preset-17-analog-mean-limit',
    code: '17',
    title: 'Analog Conditioning: RD3A, MEAN & LIMIT',
    difficulty: 'Advanced',
    category: 'Analog Signal Processing',
    factoryExtensionId: 'process-tank-pid',
    factoryName: 'PID Reactor & Process Tank 3D',
    plcModelId: 'fx5u-32mr-es',
    summary: 'Reads built-in analog module Ch1 via RD3A, records rolling sample buffer with WSFR, filters noise with MEAN, clamps flow via LIMIT, and outputs analog DAC via WR3A.',
    featuredOpcodes: ['RD3A', 'WSFR', 'MEAN', 'LIMIT', 'WR3A'],
    buildProject: () => ({
      name: '17_Analog_Conditioning_MEAN_LIMIT.plcproj',
      plcModelId: 'fx5u-32mr-es',
      factoryExtensionId: 'process-tank-pid',
      labels: [
        { address: 'X0', tagName: 'Start_PB', description: 'Process Auto Start PB', pinBinding: 'Plant_Start_PB', dataType: 'BIT' },
        { address: 'X1', tagName: 'Stop_PB', description: 'Process Stop PB', pinBinding: 'Plant_Stop_PB', dataType: 'BIT' },
        { address: 'X2', tagName: 'Low_Lvl', description: 'Low Level Switch', pinBinding: 'Tank_Low_Level_SW', dataType: 'BIT' },
        { address: 'X3', tagName: 'High_Lvl', description: 'High Level Switch', pinBinding: 'Tank_High_Level_SW', dataType: 'BIT' },
        { address: 'X4', tagName: 'E_Stop_OK', description: 'Safety Relay Healthy', pinBinding: 'Safety_EStop_Loop', dataType: 'BIT' },
        { address: 'X5', tagName: 'Pump_OL', description: 'Thermal Overload Fault', pinBinding: 'Motor_M1_OL_Fault', dataType: 'BIT' },
        { address: 'Y0', tagName: 'Feed_Pump', description: 'Feed Intake Pump', pinBinding: 'Feed_Pump_M1', dataType: 'BIT' },
        { address: 'Y1', tagName: 'Agitator', description: 'Reactor Impeller Motor', pinBinding: 'Mixer_Agitator_Y1', dataType: 'BIT' },
        { address: 'Y2', tagName: 'Drain_Vlv', description: 'Drain Butterfly Valve', pinBinding: 'Drain_Valve_Y2', dataType: 'BIT' },
        { address: 'Y3', tagName: 'Alarm_Red', description: 'Fault Stack Beacon', pinBinding: 'Alarm_Stack_Red', dataType: 'BIT' },
        { address: 'Y4', tagName: 'Run_Green', description: 'Reactor Running Stack Beacon', pinBinding: 'Run_Stack_Green', dataType: 'BIT' },
        { address: 'D0', tagName: 'Lvl_Raw_AI', description: 'Live 12-bit Tank Level', pinBinding: 'Analog_Level_Raw', dataType: 'WORD' },
        { address: 'D10', tagName: 'Pump_DAC', description: 'Clamped Pump Reference', pinBinding: 'VFD_Speed_Reference', dataType: 'WORD' },
        { address: 'D40', tagName: 'AI_Sample', description: 'RD3A Ch1 Sample Register', dataType: 'WORD' },
        { address: 'D50', tagName: 'Avg_Raw', description: '4-Sample Filtered Level', dataType: 'WORD' },
        { address: 'D52', tagName: 'Avg_Pct', description: 'Filtered Level Percentage (0..100%)', dataType: 'WORD' },
        { address: 'D54', tagName: 'PID_Raw_CV', description: 'Unclamped PID Control Output', dataType: 'WORD' },
        { address: 'T0', tagName: 'Sample_Tmr', description: '200ms Rolling Filter Sample Timer', dataType: 'TIMER' },
      ],
      customInstructions: [],
      programBlocks: [
        {
          id: 'blk-17-main',
          name: 'MAIN_OB1',
          language: 'LD',
          rungs: [
            {
              id: 'r17-0000',
              number: '0000',
              comment: 'Process Auto Run Seal-In (Y0) with NC Stop & Overload Interlock',
              chain: [
                {
                  id: 'par-17-m1',
                  kind: 'parallel',
                  branches: [
                    [{ id: 'n17-x0', kind: 'instruction', opcode: 'LD', address: 'X0' }],
                    [{ id: 'n17-y0-l', kind: 'instruction', opcode: 'LD', address: 'Y0' }],
                  ],
                },
                { id: 'n17-x1', kind: 'instruction', opcode: 'LD', address: 'X1' },
                { id: 'n17-x4', kind: 'instruction', opcode: 'LD', address: 'X4' },
                { id: 'n17-x5', kind: 'instruction', opcode: 'LDI', address: 'X5' },
                { id: 'n17-y0', kind: 'instruction', opcode: 'OUT', address: 'Y0' },
              ],
            },
            {
              id: 'r17-0001',
              number: '0001',
              comment: 'Continuously Read Analog Ch1 (RD3A K1 -> D40)',
              chain: [
                { id: 'n17-sm-rd', kind: 'instruction', opcode: 'SM_ON', address: 'SM400' },
                { id: 'n17-rd3a', kind: 'instruction', opcode: 'RD3A', address: 'K1', operand2: 'D40' },
              ],
            },
            {
              id: 'r17-0001b',
              number: '0002',
              comment: 'Pre-Seed 4-Sample Filter Buffer D41..D44 on First Scan or Zero Init (FMOV)',
              chain: [
                { id: 'n17-eq-zero', kind: 'instruction', opcode: 'LD_EQ', address: 'D44', preset: 'K0' },
                { id: 'n17-gt-zero', kind: 'instruction', opcode: 'LD_GT', address: 'D40', preset: 'K0' },
                { id: 'n17-fmov-seed', kind: 'instruction', opcode: 'FMOV', address: 'D40', preset: 'K4', operand2: 'D41' },
              ],
            },
            {
              id: 'r17-0002',
              number: '0003',
              comment: 'Rolling 200ms Sample Clock (TON T0 K2) -> Shift D40 Into D41..D44 (WSFR)',
              chain: [
                { id: 'n17-t0-ni', kind: 'instruction', opcode: 'LDI', address: 'T0' },
                { id: 'n17-t0', kind: 'instruction', opcode: 'TON', address: 'T0', preset: 'K2' },
                { id: 'n17-wsfr', kind: 'instruction', opcode: 'WSFR', address: 'D40', preset: 'K4', operand2: 'D41' },
              ],
            },
            {
              id: 'r17-0003',
              number: '0004',
              comment: 'Compute 4-Sample Moving Average (MEAN D41 K4 -> D50) & Scale (SCL -> D52%)',
              chain: [
                { id: 'n17-sm-m', kind: 'instruction', opcode: 'SM_ON', address: 'SM400' },
                { id: 'n17-mean', kind: 'instruction', opcode: 'MEAN', address: 'D41', preset: 'K4', operand2: 'D50' },
                { id: 'n17-scl', kind: 'instruction', opcode: 'SCL', address: 'D50', preset: 'K100', operand2: 'K4000', operand3: 'D52' },
              ],
            },
            {
              id: 'r17-0004',
              number: '0005',
              comment: 'Closed-Loop PID on Filtered Level D52 (60% SP) & Clamp Pump Flow (LIMIT 600..3600 -> D10) + WR3A',
              chain: [
                { id: 'n17-y0-p', kind: 'instruction', opcode: 'LD', address: 'Y0' },
                { id: 'n17-pid', kind: 'instruction', opcode: 'PID', address: 'D52', preset: 'K60', operand2: 'K220', operand3: 'D54' },
                { id: 'n17-lim', kind: 'instruction', opcode: 'LIMIT', address: 'D54', preset: 'K600', operand2: 'K3600', operand3: 'D10' },
                { id: 'n17-wr3a', kind: 'instruction', opcode: 'WR3A', address: 'K1', operand2: 'D10' },
              ],
            },
            {
              id: 'r17-0005',
              number: '0006',
              comment: 'Zero DAC Output Command (D10=0) When Pump Stopped',
              chain: [
                { id: 'n17-y0-off', kind: 'instruction', opcode: 'LDI', address: 'Y0' },
                { id: 'n17-mov-z', kind: 'instruction', opcode: 'MOV', address: 'K0', operand2: 'D10' },
                { id: 'n17-wr3a-z', kind: 'instruction', opcode: 'WR3A', address: 'K1', operand2: 'D10' },
              ],
            },
            {
              id: 'r17-0006',
              number: '0006',
              comment: 'Agitator Impeller Active When Not Low-Level (LDI X2) & Filtered Level > 20%',
              chain: [
                { id: 'n17-y0-ag', kind: 'instruction', opcode: 'LD', address: 'Y0' },
                { id: 'n17-x2-ni', kind: 'instruction', opcode: 'LDI', address: 'X2' },
                { id: 'n17-gt-ag', kind: 'instruction', opcode: 'LD_GT', address: 'D52', preset: 'K20' },
                { id: 'n17-y1', kind: 'instruction', opcode: 'OUT', address: 'Y1' },
              ],
            },
            {
              id: 'r17-0007',
              number: '0007',
              comment: 'High-Level Relief Drain Valve (Y2) Above 80% Filtered Level',
              chain: [
                { id: 'n17-gt-dr', kind: 'instruction', opcode: 'LD_GT', address: 'D52', preset: 'K80' },
                { id: 'n17-y2', kind: 'instruction', opcode: 'OUT', address: 'Y2' },
              ],
            },
            {
              id: 'r17-0008',
              number: '0008',
              comment: 'Reactor Running Green Stack Beacon (Y4)',
              chain: [
                { id: 'n17-y0-g', kind: 'instruction', opcode: 'LD', address: 'Y0' },
                { id: 'n17-y4', kind: 'instruction', opcode: 'OUT', address: 'Y4' },
              ],
            },
            {
              id: 'r17-0009',
              number: '0009',
              comment: 'High-Level Switch (X3) or Pump Overload (X5) Alarm Beacon (Y3)',
              chain: [
                {
                  id: 'par-17-alm',
                  kind: 'parallel',
                  branches: [
                    [{ id: 'n17-x3-alm', kind: 'instruction', opcode: 'LD', address: 'X3' }],
                    [{ id: 'n17-x5-alm', kind: 'instruction', opcode: 'LD', address: 'X5' }],
                  ],
                },
                { id: 'n17-y3', kind: 'instruction', opcode: 'OUT', address: 'Y3' },
              ],
            },
          ],
        },
      ],
    }),
  },

  // 18. Advanced: Word FIFO Recipe & Pallet Batch Transfer
  {
    id: 'preset-18-fifo-bmov-pallet',
    code: '18',
    title: 'Word FIFO Queue & Block Recipe Palletizer',
    difficulty: 'Advanced',
    category: 'Data Queue & Logistics',
    factoryExtensionId: 'pick-place-palletizer',
    factoryName: 'Gantry Pick & Place Palletizer 3D',
    plcModelId: 'fx5u-32mr-es',
    summary: 'Combines palletizer step sequencing (SET/ZRST) with BMOV/FMOV recipe staging and WSFR word-FIFO logging of every placed crate cycle.',
    featuredOpcodes: ['BMOV', 'FMOV', 'WSFR', 'ZRST'],
    buildProject: () => ({
      name: '18_FIFO_Recipe_Palletizer.plcproj',
      plcModelId: 'fx5u-32mr-es',
      factoryExtensionId: 'pick-place-palletizer',
      labels: [
        { address: 'X0', tagName: 'Start_PB', description: 'Palletizer Start PB', pinBinding: 'Plant_Start_PB', dataType: 'BIT' },
        { address: 'X1', tagName: 'Stop_PB', description: 'Palletizer Stop PB', pinBinding: 'Plant_Stop_PB', dataType: 'BIT' },
        { address: 'X2', tagName: 'Part_Ready', description: 'Infeed Optical Sensor', pinBinding: 'Part_At_PickZone', dataType: 'BIT' },
        { address: 'X3', tagName: 'Over_Pallet', description: 'Bridge Over Pallet Sensor', pinBinding: 'Gantry_At_Pallet', dataType: 'BIT' },
        { address: 'X4', tagName: 'E_Stop_OK', description: 'Safety Light Curtain Healthy', pinBinding: 'Safety_EStop_Loop', dataType: 'BIT' },
        { address: 'X5', tagName: 'Servo_OL', description: 'Gantry Overload Trip', pinBinding: 'Motor_M1_OL_Fault', dataType: 'BIT' },
        { address: 'X6', tagName: 'Placed_Pulse', description: 'Pallet Drop Completion', pinBinding: 'Pallet_Placed_Count', dataType: 'BIT' },
        { address: 'Y0', tagName: 'Infeed_Belt', description: 'Infeed Conveyor Motor', pinBinding: 'Infeed_Belt_M1', dataType: 'BIT' },
        { address: 'Y1', tagName: 'Z_Vacuum', description: 'Vacuum Suction Gripper', pinBinding: 'Gantry_Z_Vacuum_Y1', dataType: 'BIT' },
        { address: 'Y2', tagName: 'X_Shuttle', description: 'X-Bridge Pallet Shuttle', pinBinding: 'Gantry_X_Shuttle_Y2', dataType: 'BIT' },
        { address: 'Y3', tagName: 'Fault_Red', description: 'Cell Fault Beacon', pinBinding: 'Alarm_Stack_Red', dataType: 'BIT' },
        { address: 'Y4', tagName: 'Run_Green', description: 'Cell Green Running Beacon', pinBinding: 'Run_Stack_Green', dataType: 'BIT' },
        { address: 'M0', tagName: 'Auto_Run', description: 'Palletizer Automatic Cycle Active', dataType: 'BIT' },
        { address: 'M1', tagName: 'Step_Grip', description: 'Step 1: Z-Grip Part at Infeed', dataType: 'BIT' },
        { address: 'M2', tagName: 'Step_Carry', description: 'Step 2: X-Traverse to Pallet', dataType: 'BIT' },
        { address: 'T0', tagName: 'Vac_Dwell', description: '0.6s Vacuum Seal Settling Timer', dataType: 'TIMER' },
        { address: 'T1', tagName: 'Drop_Dwell', description: '0.6s Pallet Drop Release Timer', dataType: 'TIMER' },
        { address: 'D10', tagName: 'Belt_Hz', description: 'Active Belt Frequency', pinBinding: 'VFD_Speed_Reference', dataType: 'WORD' },
        { address: 'D60', tagName: 'Recipe_Src', description: 'Active Pallet Recipe Speed', dataType: 'WORD' },
        { address: 'D70', tagName: 'FIFO_Head', description: 'Latest Crate Log FIFO[0]', dataType: 'WORD' },
        { address: 'C0', tagName: 'Crate_Cnt', description: 'Placed Crates Counter', dataType: 'COUNTER' },
      ],
      customInstructions: [],
      programBlocks: [
        {
          id: 'blk-18-main',
          name: 'MAIN_OB1',
          language: 'LD',
          rungs: [
            {
              id: 'r18-0000',
              number: '0000',
              comment: 'Initialize 4-Word Recipe Block (FMOV K3400 K4 -> D60) on First Scan',
              chain: [
                { id: 'n18-init', kind: 'instruction', opcode: 'SM_INIT', address: 'SM402' },
                { id: 'n18-fmov', kind: 'instruction', opcode: 'FMOV', address: 'K3400', preset: 'K4', operand2: 'D60' },
              ],
            },
            {
              id: 'r18-0001',
              number: '0001',
              comment: 'Automatic Mode Latch (M0) with NC Stop, Safety Curtain & Overload',
              chain: [
                {
                  id: 'par-18-m0',
                  kind: 'parallel',
                  branches: [
                    [{ id: 'n18-x0', kind: 'instruction', opcode: 'LD', address: 'X0' }],
                    [{ id: 'n18-m0-l', kind: 'instruction', opcode: 'LD', address: 'M0' }],
                  ],
                },
                { id: 'n18-x1', kind: 'instruction', opcode: 'LD', address: 'X1' },
                { id: 'n18-x4', kind: 'instruction', opcode: 'LD', address: 'X4' },
                { id: 'n18-x5', kind: 'instruction', opcode: 'LDI', address: 'X5' },
                { id: 'n18-m0', kind: 'instruction', opcode: 'OUT', address: 'M0' },
              ],
            },
            {
              id: 'r18-0001b',
              number: '0002',
              comment: 'Reset Gantry Sequence Steps (ZRST M1..M2) When Cycle Stops',
              chain: [
                { id: 'n18-m0-off', kind: 'instruction', opcode: 'LDI', address: 'M0' },
                { id: 'n18-zrst-off', kind: 'instruction', opcode: 'ZRST', address: 'M1', operand2: 'M2' },
              ],
            },
            {
              id: 'r18-0002',
              number: '0003',
              comment: 'Run Infeed Conveyor Y0 & Transfer Active Speed Recipe (BMOV D60 -> D10)',
              chain: [
                { id: 'n18-m0-b', kind: 'instruction', opcode: 'LD', address: 'M0' },
                { id: 'n18-m2-ni', kind: 'instruction', opcode: 'LDI', address: 'M2' },
                { id: 'n18-bmov', kind: 'instruction', opcode: 'BMOV', address: 'D60', preset: 'K1', operand2: 'D10' },
                { id: 'n18-y0', kind: 'instruction', opcode: 'OUT', address: 'Y0' },
              ],
            },
            {
              id: 'r18-0003',
              number: '0004',
              comment: 'Step 1: Grip Part at Infeed (X2 -> SET M1)',
              chain: [
                { id: 'n18-m0-g', kind: 'instruction', opcode: 'LD', address: 'M0' },
                { id: 'n18-x2', kind: 'instruction', opcode: 'LD', address: 'X2' },
                { id: 'n18-x3-ni', kind: 'instruction', opcode: 'LDI', address: 'X3' },
                { id: 'n18-set-m1', kind: 'instruction', opcode: 'SET', address: 'M1' },
              ],
            },
            {
              id: 'r18-0004',
              number: '0005',
              comment: 'Vacuum Dwell & Return Clear (TON T0 K8) -> Step 2 Traverse (SET M2)',
              chain: [
                { id: 'n18-m1-t', kind: 'instruction', opcode: 'LD', address: 'M1' },
                { id: 'n18-t0', kind: 'instruction', opcode: 'TON', address: 'T0', preset: 'K8' },
                { id: 'n18-set-m2', kind: 'instruction', opcode: 'SET', address: 'M2' },
              ],
            },
            {
              id: 'r18-0005',
              number: '0006',
              comment: 'Hold Vacuum Grip (Y1) During Steps M1/M2 While Auto Active',
              chain: [
                {
                  id: 'par-18-vac',
                  kind: 'parallel',
                  branches: [
                    [{ id: 'n18-m1-v', kind: 'instruction', opcode: 'LD', address: 'M1' }],
                    [{ id: 'n18-m2-v', kind: 'instruction', opcode: 'LD', address: 'M2' }],
                  ],
                },
                { id: 'n18-m0-v', kind: 'instruction', opcode: 'LD', address: 'M0' },
                { id: 'n18-y1', kind: 'instruction', opcode: 'OUT', address: 'Y1' },
              ],
            },
            {
              id: 'r18-0006',
              number: '0007',
              comment: 'Drive X-Shuttle (Y2) While Traverse Step M2 & Auto Active',
              chain: [
                { id: 'n18-m0-x', kind: 'instruction', opcode: 'LD', address: 'M0' },
                { id: 'n18-m2-x', kind: 'instruction', opcode: 'LD', address: 'M2' },
                { id: 'n18-y2', kind: 'instruction', opcode: 'OUT', address: 'Y2' },
              ],
            },
            {
              id: 'r18-0007',
              number: '0008',
              comment: 'Drop Release Timer (TON T1 K6 -> ZRST M1..M2)',
              chain: [
                { id: 'n18-m2-d', kind: 'instruction', opcode: 'LD', address: 'M2' },
                { id: 'n18-x3-d', kind: 'instruction', opcode: 'LD', address: 'X3' },
                { id: 'n18-t1', kind: 'instruction', opcode: 'TON', address: 'T1', preset: 'K6' },
                { id: 'n18-zrst', kind: 'instruction', opcode: 'ZRST', address: 'M1', operand2: 'M2' },
              ],
            },
            {
              id: 'r18-0008',
              number: '0009',
              comment: 'Count Placed Crates (LDP X6 -> CTU C0 K16)',
              chain: [
                { id: 'n18-x6-c', kind: 'instruction', opcode: 'LDP', address: 'X6' },
                { id: 'n18-c0', kind: 'instruction', opcode: 'CTU', address: 'C0', preset: 'K16' },
              ],
            },
            {
              id: 'r18-0008b',
              number: '0010',
              comment: 'Log Every Placed Crate Into 4-Word FIFO Queue (LDP X6 -> WSFR C0 K4 D70)',
              chain: [
                { id: 'n18-x6-w', kind: 'instruction', opcode: 'LDP', address: 'X6' },
                { id: 'n18-wsfr', kind: 'instruction', opcode: 'WSFR', address: 'C0', preset: 'K4', operand2: 'D70' },
              ],
            },
            {
              id: 'r18-0009',
              number: '0009',
              comment: 'Cell Green Running Beacon (Y4)',
              chain: [
                { id: 'n18-m0-g', kind: 'instruction', opcode: 'LD', address: 'M0' },
                { id: 'n18-y4', kind: 'instruction', opcode: 'OUT', address: 'Y4' },
              ],
            },
            {
              id: 'r18-0010',
              number: '0010',
              comment: 'Thermal Overload Fault Red Beacon (Y3)',
              chain: [
                { id: 'n18-x5-flt', kind: 'instruction', opcode: 'LD', address: 'X5' },
                { id: 'n18-y3', kind: 'instruction', opcode: 'OUT', address: 'Y3' },
              ],
            },
          ],
        },
      ],
    }),
  },

  // 19. Advanced: Conveyor Jam Watchdog (TONR) & VFD Zone Compare (ZCP)
  {
    id: 'preset-19-jam-watchdog-zcp',
    code: '19',
    title: 'Conveyor Jam Watchdog (TONR) & Zone Compare',
    difficulty: 'Advanced',
    category: 'Diagnostics & Safety',
    factoryExtensionId: 'sorting-dosing-plant',
    factoryName: 'Sorting & Dosing Plant 3D',
    plcModelId: 'fx5u-32mr-es',
    summary: 'Uses retentive accumulating timer TONR to detect stalled totes in Station A, ZCP to supervise VFD speed band, and ZRST fault recovery.',
    featuredOpcodes: ['TONR', 'ZCP', 'CMP', 'ZRST'],
    buildProject: () => ({
      name: '19_Jam_Watchdog_TONR_ZoneCompare.plcproj',
      plcModelId: 'fx5u-32mr-es',
      factoryExtensionId: 'sorting-dosing-plant',
      labels: sortingDosingLabels([
        { address: 'T3', tagName: 'Jam_Accum', description: 'Retentive Sensor Dwell Jam Timer', dataType: 'TIMER' },
        { address: 'M3', tagName: 'Jam_Fault', description: 'Latched Conveyor Jam Condition', dataType: 'BIT' },
        { address: 'M20', tagName: 'VFD_OverHz', description: 'CMP Overspeed (>35 Hz) Alarm Flag', dataType: 'BIT' },
        { address: 'M31', tagName: 'VFD_In_Band', description: 'ZCP Frequency Within 15-35 Hz Band', dataType: 'BIT' },
        { address: 'C0', tagName: 'Sorted_Count', description: 'Good Exiting Tote Counter', dataType: 'COUNTER' },
      ]),
      customInstructions: [],
      programBlocks: [
        {
          id: 'blk-19-main',
          name: 'MAIN_OB1',
          language: 'LD',
          rungs: [
            {
              id: 'r19-0000',
              number: '0000',
              comment: 'Reset Jam Fault & Retentive Watchdog on Operator Start Edge (X0)',
              chain: [
                { id: 'n19-x0-rst', kind: 'instruction', opcode: 'LDP', address: 'X0' },
                { id: 'n19-rst-t3', kind: 'instruction', opcode: 'RST', address: 'T3' },
              ],
            },
            {
              id: 'r19-0001',
              number: '0001',
              comment: 'Clear Latched Fault Flags (ZRST M0..M3) on Start Pushbutton',
              chain: [
                { id: 'n19-x0-z', kind: 'instruction', opcode: 'LDP', address: 'X0' },
                { id: 'n19-zrst', kind: 'instruction', opcode: 'ZRST', address: 'M0', operand2: 'M3' },
              ],
            },
            {
              id: 'r19-0002',
              number: '0002',
              comment: 'Conveyor Drive Seal-In Blocked Automatically on Jam Fault (M3)',
              chain: [
                {
                  id: 'par-19-m1',
                  kind: 'parallel',
                  branches: [
                    [{ id: 'n19-x0', kind: 'instruction', opcode: 'LD', address: 'X0' }],
                    [{ id: 'n19-y0-l', kind: 'instruction', opcode: 'LD', address: 'Y0' }],
                  ],
                },
                { id: 'n19-x1', kind: 'instruction', opcode: 'LD', address: 'X1' },
                { id: 'n19-x4', kind: 'instruction', opcode: 'LD', address: 'X4' },
                { id: 'n19-x5', kind: 'instruction', opcode: 'LDI', address: 'X5' },
                { id: 'n19-m3-ni', kind: 'instruction', opcode: 'LDI', address: 'M3' },
                { id: 'n19-y0', kind: 'instruction', opcode: 'OUT', address: 'Y0' },
              ],
            },
            {
              id: 'r19-0002b',
              number: '0003',
              comment: 'Set Nominal 30.0 Hz Conveyor Speed Reference (D10=K3000) While Running',
              chain: [
                { id: 'n19-y0-spd', kind: 'instruction', opcode: 'LD', address: 'Y0' },
                { id: 'n19-mov-spd', kind: 'instruction', opcode: 'MOV', address: 'K3000', operand2: 'D10' },
              ],
            },
            {
              id: 'r19-0003',
              number: '0004',
              comment: 'Retentive Watchdog TONR T3 K50 — Accumulates Stall Under Sensor A (X2)',
              chain: [
                { id: 'n19-y0-j', kind: 'instruction', opcode: 'LD', address: 'Y0' },
                { id: 'n19-x2-j', kind: 'instruction', opcode: 'LD', address: 'X2' },
                { id: 'n19-tonr', kind: 'instruction', opcode: 'TONR', address: 'T3', preset: 'K50' },
                { id: 'n19-m3-set', kind: 'instruction', opcode: 'SET', address: 'M3' },
              ],
            },
            {
              id: 'r19-0004',
              number: '0005',
              comment: 'Clear Retentive Jam Watchdog T3 When Tote Passes Cleanly (LDF X2)',
              chain: [
                { id: 'n19-x2-f', kind: 'instruction', opcode: 'LDF', address: 'X2' },
                { id: 'n19-rst-t3-ok', kind: 'instruction', opcode: 'RST', address: 'T3' },
              ],
            },
            {
              id: 'r19-0005',
              number: '0006',
              comment: 'Zone Compare VFD Speed Window (1500..3500 -> M30..M32) & Overspeed Check (CMP D10 > 3500 -> M20)',
              chain: [
                { id: 'n19-sm-z', kind: 'instruction', opcode: 'SM_ON', address: 'SM400' },
                { id: 'n19-zcp', kind: 'instruction', opcode: 'ZCP', address: 'K1500', preset: 'K3500', operand2: 'D10', operand3: 'M30' },
                { id: 'n19-cmp', kind: 'instruction', opcode: 'CMP', address: 'D10', operand2: 'K3500', operand3: 'M20' },
              ],
            },
            {
              id: 'r19-0006',
              number: '0007',
              comment: 'Station A Liquid Dosing Valve (Y1)',
              chain: [
                { id: 'n19-y0-d', kind: 'instruction', opcode: 'LD', address: 'Y0' },
                { id: 'n19-x2-d', kind: 'instruction', opcode: 'LD', address: 'X2' },
                { id: 'n19-y1', kind: 'instruction', opcode: 'OUT', address: 'Y1' },
              ],
            },
            {
              id: 'r19-0007',
              number: '0008',
              comment: 'Station B Pneumatic Reject Sorter (Y2)',
              chain: [
                { id: 'n19-y0-s', kind: 'instruction', opcode: 'LD', address: 'Y0' },
                { id: 'n19-x3-s', kind: 'instruction', opcode: 'LD', address: 'X3' },
                { id: 'n19-y2', kind: 'instruction', opcode: 'OUT', address: 'Y2' },
              ],
            },
            {
              id: 'r19-0008',
              number: '0009',
              comment: 'Count Good Exiting Totes (LDP X6 -> CTU C0 K10)',
              chain: [
                { id: 'n19-x6-c', kind: 'instruction', opcode: 'LDP', address: 'X6' },
                { id: 'n19-c0-c', kind: 'instruction', opcode: 'CTU', address: 'C0', preset: 'K10' },
              ],
            },
            {
              id: 'r19-0009',
              number: '0010',
              comment: 'Green Run Stack Beacon (Y4) Confirmed Inside ZCP Speed Band (M31)',
              chain: [
                { id: 'n19-y0-g', kind: 'instruction', opcode: 'LD', address: 'Y0' },
                { id: 'n19-m31-g', kind: 'instruction', opcode: 'LD', address: 'M31' },
                { id: 'n19-y4', kind: 'instruction', opcode: 'OUT', address: 'Y4' },
              ],
            },
            {
              id: 'r19-0010',
              number: '0011',
              comment: 'Stack Red Fault Lamp on Jam (M3), Overspeed (M20) or Thermal Overload (X5)',
              chain: [
                {
                  id: 'par-19-flt',
                  kind: 'parallel',
                  branches: [
                    [{ id: 'n19-m3-a', kind: 'instruction', opcode: 'LD', address: 'M3' }],
                    [{ id: 'n19-m20-a', kind: 'instruction', opcode: 'LD', address: 'M20' }],
                    [{ id: 'n19-x5-a', kind: 'instruction', opcode: 'LD', address: 'X5' }],
                  ],
                },
                { id: 'n19-y3', kind: 'instruction', opcode: 'OUT', address: 'Y3' },
              ],
            },
          ],
        },
      ],
    }),
  },

  // 20. Advanced: Multi-Block Smart Factory Cell (Ethernet + CC-Link + HSC + Bitwise)
  {
    id: 'preset-20-smart-factory-cell',
    code: '20',
    title: 'Smart Factory Cell — Multi-Block Ethernet & CC-Link',
    difficulty: 'Advanced',
    category: 'Enterprise Industrial Cell',
    factoryExtensionId: 'bottling-fill-line',
    factoryName: 'Bottling & Cap Inspection Line 3D',
    plcModelId: 'fx5u-32mr-es',
    summary: 'Full 3-program-block FX5U architecture (MAIN_OB1, ANALOG_HSC, ETH_TELEMETRY) integrating high-speed pulse density, register block transfers, bitwise packing, CC-Link IE, and TCP socket telemetry.',
    featuredOpcodes: ['SPD', 'FMOV', 'WOR', 'CCLINK', 'SPSOCSND'],
    buildProject: () => ({
      name: '20_Smart_Factory_Cell_Ethernet.plcproj',
      plcModelId: 'fx5u-32mr-es',
      factoryExtensionId: 'bottling-fill-line',
      labels: [
        { address: 'X0', tagName: 'Start_PB', description: 'Cell Auto Start PB', pinBinding: 'Plant_Start_PB', dataType: 'BIT' },
        { address: 'X1', tagName: 'Stop_PB', description: 'Cell Stop PB (NC)', pinBinding: 'Plant_Stop_PB', dataType: 'BIT' },
        { address: 'X2', tagName: 'Fill_Sensor', description: 'Bottle Nozzle Sensor', pinBinding: 'Bottle_Fill_Sensor', dataType: 'BIT' },
        { address: 'X3', tagName: 'Cap_Defect', description: 'Missing Cap Vision Check', pinBinding: 'Cap_Defect_Sensor', dataType: 'BIT' },
        { address: 'X4', tagName: 'E_Stop_OK', description: 'Safety Circuit Healthy', pinBinding: 'Safety_EStop_Loop', dataType: 'BIT' },
        { address: 'X5', tagName: 'Motor_OL', description: 'Conveyor Drive Overload', pinBinding: 'Motor_M1_OL_Fault', dataType: 'BIT' },
        { address: 'X6', tagName: 'Exit_Count', description: 'Exit Conveyor Counter', pinBinding: 'Bottle_Exit_Count', dataType: 'BIT' },
        { address: 'Y0', tagName: 'Line_Drive', description: 'Main Conveyor Motor', pinBinding: 'Conveyor_Drive_M1', dataType: 'BIT' },
        { address: 'Y1', tagName: 'Fill_Nozzle', description: 'High-Speed Fill Valve', pinBinding: 'Fill_Head_Valve_Y1', dataType: 'BIT' },
        { address: 'Y2', tagName: 'Reject_Arm', description: 'Vision Defect Diverter', pinBinding: 'Reject_Arm_Y2', dataType: 'BIT' },
        { address: 'Y3', tagName: 'Fault_Lamp', description: 'Stack Light Fault Beacon', pinBinding: 'Alarm_Stack_Red', dataType: 'BIT' },
        { address: 'Y4', tagName: 'Run_Green', description: 'Line Running Beacon', pinBinding: 'Run_Stack_Green', dataType: 'BIT' },
        { address: 'D10', tagName: 'VFD_Speed', description: 'Conveyor VFD Reference', pinBinding: 'VFD_Speed_Reference', dataType: 'WORD' },
        { address: 'D20', tagName: 'Eth_Tx_Buf', description: 'Ethernet Socket TX Word 0', dataType: 'WORD' },
        { address: 'D30', tagName: 'Line_Rate', description: 'High-Speed Exit Rate', dataType: 'WORD' },
        { address: 'D40', tagName: 'CCLink_Out', description: 'CC-Link IE Remote Data', dataType: 'WORD' },
        { address: 'T0', tagName: 'Fill_Dwell', description: '0.3s Fill Nozzle Centering Timer', dataType: 'TIMER' },
        { address: 'T1', tagName: 'Reject_Hold', description: '0.4s Diverter Off-Delay Timer', dataType: 'TIMER' },
        { address: 'C0', tagName: 'Good_Qty', description: 'Total Bottled Count', dataType: 'COUNTER' },
        { address: 'C1', tagName: 'Reject_Qty', description: 'Total Missing Cap Rejects', dataType: 'COUNTER' },
      ],
      customInstructions: [],
      programBlocks: [
        {
          id: 'blk-20-main',
          name: 'MAIN_OB1',
          language: 'LD',
          rungs: [
            {
              id: 'r20-0000',
              number: '0000',
              comment: 'Master Cell Run Latch with Safety Loop & Overload Interlock',
              chain: [
                {
                  id: 'par-20-m1',
                  kind: 'parallel',
                  branches: [
                    [{ id: 'n20-x0', kind: 'instruction', opcode: 'LD', address: 'X0' }],
                    [{ id: 'n20-y0-l', kind: 'instruction', opcode: 'LD', address: 'Y0' }],
                  ],
                },
                { id: 'n20-x1', kind: 'instruction', opcode: 'LD', address: 'X1' },
                { id: 'n20-x4', kind: 'instruction', opcode: 'LD', address: 'X4' },
                { id: 'n20-x5', kind: 'instruction', opcode: 'LDI', address: 'X5' },
                { id: 'n20-y0', kind: 'instruction', opcode: 'OUT', address: 'Y0' },
              ],
            },
            {
              id: 'r20-0001',
              number: '0001',
              comment: 'Bottle Filling Valve Control (TON T0 K3 -> Y1)',
              chain: [
                { id: 'n20-y0-f', kind: 'instruction', opcode: 'LD', address: 'Y0' },
                { id: 'n20-x2', kind: 'instruction', opcode: 'LD', address: 'X2' },
                { id: 'n20-t0', kind: 'instruction', opcode: 'TON', address: 'T0', preset: 'K3' },
                { id: 'n20-y1', kind: 'instruction', opcode: 'OUT', address: 'Y1' },
              ],
            },
            {
              id: 'r20-0002',
              number: '0002',
              comment: 'Missing Cap Vision Diverter (TOF T1 K4 -> Y2)',
              chain: [
                { id: 'n20-y0-r', kind: 'instruction', opcode: 'LD', address: 'Y0' },
                { id: 'n20-x3', kind: 'instruction', opcode: 'LD', address: 'X3' },
                { id: 'n20-t1', kind: 'instruction', opcode: 'TOF', address: 'T1', preset: 'K4' },
                { id: 'n20-y2', kind: 'instruction', opcode: 'OUT', address: 'Y2' },
              ],
            },
            {
              id: 'r20-0003',
              number: '0003',
              comment: 'Shift Good Production (C0) & Defect Tally (C1)',
              chain: [
                { id: 'n20-x6', kind: 'instruction', opcode: 'LDP', address: 'X6' },
                { id: 'n20-c0', kind: 'instruction', opcode: 'CTU', address: 'C0', preset: 'K100' },
              ],
            },
            {
              id: 'r20-0004',
              number: '0004',
              comment: 'Increment Vision Defect Counter C1 on Reject Rising Edge',
              chain: [
                { id: 'n20-x3-c', kind: 'instruction', opcode: 'LDP', address: 'X3' },
                { id: 'n20-c1', kind: 'instruction', opcode: 'CTU', address: 'C1', preset: 'K20' },
              ],
            },
            {
              id: 'r20-0005',
              number: '0005',
              comment: 'Line Running Green Stack Beacon (Y4)',
              chain: [
                { id: 'n20-y0-g', kind: 'instruction', opcode: 'LD', address: 'Y0' },
                { id: 'n20-y4', kind: 'instruction', opcode: 'OUT', address: 'Y4' },
              ],
            },
            {
              id: 'r20-0006',
              number: '0006',
              comment: 'Thermal Overload Fault Alarm Lamp (Y3)',
              chain: [
                { id: 'n20-x5-a', kind: 'instruction', opcode: 'LD', address: 'X5' },
                { id: 'n20-y3', kind: 'instruction', opcode: 'OUT', address: 'Y3' },
              ],
            },
          ],
        },
        {
          id: 'blk-20-hsc',
          name: 'ANALOG_HSC',
          language: 'LD',
          rungs: [
            {
              id: 'r20-h-0000',
              number: '0000',
              comment: 'Command High-Speed Bottling VFD Frequency (MOV K3600 -> D10)',
              chain: [
                { id: 'n20-y0-v', kind: 'instruction', opcode: 'LD', address: 'Y0' },
                { id: 'n20-mov-v', kind: 'instruction', opcode: 'MOV', address: 'K3600', operand2: 'D10' },
              ],
            },
            {
              id: 'r20-h-0001',
              number: '0001',
              comment: 'Measure Exit Conveyor Pulse Rate (SPD X6 -> D30)',
              chain: [
                { id: 'n20-y0-s', kind: 'instruction', opcode: 'LD', address: 'Y0' },
                { id: 'n20-spd', kind: 'instruction', opcode: 'SPD', address: 'X6', preset: 'K1000', operand2: 'D30' },
              ],
            },
            {
              id: 'r20-h-0002',
              number: '0002',
              comment: 'Clear Telemetry Staging Registers (FMOV K0 K4 -> D40) on NC Stop Edge',
              chain: [
                { id: 'n20-x1-p', kind: 'instruction', opcode: 'LDF', address: 'X1' },
                { id: 'n20-fmov', kind: 'instruction', opcode: 'FMOV', address: 'K0', preset: 'K4', operand2: 'D40' },
              ],
            },
          ],
        },
        {
          id: 'blk-20-eth',
          name: 'ETH_TELEMETRY',
          language: 'LD',
          rungs: [
            {
              id: 'r20-e-0000',
              number: '0000',
              comment: 'Pack Machine Status Word with Bitwise Mask (WOR D10 H0100 -> D20)',
              chain: [
                { id: 'n20-y0-w', kind: 'instruction', opcode: 'LD', address: 'Y0' },
                { id: 'n20-wor', kind: 'instruction', opcode: 'WOR', address: 'D10', operand2: 'H0100', operand3: 'D20' },
              ],
            },
            {
              id: 'r20-e-0001',
              number: '0001',
              comment: 'RS-485 Modbus RTU VFD Sync (ADPRW D10)',
              chain: [
                { id: 'n20-y0-c', kind: 'instruction', opcode: 'LD', address: 'Y0' },
                { id: 'n20-adprw', kind: 'instruction', opcode: 'ADPRW', address: 'D10', preset: 'H01', operand2: 'H06' },
              ],
            },
            {
              id: 'r20-e-0002',
              number: '0002',
              comment: 'Stage Good Production Tally Into D40 & Exchange Over CC-Link IE Field Basic',
              chain: [
                { id: 'n20-y0-cc', kind: 'instruction', opcode: 'LD', address: 'Y0' },
                { id: 'n20-mov-cc', kind: 'instruction', opcode: 'MOV', address: 'C0', operand2: 'D40' },
                { id: 'n20-cclink', kind: 'instruction', opcode: 'CCLINK', address: 'D40', preset: 'K1', operand2: 'D50' },
              ],
            },
            {
              id: 'r20-e-0003',
              number: '0003',
              comment: 'Transmit Telemetry Frame Over 100BASE-TX TCP Socket (SPSOCSND D20)',
              chain: [
                { id: 'n20-y0-e', kind: 'instruction', opcode: 'LD', address: 'Y0' },
                { id: 'n20-eth', kind: 'instruction', opcode: 'SPSOCSND', address: 'D20', preset: 'K1' },
              ],
            },
          ],
        },
      ],
    }),
  },
];
