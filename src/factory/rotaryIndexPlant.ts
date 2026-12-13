import * as THREE from 'three';
import type { FactoryPlantExtension, FactoryPlantInstance } from './factoryTypes.ts';

interface IndexPart {
  mesh: THREE.Group;
  capMesh: THREE.Mesh;
  stationAngle: number; // angle on turntable when mounted
  stamped: boolean;
  ejected: boolean;
  counted: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
}

export const ROTARY_INDEX_PLANT: FactoryPlantExtension = {
  id: 'rotary-press-cell',
  name: 'Rotary Indexing & Stamping Press 3D',
  title: 'Virtual Rotary Indexing & Press Station 3D',
  description:
    '6-station servo rotary indexing table with part feeder, pneumatic stamping press ram (Y1), eject diverter (Y2), home/station optical sensors, and safety light curtain.',
  compatibleDriver: 'Factory I/O Modbus / FX5U Positioning & Press',
  ioTags: [
    { tag: 'Plant_Start_PB', direction: 'SENSOR_OUT_TO_PLC_IN', defaultAddress: 'X0', description: 'Cell Start Pushbutton (NO)' },
    { tag: 'Plant_Stop_PB', direction: 'SENSOR_OUT_TO_PLC_IN', defaultAddress: 'X1', description: 'Cell Stop Pushbutton (NC)' },
    { tag: 'Table_Index_Home', direction: 'SENSOR_OUT_TO_PLC_IN', defaultAddress: 'X2', description: 'Station Home / Part-At-Press Sensor (X2)' },
    { tag: 'Press_Down_LS', direction: 'SENSOR_OUT_TO_PLC_IN', defaultAddress: 'X3', description: 'Press Bottom Dead Center Limit Switch (X3)' },
    { tag: 'Safety_EStop_Loop', direction: 'SENSOR_OUT_TO_PLC_IN', defaultAddress: 'X4', description: 'Safety Light Curtain & E-Stop Healthy' },
    { tag: 'Motor_M1_OL_Fault', direction: 'SENSOR_OUT_TO_PLC_IN', defaultAddress: 'X5', description: 'Servo Drive / Press Overload Fault' },
    { tag: 'Part_Eject_Count', direction: 'SENSOR_OUT_TO_PLC_IN', defaultAddress: 'X6', description: 'Finished Part Exit Chute Sensor (X6)' },
    { tag: 'Rotary_Drive_Y0', direction: 'PLC_OUT_TO_ACTUATOR_IN', defaultAddress: 'Y0', description: 'Rotary Table Index / Servo Drive Pulse (Y0)' },
    { tag: 'Press_Ram_Y1', direction: 'PLC_OUT_TO_ACTUATOR_IN', defaultAddress: 'Y1', description: 'Pneumatic Stamping Press Cylinder (Y1)' },
    { tag: 'Eject_Pusher_Y2', direction: 'PLC_OUT_TO_ACTUATOR_IN', defaultAddress: 'Y2', description: 'Finished Part Eject Cylinder (Y2)' },
    { tag: 'Alarm_Stack_Red', direction: 'PLC_OUT_TO_ACTUATOR_IN', defaultAddress: 'Y3', description: 'Cell Fault Beacon (Y3)' },
    { tag: 'Run_Stack_Green', direction: 'PLC_OUT_TO_ACTUATOR_IN', defaultAddress: 'Y4', description: 'Cell Running Beacon (Y4)' },
    { tag: 'VFD_Speed_Reference', direction: 'PLC_REG_TO_DRIVE', defaultAddress: 'D10', description: 'Index Angular Velocity (0.01 Hz)' },
    { tag: 'Servo_Pos_Target', direction: 'PLC_REG_TO_DRIVE', defaultAddress: 'D34', description: 'Servo Position Register (0..3600 pulses)' },
  ],
  cameraPresets: [
    { id: 'plant', label: 'Cell', position: [0.6, 5.2, 8.2], target: [0, 1.3, 0] },
    { id: 'dosing', label: 'Press', position: [-3.8, 3.3, 4.6], target: [-0.9, 1.6, 0] },
    { id: 'sorter', label: 'Chute', position: [3.6, 3.0, 4.8], target: [1.4, 1.0, 1.2] },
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

    const steelMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.42, metalness: 0.72 });
    const darkSteelMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5, metalness: 0.75 });
    const alumMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.3, metalness: 0.85 });
    const yellowMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.42, metalness: 0.15 });
    const copperMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.35, metalness: 0.45 });
    const greenMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, emissive: 0x000000, emissiveIntensity: 0 });
    const redMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, emissive: 0x000000, emissiveIntensity: 0 });
    const amberMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0x000000, emissiveIntensity: 0 });
    const laserMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
    const binMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.5, metalness: 0.35 });

    disposables.push(
      floorGeo, floorMat, steelMat, darkSteelMat, alumMat, yellowMat, copperMat,
      greenMat, redMat, amberMat, laserMat, binMat
    );

    // Yellow safety zone border
    const lineH = new THREE.BoxGeometry(7.6, 0.015, 0.08);
    const lineV = new THREE.BoxGeometry(0.08, 0.015, 5.4);
    [-2.7, 2.7].forEach((z) => {
      const m = new THREE.Mesh(lineH, yellowMat);
      m.position.set(0, 0.015, z);
      group.add(m);
    });
    [-3.8, 3.8].forEach((x) => {
      const m = new THREE.Mesh(lineV, yellowMat);
      m.position.set(x, 0.015, 0);
      group.add(m);
    });

    // Safety Light Curtain Pillars (Front Corners)
    [
      [-3.4, 2.3],
      [3.4, 2.3],
    ].forEach(([px, pz]) => {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.1, 0.12), yellowMat);
      p.position.set(px, 1.05, pz);
      p.castShadow = true;
      group.add(p);
    });

    // Heavy Machine Base Pedestal
    const base = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.72, 3.4), darkSteelMat);
    base.position.set(0, 0.36, 0);
    base.castShadow = true;
    base.receiveShadow = true;
    group.add(base);

    // Servo Rotary Indexer Drive & 6-Pocket Dial Plate
    const turntableGroup = new THREE.Group();
    turntableGroup.position.set(0, 0.84, 0);
    const platter = new THREE.Mesh(new THREE.CylinderGeometry(1.48, 1.48, 0.14, 36), alumMat);
    platter.castShadow = true;
    platter.receiveShadow = true;
    const centerHub = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.22, 20), steelMat);
    centerHub.position.y = 0.1;
    turntableGroup.add(platter, centerHub);

    // 6 CNC fixture nests around perimeter (r = 1.08)
    for (let i = 0; i < 6; i++) {
      const ang = (i * Math.PI) / 3;
      const nest = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.05, 18), darkSteelMat);
      nest.position.set(Math.cos(ang) * 1.08, 0.09, Math.sin(ang) * 1.08);
      turntableGroup.add(nest);
    }
    group.add(turntableGroup);

    // Station 1 (Left x = -1.08, z = 0): Pneumatic Stamping Press Gantry (Y1)
    const pressColL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.85, 0.16), steelMat);
    pressColL.position.set(-1.08, 1.65, -0.58);
    const pressColR = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.85, 0.16), steelMat);
    pressColR.position.set(-1.08, 1.65, 0.58);
    const pressCrown = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.26, 1.42), darkSteelMat);
    pressCrown.position.set(-1.08, 2.58, 0);
    const cylBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.58, 18), alumMat);
    cylBarrel.position.set(-1.08, 2.95, 0);
    group.add(pressColL, pressColR, pressCrown, cylBarrel);

    const pressRamGroup = new THREE.Group();
    pressRamGroup.position.set(-1.08, 2.15, 0);
    const ramRod = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.72, 16), alumMat);
    ramRod.position.y = 0.25;
    const ramDie = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.16, 20), copperMat);
    ramDie.position.y = -0.15;
    pressRamGroup.add(ramRod, ramDie);
    group.add(pressRamGroup);

    // Station 2 (Right x = +1.08, z = 0): Eject Pusher Cylinder & Exit Chute (Y2)
    const ejectBody = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.22, 0.24), darkSteelMat);
    ejectBody.position.set(0.32, 1.12, 0);
    const ejectHead = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.22, 0.26), yellowMat);
    ejectHead.position.set(0.64, 1.12, 0);
    group.add(ejectBody, ejectHead);

    const chute = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.08, 0.65), alumMat);
    chute.position.set(2.15, 0.78, 0);
    chute.rotation.z = -0.22;
    const exitBin = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.55, 0.95), binMat);
    exitBin.position.set(3.05, 0.28, 0);
    group.add(chute, exitBin);

    // Optical Laser Beams (Station Home X2 & Exit Chute X6)
    const beamHome = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.55, 8), laserMat.clone());
    beamHome.position.set(-1.08, 1.15, 0);
    beamHome.rotation.x = Math.PI / 2;
    const beamExit = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.68, 8), laserMat.clone());
    beamExit.position.set(2.35, 0.92, 0);
    beamExit.rotation.x = Math.PI / 2;
    group.add(beamHome, beamExit);

    // 3-Tier Stack Light Column
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.95, 12), alumMat);
    pole.position.set(1.55, 1.2, -1.55);
    const tierGeo = new THREE.CylinderGeometry(0.12, 0.12, 0.18, 16);
    const lGreen = new THREE.Mesh(tierGeo, greenMat);
    lGreen.position.set(1.55, 1.72, -1.55);
    const lAmber = new THREE.Mesh(tierGeo, amberMat);
    lAmber.position.set(1.55, 1.91, -1.55);
    const lRed = new THREE.Mesh(tierGeo, redMat);
    lRed.position.set(1.55, 2.1, -1.55);
    group.add(pole, lGreen, lAmber, lRed);

    const puckGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.12, 18);
    const capGeo = new THREE.CylinderGeometry(0.13, 0.13, 0.05, 16);
    disposables.push(lineH, lineV, tierGeo, puckGeo, capGeo, beamHome.material as THREE.Material, beamExit.material as THREE.Material);

    scene.add(group);

    const parts: IndexPart[] = [];
    let tableAngle = 0;
    let pressStroke = 0;
    let ejectStroke = 0;
    let ejectedTotal = 0;
    let stampedTotal = 0;
    let exitHoldTimer = 0;
    let spawnCooldown = 0;
    let elapsed = 0;
    let prevD34 = 0;
    let servoWrapTurns = 0;
    let servoAngleMode = false;

    const addPartAtFront = () => {
      if (parts.filter((p) => !p.ejected).length >= 5) return;
      // Snap to nearest unoccupied 60-deg fixture nest near front loading zone (PI/2 = 90 deg, preferring 2*PI/3 -> Press at PI)
      const desiredWorld = (Math.PI * 2) / 3;
      const desiredRel = desiredWorld - tableAngle;
      const quantizedIdx = Math.round(desiredRel / (Math.PI / 3));
      const relAngle = quantizedIdx * (Math.PI / 3);
      const busy = parts.some(
        (p) => !p.ejected && Math.abs(Math.atan2(Math.sin(p.stationAngle - relAngle), Math.cos(p.stationAngle - relAngle))) < 0.35
      );
      if (busy) return;

      const worldAng = relAngle + tableAngle;
      const g = new THREE.Group();
      const basePuck = new THREE.Mesh(puckGeo, steelMat);
      basePuck.castShadow = true;
      const capMat = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.35 });
      const cap = new THREE.Mesh(capGeo, capMat);
      cap.position.y = 0.085;
      g.add(basePuck, cap);
      g.position.set(Math.cos(worldAng) * 1.08, 0.99, Math.sin(worldAng) * 1.08);
      group.add(g);
      parts.push({
        mesh: g,
        capMesh: cap,
        stationAngle: relAngle,
        stamped: false,
        ejected: false,
        counted: false,
        x: Math.cos(worldAng) * 1.08,
        y: 0.99,
        z: Math.sin(worldAng) * 1.08,
        vx: 0,
        vy: 0,
        vz: 0,
        age: 0,
      });
    };

    const resetPlant = () => {
      parts.forEach((p) => {
        group.remove(p.mesh);
        (p.capMesh.material as THREE.Material).dispose();
      });
      parts.length = 0;
      tableAngle = 0;
      pressStroke = 0;
      ejectStroke = 0;
      ejectedTotal = 0;
      stampedTotal = 0;
      exitHoldTimer = 0;
      spawnCooldown = 0;
      prevD34 = 0;
      servoWrapTurns = 0;
      servoAngleMode = false;
      addPartAtFront();
    };

    addPartAtFront();

    return {
      group,
      spawnWorkpiece: addPartAtFront,
      resetPlant,
      step(dtSec, { plcOutputs, plcRegisters, plcRunning, tagMap, setSensorInput }) {
        elapsed += dtSec;
        const rotAddr = tagMap['Rotary_Drive_Y0'] || 'Y0';
        const pressAddr = tagMap['Press_Ram_Y1'] || 'Y1';
        const ejectAddr = tagMap['Eject_Pusher_Y2'] || 'Y2';
        const redAddr = tagMap['Alarm_Stack_Red'] || 'Y3';
        const greenAddr = tagMap['Run_Stack_Green'] || 'Y4';
        const homeAddr = tagMap['Table_Index_Home'] || 'X2';
        const pressLsAddr = tagMap['Press_Down_LS'] || 'X3';
        const exitAddr = tagMap['Part_Eject_Count'] || 'X6';
        const speedAddr = tagMap['VFD_Speed_Reference'] || 'D10';
        const servoPosAddr = tagMap['Servo_Pos_Target'] || 'D34';

        const rotOn = plcRunning && Boolean(plcOutputs[rotAddr]);
        const pressOn = plcRunning && Boolean(plcOutputs[pressAddr]);
        const ejectOn = plcRunning && Boolean(plcOutputs[ejectAddr]);
        const faultOn = plcRunning && Boolean(plcOutputs[redAddr]);
        const greenOn = plcRunning && Boolean(plcOutputs[greenAddr]);

        const rawHz = plcRegisters[speedAddr] ?? 3000;
        const rawD34 = plcRegisters[servoPosAddr] ?? 0;
        const angVel = rotOn ? 1.15 * THREE.MathUtils.clamp(rawHz / 3000, 0.3, 2.0) : 0;

        if (rawD34 !== prevD34) {
          if (prevD34 >= 2700 && rawD34 < 600) {
            servoWrapTurns++;
          }
          servoAngleMode = true;
          prevD34 = rawD34;
        }

        if (servoAngleMode) {
          const targetAngle = servoWrapTurns * Math.PI * 2 + (rawD34 / 3600) * Math.PI * 2;
          const diff = targetAngle - tableAngle;
          const maxStep = Math.max(1.8, angVel * 1.4) * dtSec;
          if (Math.abs(diff) <= maxStep) {
            tableAngle = targetAngle;
          } else {
            tableAngle += Math.sign(diff) * maxStep;
          }
        } else if (rotOn) {
          tableAngle += angVel * dtSec;
        }

        if (rotOn) {
          spawnCooldown += dtSec;
          if (spawnCooldown > 1.05) {
            spawnCooldown = 0;
            addPartAtFront();
          }
        }
        turntableGroup.rotation.y = -tableAngle;

        pressStroke = THREE.MathUtils.damp(pressStroke, pressOn ? 0.92 : 0, 16, dtSec);
        pressRamGroup.position.y = 2.15 - pressStroke;

        ejectStroke = THREE.MathUtils.damp(ejectStroke, ejectOn ? 0.85 : 0, 18, dtSec);
        ejectHead.position.x = 0.64 + ejectStroke;

        let partAtPress = false;
        const pressDown = pressStroke > 0.72;

        for (let i = parts.length - 1; i >= 0; i--) {
          const p = parts[i];
          if (!p.ejected) {
            const worldAng = p.stationAngle + tableAngle;
            p.x = Math.cos(worldAng) * 1.08;
            p.z = Math.sin(worldAng) * 1.08;
            p.y = 0.99;

            // Press zone near (-1.08, 0)
            if (Math.hypot(p.x + 1.08, p.z) < 0.34) {
              partAtPress = true;
              if (pressDown && !p.stamped) {
                p.stamped = true;
                stampedTotal++;
                (p.capMesh.material as THREE.MeshStandardMaterial).color.setHex(0x16a34a);
              }
            }

            // Eject zone near (+1.08, 0)
            if (ejectStroke > 0.36 && Math.hypot(p.x - 1.08, p.z) < 0.38) {
              p.ejected = true;
              p.vx = 2.2;
              p.vy = 0.3;
              exitHoldTimer = 0.25;
            }
            p.mesh.position.set(p.x, p.y, p.z);
          } else {
            p.age += dtSec;
            p.x += p.vx * dtSec;
            p.vy -= 8.5 * dtSec;
            p.y = Math.max(0.45, p.y + p.vy * dtSec);
            if (p.x >= 2.85 && !p.counted) {
              p.counted = true;
              ejectedTotal++;
            }
            p.mesh.position.set(p.x, p.y, p.z);
            if (p.age > 2.2) {
              group.remove(p.mesh);
              (p.capMesh.material as THREE.Material).dispose();
              parts.splice(i, 1);
            }
          }
        }

        if (exitHoldTimer > 0) exitHoldTimer = Math.max(0, exitHoldTimer - dtSec);
        const exitActive = exitHoldTimer > 0;

        (beamHome.material as THREE.MeshBasicMaterial).color.setHex(partAtPress ? 0x22c55e : 0xef4444);
        (beamExit.material as THREE.MeshBasicMaterial).color.setHex(exitActive ? 0x22c55e : 0xef4444);

        greenMat.emissive.setHex(greenOn ? 0x22c55e : 0x000000);
        greenMat.emissiveIntensity = greenOn ? 1.7 : 0;
        amberMat.emissive.setHex(pressOn || ejectOn ? 0xf59e0b : 0x000000);
        amberMat.emissiveIntensity = pressOn || ejectOn ? 1.7 : 0;
        const flash = Math.sin(elapsed * 12) > 0;
        redMat.emissive.setHex(faultOn && flash ? 0xef4444 : 0x000000);
        redMat.emissiveIntensity = faultOn && flash ? 2.1 : 0;

        setSensorInput(homeAddr, partAtPress);
        setSensorInput(pressLsAddr, pressDown);
        setSensorInput(exitAddr, exitActive);

        return {
          sortedCount: ejectedTotal,
          rejectedCount: 0,
          dosedCount: stampedTotal,
          activeItems: parts.length,
          conveyorSpeedHz: rotOn ? Number((rawHz / 100).toFixed(1)) : 0,
        };
      },
      dispose() {
        for (const p of parts) {
          (p.capMesh.material as THREE.Material).dispose();
        }
        disposables.forEach((d) => d.dispose());
      },
    };
  },
};
