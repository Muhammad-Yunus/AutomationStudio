import * as THREE from 'three';
import type { FactoryPlantExtension, FactoryPlantInstance } from './factoryTypes.ts';

interface BottleItem {
  mesh: THREE.Group;
  fillMesh: THREE.Mesh;
  defective: boolean;
  x: number;
  y: number;
  z: number;
  vy: number;
  vz: number;
  filled: boolean;
  rejected: boolean;
  counted: boolean;
  age: number;
}

export const BOTTLING_LINE_PLANT: FactoryPlantExtension = {
  id: 'bottling-fill-line',
  name: 'Bottling & Cap Inspection Line 3D',
  title: 'Virtual Bottling & Cap Inspection Line 3D',
  description: 'Modular Factory I/O extension: high-speed bottle filling station with optical defect diverter and exit counter.',
  compatibleDriver: 'Factory I/O Modbus / FX5U Direct Tag Map',
  ioTags: [
    { tag: 'Plant_Start_PB', direction: 'SENSOR_OUT_TO_PLC_IN', defaultAddress: 'X0', description: 'Line Start Pushbutton (NO)' },
    { tag: 'Plant_Stop_PB', direction: 'SENSOR_OUT_TO_PLC_IN', defaultAddress: 'X1', description: 'Line Stop Pushbutton (NC)' },
    { tag: 'Bottle_Fill_Sensor', direction: 'SENSOR_OUT_TO_PLC_IN', defaultAddress: 'X2', description: 'Fill Nozzle Presence Photoeye' },
    { tag: 'Cap_Defect_Sensor', direction: 'SENSOR_OUT_TO_PLC_IN', defaultAddress: 'X3', description: 'Missing Cap Optical Detector' },
    { tag: 'Safety_EStop_Loop', direction: 'SENSOR_OUT_TO_PLC_IN', defaultAddress: 'X4', description: 'Safety E-Stop Loop Healthy' },
    { tag: 'Motor_M1_OL_Fault', direction: 'SENSOR_OUT_TO_PLC_IN', defaultAddress: 'X5', description: 'Drive Overload Contact' },
    { tag: 'Bottle_Exit_Count', direction: 'SENSOR_OUT_TO_PLC_IN', defaultAddress: 'X6', description: 'Exit Conveyor Counter Sensor' },
    { tag: 'Conveyor_Drive_M1', direction: 'PLC_OUT_TO_ACTUATOR_IN', defaultAddress: 'Y0', description: 'Bottling Conveyor Motor' },
    { tag: 'Fill_Head_Valve_Y1', direction: 'PLC_OUT_TO_ACTUATOR_IN', defaultAddress: 'Y1', description: 'Bottle Filler Solenoid' },
    { tag: 'Reject_Arm_Y2', direction: 'PLC_OUT_TO_ACTUATOR_IN', defaultAddress: 'Y2', description: 'Defective Bottle Diverter' },
    { tag: 'Alarm_Stack_Red', direction: 'PLC_OUT_TO_ACTUATOR_IN', defaultAddress: 'Y3', description: 'Line Fault Beacon' },
    { tag: 'VFD_Speed_Reference', direction: 'PLC_REG_TO_DRIVE', defaultAddress: 'D10', description: 'Bottling VFD Speed Register (0.01 Hz)' },
  ],
  cameraPresets: [
    { id: 'plant', label: 'Plant', position: [0.2, 5.1, 8.8], target: [0.2, 1.0, 0] },
    { id: 'line', label: 'Line', position: [-6.4, 3.3, 5.2], target: [0.4, 1.0, 0] },
    { id: 'dosing', label: 'Filler', position: [-1.4, 3.0, 4.2], target: [-1.4, 1.4, 0] },
    { id: 'sorter', label: 'Diverter', position: [2.0, 3.2, 4.4], target: [1.8, 1.1, 0.3] },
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

    const steelMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4, metalness: 0.75 });
    const beltMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.75, metalness: 0.1 });
    const bottleGlassMat = new THREE.MeshPhysicalMaterial({
      color: 0xe0f2fe,
      roughness: 0.12,
      transparent: true,
      opacity: 0.65,
    });
    const defectMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.35 });
    const fillLiquidMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.2 });
    const laserMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
    const paddleMat = new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.35, metalness: 0.4 });
    const alarmMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, emissive: 0x000000, emissiveIntensity: 0 });

    const beltGeo = new THREE.BoxGeometry(10.0, 0.08, 1.0);
    const belt = new THREE.Mesh(beltGeo, beltMat);
    belt.position.set(-0.3, 1.0, 0);
    group.add(belt);

    const legGeo = new THREE.BoxGeometry(0.12, 1.0, 0.12);
    [-4.6, -1.5, 1.5, 4.2].forEach((x) => {
      const l1 = new THREE.Mesh(legGeo, steelMat);
      l1.position.set(x, 0.5, 0.48);
      const l2 = new THREE.Mesh(legGeo, steelMat);
      l2.position.set(x, 0.5, -0.48);
      group.add(l1, l2);
    });

    // Filler Arch
    const archGeo = new THREE.BoxGeometry(0.9, 1.3, 1.3);
    const arch = new THREE.Mesh(archGeo, steelMat);
    arch.position.set(-1.5, 2.35, 0);
    group.add(arch);

    const streamGeo = new THREE.CylinderGeometry(0.03, 0.03, 0.65, 10);
    const stream = new THREE.Mesh(streamGeo, fillLiquidMat);
    stream.position.set(-1.5, 1.65, 0);
    stream.visible = false;
    group.add(stream);

    // Diverter arm
    const diverter = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.22, 0.1), paddleMat);
    diverter.position.set(1.8, 1.25, -0.58);
    group.add(diverter);

    // Stack light
    const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.24, 16), alarmMat);
    beacon.position.set(-4.6, 1.85, 0.9);
    group.add(beacon);

    // Laser beams
    const beamGeo = new THREE.CylinderGeometry(0.012, 0.012, 1.1, 8);
    beamGeo.rotateX(Math.PI / 2);
    const beamA = new THREE.Mesh(beamGeo, laserMat.clone());
    beamA.position.set(-1.7, 1.25, 0);
    const beamB = new THREE.Mesh(beamGeo, laserMat.clone());
    beamB.position.set(1.55, 1.25, 0);
    group.add(beamA, beamB);

    const bottleGeo = new THREE.CylinderGeometry(0.16, 0.18, 0.58, 16);
    const fillGeo = new THREE.CylinderGeometry(0.14, 0.15, 0.38, 14);
    disposables.push(
      floorGeo, floorMat, steelMat, beltMat, bottleGlassMat, defectMat, fillLiquidMat,
      laserMat, paddleMat, alarmMat, beltGeo, legGeo, archGeo, streamGeo, beamGeo,
      bottleGeo, fillGeo, beamA.material as THREE.Material, beamB.material as THREE.Material
    );

    const items: BottleItem[] = [];
    let spawnTimer = 0;
    let count = 0;
    let sortedCount = 0;
    let rejectedCount = 0;
    let dosedCount = 0;
    let pusherExt = 0;
    let elapsed = 0;

    const spawnWorkpiece = (variant?: 'blue' | 'orange') => {
      if (items.length > 14) return;
      const defective = variant === 'orange' || (variant === undefined && count % 4 === 3);
      count++;
      const g = new THREE.Group();
      const body = new THREE.Mesh(bottleGeo, defective ? defectMat : bottleGlassMat);
      body.castShadow = true;
      const fillMesh = new THREE.Mesh(fillGeo, fillLiquidMat);
      fillMesh.position.y = -0.08;
      fillMesh.visible = false;
      g.add(body, fillMesh);
      g.position.set(-4.8, 1.32, 0);
      group.add(g);
      items.push({
        mesh: g,
        fillMesh,
        defective,
        x: -4.8,
        y: 1.32,
        z: 0,
        vy: 0,
        vz: 0,
        filled: false,
        rejected: false,
        counted: false,
        age: 0,
      });
    };

    spawnWorkpiece('blue');
    scene.add(group);

    return {
      group,
      spawnWorkpiece,
      resetPlant() {
        items.forEach((it) => group.remove(it.mesh));
        items.length = 0;
        sortedCount = 0;
        rejectedCount = 0;
        dosedCount = 0;
        spawnWorkpiece('blue');
      },
      step(dtSec, { plcOutputs, plcRegisters, plcRunning, tagMap, setSensorInput }) {
        elapsed += dtSec;
        const addrMotor = tagMap['Conveyor_Drive_M1'] || 'Y0';
        const addrFill = tagMap['Fill_Head_Valve_Y1'] || 'Y1';
        const addrReject = tagMap['Reject_Arm_Y2'] || 'Y2';
        const addrFault = tagMap['Alarm_Stack_Red'] || 'Y3';
        const addrSpeedReg = tagMap['VFD_Speed_Reference'] || 'D10';
        const addrFillSensor = tagMap['Bottle_Fill_Sensor'] || 'X2';
        const addrDefectSensor = tagMap['Cap_Defect_Sensor'] || 'X3';
        const addrExitSensor = tagMap['Bottle_Exit_Count'] || 'X6';

        const motorOn = plcRunning && Boolean(plcOutputs[addrMotor]);
        const fillOn = plcRunning && Boolean(plcOutputs[addrFill]);
        const rejectOn = plcRunning && Boolean(plcOutputs[addrReject]);
        const faultOn = Boolean(plcOutputs[addrFault]);

        const rawHz = plcRegisters[addrSpeedReg] ?? plcRegisters['D10'] ?? 3000;
        const speed = motorOn ? 1.55 * THREE.MathUtils.clamp(rawHz / 3000, 0.3, 2.0) : 0;

        if (motorOn) {
          spawnTimer += dtSec;
          if (spawnTimer > 2.2) {
            spawnTimer = 0;
            spawnWorkpiece();
          }
        }

        stream.visible = fillOn;
        pusherExt = THREE.MathUtils.damp(pusherExt, rejectOn ? 0.9 : 0, 18, dtSec);
        diverter.position.z = -0.58 + pusherExt;

        const blink = Math.sin(elapsed * 12) > 0;
        alarmMat.emissive.setHex(faultOn && blink ? 0xef4444 : 0x000000);
        alarmMat.emissiveIntensity = faultOn && blink ? 2.0 : 0;

        let sA = false;
        let sB = false;
        let sExit = false;

        for (let i = items.length - 1; i >= 0; i--) {
          const it = items[i];
          if (!it.rejected && it.x < 4.7) it.x += speed * dtSec;
          if (!it.rejected && it.x >= -2.0 && it.x <= -1.0) {
            sA = true;
            if (fillOn && !it.filled) {
              it.filled = true;
              it.fillMesh.visible = true;
              dosedCount++;
            }
          }
          if (!it.rejected && it.defective && it.x >= 1.3 && it.x <= 2.1) {
            sB = true;
          }
          if (!it.rejected && pusherExt > 0.35 && Math.abs(it.x - 1.8) < 0.4) {
            it.rejected = true;
            it.vz = 2.2;
          }
          if (it.rejected) {
            it.age += dtSec;
            it.z += it.vz * dtSec;
            if (it.z > 0.65) {
              it.vy -= 9 * dtSec;
              it.y += it.vy * dtSec;
            }
            if (it.y <= 0.35) {
              it.y = 0.35;
              it.vy = 0;
              if (!it.counted) {
                it.counted = true;
                rejectedCount++;
              }
            }
          } else if (it.x >= 4.7) {
            it.age += dtSec;
            if (!it.counted) {
              it.counted = true;
              sortedCount++;
            }
          }
          if (!it.rejected && it.x >= 4.2 && it.x <= 4.65) sExit = true;
          it.mesh.position.set(it.x, it.y, it.z);
          if (it.counted && it.age > 1.8) {
            group.remove(it.mesh);
            items.splice(i, 1);
          }
        }

        (beamA.material as THREE.MeshBasicMaterial).color.setHex(sA ? 0x22c55e : 0xef4444);
        (beamB.material as THREE.MeshBasicMaterial).color.setHex(sB ? 0x22c55e : 0xef4444);
        setSensorInput(addrFillSensor, sA);
        setSensorInput(addrDefectSensor, sB);
        setSensorInput(addrExitSensor, sExit);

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
