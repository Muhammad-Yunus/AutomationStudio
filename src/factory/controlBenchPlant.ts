import * as THREE from 'three';
import type { FactoryPlantExtension, FactoryPlantInstance } from './factoryTypes.ts';

function createDialTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 256, 256);

  ctx.beginPath();
  ctx.arc(128, 128, 114, 0, Math.PI * 2);
  ctx.fillStyle = '#f8fafc';
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#334155';
  ctx.stroke();

  ctx.strokeStyle = '#0f172a';
  for (let i = 0; i <= 12; i++) {
    const ang = Math.PI * 0.75 + (i / 12) * Math.PI * 1.5;
    const r1 = i % 2 === 0 ? 84 : 92;
    const r2 = 104;
    ctx.lineWidth = i % 2 === 0 ? 4 : 2;
    ctx.beginPath();
    ctx.moveTo(128 + Math.cos(ang) * r1, 128 + Math.sin(ang) * r1);
    ctx.lineTo(128 + Math.cos(ang) * r2, 128 + Math.sin(ang) * r2);
    ctx.stroke();
  }

  ctx.fillStyle = '#0265b8';
  ctx.font = 'bold 24px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('RPM / Hz', 128, 185);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export const CONTROL_BENCH_PLANT: FactoryPlantExtension = {
  id: 'control-bench-3d',
  name: 'Industrial Control Panel & Motor Bench 3D',
  title: 'Virtual Control Bench & 3-Phase Motor Rig 3D',
  description:
    'Discrete I/O training & test rig featuring illuminated Start/Stop/Aux pushbuttons, 3-phase induction motor with spinning shaft encoder, industrial DIN contactor relays, and 3-tier stack beacon.',
  compatibleDriver: 'Factory I/O Modbus / FX5U Direct Tag Map',
  ioTags: [
    { tag: 'Plant_Start_PB', direction: 'SENSOR_OUT_TO_PLC_IN', defaultAddress: 'X0', description: 'Green Start Pushbutton (NO)' },
    { tag: 'Plant_Stop_PB', direction: 'SENSOR_OUT_TO_PLC_IN', defaultAddress: 'X1', description: 'Red Stop Pushbutton (NC)' },
    { tag: 'Aux_Selector_A', direction: 'SENSOR_OUT_TO_PLC_IN', defaultAddress: 'X2', description: 'Left-Hand / Mode Selector Switch (X2)' },
    { tag: 'Aux_Selector_B', direction: 'SENSOR_OUT_TO_PLC_IN', defaultAddress: 'X3', description: 'Right-Hand / Step Trigger Switch (X3)' },
    { tag: 'Safety_EStop_Loop', direction: 'SENSOR_OUT_TO_PLC_IN', defaultAddress: 'X4', description: 'Safety Relay E-Stop Healthy (24V DC)' },
    { tag: 'Motor_M1_OL_Fault', direction: 'SENSOR_OUT_TO_PLC_IN', defaultAddress: 'X5', description: 'Motor Thermal Overload Trip (X5)' },
    { tag: 'Encoder_Pulse_X6', direction: 'SENSOR_OUT_TO_PLC_IN', defaultAddress: 'X6', description: 'Motor Shaft Optical Encoder Pulse (X6)' },
    { tag: 'Conveyor_Belt_M1', direction: 'PLC_OUT_TO_ACTUATOR_IN', defaultAddress: 'Y0', description: 'Main Contactor K1 & Drive Motor (Y0)' },
    { tag: 'Reverse_Or_Aux_Y1', direction: 'PLC_OUT_TO_ACTUATOR_IN', defaultAddress: 'Y1', description: 'Aux Contactor K2 / Amber Signal (Y1)' },
    { tag: 'Brake_Or_Solenoid_Y2', direction: 'PLC_OUT_TO_ACTUATOR_IN', defaultAddress: 'Y2', description: 'Brake Solenoid / Blue Pilot Lamp (Y2)' },
    { tag: 'Alarm_Stack_Red', direction: 'PLC_OUT_TO_ACTUATOR_IN', defaultAddress: 'Y3', description: 'Red Fault Stack Light & Horn (Y3)' },
    { tag: 'Run_Stack_Green', direction: 'PLC_OUT_TO_ACTUATOR_IN', defaultAddress: 'Y4', description: 'Green Ready / Run Pilot Indicator (Y4)' },
    { tag: 'VFD_Speed_Reference', direction: 'PLC_REG_TO_DRIVE', defaultAddress: 'D10', description: 'Motor Frequency Reference (0.01 Hz)' },
  ],
  cameraPresets: [
    { id: 'plant', label: 'Bench', position: [0.3, 4.4, 7.2], target: [0, 1.35, 0] },
    { id: 'line', label: 'Motor', position: [4.2, 2.8, 4.2], target: [1.3, 1.35, 0] },
    { id: 'dosing', label: 'Console', position: [-3.4, 3.2, 4.6], target: [-1.1, 1.25, 0.4] },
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
    const darkSteelMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.48, metalness: 0.7 });
    const alumMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.3, metalness: 0.85 });
    const benchTopMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.55, metalness: 0.15 });
    const motorBlueMat = new THREE.MeshStandardMaterial({ color: 0x0265b8, roughness: 0.38, metalness: 0.55 });
    const safetyYellowMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.42, metalness: 0.15 });

    const dialTex = createDialTexture();
    const dialMat = new THREE.MeshStandardMaterial({ map: dialTex, roughness: 0.3 });

    const ledGreenMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, emissive: 0x000000, emissiveIntensity: 0 });
    const ledAmberMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0x000000, emissiveIntensity: 0 });
    const ledBlueMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, emissive: 0x000000, emissiveIntensity: 0 });
    const ledRedMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, emissive: 0x000000, emissiveIntensity: 0 });

    const pbStartMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x16a34a, emissiveIntensity: 0.25 });
    const pbStopMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xdc2626, emissiveIntensity: 0.15 });
    const pbAuxAMat = new THREE.MeshStandardMaterial({ color: 0x0ea5e9, emissive: 0x0284c7, emissiveIntensity: 0.1 });
    const pbAuxBMat = new THREE.MeshStandardMaterial({ color: 0x8b5cf6, emissive: 0x6d28d9, emissiveIntensity: 0.1 });

    disposables.push(
      floorGeo, floorMat, steelMat, darkSteelMat, alumMat, benchTopMat, motorBlueMat, safetyYellowMat,
      dialTex, dialMat, ledGreenMat, ledAmberMat, ledBlueMat, ledRedMat,
      pbStartMat, pbStopMat, pbAuxAMat, pbAuxBMat
    );

    // Yellow Floor Safety Perimeter
    const lineHGeo = new THREE.BoxGeometry(7.2, 0.015, 0.08);
    const lineVGeo = new THREE.BoxGeometry(0.08, 0.015, 4.0);
    [-2.0, 2.0].forEach((z) => {
      const m = new THREE.Mesh(lineHGeo, safetyYellowMat);
      m.position.set(0, 0.015, z);
      group.add(m);
    });
    [-3.6, 3.6].forEach((x) => {
      const m = new THREE.Mesh(lineVGeo, safetyYellowMat);
      m.position.set(x, 0.015, 0);
      group.add(m);
    });
    disposables.push(lineHGeo, lineVGeo);

    // Heavy Workbench Frame
    const tableTop = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.14, 2.6), benchTopMat);
    tableTop.position.set(0, 1.0, 0);
    tableTop.receiveShadow = true;
    tableTop.castShadow = true;
    group.add(tableTop);

    const legGeo = new THREE.BoxGeometry(0.12, 0.98, 0.12);
    [
      [-2.5, -1.1],
      [-2.5, 1.1],
      [2.5, -1.1],
      [2.5, 1.1],
    ].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(legGeo, darkSteelMat);
      leg.position.set(lx, 0.49, lz);
      leg.castShadow = true;
      group.add(leg);
    });
    disposables.push(legGeo);

    // Left Sloped Operator Control Console (X0, X1, X2, X3, E-Stop X4)
    const consoleBase = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.36, 1.35), darkSteelMat);
    consoleBase.position.set(-1.35, 1.25, 0.25);
    consoleBase.rotation.x = 0.2;
    consoleBase.castShadow = true;
    group.add(consoleBase);

    const buttonGeo = new THREE.CylinderGeometry(0.09, 0.1, 0.08, 18);
    const bezelGeo = new THREE.CylinderGeometry(0.115, 0.115, 0.03, 18);

    const makeButton = (x: number, z: number, mat: THREE.Material) => {
      const bezel = new THREE.Mesh(bezelGeo, alumMat);
      bezel.position.set(x, 1.44, z);
      bezel.rotation.x = 0.2;
      const cap = new THREE.Mesh(buttonGeo, mat);
      cap.position.set(x, 1.48, z + 0.01);
      cap.rotation.x = 0.2;
      group.add(bezel, cap);
      return cap;
    };

    const btnStart = makeButton(-1.95, 0.45, pbStartMat);
    const btnStop = makeButton(-1.55, 0.45, pbStopMat);
    const btnAuxA = makeButton(-1.15, 0.45, pbAuxAMat);
    const btnAuxB = makeButton(-0.75, 0.45, pbAuxBMat);

    // Yellow E-Stop mushroom
    const eStopBox = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.16, 0.26), safetyYellowMat);
    eStopBox.position.set(-2.15, 1.42, -0.05);
    eStopBox.rotation.x = 0.2;
    const eStopCap = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.07, 0.1, 18), ledRedMat);
    eStopCap.position.set(-2.15, 1.54, -0.03);
    eStopCap.rotation.x = 0.2;
    group.add(eStopBox, eStopCap);

    // DIN Rail Contactor Bank (center-back)
    const dinRail = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.04, 0.12), alumMat);
    dinRail.position.set(-0.9, 1.55, -0.78);
    const backplate = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.9, 0.08), steelMat);
    backplate.position.set(-0.9, 1.52, -0.88);
    group.add(dinRail, backplate);

    const relayGeo = new THREE.BoxGeometry(0.32, 0.42, 0.28);
    const relayPlungers: THREE.Mesh[] = [];
    const relayMats = [ledGreenMat, ledAmberMat, ledBlueMat, ledRedMat];
    [-1.65, -1.15, -0.65, -0.15].forEach((rx, idx) => {
      const body = new THREE.Mesh(relayGeo, darkSteelMat);
      body.position.set(rx, 1.55, -0.7);
      const plunger = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 0.08), relayMats[idx]);
      plunger.position.set(rx, 1.58, -0.54);
      group.add(body, plunger);
      relayPlungers.push(plunger);
    });

    // Analog Frequency Tachometer Gauge on Backplate
    const gaugeBody = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.1, 24), steelMat);
    gaugeBody.rotation.x = Math.PI / 2;
    gaugeBody.position.set(0.7, 1.78, -0.78);
    const gaugeFace = new THREE.Mesh(new THREE.CircleGeometry(0.28, 24), dialMat);
    gaugeFace.position.set(0.7, 1.78, -0.72);
    const needleGroup = new THREE.Group();
    needleGroup.position.set(0.7, 1.78, -0.71);
    const needle = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.22, 0.01), pbStopMat);
    needle.position.y = 0.09;
    needleGroup.add(needle);
    group.add(gaugeBody, gaugeFace, needleGroup);

    // 3-Phase Induction Motor on Steel Skid (Right Side)
    const motorSkid = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.14, 1.15), steelMat);
    motorSkid.position.set(1.45, 1.14, 0.1);
    const motorHousing = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 1.05, 24), motorBlueMat);
    motorHousing.rotation.z = Math.PI / 2;
    motorHousing.position.set(1.25, 1.62, 0.1);
    motorHousing.castShadow = true;
    group.add(motorSkid, motorHousing);

    // Cooling fins around motor stator
    const finGeo = new THREE.CylinderGeometry(0.455, 0.455, 0.025, 24);
    finGeo.rotateZ(Math.PI / 2);
    for (let fx = 0.85; fx <= 1.65; fx += 0.1) {
      const fin = new THREE.Mesh(finGeo, motorBlueMat);
      fin.position.set(fx, 1.62, 0.1);
      group.add(fin);
    }

    // Terminal Box atop motor
    const termBox = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, 0.32), darkSteelMat);
    termBox.position.set(1.25, 2.08, 0.1);
    group.add(termBox);

    // Spinning Shaft + Slotted Optical Encoder Disk + Directional Fin Spokes
    const rotorGroup = new THREE.Group();
    rotorGroup.position.set(1.82, 1.62, 0.1);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.72, 16), alumMat);
    shaft.rotation.z = Math.PI / 2;
    shaft.position.x = 0.25;
    const flywheel = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.08, 24), alumMat);
    flywheel.rotation.z = Math.PI / 2;
    flywheel.position.x = 0.48;
    const marker1 = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.56, 0.05), safetyYellowMat);
    marker1.position.x = 0.48;
    const marker2 = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.05, 0.56), darkSteelMat);
    marker2.position.x = 0.48;
    const hubCap = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.11, 16), motorBlueMat);
    hubCap.rotation.z = Math.PI / 2;
    hubCap.position.x = 0.48;
    rotorGroup.add(shaft, flywheel, marker1, marker2, hubCap);
    group.add(rotorGroup);

    // Electromagnetic Holding Brake Caliper & Solenoid Actuator (Y2: 1=Released, 0=Clamped)
    const brakeMount = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.52, 0.18), steelMat);
    brakeMount.position.set(2.3, 1.35, -0.38);
    const brakeArmGroup = new THREE.Group();
    brakeArmGroup.position.set(2.3, 1.62, -0.32);
    const brakeArm = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.14, 0.34), ledBlueMat);
    brakeArm.position.set(0, 0, 0.12);
    const brakePad = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.18, 0.07), safetyYellowMat);
    brakePad.position.set(0, 0, 0.25);
    brakeArmGroup.add(brakeArm, brakePad);
    group.add(brakeMount, brakeArmGroup);

    // Shaft Optical Sensor Head (X6)
    const encHead = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.24, 0.14), darkSteelMat);
    encHead.position.set(2.3, 1.98, 0.1);
    const encLed = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.04, 0.06), ledAmberMat);
    encLed.position.set(2.3, 2.11, 0.1);
    group.add(encHead, encLed);

    // 4-Tier Industrial Signal Tower Light (Green Y4/Y0, Blue Y2, Amber Y1, Red Y3)
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.85, 12), alumMat);
    pole.position.set(2.35, 1.48, -0.78);
    const tierGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.2, 18);
    const tierGreen = new THREE.Mesh(tierGeo, ledGreenMat);
    tierGreen.position.set(2.35, 2.0, -0.78);
    const tierBlue = new THREE.Mesh(tierGeo, ledBlueMat);
    tierBlue.position.set(2.35, 2.21, -0.78);
    const tierAmber = new THREE.Mesh(tierGeo, ledAmberMat);
    tierAmber.position.set(2.35, 2.42, -0.78);
    const tierRed = new THREE.Mesh(tierGeo, ledRedMat);
    tierRed.position.set(2.35, 2.63, -0.78);
    const towerCap = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.145, 0.05, 18), darkSteelMat);
    towerCap.position.set(2.35, 2.75, -0.78);
    group.add(pole, tierGreen, tierBlue, tierAmber, tierRed, towerCap);

    disposables.push(buttonGeo, bezelGeo, relayGeo, finGeo, tierGeo);
    scene.add(group);

    let shaftAngle = 0;
    let revolutions = 0;
    let prevQuadrant = 0;
    let encPulseTimer = 0;
    let brakePos = 0;
    let elapsed = 0;

    return {
      group,
      spawnWorkpiece() {
        // Trigger manual 1-revolution jog test & optical encoder pulse
        shaftAngle += Math.PI * 0.5;
        rotorGroup.rotation.x = shaftAngle;
        revolutions++;
        encPulseTimer = 0.2;
      },
      resetPlant() {
        shaftAngle = 0;
        rotorGroup.rotation.x = 0;
        revolutions = 0;
        prevQuadrant = 0;
        encPulseTimer = 0;
        brakePos = 0;
      },
      step(dtSec, { plcOutputs, plcRegisters, plcRunning, tagMap, setSensorInput }) {
        elapsed += dtSec;
        const m1Addr = tagMap['Conveyor_Belt_M1'] || 'Y0';
        const aux1Addr = tagMap['Reverse_Or_Aux_Y1'] || 'Y1';
        const aux2Addr = tagMap['Brake_Or_Solenoid_Y2'] || 'Y2';
        const redAddr = tagMap['Alarm_Stack_Red'] || 'Y3';
        const greenAddr = tagMap['Run_Stack_Green'] || 'Y4';
        const speedAddr = tagMap['VFD_Speed_Reference'] || 'D10';
        const encAddr = tagMap['Encoder_Pulse_X6'] || 'X6';

        const y0 = plcRunning && Boolean(plcOutputs[m1Addr]);
        const y1 = plcRunning && Boolean(plcOutputs[aux1Addr]);
        const y2 = plcRunning && Boolean(plcOutputs[aux2Addr]);
        const y3 = plcRunning && Boolean(plcOutputs[redAddr]);
        const y4 = plcRunning && Boolean(plcOutputs[greenAddr]);

        const rawHz = plcRegisters[speedAddr] ?? 3000;
        const speedNorm = THREE.MathUtils.clamp(rawHz / 3000, 0.25, 2.0);
        const dir = y1 && !y0 ? -1 : 1;
        const spinning = (y0 || y1) && !y3;

        if (spinning) {
          const deltaAngle = dtSec * (y0 ? 9.5 : 6.5) * speedNorm * dir;
          shaftAngle += deltaAngle;
          rotorGroup.rotation.x = shaftAngle;
          const q = Math.floor(Math.abs(shaftAngle) / (Math.PI * 2));
          if (q > prevQuadrant) {
            prevQuadrant = q;
            revolutions++;
            encPulseTimer = 0.2;
          }
        }

        if (encPulseTimer > 0) {
          encPulseTimer = Math.max(0, encPulseTimer - dtSec);
        }
        setSensorInput(encAddr, encPulseTimer > 0);

        // Retract electromagnetic holding brake caliper when Y2=1, clamp when Y2=0
        brakePos = THREE.MathUtils.damp(brakePos, y2 ? -0.14 : 0.0, 14, dtSec);
        brakeArmGroup.position.z = -0.32 + brakePos;

        // Depress & illuminate physical console pushbuttons/selectors + E-Stop mushroom
        const x0 = Boolean(plcOutputs[tagMap['Plant_Start_PB'] || 'X0']);
        const x1 = Boolean(plcOutputs[tagMap['Plant_Stop_PB'] || 'X1']);
        const x2 = Boolean(plcOutputs[tagMap['Aux_Selector_A'] || 'X2']);
        const x3 = Boolean(plcOutputs[tagMap['Aux_Selector_B'] || 'X3']);
        const x4 = plcOutputs[tagMap['Safety_EStop_Loop'] || 'X4'] !== false;
        btnStart.position.y = x0 ? 1.455 : 1.48;
        btnStop.position.y = !x1 ? 1.455 : 1.48;
        btnAuxA.position.y = x2 ? 1.455 : 1.48;
        btnAuxB.position.y = x3 ? 1.455 : 1.48;
        eStopCap.position.y = x4 ? 1.54 : 1.49;

        pbStartMat.emissiveIntensity = x0 ? 1.4 : 0.25;
        pbStopMat.emissiveIntensity = !x1 ? 1.5 : 0.15;
        pbAuxAMat.emissiveIntensity = x2 ? 1.4 : 0.1;
        pbAuxBMat.emissiveIntensity = x3 ? 1.4 : 0.1;

        // Contactor plunger travel & Stack Lights
        relayPlungers[0].position.z = y0 ? -0.58 : -0.54;
        relayPlungers[1].position.z = y1 ? -0.58 : -0.54;
        relayPlungers[2].position.z = y2 ? -0.58 : -0.54;
        relayPlungers[3].position.z = y3 ? -0.58 : -0.54;

        const greenActive = y4;
        ledGreenMat.emissive.setHex(greenActive ? 0x22c55e : 0x000000);
        ledGreenMat.emissiveIntensity = greenActive ? 1.8 : 0;

        ledAmberMat.emissive.setHex(y1 || encPulseTimer > 0 ? 0xf59e0b : 0x000000);
        ledAmberMat.emissiveIntensity = y1 || encPulseTimer > 0 ? 1.8 : 0;

        ledBlueMat.emissive.setHex(y2 ? 0x0ea5e9 : 0x000000);
        ledBlueMat.emissiveIntensity = y2 ? 1.8 : 0;

        const flash = Math.sin(elapsed * 11) > 0;
        ledRedMat.emissive.setHex((y3 && flash) || !x4 ? 0xef4444 : 0x000000);
        ledRedMat.emissiveIntensity = y3 && flash ? 2.2 : !x4 ? 1.4 : 0;

        // Analog needle dial deflection
        const targetNeedle = spinning ? THREE.MathUtils.lerp(2.1, -1.8, (rawHz / 6000)) : 2.15;
        needleGroup.rotation.z = THREE.MathUtils.damp(needleGroup.rotation.z, targetNeedle, 10, dtSec);

        return {
          sortedCount: revolutions,
          rejectedCount: y3 ? 1 : 0,
          dosedCount: revolutions,
          activeItems: spinning ? 1 : 0,
          conveyorSpeedHz: spinning ? Number((rawHz / 100).toFixed(1)) : 0,
        };
      },
      dispose() {
        disposables.forEach((d) => d.dispose());
      },
    };
  },
};
