import type { FactoryPlantExtension } from './factoryTypes.ts';
import { CONTROL_BENCH_PLANT } from './controlBenchPlant.ts';
import { SORTING_DOSING_PLANT } from './sortingDosingPlant.ts';
import { BOTTLING_LINE_PLANT } from './bottlingLinePlant.ts';
import { PICK_PLACE_PLANT } from './pickPlacePlant.ts';
import { PROCESS_TANK_PLANT } from './processTankPlant.ts';
import { ROTARY_INDEX_PLANT } from './rotaryIndexPlant.ts';

const EXTENSION_REGISTRY: FactoryPlantExtension[] = [
  CONTROL_BENCH_PLANT,
  SORTING_DOSING_PLANT,
  BOTTLING_LINE_PLANT,
  PICK_PLACE_PLANT,
  PROCESS_TANK_PLANT,
  ROTARY_INDEX_PLANT,
];

export function listFactoryExtensions(): FactoryPlantExtension[] {
  return [...EXTENSION_REGISTRY];
}

export function getFactoryExtensionById(id: string): FactoryPlantExtension {
  return EXTENSION_REGISTRY.find((ext) => ext.id === id) || SORTING_DOSING_PLANT;
}

export function registerFactoryExtension(ext: FactoryPlantExtension): void {
  const idx = EXTENSION_REGISTRY.findIndex((e) => e.id === ext.id);
  if (idx >= 0) {
    EXTENSION_REGISTRY[idx] = ext;
  } else {
    EXTENSION_REGISTRY.push(ext);
  }
}
