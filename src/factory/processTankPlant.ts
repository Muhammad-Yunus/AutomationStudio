import * as THREE from 'three';
import type { FactoryPlantExtension, FactoryPlantInstance } from './factoryTypes.ts';

export const PROCESS_TANK_PLANT: FactoryPlantExtension = {
  id: 'process-tank-pid',
  name: 'PID Reactor & Process Tank 3D',
  title: 'Virtual Process Tank & PID Loop 3D',
  description: 'Closed-loop stainless mixing reactor with live 12-bit analog level transmitter (0..4000 counts to D0), VFD feed pump, overhead agitator, and drain solenoid.',
  compatibleDriver: 'Factory I/O Modbus / FX5U Analog + PID Loop',
  ioTags: [
    { tag: 'Plant_Start_PB', direction: 'SENSOR_OUT_TO_PLC_IN', defaultAddress: 'X0', description: 'Process Auto Start Pushbutton (NO)' },
    { tag: 'Plant_Stop_PB', direction: 'SENSOR_OUT_TO_PLC_IN', defaultAddress: 'X1', description: 'Process Stop Pushbutton (NC)' },
    { tag: 'Tank_Low_Level_SW', direction: 'SENSOR_OUT_TO_PLC_IN', defaultAddress: 'X2', description: 'Low Level Float Switch (<20%)' },
    { tag: 'Tank_High_Level_SW', direction: 'SENSOR_OUT_TO_PLC_IN', defaultAddress: 'X3', description: 'High Level Overflow Switch (>85%)' },
    { tag: 'Safety_EStop_Loop', direction: 'SENSOR_OUT_TO_PLC_IN', defaultAddress: 'X4', description: 'Safety E-Stop Interlock Healthy' },
    { tag: 'Motor_M1_OL_Fault', direction: 'SENSOR_OUT_TO_PLC_IN', defaultAddress: 'X5', description: 'Pump / Agitator Thermal Fault' },
    { tag: 'Feed_Pump_M1', direction: 'PLC_OUT_TO_ACTUATOR_IN', defaultAddress: 'Y0', description: 'Proportional Feed Intake Pump' },
    { tag: 'Mixer_Agitator_Y1', direction: 'PLC_OUT_TO_ACTUATOR_IN', defaultAddress: 'Y1', description: 'Reactor Impeller Motor' },
    { tag: 'Drain_Valve_Y2', direction: 'PLC_OUT_TO_ACTUATOR_IN', defaultAddress: 'Y2', description: 'Process Discharge Solenoid Valve' },
    { tag: 'Alarm_Stack_Red', direction: 'PLC_OUT_TO_ACTUATOR_IN', defaultAddress: 'Y3', description: 'High-Level / Overload Beacon' },
    { tag: 'Analog_Level_Raw', direction: 'PLC_REG_TO_DRIVE', defaultAddress: 'D0', description: 'Analog Level Sensor (0..4000 counts)' },
    { tag: 'VFD_Speed_Reference', direction: 'PLC_REG_TO_DRIVE', defaultAddress: 'D10', description: 'PID Pump Flow Command (0..4000)' },
  ],
  cameraPresets: [
    { id: 'plant', label: 'Reactor', position: [0.6, 4.4, 7.6], target: [0, 1.8, 0] },
    { id: 'dosing', label: 'Agitator', position: [-3.2, 4.2, 4.4], target: [0, 2.3, 0] },
    { id: 'sorter', label: 'Manifold', position: [3.4, 2.2, 5.2], target: [0.6, 1.0, 0] },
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

    const steelMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.35, metalness: 0.78 });
    const pipeMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.3, metalness: 0.85 });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xdbeafe,
      roughness: 0.1,
      transparent: true,
      opacity: 0.36,
    });
    const liquidMat = new THREE.MeshStandardMaterial({
      color: 0x0284c7,
      roughness: 0.18,
      transparent: true,
      opacity: 0.82,
    });
    const pumpOnMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, emissive: 0x16a34a, emissiveIntensity: 0 });
    const valveOnMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xd97706, emissiveIntensity: 0 });
    const alarmMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, emissive: 0x000000, emissiveIntensity: 0 });

    // Reactor Tank Support Skid
    const skid = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.25, 2.6), steelMat);
    skid.position.set(0, 0.125, 0);
    group.add(skid);

    // Glass Reactor Vessel
    const vessel = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 2.8, 32, 1, true), glassMat);
    vessel.position.set(0, 2.0, 0);
    const topCap = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 0.14, 32), steelMat);
    topCap.position.set(0, 3.45, 0);
    const botCap = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.0, 0.3, 32), steelMat);
    botCap.position.set(0, 0.5, 0);
    group.add(vessel, topCap, botCap);

    // Animated Liquid Column inside Reactor
    const liqGeo = new THREE.CylinderGeometry(1.08, 1.08, 2.6, 28);
    liqGeo.translate(0, 1.3, 0);
    const liquidMesh = new THREE.Mesh(liqGeo, liquidMat);
    liquidMesh.position.set(0, 0.65, 0);
    group.add(liquidMesh);

    // Overhead Agitator Motor + Spinning Blades
    const motor = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.65, 18), steelMat);
    motor.position.set(0, 3.85, 0);
    group.add(motor);

    const impellerGroup = new THREE.Group();
    impellerGroup.position.set(0, 1.5, 0);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.5, 12), pipeMat);
    shaft.position.y = 0.85;
    const blade1 = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.16, 0.05), pipeMat);
    const blade2 = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.16, 1.4), pipeMat);
    impellerGroup.add(shaft, blade1, blade2);
    group.add(impellerGroup);

    // Feed Intake Pump + Pipe (Left)
    const pumpBody = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.6, 16), pumpOnMat);
    pumpBody.rotation.z = Math.PI / 2;
    pumpBody.position.set(-2.6, 0.7, 0);
    const feedPipeV = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 3.0, 12), pipeMat);
    feedPipeV.position.set(-2.3, 2.2, 0);
    const feedPipeH = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 1.4, 12), pipeMat);
    feedPipeH.rotation.z = Math.PI / 2;
    feedPipeH.position.set(-1.6, 3.65, 0);
    group.add(pumpBody, feedPipeV, feedPipeH);

    // Discharge Drain Valve + Pipe (Right)
    const drainPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 2.1, 12), pipeMat);
    drainPipe.rotation.z = Math.PI / 2;
    drainPipe.position.set(2.0, 0.52, 0);
    const drainValve = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.44, 0.36), valveOnMat);
    drainValve.position.set(2.1, 0.68, 0);
    group.add(drainPipe, drainValve);

    // Stack Light Beacon
    const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.28, 16), alarmMat);
    beacon.position.set(1.15, 3.7, 0.9);
    group.add(beacon);

    scene.add(group);
    disposables.push(floorGeo, floorMat, steelMat, pipeMat, glassMat, liquidMat, liqGeo, pumpOnMat, valveOnMat, alarmMat);

    let levelPct = 28;
    let totalBatches = 0;
    let prevHigh = false;

    return {
      group,
      spawnWorkpiece() {
        // Trigger a disturbance surge (+18% load drop/spike test)
        levelPct = Math.max(8, levelPct - 20);
      },
      resetPlant() {
        levelPct = 28;
        totalBatches = 0;
      },
      step(dtSec, { plcOutputs, plcRegisters, plcRunning, tagMap, setSensorInput, setAnalogInput }) {
        const pumpAddr = tagMap['Feed_Pump_M1'] || 'Y0';
        const mixAddr = tagMap['Mixer_Agitator_Y1'] || 'Y1';
        const drainAddr = tagMap['Drain_Valve_Y2'] || 'Y2';
        const alarmAddr = tagMap['Alarm_Stack_Red'] || 'Y3';
        const levelRawAddr = tagMap['Analog_Level_Raw'] || 'D0';
        const speedAddr = tagMap['VFD_Speed_Reference'] || 'D10';

        const lowSwAddr = tagMap['Tank_Low_Level_SW'] || 'X2';
        const highSwAddr = tagMap['Tank_High_Level_SW'] || 'X3';

        const pumpOn = plcRunning && Boolean(plcOutputs[pumpAddr]);
        const mixOn = plcRunning && Boolean(plcOutputs[mixAddr]);
        const drainOn = plcRunning && Boolean(plcOutputs[drainAddr]);
        const alarmOn = plcRunning && Boolean(plcOutputs[alarmAddr]);

        const cmdFlow = Math.max(0, Math.min(4000, plcRegisters[speedAddr] ?? 2400));
        const inflowRate = pumpOn ? (cmdFlow / 4000) * 16.5 : 0;
        const outflowRate = drainOn ? 12.0 : 3.2; // Natural downstream consumption + drain valve

        levelPct = Math.max(4, Math.min(98, levelPct + (inflowRate - outflowRate) * dtSec));
        liquidMesh.scale.y = Math.max(0.04, levelPct / 100);

        if (mixOn) {
          impellerGroup.rotation.y += dtSec * 7.5;
        }

        pumpOnMat.emissiveIntensity = pumpOn ? 1.1 : 0;
        valveOnMat.emissiveIntensity = drainOn ? 1.2 : 0;
        alarmMat.emissive.setHex(alarmOn || levelPct >= 86 ? 0xef4444 : 0x000000);
        alarmMat.emissiveIntensity = alarmOn || levelPct >= 86 ? 2.0 : 0;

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
