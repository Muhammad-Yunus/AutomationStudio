import * as THREE from 'three';
import type { FactoryPlantExtension, FactoryPlantInstance, FactoryIoTagSpec } from './factoryTypes.ts';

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
  workpieceType: 'tote' | 'bottle' | 'crate';
  conveyorLength?: number;
  stations: CustomStationSpec[];
}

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

export function buildCustomFactoryExtension(spec: CustomFactorySceneSpec): FactoryPlantExtension {
  const safeId = spec.id.trim() || `custom-plant-${Date.now()}`;
  const beltLen = Math.max(7, Math.min(12, spec.conveyorLength ?? 10));
  const halfLen = beltLen / 2;

  const ioTags: FactoryIoTagSpec[] = [
    { tag: 'Plant_Start_PB', direction: 'SENSOR_OUT_TO_PLC_IN', defaultAddress: 'X0', description: 'Line Start Pushbutton (NO)' },
    { tag: 'Plant_Stop_PB', direction: 'SENSOR_OUT_TO_PLC_IN', defaultAddress: 'X1', description: 'Line Stop Pushbutton (NC)' },
    { tag: 'PhotoEye_Dosing_A', direction: 'SENSOR_OUT_TO_PLC_IN', defaultAddress: 'X2', description: 'Station 1 Process Presence Sensor' },
    { tag: 'PhotoEye_Reject_B', direction: 'SENSOR_OUT_TO_PLC_IN', defaultAddress: 'X3', description: 'Station 2 Inspection / Reject Sensor' },
    { tag: 'Safety_EStop_Loop', direction: 'SENSOR_OUT_TO_PLC_IN', defaultAddress: 'X4', description: 'Safety Relay E-Stop Loop Healthy' },
    { tag: 'Motor_M1_OL_Fault', direction: 'SENSOR_OUT_TO_PLC_IN', defaultAddress: 'X5', description: 'Drive Thermal Overload Fault' },
    { tag: 'PhotoEye_Exit_Count', direction: 'SENSOR_OUT_TO_PLC_IN', defaultAddress: 'X6', description: 'Exit Conveyor Part Counter Sensor' },
    { tag: 'Conveyor_Belt_M1', direction: 'PLC_OUT_TO_ACTUATOR_IN', defaultAddress: 'Y0', description: 'Main Conveyor Belt Drive Motor' },
    { tag: 'Dosing_Solenoid_Y1', direction: 'PLC_OUT_TO_ACTUATOR_IN', defaultAddress: 'Y1', description: 'Primary Process / Dosing Actuator' },
    { tag: 'Pneumatic_Sorter_Y2', direction: 'PLC_OUT_TO_ACTUATOR_IN', defaultAddress: 'Y2', description: 'Pneumatic Reject Pusher Cylinder' },
    { tag: 'Alarm_Stack_Red', direction: 'PLC_OUT_TO_ACTUATOR_IN', defaultAddress: 'Y3', description: 'Red Fault Beacon' },
    { tag: 'Run_Stack_Green', direction: 'PLC_OUT_TO_ACTUATOR_IN', defaultAddress: 'Y4', description: 'Green Run Beacon' },
    { tag: 'VFD_Speed_Reference', direction: 'PLC_REG_TO_DRIVE', defaultAddress: 'D10', description: 'Conveyor VFD Speed Reference' },
  ];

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

      // Dynamic Stations from Gemini Blueprint
      const stations = spec.stations.length > 0
        ? spec.stations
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
