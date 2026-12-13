import type * as THREE from 'three';

export interface FactoryCameraPreset {
  id: string;
  label: string;
  position: [number, number, number];
  target: [number, number, number];
}

export interface FactoryIoTagSpec {
  tag: string;
  direction: 'SENSOR_OUT_TO_PLC_IN' | 'PLC_OUT_TO_ACTUATOR_IN' | 'PLC_REG_TO_DRIVE';
  defaultAddress: string;
  description: string;
  normallyClosed?: boolean;
}

export interface FactoryPlantTelemetry {
  sortedCount: number;
  rejectedCount: number;
  dosedCount: number;
  activeItems: number;
  conveyorSpeedHz: number;
}

export interface FactoryPlantInstance {
  group: THREE.Group;
  step(dtSec: number, ctx: {
    plcOutputs: Record<string, boolean>;
    plcRegisters: Record<string, number>;
    plcRunning: boolean;
    tagMap: Record<string, string>;
    setSensorInput: (address: string, active: boolean) => void;
    setAnalogInput?: (address: string, value: number) => void;
  }): FactoryPlantTelemetry;
  spawnWorkpiece(variant?: 'blue' | 'orange'): void;
  resetPlant(): void;
  dispose(): void;
}

export interface FactoryPlantExtension {
  id: string;
  name: string;
  title: string;
  description: string;
  compatibleDriver: string; // e.g. "Factory I/O Modbus / FX5U Direct Tag Map"
  ioTags: FactoryIoTagSpec[];
  cameraPresets: FactoryCameraPreset[];
  buildScene(scene: THREE.Scene): FactoryPlantInstance;
}
