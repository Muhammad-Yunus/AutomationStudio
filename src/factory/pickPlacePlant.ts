import * as THREE from 'three';
import type { FactoryPlantExtension, FactoryPlantInstance } from './factoryTypes.ts';

interface CrateItem {
  mesh: THREE.Group;
  x: number;
  y: number;
  z: number;
  picked: boolean;
  placed: boolean;
  age: number;
}

function createBeltTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#334155';
  ctx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 28) {
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(x, 0, 5, 256);
    ctx.fillStyle = '#475569';
    ctx.fillRect(x + 14, 0, 2, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export const PICK_PLACE_PLANT: FactoryPlantExtension = {
  id: 'pick-place-palletizer',
  name: 'Gantry Pick & Place Palletizer 3D',
  title: 'Virtual Gantry Pick & Place Cell 3D',
  description:
    '3-axis cartesian gantry palletizer with textured infeed belt, servo linear guides, Z-axis vacuum gripper manifold, wooden Euro-pallet, and 2-tier crate stacking.',
  compatibleDriver: 'Factory I/O Modbus / FX5U Direct Tag Map',
  ioTags: [
    { tag: 'Plant_Start_PB', direction: 'SENSOR_OUT_TO_PLC_IN', defaultAddress: 'X0', description: 'Cell Start Pushbutton (NO)' },
    { tag: 'Plant_Stop_PB', direction: 'SENSOR_OUT_TO_PLC_IN', defaultAddress: 'X1', description: 'Cell Stop Pushbutton (NC)' },
    { tag: 'Part_At_PickZone', direction: 'SENSOR_OUT_TO_PLC_IN', defaultAddress: 'X2', description: 'Infeed Stop Optical Part Sensor' },
    { tag: 'Gantry_At_Pallet', direction: 'SENSOR_OUT_TO_PLC_IN', defaultAddress: 'X3', description: 'Gantry X-Traverse Over-Pallet Sensor' },
    { tag: 'Safety_EStop_Loop', direction: 'SENSOR_OUT_TO_PLC_IN', defaultAddress: 'X4', description: 'Safety Light Curtain & E-Stop Healthy' },
    { tag: 'Motor_M1_OL_Fault', direction: 'SENSOR_OUT_TO_PLC_IN', defaultAddress: 'X5', description: 'Gantry Servo / Belt Overload Fault' },
    { tag: 'Pallet_Placed_Count', direction: 'SENSOR_OUT_TO_PLC_IN', defaultAddress: 'X6', description: 'Pallet Drop Completion Sensor' },
    { tag: 'Infeed_Belt_M1', direction: 'PLC_OUT_TO_ACTUATOR_IN', defaultAddress: 'Y0', description: 'Infeed Roller Conveyor Drive' },
    { tag: 'Gantry_Z_Vacuum_Y1', direction: 'PLC_OUT_TO_ACTUATOR_IN', defaultAddress: 'Y1', description: 'Z-Axis Down & Vacuum Gripper' },
    { tag: 'Gantry_X_Shuttle_Y2', direction: 'PLC_OUT_TO_ACTUATOR_IN', defaultAddress: 'Y2', description: 'X-Axis Bridge Shuttle to Pallet' },
    { tag: 'Alarm_Stack_Red', direction: 'PLC_OUT_TO_ACTUATOR_IN', defaultAddress: 'Y3', description: 'Cell Red Fault Beacon' },
    { tag: 'Run_Stack_Green', direction: 'PLC_OUT_TO_ACTUATOR_IN', defaultAddress: 'Y4', description: 'Cell Running Beacon' },
    { tag: 'VFD_Speed_Reference', direction: 'PLC_REG_TO_DRIVE', defaultAddress: 'D10', description: 'Infeed Conveyor Speed Reference' },
  ],
  cameraPresets: [
    { id: 'plant', label: 'Cell', position: [1.5, 5.2, 8.8], target: [0.4, 1.4, 0.2] },
    { id: 'line', label: 'Gantry', position: [-3.9, 3.8, 6.0], target: [0.5, 1.8, 0] },
    { id: 'sorter', label: 'Pallet', position: [4.6, 3.6, 4.8], target: [2.2, 1.0, 0] },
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

    const steelMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4, metalness: 0.72 });
    const darkSteelMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.48, metalness: 0.75 });
    const alumMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.3, metalness: 0.84 });
    const beltTex = createBeltTexture();
    const beltMat = new THREE.MeshStandardMaterial({ map: beltTex, roughness: 0.75, metalness: 0.08 });
    const yellowMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.38, metalness: 0.15 });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.78 });
    const woodDarkMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.82 });
    const crateBlueMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.36 });
    const crateOrangeMat = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.36 });
    const tapeMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.5 });
    const laserMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
    const vacuumOnMat = new THREE.MeshStandardMaterial({ color: 0x10b981, emissive: 0x059669, emissiveIntensity: 0.2 });
    const stackGreenMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, emissive: 0x000000, emissiveIntensity: 0 });
    const stackAmberMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0x000000, emissiveIntensity: 0 });
    const stackRedMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, emissive: 0x000000, emissiveIntensity: 0 });

    disposables.push(
      floorGeo, floorMat, steelMat, darkSteelMat, alumMat, beltTex, beltMat, yellowMat,
      woodMat, woodDarkMat, crateBlueMat, crateOrangeMat, tapeMat, laserMat,
      vacuumOnMat, stackGreenMat, stackAmberMat, stackRedMat
    );

    // Yellow Safety Zone Border & Light Curtain Pillars
    const lineH = new THREE.BoxGeometry(10.8, 0.015, 0.08);
    const lineV = new THREE.BoxGeometry(0.08, 0.015, 4.6);
    [-2.3, 2.3].forEach((z) => {
      const m = new THREE.Mesh(lineH, yellowMat);
      m.position.set(-0.4, 0.015, z);
      group.add(m);
    });
    [-5.8, 5.0].forEach((x) => {
      const m = new THREE.Mesh(lineV, yellowMat);
      m.position.set(x, 0.015, 0);
      group.add(m);
    });
    [
      [-5.3, 2.0],
      [4.6, 2.0],
    ].forEach(([px, pz]) => {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.1, 0.12), yellowMat);
      post.position.set(px, 1.05, pz);
      post.castShadow = true;
      group.add(post);
    });
    disposables.push(lineH, lineV);

    // Infeed Conveyor (-4.9 to -0.7) with side rails, rollers & end motor
    const belt = new THREE.Mesh(new THREE.BoxGeometry(4.3, 0.1, 1.02), beltMat);
    belt.position.set(-2.8, 1.0, 0);
    belt.receiveShadow = true;
    group.add(belt);

    [-0.54, 0.54].forEach((z) => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(4.3, 0.2, 0.06), steelMat);
      rail.position.set(-2.8, 1.05, z);
      group.add(rail);
    });

    const rollerGeo = new THREE.CylinderGeometry(0.1, 0.1, 1.04, 14);
    rollerGeo.rotateX(Math.PI / 2);
    const rollerL = new THREE.Mesh(rollerGeo, alumMat);
    rollerL.position.set(-4.95, 1.0, 0);
    const rollerR = new THREE.Mesh(rollerGeo, alumMat);
    rollerR.position.set(-0.65, 1.0, 0);
    const infeedMotor = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.36, 14), crateBlueMat);
    infeedMotor.rotation.x = Math.PI / 2;
    infeedMotor.position.set(-4.75, 0.9, -0.74);
    group.add(rollerL, rollerR, infeedMotor);

    const legGeo = new THREE.BoxGeometry(0.11, 1.0, 0.11);
    [-4.6, -2.8, -0.95].forEach((x) => {
      const l1 = new THREE.Mesh(legGeo, darkSteelMat);
      l1.position.set(x, 0.5, 0.45);
      const l2 = new THREE.Mesh(legGeo, darkSteelMat);
      l2.position.set(x, 0.5, -0.45);
      group.add(l1, l2);
    });

    // Pneumatic End Stop Bumper + Photoeye Housing (X2)
    const endStop = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.26, 0.98), yellowMat);
    endStop.position.set(-0.78, 1.18, 0);
    const senF = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.14, 0.1), darkSteelMat);
    senF.position.set(-1.1, 1.28, 0.58);
    const senB = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.14, 0.1), darkSteelMat);
    senB.position.set(-1.1, 1.28, -0.58);
    const stopBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 1.12, 8), laserMat.clone());
    stopBeam.rotation.x = Math.PI / 2;
    stopBeam.position.set(-1.1, 1.28, 0);
    group.add(endStop, senF, senB, stopBeam);
    disposables.push(stopBeam.material as THREE.Material);

    // Output Euro-Pallet Station (x = +2.2) with wooden runners & slats
    const palletStand = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.38, 1.75), steelMat);
    palletStand.position.set(2.2, 0.19, 0);
    palletStand.receiveShadow = true;
    group.add(palletStand);

    const runnerGeo = new THREE.BoxGeometry(2.0, 0.09, 0.16);
    [-0.72, 0, 0.72].forEach((rz) => {
      const r = new THREE.Mesh(runnerGeo, woodDarkMat);
      r.position.set(2.2, 0.425, rz);
      group.add(r);
    });
    const slatGeo = new THREE.BoxGeometry(0.28, 0.05, 1.72);
    for (let sx = 1.35; sx <= 3.05; sx += 0.42) {
      const slat = new THREE.Mesh(slatGeo, woodMat);
      slat.position.set(sx, 0.5, 0);
      slat.receiveShadow = true;
      group.add(slat);
    }

    // Overhead 3-Axis Cartesian Gantry Frame + Servo Drives
    [
      [-1.7, -1.05],
      [-1.7, 1.05],
      [3.55, -1.05],
      [3.55, 1.05],
    ].forEach(([x, z]) => {
      const basePlate = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.06, 0.32), darkSteelMat);
      basePlate.position.set(x, 0.03, z);
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.16, 3.65, 0.16), steelMat);
      col.position.set(x, 1.85, z);
      col.castShadow = true;
      group.add(basePlate, col);
    });

    [-1.05, 1.05].forEach((z) => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.2, 0.16), alumMat);
      rail.position.set(0.92, 3.6, z);
      const linearTrack = new THREE.Mesh(new THREE.BoxGeometry(5.3, 0.06, 0.06), darkSteelMat);
      linearTrack.position.set(0.92, 3.72, z);
      group.add(rail, linearTrack);
    });
    const xServo = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.24, 0.24), darkSteelMat);
    xServo.position.set(-1.7, 3.62, -1.25);
    group.add(xServo);

    // Moving X-Shuttle Bridge
    const shuttleGroup = new THREE.Group();
    shuttleGroup.position.set(-1.1, 3.6, 0);
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, 2.3), yellowMat);
    const carriage = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.34, 0.46), darkSteelMat);
    const zServo = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.36, 14), steelMat);
    zServo.position.set(0, 0.34, 0);
    shuttleGroup.add(bridge, carriage, zServo);

    // Moving Z-Axis Twin Guide Mast & Vacuum Manifold
    const zMastGroup = new THREE.Group();
    const rodL = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.65, 12), alumMat);
    rodL.position.set(0, -0.75, -0.11);
    const rodR = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.65, 12), alumMat);
    rodR.position.set(0, -0.75, 0.11);
    const manifold = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.14, 0.34), darkSteelMat);
    manifold.position.y = -1.52;
    const vacRing = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.23, 0.08, 16), vacuumOnMat);
    vacRing.position.y = -1.61;
    const cup1 = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 0.08, 12), darkSteelMat);
    cup1.position.set(-0.09, -1.67, 0);
    const cup2 = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 0.08, 12), darkSteelMat);
    cup2.position.set(0.09, -1.67, 0);
    zMastGroup.add(rodL, rodR, manifold, vacRing, cup1, cup2);
    shuttleGroup.add(zMastGroup);
    group.add(shuttleGroup);

    // 3-Tier Stack Light Column
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.55, 12), alumMat);
    pole.position.set(-1.7, 3.9, 1.05);
    const tierGeo = new THREE.CylinderGeometry(0.1, 0.1, 0.14, 16);
    const lGreen = new THREE.Mesh(tierGeo, stackGreenMat);
    lGreen.position.set(-1.7, 4.2, 1.05);
    const lAmber = new THREE.Mesh(tierGeo, stackAmberMat);
    lAmber.position.set(-1.7, 4.35, 1.05);
    const lRed = new THREE.Mesh(tierGeo, stackRedMat);
    lRed.position.set(-1.7, 4.5, 1.05);
    group.add(pole, lGreen, lAmber, lRed);

    scene.add(group);

    const crateGeo = new THREE.BoxGeometry(0.5, 0.38, 0.5);
    const labelStripGeo = new THREE.BoxGeometry(0.51, 0.06, 0.16);
    disposables.push(rollerGeo, legGeo, runnerGeo, slatGeo, tierGeo, crateGeo, labelStripGeo);

    const crates: CrateItem[] = [];
    let placedCount = 0;
    let spawnCooldown = 0;
    let shuttleX = -1.1;
    let zExt = 0;
    let heldCrate: CrateItem | null = null;
    let placeSensorHold = 0;
    let elapsed = 0;

    const spawnWorkpiece = (variant?: 'blue' | 'orange') => {
      if (crates.length >= 14) return;
      const isOrange = variant ? variant === 'orange' : crates.length % 2 === 1;
      const g = new THREE.Group();
      const box = new THREE.Mesh(crateGeo, isOrange ? crateOrangeMat : crateBlueMat);
      box.castShadow = true;
      const strip = new THREE.Mesh(labelStripGeo, tapeMat);
      strip.position.y = 0.06;
      g.add(box, strip);
      g.position.set(-4.5, 1.24, 0);
      group.add(g);
      crates.push({ mesh: g, x: -4.5, y: 1.24, z: 0, picked: false, placed: false, age: 0 });
    };

    const resetPlant = () => {
      crates.forEach((c) => group.remove(c.mesh));
      crates.length = 0;
      placedCount = 0;
      shuttleX = -1.1;
      zExt = 0;
      heldCrate = null;
      spawnCooldown = 0;
      placeSensorHold = 0;
      spawnWorkpiece('blue');
    };

    spawnWorkpiece('blue');

    return {
      group,
      spawnWorkpiece,
      resetPlant,
      step(dtSec, { plcOutputs, plcRegisters, plcRunning, tagMap, setSensorInput }) {
        elapsed += dtSec;
        const beltAddr = tagMap['Infeed_Belt_M1'] || 'Y0';
        const vacAddr = tagMap['Gantry_Z_Vacuum_Y1'] || 'Y1';
        const xAddr = tagMap['Gantry_X_Shuttle_Y2'] || 'Y2';
        const alarmAddr = tagMap['Alarm_Stack_Red'] || 'Y3';
        const greenAddr = tagMap['Run_Stack_Green'] || 'Y4';
        const speedAddr = tagMap['VFD_Speed_Reference'] || 'D10';

        const pickSensorAddr = tagMap['Part_At_PickZone'] || 'X2';
        const palletSensorAddr = tagMap['Gantry_At_Pallet'] || 'X3';
        const exitSensorAddr = tagMap['Pallet_Placed_Count'] || 'X6';

        const beltOn = plcRunning && Boolean(plcOutputs[beltAddr]);
        const vacOn = plcRunning && Boolean(plcOutputs[vacAddr]);
        const goPallet = plcRunning && Boolean(plcOutputs[xAddr]);
        const alarmOn = plcRunning && Boolean(plcOutputs[alarmAddr]);
        const greenOn = plcRunning && Boolean(plcOutputs[greenAddr]);

        const speedRef = plcRegisters[speedAddr] ?? 3000;
        const speedHz = beltOn ? Number((speedRef / 100).toFixed(1)) : 0;
        const beltSpeed = beltOn ? Math.max(0.5, (speedRef / 3000) * 1.45) : 0;

        if (beltOn) {
          beltTex.offset.x -= dtSec * beltSpeed * 0.85;
          rollerL.rotation.z -= dtSec * beltSpeed * 4;
          rollerR.rotation.z -= dtSec * beltSpeed * 4;
        }

        stackGreenMat.emissive.setHex(greenOn ? 0x22c55e : 0x000000);
        stackGreenMat.emissiveIntensity = greenOn ? 1.7 : 0;
        stackAmberMat.emissive.setHex(vacOn ? 0xf59e0b : 0x000000);
        stackAmberMat.emissiveIntensity = vacOn ? 1.7 : 0;
        const flash = Math.sin(elapsed * 12) > 0;
        stackRedMat.emissive.setHex(alarmOn && flash ? 0xef4444 : 0x000000);
        stackRedMat.emissiveIntensity = alarmOn && flash ? 2.1 : 0;
        vacuumOnMat.emissiveIntensity = vacOn ? 1.7 : 0.15;

        // Drop any held crate as soon as vacuum releases while over pallet (before shuttle retreats)
        if (heldCrate && !vacOn) {
          const dropped = heldCrate;
          heldCrate = null;
          dropped.picked = false;
          if (dropped.x > 1.35 || shuttleX > 1.55) {
            dropped.placed = true;
            const slotInLayer = placedCount % 4;
            const tier = Math.floor(placedCount / 4) % 2;
            dropped.x = 1.75 + (slotInLayer % 2) * 0.88;
            dropped.z = slotInLayer < 2 ? -0.44 : 0.44;
            dropped.y = 0.72 + tier * 0.39;
            placedCount++;
            placeSensorHold = 0.25;
          } else {
            dropped.y = 1.24;
          }
          dropped.mesh.position.set(dropped.x, dropped.y, dropped.z);
        }

        const targetX = goPallet ? 2.2 : -1.1;
        shuttleX += (targetX - shuttleX) * Math.min(1, dtSec * 4.6);
        shuttleGroup.position.x = shuttleX;

        const targetZExt = vacOn && (Math.abs(shuttleX - -1.1) < 0.35 || shuttleX > 1.75) ? 0.62 : 0;
        zExt += (targetZExt - zExt) * Math.min(1, dtSec * 6.5);
        zMastGroup.position.y = -zExt;

        spawnCooldown += dtSec;
        if (beltOn && spawnCooldown > 2.6 && crates.filter((c) => !c.placed).length < 3) {
          spawnCooldown = 0;
          spawnWorkpiece();
        }

        let partReady = false;
        const overPallet = shuttleX > 1.85;

        for (let i = crates.length - 1; i >= 0; i--) {
          const c = crates[i];
          if (c.placed) {
            c.age += dtSec;
            if (crates.filter((x) => x.placed).length > 8) {
              const oldest = crates.findIndex((x) => x.placed);
              if (oldest >= 0) {
                group.remove(crates[oldest].mesh);
                crates.splice(oldest, 1);
              }
            }
            continue;
          }

          if (heldCrate === c) {
            c.x = shuttleX;
            c.y = 1.72 - zExt;
            c.z = 0;
          } else {
            if (beltOn && c.x < -1.1) {
              const blocked = crates.some(
                (other) => other !== c && !other.placed && !other.picked && other.x > c.x && other.x - c.x < 0.72
              );
              if (!blocked) {
                c.x = Math.min(-1.1, c.x + beltSpeed * dtSec);
              }
            }
            if (Math.abs(c.x - -1.1) < 0.16 && Math.abs(c.y - 1.24) < 0.2) {
              partReady = true;
              if (vacOn && !heldCrate && Math.abs(shuttleX - -1.1) < 0.25 && zExt > 0.35) {
                heldCrate = c;
                c.picked = true;
              }
            }
          }
          c.mesh.position.set(c.x, c.y, c.z);
        }

        if (placeSensorHold > 0) {
          placeSensorHold = Math.max(0, placeSensorHold - dtSec);
        }

        (stopBeam.material as THREE.MeshBasicMaterial).color.setHex(partReady ? 0x22c55e : 0xef4444);

        setSensorInput(pickSensorAddr, partReady);
        setSensorInput(palletSensorAddr, overPallet);
        setSensorInput(exitSensorAddr, placeSensorHold > 0);

        return {
          sortedCount: placedCount,
          rejectedCount: 0,
          dosedCount: placedCount,
          activeItems: crates.length,
          conveyorSpeedHz: speedHz,
        };
      },
      dispose() {
        disposables.forEach((d) => d.dispose());
      },
    };
  },
};
