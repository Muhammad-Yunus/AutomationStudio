import type { CustomInstructionDef, LadderProgramBlock, SymbolicLabel } from './ladderTypes.ts';

export interface AutomationProjectData {
  id?: string;
  name: string;
  plcModelId: string;
  factoryExtensionId: string;
  programBlocks: LadderProgramBlock[];
  labels: SymbolicLabel[];
  customInstructions: CustomInstructionDef[];
}

export const DEFAULT_LABELS: SymbolicLabel[] = [
  {
    address: 'X0',
    tagName: 'Start_PB',
    description: 'Start Pushbutton (NO)',
    pinBinding: 'Plant_Start_PB',
    dataType: 'BIT',
  },
  {
    address: 'X1',
    tagName: 'Stop_PB',
    description: 'Stop Pushbutton (NC, 1=Idle, 0=Pressed)',
    pinBinding: 'Plant_Stop_PB',
    dataType: 'BIT',
  },
  {
    address: 'X2',
    tagName: 'Sensor_A',
    description: 'Photoelectric Dosing Sensor (Station A)',
    pinBinding: 'PhotoEye_Dosing_A',
    dataType: 'BIT',
  },
  {
    address: 'X3',
    tagName: 'Sensor_B',
    description: 'Photoelectric Vision Reject Sensor (Station B)',
    pinBinding: 'PhotoEye_Reject_B',
    dataType: 'BIT',
  },
  {
    address: 'X4',
    tagName: 'E_Stop_OK',
    description: 'Safety Relay E-Stop Loop Healthy (NC, 1=Safe, 0=Trip)',
    pinBinding: 'Safety_EStop_Loop',
    dataType: 'BIT',
  },
  {
    address: 'X5',
    tagName: 'Thermal_OL',
    description: 'Motor M1 Thermal Overload Trip (0=Healthy, 1=Trip)',
    pinBinding: 'Motor_M1_OL_Fault',
    dataType: 'BIT',
  },
  {
    address: 'X6',
    tagName: 'Sorted_Pulse',
    description: 'Exit Chute Optical Part Count Sensor',
    pinBinding: 'PhotoEye_Exit_Count',
    dataType: 'BIT',
  },
  {
    address: 'X7',
    tagName: 'Tank_Low_Lvl',
    description: 'Dosing Tank Low Level Float Switch',
    pinBinding: 'Tank_Level_Low',
    dataType: 'BIT',
  },
  {
    address: 'Y0',
    tagName: 'Motor_M1',
    description: 'Main Conveyor Belt Drive Motor Contactor',
    pinBinding: 'Conveyor_Belt_M1',
    dataType: 'BIT',
  },
  {
    address: 'Y1',
    tagName: 'ElectroValve',
    description: 'Station A Liquid Dosing Solenoid Valve',
    pinBinding: 'Dosing_Solenoid_Y1',
    dataType: 'BIT',
  },
  {
    address: 'Y2',
    tagName: 'Reject_Pusher',
    description: 'Station B Pneumatic Reject Diverter Cylinder',
    pinBinding: 'Pneumatic_Sorter_Y2',
    dataType: 'BIT',
  },
  {
    address: 'Y3',
    tagName: 'Fault_Beacon',
    description: 'Stack Light Red Fault & Alarm Horn',
    pinBinding: 'Alarm_Stack_Red',
    dataType: 'BIT',
  },
  {
    address: 'Y4',
    tagName: 'Run_Beacon',
    description: 'Stack Light Green Line Running Indicator',
    pinBinding: 'Run_Stack_Green',
    dataType: 'BIT',
  },
  {
    address: 'T0',
    tagName: 'Dosing_Tmr',
    description: 'Station A Dosing Delay Timer (100ms base)',
    dataType: 'TIMER',
  },
  {
    address: 'C0',
    tagName: 'Sorted_Count',
    description: 'Total Sorted Tote Counter',
    dataType: 'COUNTER',
  },
  {
    address: 'D10',
    tagName: 'VFD_Speed_Hz',
    description: 'Conveyor VFD Frequency Reference (0.01 Hz)',
    pinBinding: 'VFD_Speed_Reference',
    dataType: 'WORD',
  },
];

export const DEFAULT_PROGRAM_BLOCKS: LadderProgramBlock[] = [
  {
    id: 'blk-main-ob1',
    name: 'MAIN_OB1',
    language: 'LD',
    rungs: [
      {
        id: 'rung-0000',
        number: '0000',
        comment: 'Motor M1 3-Wire Seal-In Circuit with NC Stop (X1), E-Stop (X4) & Overload (X5)',
        chain: [
          {
            id: 'par-0000',
            kind: 'parallel',
            branches: [
              [
                {
                  id: 'n-0000-x0',
                  kind: 'instruction',
                  opcode: 'LD',
                  address: 'X0',
                },
              ],
              [
                {
                  id: 'n-0000-y0-latch',
                  kind: 'instruction',
                  opcode: 'LD',
                  address: 'Y0',
                },
              ],
            ],
          },
          {
            id: 'n-0000-x1',
            kind: 'instruction',
            opcode: 'LD',
            address: 'X1',
          },
          {
            id: 'n-0000-x4',
            kind: 'instruction',
            opcode: 'LD',
            address: 'X4',
          },
          {
            id: 'n-0000-x5',
            kind: 'instruction',
            opcode: 'LDI',
            address: 'X5',
          },
          {
            id: 'n-0000-y0-out',
            kind: 'instruction',
            opcode: 'OUT',
            address: 'Y0',
          },
        ],
      },
      {
        id: 'rung-0001',
        number: '0001',
        comment: 'Station A Liquid Dosing Control — Activated by Sensor_A (X2) + Timer T0 (0.3s)',
        chain: [
          {
            id: 'n-0001-y0',
            kind: 'instruction',
            opcode: 'LD',
            address: 'Y0',
          },
          {
            id: 'n-0001-x2',
            kind: 'instruction',
            opcode: 'LD',
            address: 'X2',
          },
          {
            id: 'n-0001-t0',
            kind: 'instruction',
            opcode: 'TON',
            address: 'T0',
            preset: 'K3',
          },
          {
            id: 'n-0001-y1',
            kind: 'instruction',
            opcode: 'OUT',
            address: 'Y1',
          },
        ],
      },
      {
        id: 'rung-0002',
        number: '0002',
        comment: 'Station B Pneumatic Reject Sorter — Triggered by Orange Tote at Sensor_B (X3)',
        chain: [
          {
            id: 'n-0002-y0',
            kind: 'instruction',
            opcode: 'LD',
            address: 'Y0',
          },
          {
            id: 'n-0002-x3',
            kind: 'instruction',
            opcode: 'LD',
            address: 'X3',
          },
          {
            id: 'n-0002-y2',
            kind: 'instruction',
            opcode: 'OUT',
            address: 'Y2',
          },
        ],
      },
      {
        id: 'rung-0003',
        number: '0003',
        comment: 'Green Run Stack Beacon (Y4) Active While Conveyor Drive Running',
        chain: [
          {
            id: 'n-0003-y0',
            kind: 'instruction',
            opcode: 'LD',
            address: 'Y0',
          },
          {
            id: 'n-0003-y4',
            kind: 'instruction',
            opcode: 'OUT',
            address: 'Y4',
          },
        ],
      },
      {
        id: 'rung-0004',
        number: '0004',
        comment: 'Thermal Overload Fault Alarm Stack Beacon (Y3)',
        chain: [
          {
            id: 'n-0004-x5',
            kind: 'instruction',
            opcode: 'LD',
            address: 'X5',
          },
          {
            id: 'n-0004-y3',
            kind: 'instruction',
            opcode: 'OUT',
            address: 'Y3',
          },
        ],
      },
    ],
  },
  {
    id: 'blk-vfd-rs485',
    name: 'VFD_RS485',
    language: 'LD',
    rungs: [
      {
        id: 'rung-vfd-0000',
        number: '0000',
        comment: 'Conveyor VFD Nominal Frequency Reference (MOV K3000 -> D10)',
        chain: [
          {
            id: 'n-vfd-y0-0',
            kind: 'instruction',
            opcode: 'LD',
            address: 'Y0',
          },
          {
            id: 'n-vfd-mov',
            kind: 'instruction',
            opcode: 'MOV',
            address: 'K3000',
            operand2: 'D10',
          },
        ],
      },
      {
        id: 'rung-vfd-0001',
        number: '0001',
        comment: 'Modbus RTU RS-485 Ch1 Poll to VFD Drive (ADPRW)',
        chain: [
          {
            id: 'n-vfd-y0-1',
            kind: 'instruction',
            opcode: 'LD',
            address: 'Y0',
          },
          {
            id: 'n-vfd-adprw',
            kind: 'instruction',
            opcode: 'ADPRW',
            address: 'D10',
            preset: 'H01',
            operand2: 'H06',
          },
        ],
      },
      {
        id: 'rung-vfd-0002',
        number: '0002',
        comment: 'Sorted Tote Production Counter (CTU C0 K100)',
        chain: [
          {
            id: 'n-vfd-x6',
            kind: 'instruction',
            opcode: 'LDP',
            address: 'X6',
          },
          {
            id: 'n-vfd-c0',
            kind: 'instruction',
            opcode: 'CTU',
            address: 'C0',
            preset: 'K100',
          },
        ],
      },
    ],
  },
];

export function createDefaultProject(): AutomationProjectData {
  return {
    name: 'Batching_Line01.plcproj',
    plcModelId: 'fx5u-32mr-es',
    factoryExtensionId: 'sorting-dosing-plant',
    programBlocks: structuredClone(DEFAULT_PROGRAM_BLOCKS),
    labels: structuredClone(DEFAULT_LABELS),
    customInstructions: [],
  };
}
