import type { FactoryIoTagSpec } from './factoryTypes.ts';

export type FactoryEnvironmentMode =
  | 'discrete_panel'
  | 'motor_bench'
  | 'conveyor_line'
  | 'process_cell';

export type FactoryComponentType =
  | 'pushbutton_no'
  | 'pushbutton_nc'
  | 'selector_switch'
  | 'estop_mushroom'
  | 'photoeye_sensor'
  | 'limit_switch'
  | 'level_sensor'
  | 'thermal_overload'
  | 'pilot_lamp'
  | 'stack_light'
  | 'buzzer_alarm'
  | 'relay_contactor'
  | 'conveyor_belt'
  | 'motor_3phase'
  | 'dosing_tank'
  | 'fill_head'
  | 'reject_pusher'
  | 'vision_camera'
  | 'stamping_press'
  | 'process_tank'
  | 'vfd_drive';

export type FactoryNodeColor = 'green' | 'red' | 'amber' | 'blue' | 'white' | 'slate';

export interface FactoryGraphNode {
  id: string;
  componentType: FactoryComponentType;
  label: string;
  ioTag: string;
  plcAddress: string;
  color?: FactoryNodeColor;
  normallyClosed?: boolean;
  xOffset?: number;
  zOffset?: number;
}

export interface FactoryGraphEdge {
  fromNodeId: string;
  toNodeId: string;
  relation:
    | 'INPUT_TO_PLC'
    | 'PLC_DRIVES_ACTUATOR'
    | 'INTERLOCKS'
    | 'SENSES_PROCESS'
    | 'DRIVES_REG';
  plcAddress?: string;
  description?: string;
}

export interface FactoryKnowledgeGraph {
  environmentMode: FactoryEnvironmentMode;
  nodes: FactoryGraphNode[];
  edges: FactoryGraphEdge[];
}

export interface CustomStationSpec {
  type: 'dosing_tank' | 'fill_head' | 'reject_pusher' | 'vision_camera' | 'stamping_press';
  xOffset: number;
  label?: string;
}

export interface CustomFactorySceneSpec {
  id: string;
  name: string;
  title: string;
  description: string;
  environmentMode?: FactoryEnvironmentMode;
  workpieceType?: 'tote' | 'bottle' | 'crate';
  conveyorLength?: number;
  stations?: CustomStationSpec[];
  knowledgeGraph?: FactoryKnowledgeGraph;
}

export interface ComponentCatalogEntry {
  type: FactoryComponentType;
  category: 'input' | 'sensor' | 'indicator' | 'actuator' | 'process' | 'drive';
  direction: FactoryIoTagSpec['direction'];
  defaultColor: FactoryNodeColor;
  normallyClosedDefault: boolean;
  description: string;
}

export const FACTORY_COMPONENT_CATALOG: Record<FactoryComponentType, ComponentCatalogEntry> = {
  pushbutton_no: {
    type: 'pushbutton_no',
    category: 'input',
    direction: 'SENSOR_OUT_TO_PLC_IN',
    defaultColor: 'green',
    normallyClosedDefault: false,
    description: 'Momentary NO Pushbutton (0=Idle, 1=Pressed)',
  },
  pushbutton_nc: {
    type: 'pushbutton_nc',
    category: 'input',
    direction: 'SENSOR_OUT_TO_PLC_IN',
    defaultColor: 'red',
    normallyClosedDefault: true,
    description: 'Momentary NC Stop Pushbutton (1=Idle, 0=Pressed)',
  },
  selector_switch: {
    type: 'selector_switch',
    category: 'input',
    direction: 'SENSOR_OUT_TO_PLC_IN',
    defaultColor: 'blue',
    normallyClosedDefault: false,
    description: 'Maintained 2-Position Selector Switch',
  },
  estop_mushroom: {
    type: 'estop_mushroom',
    category: 'input',
    direction: 'SENSOR_OUT_TO_PLC_IN',
    defaultColor: 'red',
    normallyClosedDefault: true,
    description: 'Latching Emergency Stop NC Loop (1=Safe, 0=Tripped)',
  },
  photoeye_sensor: {
    type: 'photoeye_sensor',
    category: 'sensor',
    direction: 'SENSOR_OUT_TO_PLC_IN',
    defaultColor: 'amber',
    normallyClosedDefault: false,
    description: 'Industrial Photoelectric Presence Sensor',
  },
  limit_switch: {
    type: 'limit_switch',
    category: 'sensor',
    direction: 'SENSOR_OUT_TO_PLC_IN',
    defaultColor: 'slate',
    normallyClosedDefault: false,
    description: 'Mechanical Roller Limit Switch',
  },
  level_sensor: {
    type: 'level_sensor',
    category: 'sensor',
    direction: 'SENSOR_OUT_TO_PLC_IN',
    defaultColor: 'blue',
    normallyClosedDefault: false,
    description: 'Tank Liquid Level Switch / Transmitter',
  },
  thermal_overload: {
    type: 'thermal_overload',
    category: 'sensor',
    direction: 'SENSOR_OUT_TO_PLC_IN',
    defaultColor: 'red',
    normallyClosedDefault: false,
    description: 'Thermal Overload Relay Trip (0=Healthy, 1=Fault)',
  },
  pilot_lamp: {
    type: 'pilot_lamp',
    category: 'indicator',
    direction: 'PLC_OUT_TO_ACTUATOR_IN',
    defaultColor: 'green',
    normallyClosedDefault: false,
    description: 'Panel-Mounted Illuminated Pilot Lamp',
  },
  stack_light: {
    type: 'stack_light',
    category: 'indicator',
    direction: 'PLC_OUT_TO_ACTUATOR_IN',
    defaultColor: 'amber',
    normallyClosedDefault: false,
    description: 'Tower Stack Indicator Lamp',
  },
  buzzer_alarm: {
    type: 'buzzer_alarm',
    category: 'indicator',
    direction: 'PLC_OUT_TO_ACTUATOR_IN',
    defaultColor: 'red',
    normallyClosedDefault: false,
    description: 'Industrial Panel Alarm Beacon & Buzzer',
  },
  relay_contactor: {
    type: 'relay_contactor',
    category: 'actuator',
    direction: 'PLC_OUT_TO_ACTUATOR_IN',
    defaultColor: 'slate',
    normallyClosedDefault: false,
    description: 'DIN-Rail Industrial Contactor Relay',
  },
  conveyor_belt: {
    type: 'conveyor_belt',
    category: 'actuator',
    direction: 'PLC_OUT_TO_ACTUATOR_IN',
    defaultColor: 'slate',
    normallyClosedDefault: false,
    description: 'Belt Conveyor Drive Motor Assembly',
  },
  motor_3phase: {
    type: 'motor_3phase',
    category: 'actuator',
    direction: 'PLC_OUT_TO_ACTUATOR_IN',
    defaultColor: 'blue',
    normallyClosedDefault: false,
    description: '3-Phase Induction Motor + Flywheel Shaft',
  },
  dosing_tank: {
    type: 'dosing_tank',
    category: 'process',
    direction: 'PLC_OUT_TO_ACTUATOR_IN',
    defaultColor: 'blue',
    normallyClosedDefault: false,
    description: 'Overhead Liquid Dosing Tank & Solenoid Valve',
  },
  fill_head: {
    type: 'fill_head',
    category: 'process',
    direction: 'PLC_OUT_TO_ACTUATOR_IN',
    defaultColor: 'blue',
    normallyClosedDefault: false,
    description: 'Overhead Bottle/Vessel Fill Nozzle Gantry',
  },
  reject_pusher: {
    type: 'reject_pusher',
    category: 'process',
    direction: 'PLC_OUT_TO_ACTUATOR_IN',
    defaultColor: 'amber',
    normallyClosedDefault: false,
    description: 'Pneumatic Diverter / Reject Pusher Cylinder',
  },
  vision_camera: {
    type: 'vision_camera',
    category: 'sensor',
    direction: 'SENSOR_OUT_TO_PLC_IN',
    defaultColor: 'blue',
    normallyClosedDefault: false,
    description: 'Overhead Machine Vision Inspection Camera',
  },
  stamping_press: {
    type: 'stamping_press',
    category: 'process',
    direction: 'PLC_OUT_TO_ACTUATOR_IN',
    defaultColor: 'amber',
    normallyClosedDefault: false,
    description: 'Pneumatic Stamping Press Ram',
  },
  process_tank: {
    type: 'process_tank',
    category: 'process',
    direction: 'PLC_OUT_TO_ACTUATOR_IN',
    defaultColor: 'blue',
    normallyClosedDefault: false,
    description: 'Process Mixing Tank & Agitator/Pump',
  },
  vfd_drive: {
    type: 'vfd_drive',
    category: 'drive',
    direction: 'PLC_REG_TO_DRIVE',
    defaultColor: 'slate',
    normallyClosedDefault: false,
    description: 'Variable Frequency Drive Analog/Modbus Reference',
  },
};

export const VALID_COMPONENT_TYPES = new Set<FactoryComponentType>(
  Object.keys(FACTORY_COMPONENT_CATALOG) as FactoryComponentType[]
);

export const VALID_ENVIRONMENT_MODES = new Set<FactoryEnvironmentMode>([
  'discrete_panel',
  'motor_bench',
  'conveyor_line',
  'process_cell',
]);

export function getLegacyConveyorIoTags(): FactoryIoTagSpec[] {
  return [
    { tag: 'Plant_Start_PB', direction: 'SENSOR_OUT_TO_PLC_IN', defaultAddress: 'X0', description: 'Line Start Pushbutton (NO)' },
    { tag: 'Plant_Stop_PB', direction: 'SENSOR_OUT_TO_PLC_IN', defaultAddress: 'X1', description: 'Line Stop Pushbutton (NC)', normallyClosed: true },
    { tag: 'PhotoEye_Dosing_A', direction: 'SENSOR_OUT_TO_PLC_IN', defaultAddress: 'X2', description: 'Station 1 Process Presence Sensor' },
    { tag: 'PhotoEye_Reject_B', direction: 'SENSOR_OUT_TO_PLC_IN', defaultAddress: 'X3', description: 'Station 2 Inspection / Reject Sensor' },
    { tag: 'Safety_EStop_Loop', direction: 'SENSOR_OUT_TO_PLC_IN', defaultAddress: 'X4', description: 'Safety Relay E-Stop Loop Healthy', normallyClosed: true },
    { tag: 'Motor_M1_OL_Fault', direction: 'SENSOR_OUT_TO_PLC_IN', defaultAddress: 'X5', description: 'Drive Thermal Overload Fault' },
    { tag: 'PhotoEye_Exit_Count', direction: 'SENSOR_OUT_TO_PLC_IN', defaultAddress: 'X6', description: 'Exit Conveyor Part Counter Sensor' },
    { tag: 'Conveyor_Belt_M1', direction: 'PLC_OUT_TO_ACTUATOR_IN', defaultAddress: 'Y0', description: 'Main Conveyor Belt Drive Motor' },
    { tag: 'Dosing_Solenoid_Y1', direction: 'PLC_OUT_TO_ACTUATOR_IN', defaultAddress: 'Y1', description: 'Primary Process / Dosing Actuator' },
    { tag: 'Pneumatic_Sorter_Y2', direction: 'PLC_OUT_TO_ACTUATOR_IN', defaultAddress: 'Y2', description: 'Pneumatic Reject Pusher Cylinder' },
    { tag: 'Alarm_Stack_Red', direction: 'PLC_OUT_TO_ACTUATOR_IN', defaultAddress: 'Y3', description: 'Red Fault Beacon' },
    { tag: 'Run_Stack_Green', direction: 'PLC_OUT_TO_ACTUATOR_IN', defaultAddress: 'Y4', description: 'Green Run Beacon' },
    { tag: 'VFD_Speed_Reference', direction: 'PLC_REG_TO_DRIVE', defaultAddress: 'D10', description: 'Conveyor VFD Speed Reference' },
  ];
}

export function deriveIoTagsFromCustomScene(spec: CustomFactorySceneSpec): FactoryIoTagSpec[] {
  const graph = spec.knowledgeGraph;
  if (graph && graph.nodes.length > 0) {
    const seenTags = new Set<string>();
    const tags: FactoryIoTagSpec[] = [];
    for (const node of graph.nodes) {
      const cat = FACTORY_COMPONENT_CATALOG[node.componentType];
      if (!cat) continue;
      const addr = node.plcAddress.trim().toUpperCase();
      const tagName = node.ioTag.trim();
      if (!addr || !tagName || seenTags.has(tagName)) continue;
      seenTags.add(tagName);
      const isNc = Boolean(
        node.normallyClosed ||
          node.componentType === 'pushbutton_nc' ||
          node.componentType === 'estop_mushroom'
      );
      tags.push({
        tag: tagName,
        direction: cat.direction,
        defaultAddress: addr,
        description: `${node.label} (${cat.description})`,
        ...(isNc ? { normallyClosed: true } : {}),
      });
    }
    if (tags.length > 0) return tags;
  }

  return getLegacyConveyorIoTags();
}

export function normalizeCustomFactorySceneSpec(
  raw: unknown,
  seed: number = Date.now()
): CustomFactorySceneSpec | null {
  if (!raw || typeof raw !== 'object') return null;
  const cRaw = raw as Record<string, unknown>;

  const rawWp = String(cRaw.workpieceType || 'tote');
  const workpieceType = rawWp === 'bottle' || rawWp === 'crate' ? rawWp : 'tote';

  const validStations = new Set([
    'dosing_tank',
    'fill_head',
    'reject_pusher',
    'vision_camera',
    'stamping_press',
  ]);
  const stations: CustomStationSpec[] = Array.isArray(cRaw.stations)
    ? cRaw.stations
        .map((s) => {
          const sObj = (s || {}) as Record<string, unknown>;
          const t = String(sObj.type || 'dosing_tank');
          if (!validStations.has(t)) return null;
          return {
            type: t as CustomStationSpec['type'],
            xOffset: Number(sObj.xOffset ?? 0),
            label: sObj.label ? String(sObj.label) : undefined,
          };
        })
        .filter((s): s is NonNullable<typeof s> => s !== null)
    : [];

  let knowledgeGraph: FactoryKnowledgeGraph | undefined;
  const rawGraph = (cRaw.knowledgeGraph && typeof cRaw.knowledgeGraph === 'object'
    ? cRaw.knowledgeGraph
    : null) as Record<string, unknown> | null;

  const rawMode = String(
    rawGraph?.environmentMode || cRaw.environmentMode || (stations.length > 0 ? 'conveyor_line' : 'discrete_panel')
  ) as FactoryEnvironmentMode;
  const environmentMode: FactoryEnvironmentMode = VALID_ENVIRONMENT_MODES.has(rawMode)
    ? rawMode
    : 'discrete_panel';

  if (rawGraph && Array.isArray(rawGraph.nodes)) {
    const validColors = new Set<FactoryNodeColor>(['green', 'red', 'amber', 'blue', 'white', 'slate']);
    const nodes: FactoryGraphNode[] = rawGraph.nodes
      .map((nRaw, idx) => {
        const nObj = (nRaw || {}) as Record<string, unknown>;
        const rawType = String(nObj.componentType || 'pilot_lamp').trim() as FactoryComponentType;
        if (!VALID_COMPONENT_TYPES.has(rawType)) return null;
        const catalog = FACTORY_COMPONENT_CATALOG[rawType];
        const rawColor = String(nObj.color || catalog.defaultColor).toLowerCase() as FactoryNodeColor;
        const color = validColors.has(rawColor) ? rawColor : catalog.defaultColor;
        const addr = String(nObj.plcAddress || (catalog.direction === 'SENSOR_OUT_TO_PLC_IN' ? `X${idx}` : `Y${idx}`))
          .trim()
          .toUpperCase();
        const ioTag = String(nObj.ioTag || `${rawType}_${addr}`).trim();
        const node: FactoryGraphNode = {
          id: String(nObj.id || `node_${idx + 1}`).trim(),
          componentType: rawType,
          label: String(nObj.label || ioTag).trim(),
          ioTag,
          plcAddress: addr,
          color,
          normallyClosed:
            typeof nObj.normallyClosed === 'boolean'
              ? nObj.normallyClosed
              : catalog.normallyClosedDefault,
        };
        if (typeof nObj.xOffset === 'number' && Number.isFinite(nObj.xOffset)) {
          node.xOffset = nObj.xOffset;
        }
        if (typeof nObj.zOffset === 'number' && Number.isFinite(nObj.zOffset)) {
          node.zOffset = nObj.zOffset;
        }
        return node;
      })
      .filter((n): n is FactoryGraphNode => n !== null);

    const validRelations = new Set<FactoryGraphEdge['relation']>([
      'INPUT_TO_PLC',
      'PLC_DRIVES_ACTUATOR',
      'INTERLOCKS',
      'SENSES_PROCESS',
      'DRIVES_REG',
    ]);
    const edges: FactoryGraphEdge[] = Array.isArray(rawGraph.edges)
      ? rawGraph.edges
          .map((eRaw) => {
            const eObj = (eRaw || {}) as Record<string, unknown>;
            const fromNodeId = String(eObj.fromNodeId || '').trim();
            const toNodeId = String(eObj.toNodeId || '').trim();
            if (!fromNodeId || !toNodeId) return null;
            const relRaw = String(eObj.relation || 'INPUT_TO_PLC') as FactoryGraphEdge['relation'];
            const relation = validRelations.has(relRaw) ? relRaw : 'INPUT_TO_PLC';
            return {
              fromNodeId,
              toNodeId,
              relation,
              plcAddress: eObj.plcAddress ? String(eObj.plcAddress).trim().toUpperCase() : undefined,
              description: eObj.description ? String(eObj.description).trim() : undefined,
            };
          })
          .filter((e): e is NonNullable<typeof e> => e !== null)
      : [];

    knowledgeGraph = {
      environmentMode,
      nodes,
      edges,
    };
  }

  return {
    id: String(cRaw.id || `custom-plant-${seed}`).trim(),
    name: String(cRaw.name || 'AI Custom Factory I/O 3D'),
    title: String(cRaw.title || 'AI Custom Factory I/O Simulation'),
    description: String(cRaw.description || 'Custom 3D Factory I/O plant generated by Copilot.'),
    environmentMode,
    workpieceType,
    conveyorLength: Number(cRaw.conveyorLength || 10),
    stations,
    knowledgeGraph,
  };
}
