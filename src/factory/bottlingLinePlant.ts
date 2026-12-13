import * as THREE from 'three';
import type { FactoryPlantExtension, FactoryPlantInstance } from './factoryTypes.ts';

interface BottleItem {
  mesh: THREE.Group;
  fillMesh: THREE.Mesh;
  capMesh: THREE.Mesh | null;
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

function createSlatBeltTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#334155';
  ctx.fillRect(0, 0, 256, 256);

  for (let x = 0; x < 256; x += 24) {
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(x, 0, 4, 256);
    ctx.fillStyle = '#475569';
    ctx.fillRect(x + 4, 0, 18, 256);
    ctx.fillStyle = '#64748b';
    ctx.fillRect(x + 12, 16, 2, 224);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(9, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export const BOTTLING_LINE_PLANT: FactoryPlantExtension = {
  id: 'bottling-fill-line',
  name: 'Bottling & Cap Inspection Line 3D',
  title: 'Virtual Bottling & Cap Inspection Line 3D',
  description:
    'High-speed stainless slat-belt bottling line with overhead transparent reservoir, pneumatic fill head (Y1), missing-cap vision camera (X3), pneumatic reject diverter (Y2), and collection chutes.',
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
    { tag: 'Run_Stack_Green', direction: 'PLC_OUT_TO_ACTUATOR_IN', defaultAddress: 'Y4', description: 'Line Run Stack Light' },
    { tag: 'VFD_Speed_Reference', direction: 'PLC_REG_TO_DRIVE', defaultAddress: 'D10', description: 'Bottling VFD Speed Register (0.01 Hz)' },
  ],
  cameraPresets: [
    { id: 'plant', label: 'Plant', position: [0.2, 5.2, 8.9], target: [0.1, 1.0, 0.2] },
    { id: 'line', label: 'Line', position: [-6.4, 3.4, 5.2], target: [0.3, 1.1, 0] },
    { id: 'dosing', label: 'Filler', position: [-1.5, 3.0, 4.1], target: [-1.5, 1.5, 0] },
    { id: 'sorter', label: 'Diverter', position: [2.1, 3.2, 4.5], target: [1.8, 1.1, 0.4] },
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

    const steelMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.38, metalness: 0.78 });
    const darkSteelMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.72 });
    const alumMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.28, metalness: 0.85 });
    const safetyYellowMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.42, metalness: 0.12 });
    const beltTex = createSlatBeltTexture();
    const beltMat = new THREE.MeshStandardMaterial({ map: beltTex, roughness: 0.65, metalness: 0.22 });

    const bottleGlassMat = new THREE.MeshPhysicalMaterial({
      color: 0xe0f2fe,
      roughness: 0.1,
      metalness: 0.05,
      transparent: true,
      opacity: 0.62,
    });
    const defectGlassMat = new THREE.MeshPhysicalMaterial({
      color: 0xffedd5,
      roughness: 0.18,
      transparent: true,
      opacity: 0.78,
    });
    const capBlueMat = new THREE.MeshStandardMaterial({ color: 0x0265b8, roughness: 0.3, metalness: 0.35 });
    const defectBandMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.35 });
    const fillLiquidMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.18, transparent: true, opacity: 0.86 });
    const streamMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.6,
      transparent: true,
      opacity: 0.85,
    });
    const laserMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
    const paddleMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.35, metalness: 0.2 });
    const stackGreenMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, emissive: 0x000000, emissiveIntensity: 0 });
    const stackAmberMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0x000000, emissiveIntensity: 0 });
    const stackRedMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, emissive: 0x000000, emissiveIntensity: 0 });
    const binMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.55, metalness: 0.25 });

    disposables.push(
      floorGeo, floorMat, steelMat, darkSteelMat, alumMat, safetyYellowMat, beltTex, beltMat,
      bottleGlassMat, defectGlassMat, capBlueMat, defectBandMat, fillLiquidMat, streamMat,
      laserMat, paddleMat, stackGreenMat, stackAmberMat, stackRedMat, binMat
    );

    // Yellow Safety Zone Border
    const lineH = new THREE.BoxGeometry(13.0, 0.015, 0.08);
    const lineV = new THREE.BoxGeometry(0.08, 0.015, 5.0);
    [-2.5, 2.5].forEach((z) => {
      const m = new THREE.Mesh(lineH, safetyYellowMat);
      m.position.set(0.1, 0.015, z);
      group.add(m);
    });
    [-6.4, 6.6].forEach((x) => {
      const m = new THREE.Mesh(lineV, safetyYellowMat);
      m.position.set(x, 0.015, 0);
      group.add(m);
    });
    disposables.push(lineH, lineV);

    // Main Slat Conveyor Frame + Side Guide Rails + Legs
    const beltGeo = new THREE.BoxGeometry(10.0, 0.08, 0.96);
    const belt = new THREE.Mesh(beltGeo, beltMat);
    belt.position.set(-0.3, 1.0, 0);
    belt.receiveShadow = true;
    group.add(belt);

    const railGeo = new THREE.BoxGeometry(10.0, 0.18, 0.06);
    const guideRodGeo = new THREE.CylinderGeometry(0.018, 0.018, 10.0, 8);
    guideRodGeo.rotateZ(Math.PI / 2);
    [-0.51, 0.51].forEach((z) => {
      const rail = new THREE.Mesh(railGeo, steelMat);
      rail.position.set(-0.3, 1.04, z);
      group.add(rail);
    });
    [-0.32, 0.32].forEach((z) => {
      const rod = new THREE.Mesh(guideRodGeo, alumMat);
      rod.position.set(-0.3, 1.32, z);
      group.add(rod);
    });

    const legGeo = new THREE.BoxGeometry(0.11, 1.0, 0.11);
    [-4.8, -2.0, 1.0, 4.1].forEach((x) => {
      const l1 = new THREE.Mesh(legGeo, darkSteelMat);
      l1.position.set(x, 0.5, 0.45);
      l1.castShadow = true;
      const l2 = new THREE.Mesh(legGeo, darkSteelMat);
      l2.position.set(x, 0.5, -0.45);
      l2.castShadow = true;
      const cross = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 0.9), alumMat);
      cross.position.set(x, 0.35, 0);
      group.add(l1, l2, cross);
    });

    // End Drive Rollers + Side VFD Motor/Gearbox
    const rollerGeo = new THREE.CylinderGeometry(0.1, 0.1, 1.0, 16);
    rollerGeo.rotateX(Math.PI / 2);
    const rollerL = new THREE.Mesh(rollerGeo, alumMat);
    rollerL.position.set(-5.3, 1.0, 0);
    const rollerR = new THREE.Mesh(rollerGeo, alumMat);
    rollerR.position.set(4.7, 1.0, 0);
    const driveMotor = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.42, 16), capBlueMat);
    driveMotor.rotation.x = Math.PI / 2;
    driveMotor.position.set(4.6, 0.92, -0.78);
    const gearbox = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.22), darkSteelMat);
    gearbox.position.set(4.6, 0.96, -0.52);
    group.add(rollerL, rollerR, driveMotor, gearbox);

    // 4-Post Stainless Filling Gantry (-1.5)
    const postGeo = new THREE.BoxGeometry(0.08, 2.3, 0.08);
    [
      [-1.95, -0.68],
      [-1.95, 0.68],
      [-1.05, -0.68],
      [-1.05, 0.68],
    ].forEach(([px, pz]) => {
      const p = new THREE.Mesh(postGeo, darkSteelMat);
      p.position.set(px, 1.15, pz);
      p.castShadow = true;
      group.add(p);
    });

    const archHeader = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.14, 1.5), steelMat);
    archHeader.position.set(-1.5, 2.32, 0);
    const reservoirGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.85, 20), bottleGlassMat);
    reservoirGlass.position.set(-1.5, 2.82, 0);
    const reservoirFluid = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.56, 20), fillLiquidMat);
    reservoirFluid.position.set(-1.5, 2.7, 0);
    const reservoirCap = new THREE.Mesh(new THREE.CylinderGeometry(0.41, 0.41, 0.07, 20), darkSteelMat);
    reservoirCap.position.set(-1.5, 3.26, 0);
    const fillManifold = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.2, 0.26), capBlueMat);
    fillManifold.position.set(-1.5, 2.18, 0);
    const fillNozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.028, 0.28, 12), alumMat);
    fillNozzle.position.set(-1.5, 1.98, 0);
    group.add(archHeader, reservoirGlass, reservoirFluid, reservoirCap, fillManifold, fillNozzle);

    const streamGeo = new THREE.CylinderGeometry(0.025, 0.04, 0.65, 10);
    const stream = new THREE.Mesh(streamGeo, streamMat);
    stream.position.set(-1.5, 1.56, 0);
    stream.visible = false;
    group.add(stream);

    // Cap Vision Inspection Arch (+1.55)
    const visionPostF = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.35, 0.07), darkSteelMat);
    visionPostF.position.set(1.55, 1.65, 0.62);
    const visionPostB = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.35, 0.07), darkSteelMat);
    visionPostB.position.set(1.55, 1.65, -0.62);
    const visionBridge = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.1, 1.35), alumMat);
    visionBridge.position.set(1.55, 2.32, 0);
    const visionCam = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.24, 16), darkSteelMat);
    visionCam.position.set(1.55, 2.16, 0);
    const visionRing = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.04, 16), capBlueMat);
    visionRing.position.set(1.55, 2.04, 0);
    group.add(visionPostF, visionPostB, visionBridge, visionCam, visionRing);

    // Pneumatic Reject Pusher Cylinder Assembly (+1.8, back side)
    const cylMount = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.18, 0.72), darkSteelMat);
    cylMount.position.set(1.8, 1.25, -0.95);
    const cylTube = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.65, 14), alumMat);
    cylTube.rotation.x = Math.PI / 2;
    cylTube.position.set(1.8, 1.28, -0.95);
    group.add(cylMount, cylTube);

    const diverterGroup = new THREE.Group();
    const diverterRod = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.65, 12), alumMat);
    diverterRod.rotation.x = Math.PI / 2;
    diverterRod.position.z = -0.32;
    const diverterPaddle = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.24, 0.08), paddleMat);
    diverterGroup.add(diverterRod, diverterPaddle);
    diverterGroup.position.set(1.8, 1.28, -0.55);
    group.add(diverterGroup);

    // Reject Gravity Chute + Reject Collection Bin + Good Exit Bin
    const rejectChute = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.06, 1.2), alumMat);
    rejectChute.position.set(1.8, 0.82, 1.15);
    rejectChute.rotation.x = 0.28;
    const rejectBin = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.56, 1.05), binMat);
    rejectBin.position.set(1.8, 0.28, 1.95);
    const exitBin = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.56, 1.15), steelMat);
    exitBin.position.set(5.45, 0.28, 0);
    group.add(rejectChute, rejectBin, exitBin);

    // Photoeye Brackets & Laser Beams (X2 Fill, X3 Cap Defect, X6 Exit)
    const beamGeo = new THREE.CylinderGeometry(0.011, 0.011, 1.15, 8);
    beamGeo.rotateX(Math.PI / 2);
    const sensorHousingGeo = new THREE.BoxGeometry(0.11, 0.13, 0.11);
    const addPhotoeye = (x: number, y: number) => {
      const f = new THREE.Mesh(sensorHousingGeo, darkSteelMat);
      f.position.set(x, y, 0.58);
      const b = new THREE.Mesh(sensorHousingGeo, darkSteelMat);
      b.position.set(x, y, -0.58);
      const beam = new THREE.Mesh(beamGeo, laserMat.clone());
      beam.position.set(x, y, 0);
      group.add(f, b, beam);
      disposables.push(beam.material as THREE.Material);
      return beam;
    };
    const beamA = addPhotoeye(-1.72, 1.26);
    const beamB = addPhotoeye(1.55, 1.52);
    const beamExit = addPhotoeye(4.42, 1.26);

    // Operator Start/Stop Station & 3-Tier Stack Light
    const pedPost = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.15, 0.12), darkSteelMat);
    pedPost.position.set(-4.9, 0.58, 1.15);
    const pedHead = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 0.28), steelMat);
    pedHead.position.set(-4.9, 1.2, 1.15);
    const pbStart = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.04, 14), stackGreenMat);
    pbStart.position.set(-4.96, 1.32, 1.15);
    const pbStop = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.04, 14), stackRedMat);
    pbStop.position.set(-4.84, 1.32, 1.15);
    group.add(pedPost, pedHead, pbStart, pbStop);

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.9, 12), alumMat);
    pole.position.set(-4.75, 1.55, -0.78);
    const tierGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.16, 16);
    const lGreen = new THREE.Mesh(tierGeo, stackGreenMat);
    lGreen.position.set(-4.75, 2.02, -0.78);
    const lAmber = new THREE.Mesh(tierGeo, stackAmberMat);
    lAmber.position.set(-4.75, 2.19, -0.78);
    const lRed = new THREE.Mesh(tierGeo, stackRedMat);
    lRed.position.set(-4.75, 2.36, -0.78);
    group.add(pole, lGreen, lAmber, lRed);

    const bottleBodyGeo = new THREE.CylinderGeometry(0.15, 0.16, 0.42, 16);
    const shoulderGeo = new THREE.CylinderGeometry(0.065, 0.15, 0.13, 16);
    const neckGeo = new THREE.CylinderGeometry(0.055, 0.065, 0.08, 14);
    const capGeo = new THREE.CylinderGeometry(0.066, 0.066, 0.05, 14);
    const fillGeo = new THREE.CylinderGeometry(0.135, 0.145, 0.34, 14);
    fillGeo.translate(0, 0.17, 0);

    disposables.push(
      beltGeo, railGeo, guideRodGeo, legGeo, rollerGeo, postGeo, streamGeo, beamGeo, sensorHousingGeo,
      tierGeo, bottleBodyGeo, shoulderGeo, neckGeo, capGeo, fillGeo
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
      const body = new THREE.Mesh(bottleBodyGeo, defective ? defectGlassMat : bottleGlassMat);
      body.position.y = 0.21;
      body.castShadow = true;
      const shoulder = new THREE.Mesh(shoulderGeo, defective ? defectGlassMat : bottleGlassMat);
      shoulder.position.y = 0.485;
      const neck = new THREE.Mesh(neckGeo, defective ? defectBandMat : bottleGlassMat);
      neck.position.y = 0.59;

      let capMesh: THREE.Mesh | null = null;
      if (!defective) {
        capMesh = new THREE.Mesh(capGeo, capBlueMat);
        capMesh.position.y = 0.64;
        g.add(capMesh);
      }

      const fillMesh = new THREE.Mesh(fillGeo, fillLiquidMat);
      fillMesh.position.y = 0.03;
      fillMesh.scale.y = 0.08;
      fillMesh.visible = false;

      g.add(body, shoulder, neck, fillMesh);
      g.position.set(-4.95, 1.04, 0);
      group.add(g);
      items.push({
        mesh: g,
        fillMesh,
        capMesh,
        defective,
        x: -4.95,
        y: 1.04,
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
        spawnTimer = 0;
        spawnWorkpiece('blue');
      },
      step(dtSec, { plcOutputs, plcRegisters, plcRunning, tagMap, setSensorInput }) {
        elapsed += dtSec;
        const addrMotor = tagMap['Conveyor_Drive_M1'] || 'Y0';
        const addrFill = tagMap['Fill_Head_Valve_Y1'] || 'Y1';
        const addrReject = tagMap['Reject_Arm_Y2'] || 'Y2';
        const addrFault = tagMap['Alarm_Stack_Red'] || 'Y3';
        const addrRun = tagMap['Run_Stack_Green'] || 'Y4';
        const addrSpeedReg = tagMap['VFD_Speed_Reference'] || 'D10';
        const addrFillSensor = tagMap['Bottle_Fill_Sensor'] || 'X2';
        const addrDefectSensor = tagMap['Cap_Defect_Sensor'] || 'X3';
        const addrExitSensor = tagMap['Bottle_Exit_Count'] || 'X6';

        const motorOn = plcRunning && Boolean(plcOutputs[addrMotor]);
        const fillOn = plcRunning && Boolean(plcOutputs[addrFill]);
        const rejectOn = plcRunning && Boolean(plcOutputs[addrReject]);
        const faultOn = plcRunning && Boolean(plcOutputs[addrFault]);
        const runGreenOn = plcRunning && Boolean(plcOutputs[addrRun]);

        const rawHz = plcRegisters[addrSpeedReg] ?? plcRegisters['D10'] ?? 3000;
        const speed = motorOn ? 1.55 * THREE.MathUtils.clamp(rawHz / 3000, 0.3, 2.0) : 0;

        if (motorOn) {
          beltTex.offset.x -= dtSec * speed * 0.85;
          rollerL.rotation.z -= dtSec * speed * 4;
          rollerR.rotation.z -= dtSec * speed * 4;
          spawnTimer += dtSec;
          if (spawnTimer > 2.2) {
            spawnTimer = 0;
            spawnWorkpiece();
          }
        }

        stream.visible = fillOn;
        if (fillOn) {
          stream.scale.x = 0.85 + Math.sin(elapsed * 28) * 0.15;
          stream.scale.z = stream.scale.x;
        }
        pusherExt = THREE.MathUtils.damp(pusherExt, rejectOn ? 0.92 : 0, 18, dtSec);
        diverterGroup.position.z = -0.55 + pusherExt;

        stackGreenMat.emissive.setHex(runGreenOn ? 0x22c55e : 0x000000);
        stackGreenMat.emissiveIntensity = runGreenOn ? 1.7 : 0;
        stackAmberMat.emissive.setHex(fillOn || rejectOn ? 0xf59e0b : 0x000000);
        stackAmberMat.emissiveIntensity = fillOn || rejectOn ? 1.7 : 0;
        const blink = Math.sin(elapsed * 12) > 0;
        stackRedMat.emissive.setHex(faultOn && blink ? 0xef4444 : 0x000000);
        stackRedMat.emissiveIntensity = faultOn && blink ? 2.1 : 0;

        let sA = false;
        let sB = false;
        let sExit = false;

        for (let i = items.length - 1; i >= 0; i--) {
          const it = items[i];
          if (!it.rejected && it.x < 4.75) it.x += speed * dtSec;
          if (!it.rejected && it.x >= -2.0 && it.x <= -1.0) {
            sA = true;
            if (fillOn) {
              it.fillMesh.visible = true;
              it.fillMesh.scale.y = Math.min(1, it.fillMesh.scale.y + dtSec * 2.2);
              if (!it.filled) {
                it.filled = true;
                dosedCount++;
              }
            }
          }
          if (!it.rejected && it.defective && it.x >= 1.25 && it.x <= 2.05) {
            sB = true;
          }
          if (!it.rejected && pusherExt > 0.35 && Math.abs(it.x - 1.8) < 0.44) {
            it.rejected = true;
            it.vz = 2.3;
          }
          if (it.rejected) {
            it.age += dtSec;
            it.z += it.vz * dtSec;
            if (it.z > 0.65) {
              it.vy -= 9.5 * dtSec;
              it.y += it.vy * dtSec;
            }
            if (it.y <= 0.42 && it.z >= 1.65) {
              it.y = 0.42;
              it.vy = 0;
              it.vz *= 0.7;
              if (!it.counted) {
                it.counted = true;
                rejectedCount++;
              }
            }
          } else if (it.x >= 4.75) {
            it.age += dtSec;
            it.x += 0.75 * dtSec;
            it.vy -= 10.5 * dtSec;
            it.y = Math.max(0.42, it.y + it.vy * dtSec);
            if (!it.counted) {
              it.counted = true;
              sortedCount++;
            }
          }
          if (!it.rejected && it.x >= 4.2 && it.x <= 4.65) sExit = true;
          it.mesh.position.set(it.x, it.y, it.z);
          if (it.counted && it.age > 2.0) {
            group.remove(it.mesh);
            items.splice(i, 1);
          }
        }

        (beamA.material as THREE.MeshBasicMaterial).color.setHex(sA ? 0x22c55e : 0xef4444);
        (beamB.material as THREE.MeshBasicMaterial).color.setHex(sB ? 0x22c55e : 0xef4444);
        (beamExit.material as THREE.MeshBasicMaterial).color.setHex(sExit ? 0x22c55e : 0xef4444);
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
