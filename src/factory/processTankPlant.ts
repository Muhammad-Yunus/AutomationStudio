import * as THREE from 'three';
import type { FactoryPlantExtension, FactoryPlantInstance } from './factoryTypes.ts';

function createLevelScaleTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 128, 512);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 20px monospace';
  ctx.textAlign = 'right';
  for (let pct = 0; pct <= 100; pct += 10) {
    const y = 480 - (pct / 100) * 440;
    ctx.fillRect(10, y, pct % 20 === 0 ? 36 : 20, 4);
    if (pct % 20 === 0) {
      ctx.fillText(`${pct}%`, 114, y + 6);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export const PROCESS_TANK_PLANT: FactoryPlantExtension = {
  id: 'process-tank-pid',
  name: 'PID Reactor & Process Tank 3D',
  title: 'Virtual Process Tank & PID Loop 3D',
  description:
    'Closed-loop stainless mixing reactor with sight-glass graduated level gauge, live 12-bit analog level transmitter (0..4000 counts to D0), centrifugal feed pump, agitator, and motorized drain butterfly valve.',
  compatibleDriver: 'Factory I/O Modbus / FX5U Analog + PID Loop',
  ioTags: [
    { tag: 'Plant_Start_PB', direction: 'SENSOR_OUT_TO_PLC_IN', defaultAddress: 'X0', description: 'Process Auto Start Pushbutton (NO)' },
    { tag: 'Plant_Stop_PB', direction: 'SENSOR_OUT_TO_PLC_IN', defaultAddress: 'X1', description: 'Process Stop Pushbutton (NC)' },
    { tag: 'Tank_Low_Level_SW', direction: 'SENSOR_OUT_TO_PLC_IN', defaultAddress: 'X2', description: 'Low Level Float Switch (<22%)' },
    { tag: 'Tank_High_Level_SW', direction: 'SENSOR_OUT_TO_PLC_IN', defaultAddress: 'X3', description: 'High Level Overflow Switch (>85%)' },
    { tag: 'Safety_EStop_Loop', direction: 'SENSOR_OUT_TO_PLC_IN', defaultAddress: 'X4', description: 'Safety E-Stop Interlock Healthy' },
    { tag: 'Motor_M1_OL_Fault', direction: 'SENSOR_OUT_TO_PLC_IN', defaultAddress: 'X5', description: 'Pump / Agitator Thermal Fault' },
    { tag: 'Feed_Pump_M1', direction: 'PLC_OUT_TO_ACTUATOR_IN', defaultAddress: 'Y0', description: 'Proportional Feed Intake Pump' },
    { tag: 'Mixer_Agitator_Y1', direction: 'PLC_OUT_TO_ACTUATOR_IN', defaultAddress: 'Y1', description: 'Reactor Impeller Motor' },
    { tag: 'Drain_Valve_Y2', direction: 'PLC_OUT_TO_ACTUATOR_IN', defaultAddress: 'Y2', description: 'Process Discharge Butterfly Valve' },
    { tag: 'Alarm_Stack_Red', direction: 'PLC_OUT_TO_ACTUATOR_IN', defaultAddress: 'Y3', description: 'High-Level / Overload Beacon' },
    { tag: 'Run_Stack_Green', direction: 'PLC_OUT_TO_ACTUATOR_IN', defaultAddress: 'Y4', description: 'Auto PID Active Beacon' },
    { tag: 'Analog_Level_Raw', direction: 'PLC_REG_TO_DRIVE', defaultAddress: 'D0', description: 'Analog Level Sensor (0..4000 counts)' },
    { tag: 'VFD_Speed_Reference', direction: 'PLC_REG_TO_DRIVE', defaultAddress: 'D10', description: 'PID Pump Flow Command (0..4000)' },
  ],
  cameraPresets: [
    { id: 'plant', label: 'Reactor', position: [0.6, 4.5, 7.8], target: [0, 1.85, 0] },
    { id: 'dosing', label: 'Agitator', position: [-3.3, 4.3, 4.6], target: [0, 2.4, 0] },
    { id: 'sorter', label: 'Manifold', position: [3.5, 2.3, 5.2], target: [0.7, 1.0, 0] },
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

    const steelMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.36, metalness: 0.78 });
    const darkSteelMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.75 });
    const pipeMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.28, metalness: 0.88 });
    const safetyYellowMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.42, metalness: 0.14 });
    const blueMotorMat = new THREE.MeshStandardMaterial({ color: 0x0265b8, roughness: 0.35, metalness: 0.55 });
    const scaleTex = createLevelScaleTexture();
    const scaleMat = new THREE.MeshStandardMaterial({ map: scaleTex, roughness: 0.4 });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xdbeafe,
      roughness: 0.1,
      transparent: true,
      opacity: 0.35,
    });
    const liquidMat = new THREE.MeshStandardMaterial({
      color: 0x0284c7,
      roughness: 0.16,
      transparent: true,
      opacity: 0.84,
    });
    const flowGlowMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0,
      transparent: true,
      opacity: 0.85,
    });
    const stackGreenMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, emissive: 0x000000, emissiveIntensity: 0 });
    const stackAmberMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0x000000, emissiveIntensity: 0 });
    const stackRedMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, emissive: 0x000000, emissiveIntensity: 0 });

    disposables.push(
      floorGeo, floorMat, steelMat, darkSteelMat, pipeMat, safetyYellowMat, blueMotorMat,
      scaleTex, scaleMat, glassMat, liquidMat, flowGlowMat, stackGreenMat, stackAmberMat, stackRedMat
    );

    // Yellow floor perimeter
    const lineH = new THREE.BoxGeometry(8.2, 0.015, 0.08);
    const lineV = new THREE.BoxGeometry(0.08, 0.015, 4.8);
    [-2.4, 2.4].forEach((z) => {
      const m = new THREE.Mesh(lineH, safetyYellowMat);
      m.position.set(0, 0.015, z);
      group.add(m);
    });
    [-4.1, 4.1].forEach((x) => {
      const m = new THREE.Mesh(lineV, safetyYellowMat);
      m.position.set(x, 0.015, 0);
      group.add(m);
    });
    disposables.push(lineH, lineV);

    // Skid Platform + Drip Pan + Legs
    const skid = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.22, 2.9), darkSteelMat);
    skid.position.set(0, 0.11, 0);
    skid.receiveShadow = true;
    const trayRim = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.08, 2.5), steelMat);
    trayRim.position.set(0, 0.26, 0);
    group.add(skid, trayRim);

    const legGeo = new THREE.CylinderGeometry(0.09, 0.11, 0.45, 12);
    [
      [-0.95, -0.75],
      [0.95, -0.75],
      [-0.95, 0.75],
      [0.95, 0.75],
    ].forEach(([lx, lz]) => {
      const l = new THREE.Mesh(legGeo, steelMat);
      l.position.set(lx, 0.48, lz);
      group.add(l);
    });

    // Flanged Borosilicate Reactor Vessel
    const vessel = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 2.8, 32, 1, true), glassMat);
    vessel.position.set(0, 2.1, 0);
    const topFlange = new THREE.Mesh(new THREE.CylinderGeometry(1.26, 1.26, 0.14, 32), steelMat);
    topFlange.position.set(0, 3.55, 0);
    const botDish = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 0.92, 0.34, 32), steelMat);
    botDish.position.set(0, 0.62, 0);
    group.add(vessel, topFlange, botDish);

    // Animated Liquid Column inside Reactor
    const liqGeo = new THREE.CylinderGeometry(1.08, 1.08, 2.6, 28);
    liqGeo.translate(0, 1.3, 0);
    const liquidMesh = new THREE.Mesh(liqGeo, liquidMat);
    liquidMesh.position.set(0, 0.75, 0);
    group.add(liquidMesh);

    // Graduated Sight-Glass Level Column + Analog Level Transmitter Housing (D0)
    const scalePlate = new THREE.Mesh(new THREE.BoxGeometry(0.26, 2.4, 0.04), scaleMat);
    scalePlate.position.set(0.75, 2.08, 1.25);
    const sightGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 2.45, 12), glassMat);
    sightGlass.position.set(0.54, 2.08, 1.26);
    const sightFluidGeo = new THREE.CylinderGeometry(0.032, 0.032, 2.4, 12);
    sightFluidGeo.translate(0, 1.2, 0);
    const sightFluid = new THREE.Mesh(sightFluidGeo, liquidMat);
    sightFluid.position.set(0.54, 0.88, 1.26);
    const transmitter = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.32, 14), blueMotorMat);
    transmitter.position.set(0.52, 3.78, 0.45);
    group.add(scalePlate, sightGlass, sightFluid, transmitter);

    // Overhead Finned Agitator Gearmotor + Spinning Blades (Y1)
    const agGear = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.24, 18), darkSteelMat);
    agGear.position.set(0, 3.74, 0);
    const agMotor = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.56, 18), blueMotorMat);
    agMotor.position.set(0, 4.14, 0);
    group.add(agGear, agMotor);

    const impellerGroup = new THREE.Group();
    impellerGroup.position.set(0, 1.5, 0);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 2.6, 12), pipeMat);
    shaft.position.y = 0.9;
    const blade1 = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.18, 0.05), pipeMat);
    const blade2 = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.18, 1.45), pipeMat);
    blade1.rotation.x = 0.25;
    blade2.rotation.z = 0.25;
    impellerGroup.add(shaft, blade1, blade2);
    group.add(impellerGroup);

    // Centrifugal Feed Pump Skid (Left, Y0) + Flanged Intake Piping + Flow Sight Indicator
    const pumpMotor = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.72, 18), blueMotorMat);
    pumpMotor.rotation.z = Math.PI / 2;
    pumpMotor.position.set(-2.75, 0.65, 0);
    const pumpVolute = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.24, 18), steelMat);
    pumpVolute.rotation.z = Math.PI / 2;
    pumpVolute.position.set(-2.22, 0.65, 0);
    const feedPipeV = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 2.95, 12), pipeMat);
    feedPipeV.position.set(-2.22, 2.22, 0);
    const feedSight = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.5, 14), flowGlowMat);
    feedSight.position.set(-2.22, 2.2, 0);
    const feedPipeH = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 1.55, 12), pipeMat);
    feedPipeH.rotation.z = Math.PI / 2;
    feedPipeH.position.set(-1.45, 3.68, 0);
    group.add(pumpMotor, pumpVolute, feedPipeV, feedSight, feedPipeH);

    // Discharge Motorized Butterfly Drain Valve (Right, Y2)
    const drainPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 2.35, 12), pipeMat);
    drainPipe.rotation.z = Math.PI / 2;
    drainPipe.position.set(2.15, 0.56, 0);
    const flange1 = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.06, 14), darkSteelMat);
    flange1.rotation.z = Math.PI / 2;
    flange1.position.set(1.85, 0.56, 0);
    const flange2 = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.06, 14), darkSteelMat);
    flange2.rotation.z = Math.PI / 2;
    flange2.position.set(2.35, 0.56, 0);
    const actuator = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.36, 0.34), safetyYellowMat);
    actuator.position.set(2.1, 0.88, 0);
    const drainFlow = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.45, 12), flowGlowMat);
    drainFlow.rotation.z = Math.PI / 2;
    drainFlow.position.set(2.85, 0.56, 0);
    group.add(drainPipe, flange1, flange2, actuator, drainFlow);

    // Local Control Cabinet + 3-Tier Stack Light
    const cabinet = new THREE.Mesh(new THREE.BoxGeometry(0.62, 1.25, 0.55), steelMat);
    cabinet.position.set(2.35, 0.85, -1.25);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.72, 12), pipeMat);
    pole.position.set(2.35, 1.82, -1.25);
    const tierGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.16, 16);
    const lGreen = new THREE.Mesh(tierGeo, stackGreenMat);
    lGreen.position.set(2.35, 2.2, -1.25);
    const lAmber = new THREE.Mesh(tierGeo, stackAmberMat);
    lAmber.position.set(2.35, 2.37, -1.25);
    const lRed = new THREE.Mesh(tierGeo, stackRedMat);
    lRed.position.set(2.35, 2.54, -1.25);
    group.add(cabinet, pole, lGreen, lAmber, lRed);

    scene.add(group);
    disposables.push(legGeo, liqGeo, sightFluidGeo, tierGeo);

    let levelPct = 28;
    let totalBatches = 0;
    let prevHigh = false;
    let elapsed = 0;

    return {
      group,
      spawnWorkpiece() {
        levelPct = Math.max(8, levelPct - 20);
      },
      resetPlant() {
        levelPct = 28;
        totalBatches = 0;
      },
      step(dtSec, { plcOutputs, plcRegisters, plcRunning, tagMap, setSensorInput, setAnalogInput }) {
        elapsed += dtSec;
        const pumpAddr = tagMap['Feed_Pump_M1'] || 'Y0';
        const mixAddr = tagMap['Mixer_Agitator_Y1'] || 'Y1';
        const drainAddr = tagMap['Drain_Valve_Y2'] || 'Y2';
        const alarmAddr = tagMap['Alarm_Stack_Red'] || 'Y3';
        const greenAddr = tagMap['Run_Stack_Green'] || 'Y4';
        const levelRawAddr = tagMap['Analog_Level_Raw'] || 'D0';
        const speedAddr = tagMap['VFD_Speed_Reference'] || 'D10';

        const lowSwAddr = tagMap['Tank_Low_Level_SW'] || 'X2';
        const highSwAddr = tagMap['Tank_High_Level_SW'] || 'X3';

        const pumpOn = plcRunning && Boolean(plcOutputs[pumpAddr]);
        const mixOn = plcRunning && Boolean(plcOutputs[mixAddr]);
        const drainOn = plcRunning && Boolean(plcOutputs[drainAddr]);
        const alarmOn = plcRunning && Boolean(plcOutputs[alarmAddr]);
        const greenOn = plcRunning && Boolean(plcOutputs[greenAddr]);

        const cmdFlow = Math.max(0, Math.min(4000, plcRegisters[speedAddr] ?? 2400));
        const inflowRate = pumpOn ? (cmdFlow / 4000) * 16.5 : 0;
        const outflowRate = drainOn ? 12.0 : 3.2;

        levelPct = Math.max(4, Math.min(98, levelPct + (inflowRate - outflowRate) * dtSec));
        const scaleLevel = Math.max(0.04, levelPct / 100);
        liquidMesh.scale.y = scaleLevel;
        sightFluid.scale.y = scaleLevel;

        if (mixOn) {
          impellerGroup.rotation.y += dtSec * 8.0;
        }

        flowGlowMat.emissiveIntensity = pumpOn || drainOn ? 0.8 + Math.sin(elapsed * 14) * 0.4 : 0;
        feedSight.visible = pumpOn;
        drainFlow.visible = drainOn;

        stackGreenMat.emissive.setHex(greenOn ? 0x22c55e : 0x000000);
        stackGreenMat.emissiveIntensity = greenOn ? 1.7 : 0;
        stackAmberMat.emissive.setHex(drainOn || mixOn ? 0xf59e0b : 0x000000);
        stackAmberMat.emissiveIntensity = drainOn || mixOn ? 1.6 : 0;
        const flash = Math.sin(elapsed * 12) > 0;
        stackRedMat.emissive.setHex(alarmOn && flash ? 0xef4444 : 0x000000);
        stackRedMat.emissiveIntensity = alarmOn && flash ? 2.1 : 0;

        const isLow = levelPct <= 22;
        const isHigh = levelPct >= 85;
        if (isHigh && !prevHigh) totalBatches++;
        prevHigh = isHigh;

        setSensorInput(lowSwAddr, isLow);
        setSensorInput(highSwAddr, isHigh);
        if (setAnalogInput) {
          setAnalogInput(levelRawAddr, Math.round((levelPct / 100) * 4000));
        }

        return {
          sortedCount: Math.round(levelPct),
          rejectedCount: isHigh ? 1 : 0,
          dosedCount: totalBatches,
          activeItems: 1,
          conveyorSpeedHz: pumpOn ? Number(((cmdFlow / 4000) * 60).toFixed(1)) : 0,
        };
      },
      dispose() {
        disposables.forEach((d) => d.dispose());
      },
    };
  },
};
