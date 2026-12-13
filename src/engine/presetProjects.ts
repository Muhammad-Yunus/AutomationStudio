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

const cloneLabels = (extra: SymbolicLabel[] = []): SymbolicLabel[] => [
  ...structuredClone(DEFAULT_LABELS),
  ...extra,
];

export const PRESET_PROJECTS: PresetProjectSpec[] = [
  // 1. Basic: Direct Seal-In Starter
  {
    id: 'preset-01-conveyor-seal-in',
    code: '01',
    title: 'Conveyor Motor Seal-In & Safety Interlock',
    difficulty: 'Basic',
    category: 'Conveyor Control',
    factoryExtensionId: 'sorting-dosing-plant',
    factoryName: 'Sorting & Dosing Plant 3D',
    plcModelId: 'fx5u-32mr-es',
    summary: 'Three-wire motor starter with Start/Stop pushbuttons, hardwired E-Stop loop check, thermal overload trip alarm, and run indicator.',
    featuredOpcodes: ['LD', 'LDI', 'OR', 'OUT'],
    buildProject: () => ({
      name: '01_Conveyor_SealIn_Basic.plcproj',
      plcModelId: 'fx5u-32mr-es',
      factoryExtensionId: 'sorting-dosing-plant',
      labels: cloneLabels(),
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
              comment: 'Motor M1 3-Wire Seal-In Circuit with NC Stop & E-Stop Healthy',
              chain: [
                {
                  id: 'par-01-start',
                  kind: 'parallel',
                  branches: [
                    [{ id: 'n01-x0', kind: 'instruction', opcode: 'LD', address: 'X0' }],
                    [{ id: 'n01-y0-seal', kind: 'instruction', opcode: 'LD', address: 'Y0' }],
                  ],
                },
                { id: 'n01-x1', kind: 'instruction', opcode: 'LDI', address: 'X1' },
                { id: 'n01-x4', kind: 'instruction', opcode: 'LD', address: 'X4' },
                { id: 'n01-x5', kind: 'instruction', opcode: 'LDI', address: 'X5' },
                { id: 'n01-y0', kind: 'instruction', opcode: 'OUT', address: 'Y0' },
              ],
            },
            {
              id: 'r01-0001',
              number: '0001',
              comment: 'Green Stack Light Indicator while Conveyor Drive Active',
              chain: [
                { id: 'n01-y0-run', kind: 'instruction', opcode: 'LD', address: 'Y0' },
                { id: 'n01-y4', kind: 'instruction', opcode: 'OUT', address: 'Y4' },
              ],
            },
            {
              id: 'r01-0002',
              number: '0002',
              comment: 'Thermal Overload Fault Alarm Stack Beacon (Y3)',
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

  // 2. Basic: Batch Counter Auto-Stop
  {
    id: 'preset-02-batch-counter',
    code: '02',
    title: 'Batch Tote Counter & Auto-Stop Line',
    difficulty: 'Basic',
    category: 'Counting & Batching',
    factoryExtensionId: 'sorting-dosing-plant',
    factoryName: 'Sorting & Dosing Plant 3D',
    plcModelId: 'fx5u-32mr-es',
    summary: 'Counts exiting totes on X6 with rising-edge CTU (K5 target), halts belt automatically upon completion, and resets cleanly on Start.',
    featuredOpcodes: ['LDP', 'CTU', 'RST', 'OUT'],
    buildProject: () => ({
      name: '02_Batch_Counter_AutoStop.plcproj',
      plcModelId: 'fx5u-32mr-es',
      factoryExtensionId: 'sorting-dosing-plant',
      labels: cloneLabels([{ address: 'M0', tagName: 'Batch_Done', description: '5-Piece Batch Target Reached', dataType: 'BIT' }]),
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
              comment: 'Reset Batch Counter C0 on Fresh Start Pushbutton Edge',
              chain: [
                { id: 'n02-x0-rst', kind: 'instruction', opcode: 'LDP', address: 'X0' },
                { id: 'n02-c0-rst', kind: 'instruction', opcode: 'RST', address: 'C0' },
              ],
            },
            {
              id: 'r02-0001',
              number: '0001',
              comment: 'Conveyor Run Latch — Automatically Stops when C0 Batch Target Done',
              chain: [
                {
                  id: 'par-02-run',
                  kind: 'parallel',
                  branches: [
                    [{ id: 'n02-x0', kind: 'instruction', opcode: 'LD', address: 'X0' }],
                    [{ id: 'n02-y0-seal', kind: 'instruction', opcode: 'LD', address: 'Y0' }],
                  ],
                },
                { id: 'n02-x1', kind: 'instruction', opcode: 'LDI', address: 'X1' },
                { id: 'n02-x4', kind: 'instruction', opcode: 'LD', address: 'X4' },
                { id: 'n02-c0-nc', kind: 'instruction', opcode: 'LDI', address: 'C0' },
                { id: 'n02-y0', kind: 'instruction', opcode: 'OUT', address: 'Y0' },
              ],
            },
            {
              id: 'r02-0002',
              number: '0002',
              comment: 'Exit Photoeye Rising Edge (X6) Increments Up-Counter C0 (Target K5)',
              chain: [
                { id: 'n02-x6', kind: 'instruction', opcode: 'LDP', address: 'X6' },
                { id: 'n02-c0', kind: 'instruction', opcode: 'CTU', address: 'C0', preset: 'K5' },
              ],
            },
            {
              id: 'r02-0003',
              number: '0003',
              comment: 'Batch Complete Status Coil (M0 -> Stack Light Y4)',
              chain: [
                { id: 'n02-c0-q', kind: 'instruction', opcode: 'LD', address: 'C0' },
                { id: 'n02-y4', kind: 'instruction', opcode: 'OUT', address: 'Y4' },
              ],
            },
          ],
        },
      ],
    }),
  },

  // 3. Basic: Timed Dosing Station
  {
    id: 'preset-03-dosing-timer',
    code: '03',
    title: 'Timed Liquid Dosing & Valve Pulse',
    difficulty: 'Basic',
    category: 'Dosing & Filling',
    factoryExtensionId: 'sorting-dosing-plant',
    factoryName: 'Sorting & Dosing Plant 3D',
    plcModelId: 'fx5u-32mr-es',
    summary: 'Uses On-Delay (TON) and Fixed-Pulse (TP) IEC timers to wait for tote centering under Station A before metering liquid via Y1.',
    featuredOpcodes: ['TON', 'TP', 'LDP', 'OUT'],
    buildProject: () => ({
      name: '03_Dosing_Timer_StationA.plcproj',
      plcModelId: 'fx5u-32mr-es',
      factoryExtensionId: 'sorting-dosing-plant',
      labels: cloneLabels([{ address: 'T1', tagName: 'Valve_Pulse', description: 'Fixed 0.8s Solenoid Open Pulse', dataType: 'TIMER' }]),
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
              comment: 'Conveyor Drive Seal-In Latch with Safety Interlock',
              chain: [
                {
                  id: 'par-03-m1',
                  kind: 'parallel',
                  branches: [
                    [{ id: 'n03-x0', kind: 'instruction', opcode: 'LD', address: 'X0' }],
                    [{ id: 'n03-y0-l', kind: 'instruction', opcode: 'LD', address: 'Y0' }],
                  ],
                },
                { id: 'n03-x1', kind: 'instruction', opcode: 'LDI', address: 'X1' },
                { id: 'n03-x4', kind: 'instruction', opcode: 'LD', address: 'X4' },
                { id: 'n03-y0', kind: 'instruction', opcode: 'OUT', address: 'Y0' },
              ],
            },
            {
              id: 'r03-0001',
              number: '0001',
              comment: 'Centering Debounce (TON T0 K3) -> Fixed Dosing Pulse (TP T1 K8)',
              chain: [
                { id: 'n03-y0-chk', kind: 'instruction', opcode: 'LD', address: 'Y0' },
                { id: 'n03-x2', kind: 'instruction', opcode: 'LD', address: 'X2' },
                { id: 'n03-t0', kind: 'instruction', opcode: 'TON', address: 'T0', preset: 'K3' },
                { id: 'n03-t1', kind: 'instruction', opcode: 'TP', address: 'T1', preset: 'K8' },
              ],
            },
            {
              id: 'r03-0002',
              number: '0002',
              comment: 'Energize Liquid Dosing ElectroValve (Y1) During Pulse T1',
              chain: [
                { id: 'n03-t1-q', kind: 'instruction', opcode: 'LD', address: 'T1' },
                { id: 'n03-y1', kind: 'instruction', opcode: 'OUT', address: 'Y1' },
              ],
            },
            {
              id: 'r03-0003',
              number: '0003',
              comment: 'Thermal Overload Alarm Output (Y3)',
              chain: [
                { id: 'n03-x5', kind: 'instruction', opcode: 'LD', address: 'X5' },
                { id: 'n03-y3', kind: 'instruction', opcode: 'OUT', address: 'Y3' },
              ],
            },
          ],
        },
      ],
    }),
  },

  // 4. Intermediate: Dual-Station Sorting & Dosing (Default Factory Cell)
  {
    id: 'preset-04-sorting-dosing-line',
    code: '04',
    title: 'Dual-Station Sorting, Dosing & Modbus VFD',
    difficulty: 'Intermediate',
    category: 'Sorting & Vision',
    factoryExtensionId: 'sorting-dosing-plant',
    factoryName: 'Sorting & Dosing Plant 3D',
    plcModelId: 'fx5u-32mr-es',
    summary: 'Complete dual-station batching cell combining timed dosing, pneumatic color-reject diversion, RS-485 Modbus VFD speed control, and exit counting.',
    featuredOpcodes: ['TON', 'MOV', 'ADPRW', 'CTU'],
    buildProject: () => ({
      name: '04_Batching_Line01.plcproj',
      plcModelId: 'fx5u-32mr-es',
      factoryExtensionId: 'sorting-dosing-plant',
      programBlocks: structuredClone(DEFAULT_PROGRAM_BLOCKS),
      labels: structuredClone(DEFAULT_LABELS),
      customInstructions: [],
    }),
  },

  // 5. Intermediate: Dual-Speed VFD Slow-Down During Dosing
  {
    id: 'preset-05-dualspeed-vfd-line',
    code: '05',
    title: 'Dual-Speed VFD Ramp & Cycle Counter',
    difficulty: 'Intermediate',
    category: 'VFD Motion & Comms',
    factoryExtensionId: 'sorting-dosing-plant',
    factoryName: 'Sorting & Dosing Plant 3D',
    plcModelId: 'fx5u-32mr-es',
    summary: 'Dynamically switches VFD frequency between 45.0 Hz transport and 18.0 Hz precision dosing speed using MOV + ADPRW Modbus RTU + INC register tally.',
    featuredOpcodes: ['MOV', 'ADPRW', 'INC', 'LDI'],
    buildProject: () => ({
      name: '05_DualSpeed_VFD_RS485_Line.plcproj',
      plcModelId: 'fx5u-32mr-es',
      factoryExtensionId: 'sorting-dosing-plant',
      labels: cloneLabels([
        { address: 'D2', tagName: 'Dose_Cycles', description: 'Total Dosing Valve Activations', dataType: 'WORD' },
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
              comment: 'Main Conveyor Motor Seal-In & E-Stop Interlock',
              chain: [
                {
                  id: 'par-05-m1',
                  kind: 'parallel',
                  branches: [
                    [{ id: 'n05-x0', kind: 'instruction', opcode: 'LD', address: 'X0' }],
                    [{ id: 'n05-y0-l', kind: 'instruction', opcode: 'LD', address: 'Y0' }],
                  ],
                },
                { id: 'n05-x1', kind: 'instruction', opcode: 'LDI', address: 'X1' },
                { id: 'n05-x4', kind: 'instruction', opcode: 'LD', address: 'X4' },
                { id: 'n05-y0', kind: 'instruction', opcode: 'OUT', address: 'Y0' },
              ],
            },
            {
              id: 'r05-0001',
              number: '0001',
              comment: 'High-Speed Belt Reference (45.0 Hz) When No Tote in Dosing Zone',
              chain: [
                { id: 'n05-y0-hi', kind: 'instruction', opcode: 'LD', address: 'Y0' },
                { id: 'n05-x2-ni', kind: 'instruction', opcode: 'LDI', address: 'X2' },
                { id: 'n05-mov-hi', kind: 'instruction', opcode: 'MOV', address: 'K4500', operand2: 'D10' },
              ],
            },
            {
              id: 'r05-0002',
              number: '0002',
              comment: 'Precision Dosing Slow-Down Speed (18.0 Hz) at Station A Sensor',
              chain: [
                { id: 'n05-y0-lo', kind: 'instruction', opcode: 'LD', address: 'Y0' },
                { id: 'n05-x2-lo', kind: 'instruction', opcode: 'LD', address: 'X2' },
                { id: 'n05-mov-lo', kind: 'instruction', opcode: 'MOV', address: 'K1800', operand2: 'D10' },
              ],
            },
            {
              id: 'r05-0003',
              number: '0003',
              comment: 'Station A Dosing Solenoid (Y1) + Cycle Register Increment (INC D2)',
              chain: [
                { id: 'n05-y0-d', kind: 'instruction', opcode: 'LD', address: 'Y0' },
                { id: 'n05-x2-d', kind: 'instruction', opcode: 'LD', address: 'X2' },
                { id: 'n05-y1', kind: 'instruction', opcode: 'OUT', address: 'Y1' },
              ],
            },
            {
              id: 'r05-0004',
              number: '0004',
              comment: 'Increment Dose Cycle Word Register D2 on Rising Solenoid Pulse',
              chain: [
                { id: 'n05-y1-p', kind: 'instruction', opcode: 'LDP', address: 'Y1' },
                { id: 'n05-inc-d2', kind: 'instruction', opcode: 'INC', address: 'D2' },
              ],
            },
            {
              id: 'r05-0005',
              number: '0005',
              comment: 'Orange Tote Reject Pusher (Y2) & RS-485 Modbus RTU Command Write',
              chain: [
                { id: 'n05-y0-r', kind: 'instruction', opcode: 'LD', address: 'Y0' },
                { id: 'n05-x3', kind: 'instruction', opcode: 'LD', address: 'X3' },
                { id: 'n05-y2', kind: 'instruction', opcode: 'OUT', address: 'Y2' },
              ],
            },
            {
              id: 'r05-0006',
              number: '0006',
              comment: 'Modbus RTU Ch1 Drive Poll (ADPRW D10)',
              chain: [
                { id: 'n05-y0-c', kind: 'instruction', opcode: 'LD', address: 'Y0' },
                { id: 'n05-adprw', kind: 'instruction', opcode: 'ADPRW', address: 'D10', preset: 'H01', operand2: 'H06' },
              ],
            },
          ],
        },
      ],
    }),
  },

  // 6. Intermediate: High-Speed Bottling & Cap Inspection
  {
    id: 'preset-06-bottling-cap-inspect',
    code: '06',
    title: 'High-Speed Bottling & Cap Defect Line',
    difficulty: 'Intermediate',
    category: 'Bottling & Packaging',
    factoryExtensionId: 'bottling-fill-line',
    factoryName: 'Bottling & Cap Inspection Line 3D',
    plcModelId: 'fx5u-32mr-es',
    summary: 'High-speed bottle filling with fixed TP nozzle pulse, TOF extended diverter stroke for missing-cap bottles, and SPD exit throughput telemetry.',
    featuredOpcodes: ['TP', 'TOF', 'SPD', 'CTU'],
    buildProject: () => ({
      name: '06_HighSpeed_Bottling_CapInspect.plcproj',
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
        { address: 'D10', tagName: 'VFD_Speed_Hz', description: 'Bottling Speed Reference', pinBinding: 'VFD_Speed_Reference', dataType: 'WORD' },
        { address: 'D30', tagName: 'Line_BPM', description: 'High-Speed Pulse Density Rate', dataType: 'WORD' },
        { address: 'C0', tagName: 'Case_Count', description: '24-Bottle Case Counter', dataType: 'COUNTER' },
      ],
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
              comment: 'Bottling Conveyor Drive Latch & Safety Loop',
              chain: [
                {
                  id: 'par-06-m1',
                  kind: 'parallel',
                  branches: [
                    [{ id: 'n06-x0', kind: 'instruction', opcode: 'LD', address: 'X0' }],
                    [{ id: 'n06-y0-l', kind: 'instruction', opcode: 'LD', address: 'Y0' }],
                  ],
                },
                { id: 'n06-x1', kind: 'instruction', opcode: 'LDI', address: 'X1' },
                { id: 'n06-x4', kind: 'instruction', opcode: 'LD', address: 'X4' },
                { id: 'n06-y0', kind: 'instruction', opcode: 'OUT', address: 'Y0' },
              ],
            },
            {
              id: 'r06-0001',
              number: '0001',
              comment: 'Fixed-Time Liquid Fill Pulse (TP T0 K6) -> Fill Head Solenoid Y1',
              chain: [
                { id: 'n06-y0-f', kind: 'instruction', opcode: 'LD', address: 'Y0' },
                { id: 'n06-x2', kind: 'instruction', opcode: 'LD', address: 'X2' },
                { id: 'n06-t0', kind: 'instruction', opcode: 'TP', address: 'T0', preset: 'K6' },
                { id: 'n06-y1', kind: 'instruction', opcode: 'OUT', address: 'Y1' },
              ],
            },
            {
              id: 'r06-0002',
              number: '0002',
              comment: 'Extended Pneumatic Reject Arm Hold (TOF T1 K4) on Missing Cap',
              chain: [
                { id: 'n06-y0-r', kind: 'instruction', opcode: 'LD', address: 'Y0' },
                { id: 'n06-x3', kind: 'instruction', opcode: 'LD', address: 'X3' },
                { id: 'n06-t1', kind: 'instruction', opcode: 'TOF', address: 'T1', preset: 'K4' },
                { id: 'n06-y2', kind: 'instruction', opcode: 'OUT', address: 'Y2' },
              ],
            },
            {
              id: 'r06-0003',
              number: '0003',
              comment: 'High-Speed Bottle Throughput (SPD X6 -> D30) & 24-Bottle Case Counter',
              chain: [
                { id: 'n06-y0-s', kind: 'instruction', opcode: 'LD', address: 'Y0' },
                { id: 'n06-spd', kind: 'instruction', opcode: 'SPD', address: 'X6', preset: 'K1000', operand2: 'D30' },
              ],
            },
            {
              id: 'r06-0004',
              number: '0004',
              comment: '24-Bottle Case Production Counter (CTU C0 K24)',
              chain: [
                { id: 'n06-x6-c', kind: 'instruction', opcode: 'LDP', address: 'X6' },
                { id: 'n06-c0', kind: 'instruction', opcode: 'CTU', address: 'C0', preset: 'K24' },
              ],
            },
          ],
        },
      ],
    }),
  },

  // 7. Intermediate: 3-Axis Gantry Pick & Place Palletizer
  {
    id: 'preset-07-gantry-pick-place',
    code: '07',
    title: '3-Axis Gantry Pick & Place Palletizer',
    difficulty: 'Intermediate',
    category: 'Robotics & Palletizing',
    factoryExtensionId: 'pick-place-palletizer',
    factoryName: 'Gantry Pick & Place Palletizer 3D',
    plcModelId: 'fx5u-32mr-es',
    summary: 'Sequential SFC-style Ladder step state machine (M0–M2) orchestrating infeed belt, Z-axis vacuum gripper, X-bridge shuttle, and pallet counter.',
    featuredOpcodes: ['SET', 'ZRST', 'TON', 'CTU'],
    buildProject: () => ({
      name: '07_Gantry_PickPlace_Palletizer.plcproj',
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
        { address: 'M0', tagName: 'Auto_Run', description: 'Cell Automatic Cycle Active', dataType: 'BIT' },
        { address: 'M1', tagName: 'Step_Grip', description: 'Step 1: Z-Grip Part at Infeed', dataType: 'BIT' },
        { address: 'M2', tagName: 'Step_Carry', description: 'Step 2: X-Traverse to Pallet', dataType: 'BIT' },
        { address: 'C0', tagName: 'Pallet_Cnt', description: 'Crates Placed onto Pallet', dataType: 'COUNTER' },
      ],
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
              comment: 'Cell Automatic Cycle Seal-In (M0) with Safety Light Curtain',
              chain: [
                {
                  id: 'par-07-auto',
                  kind: 'parallel',
                  branches: [
                    [{ id: 'n07-x0', kind: 'instruction', opcode: 'LD', address: 'X0' }],
                    [{ id: 'n07-m0-l', kind: 'instruction', opcode: 'LD', address: 'M0' }],
                  ],
                },
                { id: 'n07-x1', kind: 'instruction', opcode: 'LDI', address: 'X1' },
                { id: 'n07-x4', kind: 'instruction', opcode: 'LD', address: 'X4' },
                { id: 'n07-m0', kind: 'instruction', opcode: 'OUT', address: 'M0' },
              ],
            },
            {
              id: 'r07-0001',
              number: '0001',
              comment: 'Run Infeed Belt (Y0) While Auto Active and No Part Blocked in Pick Zone',
              chain: [
                { id: 'n07-m0-b', kind: 'instruction', opcode: 'LD', address: 'M0' },
                { id: 'n07-m2-ni', kind: 'instruction', opcode: 'LDI', address: 'M2' },
                { id: 'n07-y0', kind: 'instruction', opcode: 'OUT', address: 'Y0' },
              ],
            },
            {
              id: 'r07-0002',
              number: '0002',
              comment: 'Step 1: Latch Z-Grip (M1) When Part Arrives & Bridge Is Home',
              chain: [
                { id: 'n07-m0-s1', kind: 'instruction', opcode: 'LD', address: 'M0' },
                { id: 'n07-x2-s1', kind: 'instruction', opcode: 'LD', address: 'X2' },
                { id: 'n07-x3-home', kind: 'instruction', opcode: 'LDI', address: 'X3' },
                { id: 'n07-m1-set', kind: 'instruction', opcode: 'SET', address: 'M1' },
              ],
            },
            {
              id: 'r07-0003',
              number: '0003',
              comment: 'Wait 0.6s for Vacuum Seal (TON T0 K6) -> Advance to X-Traverse Step (M2)',
              chain: [
                { id: 'n07-m1-t0', kind: 'instruction', opcode: 'LD', address: 'M1' },
                { id: 'n07-t0', kind: 'instruction', opcode: 'TON', address: 'T0', preset: 'K6' },
                { id: 'n07-m2-set', kind: 'instruction', opcode: 'SET', address: 'M2' },
              ],
            },
            {
              id: 'r07-0004',
              number: '0004',
              comment: 'Hold Vacuum Gripper (Y1) Throughout Grip & Traverse Steps (M1 OR M2)',
              chain: [
                {
                  id: 'par-07-vac',
                  kind: 'parallel',
                  branches: [
                    [{ id: 'n07-m1-v', kind: 'instruction', opcode: 'LD', address: 'M1' }],
                    [{ id: 'n07-m2-v', kind: 'instruction', opcode: 'LD', address: 'M2' }],
                  ],
                },
                { id: 'n07-y1', kind: 'instruction', opcode: 'OUT', address: 'Y1' },
              ],
            },
            {
              id: 'r07-0005',
              number: '0005',
              comment: 'Drive Gantry X-Shuttle (Y2) Over to Output Pallet During Step M2',
              chain: [
                { id: 'n07-m2-x', kind: 'instruction', opcode: 'LD', address: 'M2' },
                { id: 'n07-y2', kind: 'instruction', opcode: 'OUT', address: 'Y2' },
              ],
            },
            {
              id: 'r07-0006',
              number: '0006',
              comment: 'Over Pallet Settled (T1 K6) -> Release Vacuum & Zone Reset Cycle Bits (ZRST M1..M2)',
              chain: [
                { id: 'n07-m2-d', kind: 'instruction', opcode: 'LD', address: 'M2' },
                { id: 'n07-x3-d', kind: 'instruction', opcode: 'LD', address: 'X3' },
                { id: 'n07-t1', kind: 'instruction', opcode: 'TON', address: 'T1', preset: 'K6' },
                { id: 'n07-zrst', kind: 'instruction', opcode: 'ZRST', address: 'M1', operand2: 'M2' },
              ],
            },
            {
              id: 'r07-0007',
              number: '0007',
              comment: 'Count Completed Pallet Drops (CTU C0 K4)',
              chain: [
                { id: 'n07-x6-p', kind: 'instruction', opcode: 'LDP', address: 'X6' },
                { id: 'n07-c0-p', kind: 'instruction', opcode: 'CTU', address: 'C0', preset: 'K4' },
              ],
            },
          ],
        },
      ],
    }),
  },

  // 8. Advanced: Closed-Loop Analog Level SCL + PID Controller
  {
    id: 'preset-08-tank-pid-analog',
    code: '08',
    title: 'Closed-Loop Tank Level Analog SCL & PID',
    difficulty: 'Advanced',
    category: 'Process & PID',
    factoryExtensionId: 'process-tank-pid',
    factoryName: 'PID Reactor & Process Tank 3D',
    plcModelId: 'fx5u-32mr-es',
    summary: 'Real closed-loop analog reactor control: scales 12-bit tank level raw counts (D0) to 0–100% via SCL, regulates intake pump flow via PID toward 65% SP, and guards high-level drain.',
    featuredOpcodes: ['SCL', 'PID', 'LD_GT', 'OUT'],
    buildProject: () => ({
      name: '08_Tank_Level_Analog_SCL_PID.plcproj',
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
        { address: 'D0', tagName: 'Lvl_Raw_AI', description: '12-bit Level Transmitter (0..4000)', pinBinding: 'Analog_Level_Raw', dataType: 'WORD' },
        { address: 'D20', tagName: 'Lvl_Pct_PV', description: 'Scaled Tank Level (0..100%)', dataType: 'WORD' },
        { address: 'D10', tagName: 'Pump_PID_CV', description: 'PID Pump Flow Command (0..4000)', pinBinding: 'VFD_Speed_Reference', dataType: 'WORD' },
      ],
      customInstructions: [],
      programBlocks: [
        {
          id: 'blk-08-main',
          name: 'MAIN_OB1',
          language: 'LD',
          rungs: [
            {
              id: 'r08-0000',
              number: '0000',
              comment: 'Process Auto Mode Seal-In (Y0 Intake Pump Enable + E-Stop Check)',
              chain: [
                {
                  id: 'par-08-m1',
                  kind: 'parallel',
                  branches: [
                    [{ id: 'n08-x0', kind: 'instruction', opcode: 'LD', address: 'X0' }],
                    [{ id: 'n08-y0-l', kind: 'instruction', opcode: 'LD', address: 'Y0' }],
                  ],
                },
                { id: 'n08-x1', kind: 'instruction', opcode: 'LDI', address: 'X1' },
                { id: 'n08-x4', kind: 'instruction', opcode: 'LD', address: 'X4' },
                { id: 'n08-x5', kind: 'instruction', opcode: 'LDI', address: 'X5' },
                { id: 'n08-y0', kind: 'instruction', opcode: 'OUT', address: 'Y0' },
              ],
            },
            {
              id: 'r08-0001',
              number: '0001',
              comment: 'Scale FX5U Built-in Analog Ch1 (D0 0..4000 -> D20 0..100%)',
              chain: [
                { id: 'n08-y0-s', kind: 'instruction', opcode: 'LD', address: 'Y0' },
                { id: 'n08-scl', kind: 'instruction', opcode: 'SCL', address: 'D0', preset: 'K100', operand2: 'K4000', operand3: 'D20' },
              ],
            },
            {
              id: 'r08-0002',
              number: '0002',
              comment: 'Closed-Loop PID Controller Holding 65% Level Setpoint -> CV D10',
              chain: [
                { id: 'n08-y0-p', kind: 'instruction', opcode: 'LD', address: 'Y0' },
                { id: 'n08-pid', kind: 'instruction', opcode: 'PID', address: 'D20', preset: 'K65', operand2: 'K240', operand3: 'D10' },
              ],
            },
            {
              id: 'r08-0003',
              number: '0003',
              comment: 'Run Overhead Impeller Agitator (Y1) When Level Exceeds 20% Safe Depth',
              chain: [
                { id: 'n08-y0-a', kind: 'instruction', opcode: 'LD', address: 'Y0' },
                { id: 'n08-gt-20', kind: 'instruction', opcode: 'LD_GT', address: 'D20', preset: 'K20' },
                { id: 'n08-y1', kind: 'instruction', opcode: 'OUT', address: 'Y1' },
              ],
            },
            {
              id: 'r08-0004',
              number: '0004',
              comment: 'High-Level Relief Drain Valve (Y2) Above 80% Reactor Fill',
              chain: [
                { id: 'n08-gt-80', kind: 'instruction', opcode: 'LD_GT', address: 'D20', preset: 'K80' },
                { id: 'n08-y2', kind: 'instruction', opcode: 'OUT', address: 'Y2' },
              ],
            },
            {
              id: 'r08-0005',
              number: '0005',
              comment: 'Reactor High-Level or Pump Overload Alarm Beacon (Y3)',
              chain: [
                {
                  id: 'par-08-alm',
                  kind: 'parallel',
                  branches: [
                    [{ id: 'n08-x3-hi', kind: 'instruction', opcode: 'LD', address: 'X3' }],
                    [{ id: 'n08-x5-ol', kind: 'instruction', opcode: 'LD', address: 'X5' }],
                  ],
                },
                { id: 'n08-y3', kind: 'instruction', opcode: 'OUT', address: 'Y3' },
              ],
            },
          ],
        },
      ],
    }),
  },

  // 9. Advanced: Conveyor Jam Watchdog (TONR) & VFD Zone Window Compare (ZCP)
  {
    id: 'preset-09-jam-watchdog-zcp',
    code: '09',
    title: 'Conveyor Jam Watchdog (TONR) & Zone Compare',
    difficulty: 'Advanced',
    category: 'Diagnostics & Safety',
    factoryExtensionId: 'sorting-dosing-plant',
    factoryName: 'Sorting & Dosing Plant 3D',
    plcModelId: 'fx5u-32mr-es',
    summary: 'Uses retentive accumulating timer TONR to detect stalled totes in Station A, ZCP to supervise VFD speed band, and ZRST fault recovery.',
    featuredOpcodes: ['TONR', 'ZCP', 'CMP', 'ZRST'],
    buildProject: () => ({
      name: '09_Jam_Watchdog_TONR_ZoneCompare.plcproj',
      plcModelId: 'fx5u-32mr-es',
      factoryExtensionId: 'sorting-dosing-plant',
      labels: cloneLabels([
        { address: 'T3', tagName: 'Jam_Accum', description: 'Retentive Sensor Dwell Jam Timer', dataType: 'TIMER' },
        { address: 'M3', tagName: 'Jam_Fault', description: 'Latched Conveyor Jam Condition', dataType: 'BIT' },
        { address: 'M31', tagName: 'VFD_In_Band', description: 'VFD Frequency Within 15-35 Hz Band', dataType: 'BIT' },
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
              comment: 'Reset Jam Fault & Retentive Watchdog on Operator Start Edge (X0)',
              chain: [
                { id: 'n09-x0-rst', kind: 'instruction', opcode: 'LDP', address: 'X0' },
                { id: 'n09-rst-t3', kind: 'instruction', opcode: 'RST', address: 'T3' },
              ],
            },
            {
              id: 'r09-0001',
              number: '0001',
              comment: 'Clear Latched Fault Flags (ZRST M0..M3) on Start Pushbutton',
              chain: [
                { id: 'n09-x0-z', kind: 'instruction', opcode: 'LDP', address: 'X0' },
                { id: 'n09-zrst', kind: 'instruction', opcode: 'ZRST', address: 'M0', operand2: 'M3' },
              ],
            },
            {
              id: 'r09-0002',
              number: '0002',
              comment: 'Conveyor Drive Seal-In Blocked Automatically on Jam Fault (M3)',
              chain: [
                {
                  id: 'par-09-m1',
                  kind: 'parallel',
                  branches: [
                    [{ id: 'n09-x0', kind: 'instruction', opcode: 'LD', address: 'X0' }],
                    [{ id: 'n09-y0-l', kind: 'instruction', opcode: 'LD', address: 'Y0' }],
                  ],
                },
                { id: 'n09-x1', kind: 'instruction', opcode: 'LDI', address: 'X1' },
                { id: 'n09-x4', kind: 'instruction', opcode: 'LD', address: 'X4' },
                { id: 'n09-m3-ni', kind: 'instruction', opcode: 'LDI', address: 'M3' },
                { id: 'n09-y0', kind: 'instruction', opcode: 'OUT', address: 'Y0' },
              ],
            },
            {
              id: 'r09-0003',
              number: '0003',
              comment: 'Retentive Watchdog TONR T3 K50 — Accumulates Dwell at Sensor A (X2)',
              chain: [
                { id: 'n09-y0-j', kind: 'instruction', opcode: 'LD', address: 'Y0' },
                { id: 'n09-x2-j', kind: 'instruction', opcode: 'LD', address: 'X2' },
                { id: 'n09-tonr', kind: 'instruction', opcode: 'TONR', address: 'T3', preset: 'K50' },
                { id: 'n09-m3-set', kind: 'instruction', opcode: 'SET', address: 'M3' },
              ],
            },
            {
              id: 'r09-0004',
              number: '0004',
              comment: 'Zone Compare VFD Speed Window (1500..3500 -> M30..M32)',
              chain: [
                { id: 'n09-y0-z', kind: 'instruction', opcode: 'LD', address: 'Y0' },
                { id: 'n09-zcp', kind: 'instruction', opcode: 'ZCP', address: 'K1500', preset: 'K3500', operand2: 'D10', operand3: 'M30' },
              ],
            },
            {
              id: 'r09-0005',
              number: '0005',
              comment: 'Station A Dosing Valve & Station B Reject Sorter',
              chain: [
                { id: 'n09-y0-d', kind: 'instruction', opcode: 'LD', address: 'Y0' },
                { id: 'n09-x2-d', kind: 'instruction', opcode: 'LD', address: 'X2' },
                { id: 'n09-y1', kind: 'instruction', opcode: 'OUT', address: 'Y1' },
              ],
            },
            {
              id: 'r09-0006',
              number: '0006',
              comment: 'Stack Red Fault Lamp on Jam (M3) or Thermal Overload (X5)',
              chain: [
                {
                  id: 'par-09-flt',
                  kind: 'parallel',
                  branches: [
                    [{ id: 'n09-m3-a', kind: 'instruction', opcode: 'LD', address: 'M3' }],
                    [{ id: 'n09-x5-a', kind: 'instruction', opcode: 'LD', address: 'X5' }],
                  ],
                },
                { id: 'n09-y3', kind: 'instruction', opcode: 'OUT', address: 'Y3' },
              ],
            },
          ],
        },
      ],
    }),
  },

  // 10. Advanced: Multi-Block Smart Factory Cell (Ethernet + CC-Link + HSC + Bitwise)
  {
    id: 'preset-10-smart-factory-cell',
    code: '10',
    title: 'Smart Factory Cell — Multi-Block Ethernet & CC-Link',
    difficulty: 'Advanced',
    category: 'Enterprise Industrial Cell',
    factoryExtensionId: 'bottling-fill-line',
    factoryName: 'Bottling & Cap Inspection Line 3D',
    plcModelId: 'fx5u-32mr-es',
    summary: 'Full 3-program-block FX5U architecture (MAIN_OB1, ANALOG_HSC, ETH_TELEMETRY) integrating high-speed pulse density, register block transfers, bitwise status packing, CC-Link IE, and TCP socket telemetry.',
    featuredOpcodes: ['BMOV', 'FMOV', 'WOR', 'CCLINK', 'SPSOCSND'],
    buildProject: () => ({
      name: '10_Smart_Factory_Cell_Ethernet.plcproj',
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
        { address: 'D10', tagName: 'VFD_Speed', description: 'Conveyor VFD Reference', pinBinding: 'VFD_Speed_Reference', dataType: 'WORD' },
        { address: 'D20', tagName: 'Eth_Tx_Buf', description: 'Ethernet Socket TX Word 0', dataType: 'WORD' },
        { address: 'D30', tagName: 'Line_Rate', description: 'High-Speed Exit Rate', dataType: 'WORD' },
        { address: 'D40', tagName: 'CCLink_Out', description: 'CC-Link IE Remote Data', dataType: 'WORD' },
        { address: 'C0', tagName: 'Good_Qty', description: 'Total Bottled Count', dataType: 'COUNTER' },
        { address: 'C1', tagName: 'Reject_Qty', description: 'Total Missing Cap Rejects', dataType: 'COUNTER' },
      ],
      customInstructions: [],
      programBlocks: [
        {
          id: 'blk-10-main',
          name: 'MAIN_OB1',
          language: 'LD',
          rungs: [
            {
              id: 'r10-0000',
              number: '0000',
              comment: 'Master Cell Run Latch with Safety Loop & Overload Interlock',
              chain: [
                {
                  id: 'par-10-m1',
                  kind: 'parallel',
                  branches: [
                    [{ id: 'n10-x0', kind: 'instruction', opcode: 'LD', address: 'X0' }],
                    [{ id: 'n10-y0-l', kind: 'instruction', opcode: 'LD', address: 'Y0' }],
                  ],
                },
                { id: 'n10-x1', kind: 'instruction', opcode: 'LDI', address: 'X1' },
                { id: 'n10-x4', kind: 'instruction', opcode: 'LD', address: 'X4' },
                { id: 'n10-x5', kind: 'instruction', opcode: 'LDI', address: 'X5' },
                { id: 'n10-y0', kind: 'instruction', opcode: 'OUT', address: 'Y0' },
              ],
            },
            {
              id: 'r10-0001',
              number: '0001',
              comment: 'Bottle Filling Valve Control (TON T0 K3 -> Y1)',
              chain: [
                { id: 'n10-y0-f', kind: 'instruction', opcode: 'LD', address: 'Y0' },
                { id: 'n10-x2', kind: 'instruction', opcode: 'LD', address: 'X2' },
                { id: 'n10-t0', kind: 'instruction', opcode: 'TON', address: 'T0', preset: 'K3' },
                { id: 'n10-y1', kind: 'instruction', opcode: 'OUT', address: 'Y1' },
              ],
            },
            {
              id: 'r10-0002',
              number: '0002',
              comment: 'Missing Cap Vision Diverter (TOF T1 K4 -> Y2) + Reject Counter C1',
              chain: [
                { id: 'n10-y0-r', kind: 'instruction', opcode: 'LD', address: 'Y0' },
                { id: 'n10-x3', kind: 'instruction', opcode: 'LD', address: 'X3' },
                { id: 'n10-t1', kind: 'instruction', opcode: 'TOF', address: 'T1', preset: 'K4' },
                { id: 'n10-y2', kind: 'instruction', opcode: 'OUT', address: 'Y2' },
              ],
            },
            {
              id: 'r10-0003',
              number: '0003',
              comment: 'Shift Good Production (C0) & Defect Tally (C1)',
              chain: [
                { id: 'n10-x6', kind: 'instruction', opcode: 'LDP', address: 'X6' },
                { id: 'n10-c0', kind: 'instruction', opcode: 'CTU', address: 'C0', preset: 'K100' },
              ],
            },
            {
              id: 'r10-0004',
              number: '0004',
              comment: 'Increment Vision Defect Counter C1 on Reject Rising Edge',
              chain: [
                { id: 'n10-x3-c', kind: 'instruction', opcode: 'LDP', address: 'X3' },
                { id: 'n10-c1', kind: 'instruction', opcode: 'CTU', address: 'C1', preset: 'K20' },
              ],
            },
            {
              id: 'r10-0005',
              number: '0005',
              comment: 'Thermal Overload Fault Alarm Lamp (Y3)',
              chain: [
                { id: 'n10-x5-a', kind: 'instruction', opcode: 'LD', address: 'X5' },
                { id: 'n10-y3', kind: 'instruction', opcode: 'OUT', address: 'Y3' },
              ],
            },
          ],
        },
        {
          id: 'blk-10-hsc',
          name: 'ANALOG_HSC',
          language: 'LD',
          rungs: [
            {
              id: 'r10-h-0000',
              number: '0000',
              comment: 'Command High-Speed Bottling VFD Frequency (MOV K3600 -> D10)',
              chain: [
                { id: 'n10-y0-v', kind: 'instruction', opcode: 'LD', address: 'Y0' },
                { id: 'n10-mov-v', kind: 'instruction', opcode: 'MOV', address: 'K3600', operand2: 'D10' },
              ],
            },
            {
              id: 'r10-h-0001',
              number: '0001',
              comment: 'Measure Exit Conveyor Pulse Rate (SPD X6 -> D30)',
              chain: [
                { id: 'n10-y0-s', kind: 'instruction', opcode: 'LD', address: 'Y0' },
                { id: 'n10-spd', kind: 'instruction', opcode: 'SPD', address: 'X6', preset: 'K1000', operand2: 'D30' },
              ],
            },
            {
              id: 'r10-h-0002',
              number: '0002',
              comment: 'Clear Telemetry Staging Registers (FMOV K0 K4 -> D40) on Stop Edge',
              chain: [
                { id: 'n10-x1-p', kind: 'instruction', opcode: 'LDP', address: 'X1' },
                { id: 'n10-fmov', kind: 'instruction', opcode: 'FMOV', address: 'K0', preset: 'K4', operand2: 'D40' },
              ],
            },
          ],
        },
        {
          id: 'blk-10-eth',
          name: 'ETH_TELEMETRY',
          language: 'LD',
          rungs: [
            {
              id: 'r10-e-0000',
              number: '0000',
              comment: 'Pack Machine Status Word with Bitwise Mask (WOR D10 H0100 -> D20)',
              chain: [
                { id: 'n10-y0-w', kind: 'instruction', opcode: 'LD', address: 'Y0' },
                { id: 'n10-wor', kind: 'instruction', opcode: 'WOR', address: 'D10', preset: 'H0100', operand2: 'H0100', operand3: 'D20' },
              ],
            },
            {
              id: 'r10-e-0001',
              number: '0001',
              comment: 'RS-485 Modbus RTU VFD Sync (ADPRW) & CC-Link IE Field Refresh (CCLINK)',
              chain: [
                { id: 'n10-y0-c', kind: 'instruction', opcode: 'LD', address: 'Y0' },
                { id: 'n10-adprw', kind: 'instruction', opcode: 'ADPRW', address: 'D10', preset: 'H01', operand2: 'H06' },
              ],
            },
            {
              id: 'r10-e-0002',
              number: '0002',
              comment: 'Cyclic Remote Station Exchange on CC-Link IE Field Basic',
              chain: [
                { id: 'n10-y0-cc', kind: 'instruction', opcode: 'LD', address: 'Y0' },
                { id: 'n10-cclink', kind: 'instruction', opcode: 'CCLINK', address: 'D40', preset: 'K1', operand2: 'D50' },
              ],
            },
            {
              id: 'r10-e-0003',
              number: '0003',
              comment: 'Transmit Telemetry Frame Over 100BASE-TX TCP Socket (SPSOCSND D20)',
              chain: [
                { id: 'n10-y0-e', kind: 'instruction', opcode: 'LD', address: 'Y0' },
                { id: 'n10-eth', kind: 'instruction', opcode: 'SPSOCSND', address: 'D20', preset: 'K1' },
              ],
            },
          ],
        },
      ],
    }),
  },
];
