import * as THREE from 'three';
import type { FactoryPlantExtension, FactoryPlantInstance } from './factoryTypes.ts';

interface CrateItem {
  mesh: THREE.Mesh;
  x: number;
  y: number;
  z: number;
  picked: boolean;
  placed: boolean;
  age: number;
}

export const PICK_PLACE_PLANT: FactoryPlantExtension = {
  id: 'pick-place-palletizer',
  name: 'Gantry Pick & Place Palletizer 3D',
  title: 'Virtual Gantry Pick & Place Cell 3D',
  description: '3-axis cartesian gantry pick-and-place cell with infeed conveyor, vacuum Z-axis actuator, X-shuttle carriage, and 2x2 pallet station.',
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
    { tag: 'VFD_Speed_Reference', direction: 'PLC_REG_TO_DRIVE', defaultAddress: 'D10', description: 'Infeed Conveyor Speed Reference' },
  ],
  cameraPresets: [
    { id: 'plant', label: 'Cell', position: [1.4, 5.2, 8.6], target: [0.4, 1.3, 0.2] },
    { id: 'line', label: 'Gantry', position: [-3.8, 3.8, 6.0], target: [0.5, 1.7, 0] },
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
    const alumMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.35, metalness: 0.82 });
    const beltMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.75, metalness: 0.1 });
    const yellowMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.38, metalness: 0.15 });
    const palletMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.75 });
    const crateBlueMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.35 });
    const crateOrangeMat = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.35 });
    const laserMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
    const vacuumOnMat = new THREE.MeshStandardMaterial({ color: 0x10b981, emissive: 0x059669, emissiveIntensity: 0.6 });
    const alarmMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, emissive: 0x000000, emissiveIntensity: 0 });

    // Infeed Conveyor (-4.8 to -0.8)
    const belt = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.12, 1.05), beltMat);
    belt.position.set(-2.8, 1.0, 0);
    belt.receiveShadow = true;
    group.add(belt);

    const legGeo = new THREE.BoxGeometry(0.12, 1.0, 0.12);
    [-4.7, -2.8, -0.9].forEach((x) => {
      const l1 = new THREE.Mesh(legGeo, steelMat);
      l1.position.set(x, 0.5, 0.45);
      const l2 = new THREE.Mesh(legGeo, steelMat);
      l2.position.set(x, 0.5, -0.45);
      group.add(l1, l2);
    });

    // Pick stop bumper & laser sensor
    const stopBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1.15, 8), laserMat.clone());
    stopBeam.rotation.x = Math.PI / 2;
    stopBeam.position.set(-1.1, 1.28, 0);
    group.add(stopBeam);

    // Output Pallet Station (x = +2.2)
    const palletDeck = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.16, 1.8), palletMat);
    palletDeck.position.set(2.2, 0.52, 0);
    palletDeck.receiveShadow = true;
    const palletStand = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.44, 1.6), steelMat);
    palletStand.position.set(2.2, 0.22, 0);
    group.add(palletStand, palletDeck);

    // Overhead 3-Axis Gantry Portal Frame
    [
      [-1.7, -1.0],
      [-1.7, 1.0],
      [3.5, -1.0],
      [3.5, 1.0],
    ].forEach(([x, z]) => {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.16, 3.6, 0.16), steelMat);
      col.position.set(x, 1.8, z);
      group.add(col);
    });

    [-1.0, 1.0].forEach((z) => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.18, 0.16), alumMat);
      rail.position.set(0.9, 3.55, z);
      group.add(rail);
    });

    // Moving X-Shuttle Bridge
    const shuttleGroup = new THREE.Group();
    shuttleGroup.position.set(-1.1, 3.55, 0);
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, 2.2), yellowMat);
    const carriage = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.34, 0.45), steelMat);
    shuttleGroup.add(bridge, carriage);

    // Moving Z-Axis Piston & Vacuum Cup
    const zMastGroup = new THREE.Group();
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.65, 14), alumMat);
    rod.position.y = -0.75;
    const vacuumHead = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.14, 16), vacuumOnMat);
    vacuumHead.position.y = -1.6;
    zMastGroup.add(rod, vacuumHead);
    shuttleGroup.add(zMastGroup);
    group.add(shuttleGroup);

    // Fault Stack Light
    const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.26, 16), alarmMat);
    beacon.position.set(-1.7, 3.8, 1.0);
    group.add(beacon);

    scene.add(group);

    const crateGeo = new THREE.BoxGeometry(0.48, 0.38, 0.48);
    disposables.push(
      floorGeo, floorMat, steelMat, alumMat, beltMat, yellowMat, palletMat,
      crateBlueMat, crateOrangeMat, laserMat, vacuumOnMat, alarmMat, legGeo, crateGeo
    );

    const crates: CrateItem[] = [];
    let placedCount = 0;
    let spawnCooldown = 0;
    let shuttleX = -1.1; // -1.1 pick, +2.2 place
    let zExt = 0; // 0 up, 1 down
    let heldCrate: CrateItem | null = null;
    let prevPlaceSensor = false;

    const spawnWorkpiece = (variant?: 'blue' | 'orange') => {
      if (crates.length >= 10) return;
      const isOrange = variant ? variant === 'orange' : crates.length % 2 === 1;
      const mesh = new THREE.Mesh(crateGeo, isOrange ? crateOrangeMat : crateBlueMat);
      mesh.castShadow = true;
      mesh.position.set(-4.5, 1.25, 0);
      group.add(mesh);
      crates.push({ mesh, x: -4.5, y: 1.25, z: 0, picked: false, placed: false, age: 0 });
    };

    const resetPlant = () => {
      crates.forEach((c) => group.remove(c.mesh));
      crates.length = 0;
      placedCount = 0;
      shuttleX = -1.1;
      zExt = 0;
      heldCrate = null;
      spawnCooldown = 0;
      spawnWorkpiece('blue');
    };

    spawnWorkpiece('blue');

    return {
      group,
      spawnWorkpiece,
      resetPlant,
      step(dtSec, { plcOutputs, plcRegisters, plcRunning, tagMap, setSensorInput }) {
        const beltAddr = tagMap['Infeed_Belt_M1'] || 'Y0';
        const vacAddr = tagMap['Gantry_Z_Vacuum_Y1'] || 'Y1';
        const xAddr = tagMap['Gantry_X_Shuttle_Y2'] || 'Y2';
        const alarmAddr = tagMap['Alarm_Stack_Red'] || 'Y3';
        const speedAddr = tagMap['VFD_Speed_Reference'] || 'D10';

        const pickSensorAddr = tagMap['Part_At_PickZone'] || 'X2';
        const palletSensorAddr = tagMap['Gantry_At_Pallet'] || 'X3';
        const exitSensorAddr = tagMap['Pallet_Placed_Count'] || 'X6';

        const beltOn = plcRunning && Boolean(plcOutputs[beltAddr]);
        const vacOn = plcRunning && Boolean(plcOutputs[vacAddr]);
        const goPallet = plcRunning && Boolean(plcOutputs[xAddr]);
        const alarmOn = plcRunning && Boolean(plcOutputs[alarmAddr]);

        const speedRef = plcRegisters[speedAddr] ?? 3000;
        const speedHz = beltOn ? Number((speedRef / 100).toFixed(1)) : 0;
        const beltSpeed = beltOn ? Math.max(0.5, (speedRef / 3000) * 1.4) : 0;

        alarmMat.emissive.setHex(alarmOn ? 0xef4444 : 0x000000);
        alarmMat.emissiveIntensity = alarmOn ? 2.0 : 0;
        vacuumOnMat.emissiveIntensity = vacOn ? 1.4 : 0.1;

        // Gantry Kinematics (X traverse + Z dip)
        const targetX = goPallet ? 2.2 : -1.1;
        shuttleX += (targetX - shuttleX) * Math.min(1, dtSec * 4.5);
        shuttleGroup.position.x = shuttleX;

        const targetZExt = vacOn && (Math.abs(shuttleX - -1.1) < 0.25 || Math.abs(shuttleX - 2.2) < 0.25) ? 0.62 : 0;
        zExt += (targetZExt - zExt) * Math.min(1, dtSec * 6.5);
        zMastGroup.position.y = -zExt;

        // Move infeed crates & pick/place logic
        spawnCooldown += dtSec;
        if (beltOn && spawnCooldown > 2.8 && crates.filter((c) => !c.placed).length < 3) {
          spawnCooldown = 0;
          spawnWorkpiece();
        }

        let partReady = false;
        const overPallet = shuttleX > 1.85;
        let pulsePlaced = false;

        for (let i = crates.length - 1; i >= 0; i--) {
          const c = crates[i];
          if (c.placed) {
            c.age += dtSec;
            if (c.age > 6 && crates.length > 5) {
              group.remove(c.mesh);
              crates.splice(i, 1);
            }
            continue;
          }

          if (heldCrate === c) {
            c.x = shuttleX;
            c.y = 1.68 - zExt;
            c.z = 0;
            if (!vacOn && overPallet) {
              heldCrate = null;
              c.picked = false;
              c.placed = true;
              const slot = placedCount % 4;
              c.x = 1.75 + (slot % 2) * 0.85;
              c.z = slot < 2 ? -0.45 : 0.45;
              c.y = 0.79;
              placedCount++;
              pulsePlaced = true;
            }
          } else {
            if (beltOn && c.x < -1.1) {
              const blocked = crates.some((other) => other !== c && !other.placed && !other.picked && other.x > c.x && other.x - c.x < 0.72);
              if (!blocked) {
                c.x = Math.min(-1.1, c.x + beltSpeed * dtSec);
              }
            }
            if (Math.abs(c.x - -1.1) < 0.16 && Math.abs(c.y - 1.25) < 0.2) {
              partReady = true;
              if (vacOn && !heldCrate && Math.abs(shuttleX - -1.1) < 0.25 && zExt > 0.35) {
                heldCrate = c;
                c.picked = true;
              }
            }
          }
          c.mesh.position.set(c.x, c.y, c.z);
        }

        (stopBeam.material as THREE.MeshBasicMaterial).color.setHex(partReady ? 0x22c55e : 0xef4444);

        setSensorInput(pickSensorAddr, partReady);
        setSensorInput(palletSensorAddr, overPallet);
        if (pulsePlaced || prevPlaceSensor) {
          setSensorInput(exitSensorAddr, pulsePlaced);
          prevPlaceSensor = pulsePlaced;
        }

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
