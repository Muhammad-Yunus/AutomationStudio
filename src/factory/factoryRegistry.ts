import type { FactoryPlantExtension } from './factoryTypes.ts';
import { SORTING_DOSING_PLANT } from './sortingDosingPlant.ts';
import { BOTTLING_LINE_PLANT } from './bottlingLinePlant.ts';
import { PICK_PLACE_PLANT } from './pickPlacePlant.ts';
import { PROCESS_TANK_PLANT } from './processTankPlant.ts';

const EXTENSION_REGISTRY: FactoryPlantExtension[] = [
  SORTING_DOSING_PLANT,
  BOTTLING_LINE_PLANT,
  PICK_PLACE_PLANT,
  PROCESS_TANK_PLANT,
];

export function listFactoryExtensions(): FactoryPlantExtension[] {
  return [...EXTENSION_REGISTRY];
}

export function getFactoryExtensionById(id: string): FactoryPlantExtension {
  return EXTENSION_REGISTRY.find((ext) => ext.id === id) || EXTENSION_REGISTRY[0];
}

export function registerFactoryExtension(ext: FactoryPlantExtension): void {
  const idx = EXTENSION_REGISTRY.findIndex((e) => e.id === ext.id);
  if (idx >= 0) {
    EXTENSION_REGISTRY[idx] = ext;
  } else {
    EXTENSION_REGISTRY.push(ext);
  }
}
