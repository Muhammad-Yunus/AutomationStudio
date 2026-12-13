import * as THREE from 'three';
import type { FactoryPlantExtension, FactoryPlantInstance, FactoryIoTagSpec } from './factoryTypes.ts';
import {
  deriveIoTagsFromCustomScene,
  type CustomFactorySceneSpec,
  type CustomStationSpec,
  type FactoryGraphNode,
  type FactoryNodeColor,
} from './factoryKnowledgeGraph.ts';

export type { CustomFactorySceneSpec, CustomStationSpec };

const COLOR_HEX_MAP: Record<FactoryNodeColor, { base: number; emissive: number }> = {
  green: { base: 0x16a34a, emissive: 0x22c55e },
  red: { base: 0xdc2626, emissive: 0xef4444 },
  amber: { base: 0xd97706, emissive: 0xf59e0b },
  blue: { base: 0x0284c7, emissive: 0x38bdf8 },
  white: { base: 0xe2e8f0, emissive: 0xf8fafc },
  slate: { base: 0x475569, emissive: 0x94a3b8 },
};

function createBeltTex(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#334155';
  ctx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 28) {
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(x, 0, 5, 256);
    ctx.fillStyle = '#475569';
    ctx.fillRect(x + 14, 0, 2, 256);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createNameplateTexture(address: string, label: string, accentHex: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 96;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 256, 96);
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 248, 88);

  ctx.fillStyle = accentHex;
  ctx.font = 'bold 26px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(address.slice(0, 8), 128, 38);

  ctx.fillStyle = '#f8fafc';
  ctx.font = '600 20px sans-serif';
  ctx.fillText(label.slice(0, 18), 128, 72);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBrushedPanelTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#dce4ee';
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 2) {
    ctx.fillStyle = y % 4 === 0 ? 'rgba(255,255,255,0.22)' : 'rgba(148,163,184,0.14)';
    ctx.fillRect(0, y, 256, 1);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function markInteractiveSubtree(root: THREE.Object3D, address: string, mode: 'momentary_no' | 'momentary_nc' | 'toggle', label: string) {
  root.traverse((obj) => {
    obj.userData.interactivePlcAddress = address;
    obj.userData.interactiveMode = mode;
    obj.userData.interactiveLabel = label;
  });
}

function buildDiscretePanelScene(
  scene: THREE.Scene,
  spec: CustomFactorySceneSpec,
  ioTags: FactoryIoTagSpec[]
): FactoryPlantInstance {
  const group = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];

  const nodes = spec.knowledgeGraph?.nodes || [];
  const inputNodes = nodes.filter((n) =>
    ['pushbutton_no', 'pushbutton_nc', 'selector_switch', 'estop_mushroom'].includes(n.componentType)
  );
  const outputNodes = nodes.filter((n) =>
    ['pilot_lamp', 'stack_light', 'buzzer_alarm', 'relay_contactor'].includes(n.componentType)
  );
  const motorNodes = nodes.filter((n) => n.componentType === 'motor_3phase');

  const maxRowCount = Math.max(inputNodes.length, outputNodes.length, 2);
  const panelWidth = THREE.MathUtils.clamp(maxRowCount * 0.72 + 0.85, 2.2, 5.2);

  // Clean Workshop Floor + Grid
  const floorGeo = new THREE.PlaneGeometry(28, 20);
  const floorMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.9, metalness: 0.02 });
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);
  group.add(new THREE.GridHelper(24, 24, 0xcbd5e1, 0xe2e8f0));
  disposables.push(floorGeo, floorMat);

  // Common industrial PBR materials
  const steelFrameMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.44, metalness: 0.68 });
  const darkHousingMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5, metalness: 0.58 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.2, metalness: 0.92 });
  const brushedTex = createBrushedPanelTexture();
  const faceplateMat = new THREE.MeshStandardMaterial({ map: brushedTex, roughness: 0.35, metalness: 0.52 });
  const safetyYellowMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.42, metalness: 0.16 });
  const motorBlueMat = new THREE.MeshStandardMaterial({ color: 0x0265b8, roughness: 0.36, metalness: 0.56 });
  disposables.push(steelFrameMat, darkHousingMat, chromeMat, brushedTex, faceplateMat, safetyYellowMat, motorBlueMat);

  // Yellow safety floor boundary around the control console
  const lineH = new THREE.BoxGeometry(panelWidth + 1.4, 0.015, 0.06);
  const lineV = new THREE.BoxGeometry(0.06, 0.015, 2.5);
  [-1.25, 1.25].forEach((z) => {
    const m = new THREE.Mesh(lineH, safetyYellowMat);
    m.position.set(0, 0.015, z);
    group.add(m);
  });
  [-(panelWidth / 2 + 0.7), panelWidth / 2 + 0.7].forEach((x) => {
    const m = new THREE.Mesh(lineV, safetyYellowMat);
    m.position.set(x, 0.015, 0);
    group.add(m);
  });
  disposables.push(lineH, lineV);

  // Console Pedestal + Angled Operator Enclosure (Composite Group)
  const consoleGroup = new THREE.Group();
  const basePlate = new THREE.Mesh(new THREE.BoxGeometry(panelWidth + 0.2, 0.06, 1.1), darkHousingMat);
  basePlate.position.set(0, 0.03, 0);
  basePlate.receiveShadow = true;
  basePlate.castShadow = true;

  const colW = Math.max(0.75, panelWidth * 0.55);
  const column = new THREE.Mesh(new THREE.BoxGeometry(colW, 0.88, 0.46), steelFrameMat);
  column.position.set(0, 0.47, -0.05);
  column.castShadow = true;

  const enclosureBox = new THREE.Group();
  enclosureBox.position.set(0, 0.98, 0.02);
  enclosureBox.rotation.x = 0.28; // Ergonomic operator tilt toward camera

  const shell = new THREE.Mesh(new THREE.BoxGeometry(panelWidth, 0.22, 1.28), darkHousingMat);
  shell.castShadow = true;
  shell.receiveShadow = true;

  const faceplate = new THREE.Mesh(new THREE.BoxGeometry(panelWidth - 0.1, 0.03, 1.18), faceplateMat);
  faceplate.position.set(0, 0.115, 0);
  faceplate.receiveShadow = true;

  const headerTex = createNameplateTexture('FX5U', spec.name.slice(0, 18), '#38bdf8');
  const headerMat = new THREE.MeshStandardMaterial({ map: headerTex, roughness: 0.4 });
  const headerBar = new THREE.Mesh(new THREE.BoxGeometry(Math.min(panelWidth - 0.3, 1.7), 0.015, 0.16), headerMat);
  headerBar.position.set(0, 0.132, -0.47);
  disposables.push(headerTex, headerMat);

  enclosureBox.add(shell, faceplate, headerBar);
  consoleGroup.add(basePlate, column, enclosureBox);
  group.add(consoleGroup);

  // Runtime animators for dynamic Graph nodes
  interface AnimatedInput {
    node: FactoryGraphNode;
    plungerMesh?: THREE.Object3D;
    baseY: number;
    selectorKnob?: THREE.Object3D;
    haloMat?: THREE.MeshStandardMaterial;
    haloBaseColor: number;
    depressTravel: number;
    pressAmount: number;
  }

  interface AnimatedOutput {
    node: FactoryGraphNode;
    lensMat: THREE.MeshStandardMaterial;
    coreMat?: THREE.MeshBasicMaterial;
    emissiveHex: number;
    isBuzzer?: boolean;
    flagMesh?: THREE.Object3D;
  }

  const animatedInputs: AnimatedInput[] = [];
  const animatedOutputs: AnimatedOutput[] = [];
  const motorRotors: THREE.Object3D[] = [];

  // Place Operator Input Devices along the front row (z = +0.26)
  const layoutSpacing = (count: number) => {
    if (count <= 1) return [0];
    const span = Math.min(panelWidth - 0.7, (count - 1) * 0.68);
    return Array.from({ length: count }, (_, i) => -span / 2 + (i / (count - 1)) * span);
  };

  const inXs = layoutSpacing(inputNodes.length);
  inputNodes.forEach((node, idx) => {
    const x = node.xOffset !== undefined ? THREE.MathUtils.clamp(node.xOffset, -panelWidth / 2 + 0.3, panelWidth / 2 - 0.3) : inXs[idx];
    const z = node.zOffset !== undefined ? THREE.MathUtils.clamp(node.zOffset, -0.35, 0.38) : 0.26;
    const palette = COLOR_HEX_MAP[node.color || 'green'];

    const devGroup = new THREE.Group();
    devGroup.position.set(x, 0.132, z);

    // Engraved Nameplate directly below input device
    const npTex = createNameplateTexture(node.plcAddress, node.label, node.normallyClosed ? '#f87171' : '#38bdf8');
    const npMat = new THREE.MeshStandardMaterial({ map: npTex, roughness: 0.45 });
    const nameplate = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.01, 0.15), npMat);
    nameplate.position.set(0, 0.005, 0.21);
    devGroup.add(nameplate);
    disposables.push(npTex, npMat);

    if (node.componentType === 'selector_switch') {
      const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.125, 0.03, 20), chromeMat);
      collar.position.y = 0.015;
      const knobGroup = new THREE.Group();
      knobGroup.position.y = 0.05;
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 0.045, 16), darkHousingMat);
      const wing = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.055, 0.17), chromeMat);
      wing.position.y = 0.025;
      const tipMat = new THREE.MeshStandardMaterial({ color: palette.base, emissive: palette.emissive, emissiveIntensity: 0.25 });
      const tip = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.015, 0.06), tipMat);
      tip.position.set(0, 0.055, 0.05);
      knobGroup.add(hub, wing, tip);
      devGroup.add(collar, knobGroup);
      disposables.push(tipMat);

      markInteractiveSubtree(devGroup, node.plcAddress, 'toggle', node.label);
      animatedInputs.push({
        node,
        selectorKnob: knobGroup,
        baseY: 0.05,
        haloMat: tipMat,
        haloBaseColor: palette.emissive,
        depressTravel: 0,
        pressAmount: 0,
      });
    } else if (node.componentType === 'estop_mushroom') {
      const yellowBase = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.155, 0.02, 24), safetyYellowMat);
      yellowBase.position.y = 0.01;
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.08, 16), chromeMat);
      stem.position.y = 0.05;
      const capMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, emissive: 0xef4444, emissiveIntensity: 0.18, roughness: 0.35 });
      const mushroom = new THREE.Mesh(new THREE.SphereGeometry(0.11, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.55), capMat);
      mushroom.position.y = 0.085;
      mushroom.scale.set(1, 0.65, 1);
      devGroup.add(yellowBase, stem, mushroom);
      disposables.push(capMat);

      markInteractiveSubtree(devGroup, node.plcAddress, 'toggle', node.label);
      animatedInputs.push({
        node,
        plungerMesh: mushroom,
        baseY: 0.085,
        haloMat: capMat,
        haloBaseColor: 0xef4444,
        depressTravel: 0.04,
        pressAmount: 0,
      });
    } else {
      // Pushbutton NO / NC (Shrouded bezel + plunger + illuminated halo collar)
      const shroud = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.128, 0.036, 24), chromeMat);
      shroud.position.y = 0.018;
      const haloMat = new THREE.MeshStandardMaterial({
        color: palette.base,
        emissive: palette.emissive,
        emissiveIntensity: 0.25,
        roughness: 0.28,
      });
      const haloRing = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.012, 10, 24), haloMat);
      haloRing.rotation.x = Math.PI / 2;
      haloRing.position.y = 0.036;

      const plungerMat = new THREE.MeshStandardMaterial({
        color: palette.base,
        emissive: palette.emissive,
        emissiveIntensity: 0.18,
        roughness: 0.3,
        metalness: 0.1,
      });
      const plunger = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.086, 0.055, 22), plungerMat);
      plunger.position.y = 0.045;
      plunger.castShadow = true;

      devGroup.add(shroud, haloRing, plunger);
      disposables.push(haloMat, plungerMat);

      markInteractiveSubtree(
        devGroup,
        node.plcAddress,
        node.normallyClosed || node.componentType === 'pushbutton_nc' ? 'momentary_nc' : 'momentary_no',
        node.label
      );
      animatedInputs.push({
        node,
        plungerMesh: plunger,
        baseY: 0.045,
        haloMat,
        haloBaseColor: palette.emissive,
        depressTravel: 0.024,
        pressAmount: 0,
      });
    }

    enclosureBox.add(devGroup);
  });

  // Place Output Indicators (Pilot Lamps, Stack Lights, Buzzers, Contactors) along the rear row (z = -0.18)
  const outXs = layoutSpacing(outputNodes.length);
  outputNodes.forEach((node, idx) => {
    const x = node.xOffset !== undefined ? THREE.MathUtils.clamp(node.xOffset, -panelWidth / 2 + 0.3, panelWidth / 2 - 0.3) : outXs[idx];
    const z = node.zOffset !== undefined ? THREE.MathUtils.clamp(node.zOffset, -0.35, 0.3) : -0.18;
    const palette = COLOR_HEX_MAP[node.color || 'green'];

    const devGroup = new THREE.Group();
    devGroup.position.set(x, 0.132, z);

    const npTex = createNameplateTexture(node.plcAddress, node.label, '#22c55e');
    const npMat = new THREE.MeshStandardMaterial({ map: npTex, roughness: 0.45 });
    const nameplate = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.01, 0.15), npMat);
    nameplate.position.set(0, 0.005, 0.2);
    devGroup.add(nameplate);
    disposables.push(npTex, npMat);

    if (node.componentType === 'stack_light') {
      const baseMount = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.08, 0.04, 16), darkHousingMat);
      baseMount.position.y = 0.02;
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 0.32, 14), chromeMat);
      stem.position.y = 0.18;
      const lensMat = new THREE.MeshStandardMaterial({
        color: palette.base,
        emissive: 0x000000,
        emissiveIntensity: 0,
        roughness: 0.2,
        transparent: true,
        opacity: 0.92,
      });
      const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.082, 0.18, 20), lensMat);
      lens.position.y = 0.42;
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.03, 20), darkHousingMat);
      cap.position.y = 0.52;
      devGroup.add(baseMount, stem, lens, cap);
      disposables.push(lensMat);
      animatedOutputs.push({ node, lensMat, emissiveHex: palette.emissive });
    } else if (node.componentType === 'relay_contactor') {
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.2, 0.26), darkHousingMat);
      body.position.y = 0.1;
      const flag = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.04, 0.08), safetyYellowMat);
      flag.position.set(0, 0.21, 0);
      const lensMat = new THREE.MeshStandardMaterial({
        color: palette.base,
        emissive: 0x000000,
        emissiveIntensity: 0,
        roughness: 0.25,
      });
      const led = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.02, 0.04), lensMat);
      led.position.set(0.06, 0.205, 0.08);
      devGroup.add(body, flag, led);
      disposables.push(lensMat);
      animatedOutputs.push({ node, lensMat, emissiveHex: palette.emissive, flagMesh: flag });
    } else {
      // Pilot Lamp / Buzzer Alarm (Chrome bezel + Fresnel collar + glowing translucent dome + inner core)
      const bezel = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.13, 0.042, 24), chromeMat);
      bezel.position.y = 0.021;

      const innerRing = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.012, 10, 24), darkHousingMat);
      innerRing.rotation.x = Math.PI / 2;
      innerRing.position.y = 0.044;

      const lensMat = new THREE.MeshStandardMaterial({
        color: palette.base,
        emissive: 0x000000,
        emissiveIntensity: 0,
        roughness: 0.18,
        metalness: 0.05,
        transparent: true,
        opacity: 0.9,
      });
      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.094, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.58), lensMat);
      dome.position.y = 0.04;
      dome.scale.set(1, 0.9, 1);

      const coreMat = new THREE.MeshBasicMaterial({ color: 0x1e293b });
      const core = new THREE.Mesh(new THREE.SphereGeometry(0.045, 14, 12), coreMat);
      core.position.y = 0.062;

      devGroup.add(bezel, innerRing, dome, core);
      disposables.push(lensMat, coreMat);
      animatedOutputs.push({
        node,
        lensMat,
        coreMat,
        emissiveHex: palette.emissive,
        isBuzzer: node.componentType === 'buzzer_alarm',
      });
    }

    enclosureBox.add(devGroup);
  });

  // Optional 3-phase motor bench sidecar ONLY if Knowledge Graph explicitly requests motor_3phase
  if (motorNodes.length > 0) {
    const motorStand = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.72, 1.0), steelFrameMat);
    motorStand.position.set(panelWidth / 2 + 0.95, 0.36, 0);
    const motorBody = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.75, 20), motorBlueMat);
    motorBody.rotation.z = Math.PI / 2;
    motorBody.position.set(panelWidth / 2 + 0.95, 1.0, 0);
    const rotorGroup = new THREE.Group();
    rotorGroup.position.set(panelWidth / 2 + 1.4, 1.0, 0);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.08, 16), chromeMat);
    hub.rotation.z = Math.PI / 2;
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.42, 0.05), safetyYellowMat);
    rotorGroup.add(hub, spoke);
    motorRotors.push(rotorGroup);
    group.add(motorStand, motorBody, rotorGroup);
  }

  scene.add(group);
  let elapsed = 0;

  return {
    group,
    spawnWorkpiece() {
      // No workpieces in discrete panel mode
    },
    resetPlant() {
      elapsed = 0;
      animatedInputs.forEach((a) => {
        a.pressAmount = 0;
      });
    },
    step(dtSec, { plcOutputs, plcRunning, tagMap }) {
      elapsed += dtSec;

      // Animate operator buttons / switches from live PLC bit state
      for (const item of animatedInputs) {
        const addr = tagMap[item.node.ioTag] || item.node.plcAddress;
        const bitVal = Boolean(plcOutputs[addr]);
        if (item.selectorKnob) {
          const targetRot = bitVal ? -0.56 : 0.56;
          item.selectorKnob.rotation.y = THREE.MathUtils.damp(item.selectorKnob.rotation.y, targetRot, 16, dtSec);
        } else if (item.plungerMesh) {
          const isNc = item.node.normallyClosed || item.node.componentType === 'pushbutton_nc' || item.node.componentType === 'estop_mushroom';
          const physicallyPressed = isNc ? !bitVal : bitVal;
          item.pressAmount = THREE.MathUtils.damp(item.pressAmount, physicallyPressed ? 1 : 0, 22, dtSec);
          item.plungerMesh.position.y = item.baseY - item.pressAmount * item.depressTravel;
        }
        if (item.haloMat) {
          const isNc = item.node.normallyClosed || item.node.componentType === 'pushbutton_nc' || item.node.componentType === 'estop_mushroom';
          const lit = isNc ? !bitVal : bitVal;
          item.haloMat.emissiveIntensity = lit ? 1.5 : 0.22;
        }
      }

      // Animate Pilot Lamps / Stack Lights / Buzzers strictly from real PLC output coils
      let activeOutCount = 0;
      const flash = Math.sin(elapsed * 12) > 0;
      for (const out of animatedOutputs) {
        const addr = tagMap[out.node.ioTag] || out.node.plcAddress;
        const energized = plcRunning && Boolean(plcOutputs[addr]);
        if (energized) activeOutCount++;

        const showLit = energized && (!out.isBuzzer || flash);
        out.lensMat.emissive.setHex(showLit ? out.emissiveHex : 0x000000);
        out.lensMat.emissiveIntensity = showLit ? 2.1 : 0;
        if (out.coreMat) {
          out.coreMat.color.setHex(showLit ? 0xffffff : 0x1e293b);
        }
        if (out.flagMesh) {
          out.flagMesh.position.y = showLit ? 0.195 : 0.215;
        }
      }

      if (motorNodes.length > 0 && motorRotors.length > 0) {
        const mAddr = tagMap[motorNodes[0].ioTag] || motorNodes[0].plcAddress;
        const mOn = plcRunning && Boolean(plcOutputs[mAddr]);
        if (mOn) {
          motorRotors.forEach((r) => {
            r.rotation.x += dtSec * 8;
          });
        }
      }

      return {
        sortedCount: activeOutCount,
        rejectedCount: 0,
        dosedCount: animatedOutputs.length,
        activeItems: animatedInputs.length,
        conveyorSpeedHz: 0,
      };
    },
    dispose() {
      disposables.forEach((d) => d.dispose());
    },
  };
}

export function buildCustomFactoryExtension(spec: CustomFactorySceneSpec): FactoryPlantExtension {
  const safeId = spec.id.trim() || `custom-plant-${Date.now()}`;
  const ioTags = deriveIoTagsFromCustomScene(spec);
  const envMode = spec.environmentMode || spec.knowledgeGraph?.environmentMode || 'conveyor_line';
  const hasConveyor =
    envMode === 'conveyor_line' ||
    Boolean(spec.stations && spec.stations.length > 0) ||
    Boolean(spec.knowledgeGraph?.nodes.some((n) => n.componentType === 'conveyor_belt'));

  if (!hasConveyor && spec.knowledgeGraph && spec.knowledgeGraph.nodes.length > 0) {
    return {
      id: safeId,
      name: spec.name,
      title: spec.title,
      description: spec.description,
      compatibleDriver: 'Factory I/O Knowledge Graph / FX5U Direct Tag Map',
      ioTags,
      cameraPresets: [
        { id: 'plant', label: 'Console', position: [0.0, 2.45, 3.35], target: [0, 1.05, 0.05] },
        { id: 'line', label: 'Front', position: [0.0, 1.85, 2.75], target: [0, 1.05, 0.05] },
        { id: 'sorter', label: 'Angle', position: [-2.1, 2.15, 2.65], target: [0, 1.02, 0] },
      ],
      buildScene(scene: THREE.Scene) {
        return buildDiscretePanelScene(scene, spec, ioTags);
      },
    };
  }

  // Conveyor-line Custom Factory Builder (with Knowledge Graph station/tag awareness)
  const beltLen = Math.max(7, Math.min(12, spec.conveyorLength ?? 10));
  const halfLen = beltLen / 2;

  return {
    id: safeId,
    name: spec.name,
    title: spec.title,
    description: spec.description,
    compatibleDriver: 'Factory I/O Modbus / AI Custom Plant Driver',
    ioTags,
    cameraPresets: [
      { id: 'plant', label: 'Plant', position: [0.4, 5.4, 9.2], target: [0, 1.1, 0] },
      { id: 'line', label: 'Line', position: [-6.4, 3.4, 5.4], target: [0, 1.1, 0] },
      { id: 'sorter', label: 'End', position: [3.2, 3.2, 4.8], target: [1.5, 1.1, 0] },
    ],
    buildScene(scene: THREE.Scene): FactoryPlantInstance {
      const group = new THREE.Group();
      const disposables: { dispose: () => void }[] = [];

      const floorGeo = new THREE.PlaneGeometry(34, 24);
      const floorMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.88, metalness: 0.02 });
      const floor = new THREE.Mesh(floorGeo, floorMat);
      floor.rotation.x = -Math.PI / 2;
      floor.receiveShadow = true;
      group.add(floor);
      group.add(new THREE.GridHelper(32, 32, 0xcbd5e1, 0xe2e8f0));

      const frameMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.42, metalness: 0.68 });
      const darkSteelMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.48, metalness: 0.72 });
      const alumMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.32, metalness: 0.82 });
      const yellowMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.42, metalness: 0.14 });
      const blueMat = new THREE.MeshStandardMaterial({ color: 0x0265b8, roughness: 0.35, metalness: 0.45 });
      const glassMat = new THREE.MeshPhysicalMaterial({ color: 0xbae6fd, roughness: 0.12, transparent: true, opacity: 0.48 });
      const fluidMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.18, transparent: true, opacity: 0.84 });
      const streamMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.5, transparent: true, opacity: 0.85 });
      const laserMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
      const beltTex = createBeltTex();
      const beltMat = new THREE.MeshStandardMaterial({ map: beltTex, roughness: 0.76, metalness: 0.1 });
      const stackGreenMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, emissive: 0x000000, emissiveIntensity: 0 });
      const stackAmberMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0x000000, emissiveIntensity: 0 });
      const stackRedMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, emissive: 0x000000, emissiveIntensity: 0 });

      disposables.push(
        floorGeo, floorMat, frameMat, darkSteelMat, alumMat, yellowMat, blueMat, glassMat,
        fluidMat, streamMat, laserMat, beltTex, beltMat, stackGreenMat, stackAmberMat, stackRedMat
      );

      // Conveyor Belt + Side Rails + Rollers + Geared Drive Motor
      const belt = new THREE.Mesh(new THREE.BoxGeometry(beltLen, 0.08, 1.1), beltMat);
      belt.position.set(0, 1.0, 0);
      belt.receiveShadow = true;
      group.add(belt);

      [-0.59, 0.59].forEach((z) => {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(beltLen, 0.2, 0.07), frameMat);
        rail.position.set(0, 1.04, z);
        group.add(rail);
      });

      const legGeo = new THREE.BoxGeometry(0.11, 1.0, 0.11);
      for (let lx = -halfLen + 0.6; lx <= halfLen - 0.5; lx += beltLen / 3) {
        const l1 = new THREE.Mesh(legGeo, darkSteelMat);
        l1.position.set(lx, 0.5, 0.52);
        const l2 = new THREE.Mesh(legGeo, darkSteelMat);
        l2.position.set(lx, 0.5, -0.52);
        group.add(l1, l2);
      }

      const rollerGeo = new THREE.CylinderGeometry(0.1, 0.1, 1.14, 14);
      rollerGeo.rotateX(Math.PI / 2);
      const rollerL = new THREE.Mesh(rollerGeo, alumMat);
      rollerL.position.set(-halfLen, 1.0, 0);
      const rollerR = new THREE.Mesh(rollerGeo, alumMat);
      rollerR.position.set(halfLen, 1.0, 0);
      const motor = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.42, 14), blueMat);
      motor.rotation.x = Math.PI / 2;
      motor.position.set(halfLen - 0.2, 0.92, -0.78);
      group.add(rollerL, rollerR, motor);

      // Derive stations either from explicit stations or Knowledge Graph process nodes
      const kgStations: CustomStationSpec[] = (spec.knowledgeGraph?.nodes || [])
        .filter((n) =>
          ['dosing_tank', 'fill_head', 'reject_pusher', 'vision_camera', 'stamping_press'].includes(
            n.componentType
          )
        )
        .map((n, i) => ({
          type: n.componentType as CustomStationSpec['type'],
          xOffset: n.xOffset ?? (i === 0 ? -1.6 : 1.6),
          label: n.label,
        }));

      const stations: CustomStationSpec[] =
        spec.stations && spec.stations.length > 0
          ? spec.stations
          : kgStations.length > 0
          ? kgStations
          : [
              { type: 'dosing_tank' as const, xOffset: -1.6 },
              { type: 'reject_pusher' as const, xOffset: 1.6 },
            ];

      const dosingStreams: THREE.Mesh[] = [];
      const pressRams: { mesh: THREE.Group; baseY: number }[] = [];
      const pushers: { mesh: THREE.Group; x: number }[] = [];
      let processX = -1.5;
      let inspectX = 1.5;

      for (const st of stations) {
        const sx = THREE.MathUtils.clamp(st.xOffset, -halfLen + 1.2, halfLen - 1.2);
        if (st.type === 'dosing_tank' || st.type === 'fill_head') {
          processX = sx;
          const pF = new THREE.Mesh(new THREE.BoxGeometry(0.09, 2.3, 0.09), darkSteelMat);
          pF.position.set(sx, 1.15, 0.72);
          const pB = new THREE.Mesh(new THREE.BoxGeometry(0.09, 2.3, 0.09), darkSteelMat);
          pB.position.set(sx, 1.15, -0.72);
          const beam = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.12, 1.55), frameMat);
          beam.position.set(sx, 2.3, 0);
          const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.85, 18), glassMat);
          tank.position.set(sx, 2.8, 0);
          const liq = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.56, 18), fluidMat);
          liq.position.set(sx, 2.68, 0);
          const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.035, 0.3, 12), alumMat);
          nozzle.position.set(sx, 2.08, 0);
          const sMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.045, 0.62, 10), streamMat);
          sMesh.position.set(sx, 1.65, 0);
          sMesh.visible = false;
          dosingStreams.push(sMesh);
          group.add(pF, pB, beam, tank, liq, nozzle, sMesh);
        } else if (st.type === 'stamping_press') {
          processX = sx;
          const pF = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.2, 0.12), frameMat);
          pF.position.set(sx, 1.1, 0.72);
          const pB = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.2, 0.12), frameMat);
          pB.position.set(sx, 1.1, -0.72);
          const crown = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.25, 1.6), darkSteelMat);
          crown.position.set(sx, 2.25, 0);
          const ramG = new THREE.Group();
          ramG.position.set(sx, 1.9, 0);
          const die = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.2, 0.42), yellowMat);
          const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.55, 12), alumMat);
          rod.position.y = 0.28;
          ramG.add(die, rod);
          pressRams.push({ mesh: ramG, baseY: 1.9 });
          group.add(pF, pB, crown, ramG);
        } else if (st.type === 'vision_camera') {
          inspectX = sx;
          const pF = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.3, 0.07), darkSteelMat);
          pF.position.set(sx, 1.6, 0.64);
          const pB = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.3, 0.07), darkSteelMat);
          pB.position.set(sx, 1.6, -0.64);
          const bar = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.09, 1.35), alumMat);
          bar.position.set(sx, 2.25, 0);
          const cam = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, 0.22, 14), blueMat);
          cam.position.set(sx, 2.08, 0);
          group.add(pF, pB, bar, cam);
        } else if (st.type === 'reject_pusher') {
          inspectX = sx - 0.2;
          const cyl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 0.78), darkSteelMat);
          cyl.position.set(sx, 1.24, -1.0);
          const pGroup = new THREE.Group();
          pGroup.position.set(sx, 1.24, -0.58);
          const paddle = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.24, 0.08), yellowMat);
          const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.72, 12), alumMat);
          rod.rotation.x = Math.PI / 2;
          rod.position.z = -0.35;
          pGroup.add(paddle, rod);
          pushers.push({ mesh: pGroup, x: sx });

          const chute = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.06, 1.3), alumMat);
          chute.position.set(sx, 0.82, 1.25);
          chute.rotation.x = 0.24;
          const rBin = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.56, 1.05), frameMat);
          rBin.position.set(sx, 0.28, 2.05);
          group.add(cyl, pGroup, chute, rBin);
        }
      }

      // Exit collection bin + 3-tier Stack Light + Photoeyes
      const exitBin = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.56, 1.15), frameMat);
      exitBin.position.set(halfLen + 0.7, 0.28, 0);
      group.add(exitBin);

      const beamGeo = new THREE.CylinderGeometry(0.012, 0.012, 1.2, 8);
      beamGeo.rotateX(Math.PI / 2);
      const beamA = new THREE.Mesh(beamGeo, laserMat.clone());
      beamA.position.set(processX, 1.25, 0);
      const beamB = new THREE.Mesh(beamGeo, laserMat.clone());
      beamB.position.set(inspectX, 1.25, 0);
      const beamExit = new THREE.Mesh(beamGeo, laserMat.clone());
      beamExit.position.set(halfLen - 0.35, 1.25, 0);
      group.add(beamA, beamB, beamExit);

      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 1.65, 12), darkSteelMat);
      pole.position.set(-halfLen + 0.35, 0.85, 1.35);
      const tierGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.18, 16);
      const tG = new THREE.Mesh(tierGeo, stackGreenMat);
      tG.position.set(-halfLen + 0.35, 1.72, 1.35);
      const tA = new THREE.Mesh(tierGeo, stackAmberMat);
      tA.position.set(-halfLen + 0.35, 1.91, 1.35);
      const tR = new THREE.Mesh(tierGeo, stackRedMat);
      tR.position.set(-halfLen + 0.35, 2.1, 1.35);
      group.add(pole, tG, tA, tR);

      disposables.push(legGeo, rollerGeo, beamGeo, tierGeo, beamA.material as THREE.Material, beamB.material as THREE.Material, beamExit.material as THREE.Material);
      scene.add(group);

      interface WorkItem {
        mesh: THREE.Mesh;
        variant: 'blue' | 'orange';
        x: number;
        y: number;
        z: number;
        vy: number;
        vz: number;
        processed: boolean;
        rejected: boolean;
        counted: boolean;
        age: number;
      }

      const wpGeo =
        spec.workpieceType === 'bottle'
          ? new THREE.CylinderGeometry(0.15, 0.17, 0.56, 16)
          : new THREE.BoxGeometry(0.5, 0.38, 0.5);
      const wpBlueMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.35 });
      const wpOrangeMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.35 });
      disposables.push(wpGeo, wpBlueMat, wpOrangeMat);

      const items: WorkItem[] = [];
      let spawnCount = 0;
      let spawnTimer = 0;
      let sortedCount = 0;
      let rejectedCount = 0;
      let dosedCount = 0;
      let pusherExt = 0;
      let pressExt = 0;
      let elapsed = 0;

      const spawnWorkpiece = (forced?: 'blue' | 'orange') => {
        if (items.length > 12) return;
        const variant = forced || (spawnCount % 3 === 2 ? 'orange' : 'blue');
        spawnCount++;
        const m = new THREE.Mesh(wpGeo, variant === 'blue' ? wpBlueMat : wpOrangeMat);
        m.castShadow = true;
        m.position.set(-halfLen + 0.3, 1.24, 0);
        group.add(m);
        items.push({
          mesh: m,
          variant,
          x: -halfLen + 0.3,
          y: 1.24,
          z: 0,
          vy: 0,
          vz: 0,
          processed: false,
          rejected: false,
          counted: false,
          age: 0,
        });
      };

      spawnWorkpiece('blue');

      return {
        group,
        spawnWorkpiece,
        resetPlant() {
          items.forEach((it) => group.remove(it.mesh));
          items.length = 0;
          sortedCount = 0;
          rejectedCount = 0;
          dosedCount = 0;
          spawnTimer = 0;
          spawnWorkpiece('blue');
        },
        step(dtSec, { plcOutputs, plcRegisters, plcRunning, tagMap, setSensorInput }) {
          elapsed += dtSec;
          const m1Addr = tagMap['Conveyor_Belt_M1'] || 'Y0';
          const act1Addr = tagMap['Dosing_Solenoid_Y1'] || 'Y1';
          const act2Addr = tagMap['Pneumatic_Sorter_Y2'] || 'Y2';
          const redAddr = tagMap['Alarm_Stack_Red'] || 'Y3';
          const greenAddr = tagMap['Run_Stack_Green'] || 'Y4';
          const speedAddr = tagMap['VFD_Speed_Reference'] || 'D10';
          const s1Addr = tagMap['PhotoEye_Dosing_A'] || 'X2';
          const s2Addr = tagMap['PhotoEye_Reject_B'] || 'X3';
          const sExitAddr = tagMap['PhotoEye_Exit_Count'] || 'X6';

          const motorOn = plcRunning && Boolean(plcOutputs[m1Addr]);
          const act1On = plcRunning && Boolean(plcOutputs[act1Addr]);
          const act2On = plcRunning && Boolean(plcOutputs[act2Addr]);
          const faultOn = plcRunning && Boolean(plcOutputs[redAddr]);
          const greenOn = plcRunning && Boolean(plcOutputs[greenAddr]);

          const rawHz = plcRegisters[speedAddr] ?? 3000;
          const speed = motorOn ? 1.5 * THREE.MathUtils.clamp(rawHz / 3000, 0.3, 2.0) : 0;

          if (motorOn) {
            beltTex.offset.x -= dtSec * speed * 0.8;
            rollerL.rotation.z -= dtSec * speed * 4;
            rollerR.rotation.z -= dtSec * speed * 4;
            spawnTimer += dtSec;
            if (spawnTimer > 2.4) {
              spawnTimer = 0;
              spawnWorkpiece();
            }
          }

          dosingStreams.forEach((s) => {
            s.visible = act1On;
          });
          pressExt = THREE.MathUtils.damp(pressExt, act1On ? 0.45 : 0, 16, dtSec);
          pressRams.forEach((r) => {
            r.mesh.position.y = r.baseY - pressExt;
          });
          pusherExt = THREE.MathUtils.damp(pusherExt, act2On ? 0.92 : 0, 18, dtSec);
          pushers.forEach((p) => {
            p.mesh.position.z = -0.58 + pusherExt;
          });

          stackGreenMat.emissive.setHex(greenOn ? 0x22c55e : 0x000000);
          stackGreenMat.emissiveIntensity = greenOn ? 1.6 : 0;
          stackAmberMat.emissive.setHex(act1On || act2On ? 0xf59e0b : 0x000000);
          stackAmberMat.emissiveIntensity = act1On || act2On ? 1.6 : 0;
          const flash = Math.sin(elapsed * 12) > 0;
          stackRedMat.emissive.setHex(faultOn && flash ? 0xef4444 : 0x000000);
          stackRedMat.emissiveIntensity = faultOn && flash ? 2.1 : 0;

          let sA = false;
          let sB = false;
          let sExit = false;

          for (let i = items.length - 1; i >= 0; i--) {
            const it = items[i];
            if (!it.rejected && it.x < halfLen) it.x += speed * dtSec;
            if (!it.rejected && Math.abs(it.x - processX) < 0.45) {
              sA = true;
              if (act1On && !it.processed) {
                it.processed = true;
                dosedCount++;
              }
            }
            if (!it.rejected && it.variant === 'orange' && Math.abs(it.x - inspectX) < 0.45) {
              sB = true;
            }
            if (!it.rejected && pusherExt > 0.35 && pushers.some((p) => Math.abs(it.x - p.x) < 0.45)) {
              it.rejected = true;
              it.vz = 2.3;
            }
            if (it.rejected) {
              it.age += dtSec;
              it.z += it.vz * dtSec;
              if (it.z > 0.7) {
                it.vy -= 9.5 * dtSec;
                it.y = Math.max(0.42, it.y + it.vy * dtSec);
              }
              if (it.y <= 0.42 && !it.counted) {
                it.counted = true;
                rejectedCount++;
              }
            } else if (it.x >= halfLen) {
              it.age += dtSec;
              it.x += 0.75 * dtSec;
              it.vy -= 10 * dtSec;
              it.y = Math.max(0.42, it.y + it.vy * dtSec);
              if (!it.counted) {
                it.counted = true;
                sortedCount++;
              }
            }
            if (!it.rejected && Math.abs(it.x - (halfLen - 0.35)) < 0.28) sExit = true;
            it.mesh.position.set(it.x, it.y, it.z);
            if (it.counted && it.age > 2.0) {
              group.remove(it.mesh);
              items.splice(i, 1);
            }
          }

          (beamA.material as THREE.MeshBasicMaterial).color.setHex(sA ? 0x22c55e : 0xef4444);
          (beamB.material as THREE.MeshBasicMaterial).color.setHex(sB ? 0x22c55e : 0xef4444);
          (beamExit.material as THREE.MeshBasicMaterial).color.setHex(sExit ? 0x22c55e : 0xef4444);
          setSensorInput(s1Addr, sA);
          setSensorInput(s2Addr, sB);
          setSensorInput(sExitAddr, sExit);

          return {
            sortedCount,
            rejectedCount,
            dosedCount,
            activeItems: items.length,
            conveyorSpeedHz: motorOn ? Number((rawHz / 100).toFixed(1)) : 0,
          };
        },
        dispose() {
          disposables.forEach((d) => d.dispose());
        },
      };
    },
  };
}
