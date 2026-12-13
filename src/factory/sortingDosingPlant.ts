import * as THREE from 'three';
import type { FactoryPlantExtension, FactoryPlantInstance } from './factoryTypes.ts';

interface ToteItem {
  mesh: THREE.Group;
  liquidCap: THREE.Mesh;
  variant: 'blue' | 'orange';
  x: number;
  y: number;
  z: number;
  vy: number;
  vz: number;
  dosed: boolean;
  rejected: boolean;
  counted: boolean;
  rejectTimer: number;
}

function createBeltTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#334155';
  ctx.fillRect(0, 0, 256, 256);

  ctx.fillStyle = '#1e293b';
  for (let x = 0; x < 256; x += 32) {
    ctx.fillRect(x, 0, 6, 256);
  }
  ctx.fillStyle = '#475569';
  for (let x = 16; x < 256; x += 32) {
    ctx.fillRect(x, 0, 2, 256);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export const SORTING_DOSING_PLANT: FactoryPlantExtension = {
  id: 'sorting-dosing-plant',
  name: 'Sorting & Dosing Plant 3D',
  title: 'Virtual Sorting & Dosing Plant 3D',
  description: 'Dual-station industrial conveyor with photoelectric liquid dosing (Station A) and pneumatic color reject sorting (Station B).',
  compatibleDriver: 'Factory I/O Modbus / FX5U Direct Tag Map',
  ioTags: [
    { tag: 'Plant_Start_PB', direction: 'SENSOR_OUT_TO_PLC_IN', defaultAddress: 'X0', description: 'Line Start Pushbutton (NO)' },
    { tag: 'Plant_Stop_PB', direction: 'SENSOR_OUT_TO_PLC_IN', defaultAddress: 'X1', description: 'Line Stop Pushbutton (NC)' },
    { tag: 'PhotoEye_Dosing_A', direction: 'SENSOR_OUT_TO_PLC_IN', defaultAddress: 'X2', description: 'Station A Dosing Photoelectric Sensor' },
    { tag: 'PhotoEye_Reject_B', direction: 'SENSOR_OUT_TO_PLC_IN', defaultAddress: 'X3', description: 'Station B Orange Tote Vision Sensor' },
    { tag: 'Safety_EStop_Loop', direction: 'SENSOR_OUT_TO_PLC_IN', defaultAddress: 'X4', description: 'Safety Relay E-Stop Healthy' },
    { tag: 'Motor_M1_OL_Fault', direction: 'SENSOR_OUT_TO_PLC_IN', defaultAddress: 'X5', description: 'Motor Thermal Overload Fault' },
    { tag: 'PhotoEye_Exit_Count', direction: 'SENSOR_OUT_TO_PLC_IN', defaultAddress: 'X6', description: 'Exit Bin Counter Photoelectric Sensor' },
    { tag: 'Conveyor_Belt_M1', direction: 'PLC_OUT_TO_ACTUATOR_IN', defaultAddress: 'Y0', description: 'Main Belt Drive Motor' },
    { tag: 'Dosing_Solenoid_Y1', direction: 'PLC_OUT_TO_ACTUATOR_IN', defaultAddress: 'Y1', description: 'Liquid Dosing ElectroValve' },
    { tag: 'Pneumatic_Sorter_Y2', direction: 'PLC_OUT_TO_ACTUATOR_IN', defaultAddress: 'Y2', description: 'Pneumatic Reject Pusher Cylinder' },
    { tag: 'Alarm_Stack_Red', direction: 'PLC_OUT_TO_ACTUATOR_IN', defaultAddress: 'Y3', description: 'Fault Stack Light Beacon' },
    { tag: 'Run_Stack_Green', direction: 'PLC_OUT_TO_ACTUATOR_IN', defaultAddress: 'Y4', description: 'Green Line Running Indicator' },
    { tag: 'VFD_Speed_Reference', direction: 'PLC_REG_TO_DRIVE', defaultAddress: 'D10', description: 'Conveyor VFD Speed Register (0.01 Hz)' },
  ],
  cameraPresets: [
    { id: 'plant', label: 'Plant', position: [0.5, 5.4, 9.2], target: [0.2, 0.9, 0] },
    { id: 'line', label: 'Line', position: [-6.8, 3.6, 5.6], target: [0.5, 1.0, 0] },
    { id: 'dosing', label: 'Dosing', position: [-1.6, 3.1, 4.4], target: [-1.6, 1.4, 0] },
    { id: 'sorter', label: 'Sorter', position: [2.2, 3.4, 4.6], target: [1.8, 1.1, 0.4] },
  ],
  buildScene(scene: THREE.Scene): FactoryPlantInstance {
    const group = new THREE.Group();
    const disposables: { dispose: () => void }[] = [];

    // Materials
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.65 });
    const aluminumMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.35, metalness: 0.8 });
    const darkSteelMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5, metalness: 0.7 });
    const safetyYellowMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.45, metalness: 0.1 });
    const tankGlassMat = new THREE.MeshPhysicalMaterial({
      color: 0xbae6fd,
      roughness: 0.12,
      metalness: 0.05,
      transparent: true,
      opacity: 0.48,
    });
    const liquidBlueMat = new THREE.MeshStandardMaterial({
      color: 0x0284c7,
      roughness: 0.18,
      metalness: 0.1,
      transparent: true,
      opacity: 0.82,
    });
    const streamMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.5,
      transparent: true,
      opacity: 0.85,
    });
    const laserMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
    const laserActiveMat = new THREE.MeshBasicMaterial({ color: 0x22c55e });
    const binMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.55, metalness: 0.25 });
    const rejectBinMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.55, metalness: 0.25 });

    const beltTex = createBeltTexture();
    const beltMat = new THREE.MeshStandardMaterial({
      map: beltTex,
      roughness: 0.78,
      metalness: 0.08,
    });

    disposables.push(
      frameMat,
      aluminumMat,
      darkSteelMat,
      safetyYellowMat,
      tankGlassMat,
      liquidBlueMat,
      streamMat,
      laserMat,
      laserActiveMat,
      binMat,
      rejectBinMat,
      beltTex,
      beltMat
    );

    // 1. Factory Warehouse Floor & Yellow Safety Zone Perimeter
    const floorGeo = new THREE.PlaneGeometry(34, 24);
    const floorMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.88, metalness: 0.02 });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = 0;
    floor.receiveShadow = true;
    group.add(floor);
    disposables.push(floorGeo, floorMat);

    const grid = new THREE.GridHelper(32, 32, 0xcbd5e1, 0xe2e8f0);
    grid.position.y = 0.01;
    group.add(grid);

    // Yellow safety border lines
    const lineHGeo = new THREE.BoxGeometry(13.2, 0.015, 0.09);
    const lineVGeo = new THREE.BoxGeometry(0.09, 0.015, 5.2);
    const safetyFront = new THREE.Mesh(lineHGeo, safetyYellowMat);
    safetyFront.position.set(0.2, 0.015, 2.6);
    const safetyBack = new THREE.Mesh(lineHGeo, safetyYellowMat);
    safetyBack.position.set(0.2, 0.015, -2.6);
    const safetyLeft = new THREE.Mesh(lineVGeo, safetyYellowMat);
    safetyLeft.position.set(-6.35, 0.015, 0);
    const safetyRight = new THREE.Mesh(lineVGeo, safetyYellowMat);
    safetyRight.position.set(6.75, 0.015, 0);
    group.add(safetyFront, safetyBack, safetyLeft, safetyRight);
    disposables.push(lineHGeo, lineVGeo);

    // 2. Main Conveyor Assembly (Belt Y = 1.0, X from -5.4 to +4.6)
    const conveyorLen = 10.2;
    const conveyorGroup = new THREE.Group();
    const beltGeo = new THREE.BoxGeometry(conveyorLen, 0.08, 1.16);
    const beltMesh = new THREE.Mesh(beltGeo, beltMat);
    beltMesh.position.set(-0.4, 1.0, 0);
    beltMesh.receiveShadow = true;
    conveyorGroup.add(beltMesh);

    const sideRailGeo = new THREE.BoxGeometry(conveyorLen, 0.22, 0.08);
    const railFront = new THREE.Mesh(sideRailGeo, frameMat);
    railFront.position.set(-0.4, 1.05, 0.62);
    railFront.castShadow = true;
    const railBack = new THREE.Mesh(sideRailGeo, frameMat);
    railBack.position.set(-0.4, 1.05, -0.62);
    railBack.castShadow = true;
    conveyorGroup.add(railFront, railBack);

    // Support legs
    const legGeo = new THREE.BoxGeometry(0.12, 1.0, 0.12);
    const legCrossGeo = new THREE.BoxGeometry(0.08, 0.08, 1.24);
    [-4.8, -1.8, 1.2, 4.1].forEach((lx) => {
      const legF = new THREE.Mesh(legGeo, darkSteelMat);
      legF.position.set(lx, 0.5, 0.56);
      legF.castShadow = true;
      const legB = new THREE.Mesh(legGeo, darkSteelMat);
      legB.position.set(lx, 0.5, -0.56);
      legB.castShadow = true;
      const cross = new THREE.Mesh(legCrossGeo, aluminumMat);
      cross.position.set(lx, 0.35, 0);
      conveyorGroup.add(legF, legB, cross);
    });

    // End Drive Rollers
    const rollerGeo = new THREE.CylinderGeometry(0.11, 0.11, 1.18, 16);
    rollerGeo.rotateX(Math.PI / 2);
    const rollerL = new THREE.Mesh(rollerGeo, aluminumMat);
    rollerL.position.set(-5.5, 1.0, 0);
    const rollerR = new THREE.Mesh(rollerGeo, aluminumMat);
    rollerR.position.set(4.7, 1.0, 0);
    const vfdMotorMat = new THREE.MeshStandardMaterial({ color: 0x0265b8, roughness: 0.35, metalness: 0.55 });
    const vfdMotor = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.44, 16), vfdMotorMat);
    vfdMotor.rotation.x = Math.PI / 2;
    vfdMotor.position.set(4.65, 0.92, -0.82);
    const vfdGearbox = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.22), darkSteelMat);
    vfdGearbox.position.set(4.65, 0.96, -0.56);
    conveyorGroup.add(rollerL, rollerR, vfdMotor, vfdGearbox);
    group.add(conveyorGroup);
    disposables.push(beltGeo, sideRailGeo, legGeo, legCrossGeo, rollerGeo, vfdMotorMat);

    // 3. Station A: Liquid Dosing Tank, Gantry, Nozzle (Y1) & Sensor_A (X2)
    const dosingX = -1.6;
    const gantryPostGeo = new THREE.BoxGeometry(0.1, 2.35, 0.1);
    const gantryBeamGeo = new THREE.BoxGeometry(0.95, 0.1, 1.65);
    const postF = new THREE.Mesh(gantryPostGeo, darkSteelMat);
    postF.position.set(dosingX, 1.175, 0.78);
    postF.castShadow = true;
    const postB = new THREE.Mesh(gantryPostGeo, darkSteelMat);
    postB.position.set(dosingX, 1.175, -0.78);
    postB.castShadow = true;
    const beam = new THREE.Mesh(gantryBeamGeo, darkSteelMat);
    beam.position.set(dosingX, 2.35, 0);
    beam.castShadow = true;
    group.add(postF, postB, beam);

    // Blue Dosing Tank
    const tankGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.95, 20);
    const tankMesh = new THREE.Mesh(tankGeo, tankGlassMat);
    tankMesh.position.set(dosingX, 2.88, 0);
    const fluidGeo = new THREE.CylinderGeometry(0.37, 0.37, 0.65, 20);
    const fluidMesh = new THREE.Mesh(fluidGeo, liquidBlueMat);
    fluidMesh.position.set(dosingX, 2.75, 0);
    const tankCapGeo = new THREE.CylinderGeometry(0.45, 0.45, 0.08, 20);
    const tankCap = new THREE.Mesh(tankCapGeo, darkSteelMat);
    tankCap.position.set(dosingX, 3.38, 0);
    group.add(tankMesh, fluidMesh, tankCap);

    // ElectroValve Nozzle (Y1)
    const nozzleGeo = new THREE.CylinderGeometry(0.08, 0.04, 0.34, 14);
    const nozzleMesh = new THREE.Mesh(nozzleGeo, aluminumMat);
    nozzleMesh.position.set(dosingX, 2.15, 0);
    const valveBodyGeo = new THREE.BoxGeometry(0.22, 0.16, 0.22);
    const valveBodyMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.35, metalness: 0.3 });
    const valveBody = new THREE.Mesh(valveBodyGeo, valveBodyMat);
    valveBody.position.set(dosingX, 2.3, 0);
    group.add(nozzleMesh, valveBody);

    // Active Liquid Stream Mesh (visible when Y1 is energized)
    const streamGeo = new THREE.CylinderGeometry(0.035, 0.055, 0.65, 10);
    const streamMesh = new THREE.Mesh(streamGeo, streamMat);
    streamMesh.position.set(dosingX, 1.68, 0);
    streamMesh.visible = false;
    group.add(streamMesh);

    // Photoelectric Sensor A (X2)
    const sensorHousingGeo = new THREE.BoxGeometry(0.12, 0.14, 0.14);
    const sensorMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.5 });
    const sensorAF = new THREE.Mesh(sensorHousingGeo, sensorMat);
    sensorAF.position.set(dosingX - 0.18, 1.24, 0.66);
    const sensorAB = new THREE.Mesh(sensorHousingGeo, sensorMat);
    sensorAB.position.set(dosingX - 0.18, 1.24, -0.66);
    const laserBeamGeo = new THREE.CylinderGeometry(0.012, 0.012, 1.26, 8);
    laserBeamGeo.rotateX(Math.PI / 2);
    const laserBeamA = new THREE.Mesh(laserBeamGeo, laserMat.clone());
    laserBeamA.position.set(dosingX - 0.18, 1.24, 0);
    group.add(sensorAF, sensorAB, laserBeamA);
    disposables.push(gantryPostGeo, gantryBeamGeo, tankGeo, fluidGeo, tankCapGeo, nozzleGeo, valveBodyGeo, valveBodyMat, streamGeo, sensorHousingGeo, sensorMat, laserBeamGeo, laserBeamA.material as THREE.Material);

    // 4. Station B: Pneumatic Reject Sorter (Y2) & Sensor_B (X3)
    const sortX = 1.8;
    const sortArchPostGeo = new THREE.BoxGeometry(0.08, 1.15, 0.08);
    const sortArchTopGeo = new THREE.BoxGeometry(0.16, 0.1, 1.56);
    const sPostF = new THREE.Mesh(sortArchPostGeo, frameMat);
    sPostF.position.set(sortX - 0.25, 1.55, 0.72);
    const sPostB = new THREE.Mesh(sortArchPostGeo, frameMat);
    sPostB.position.set(sortX - 0.25, 1.55, -0.72);
    const sTop = new THREE.Mesh(sortArchTopGeo, frameMat);
    sTop.position.set(sortX - 0.25, 2.12, 0);
    group.add(sPostF, sPostB, sTop);

    // Sensor B Laser
    const sensorBF = new THREE.Mesh(sensorHousingGeo, sensorMat);
    sensorBF.position.set(sortX - 0.25, 1.24, 0.66);
    const sensorBB = new THREE.Mesh(sensorHousingGeo, sensorMat);
    sensorBB.position.set(sortX - 0.25, 1.24, -0.66);
    const laserBeamB = new THREE.Mesh(laserBeamGeo, laserMat.clone());
    laserBeamB.position.set(sortX - 0.25, 1.24, 0);
    group.add(sensorBF, sensorBB, laserBeamB);

    // Pneumatic Pusher Cylinder + Paddle
    const cylBodyGeo = new THREE.BoxGeometry(0.32, 0.24, 0.85);
    const cylBody = new THREE.Mesh(cylBodyGeo, darkSteelMat);
    cylBody.position.set(sortX, 1.24, -1.08);
    cylBody.castShadow = true;
    group.add(cylBody);

    const pusherAssembly = new THREE.Group();
    pusherAssembly.position.set(sortX, 1.24, -0.65);
    const rodGeo = new THREE.CylinderGeometry(0.045, 0.045, 0.9, 12);
    rodGeo.rotateX(Math.PI / 2);
    const rodMesh = new THREE.Mesh(rodGeo, aluminumMat);
    rodMesh.position.set(0, 0, -0.3);
    const paddleGeo = new THREE.BoxGeometry(0.46, 0.24, 0.08);
    const paddleMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.38, metalness: 0.2 });
    const paddleMesh = new THREE.Mesh(paddleGeo, paddleMat);
    paddleMesh.position.set(0, 0, 0.15);
    paddleMesh.castShadow = true;
    pusherAssembly.add(rodMesh, paddleMesh);
    group.add(pusherAssembly);

    // Reject Chute & Reject Bin
    const chuteGeo = new THREE.BoxGeometry(1.1, 0.06, 1.45);
    const chute = new THREE.Mesh(chuteGeo, aluminumMat);
    chute.position.set(sortX, 0.84, 1.32);
    chute.rotation.x = 0.22;
    chute.receiveShadow = true;
    group.add(chute);

    const createBin = (bx: number, bz: number, mat: THREE.Material) => {
      const bGroup = new THREE.Group();
      const baseG = new THREE.BoxGeometry(1.25, 0.08, 1.25);
      const wallFBG = new THREE.BoxGeometry(1.25, 0.72, 0.08);
      const wallLRG = new THREE.BoxGeometry(0.08, 0.72, 1.25);
      const base = new THREE.Mesh(baseG, mat);
      base.position.y = 0.04;
      const wF = new THREE.Mesh(wallFBG, mat);
      wF.position.set(0, 0.36, 0.59);
      const wB = new THREE.Mesh(wallFBG, mat);
      wB.position.set(0, 0.36, -0.59);
      const wL = new THREE.Mesh(wallLRG, mat);
      wL.position.set(-0.59, 0.36, 0);
      const wR = new THREE.Mesh(wallLRG, mat);
      wR.position.set(0.59, 0.36, 0);
      [base, wF, wB, wL, wR].forEach((m) => {
        m.castShadow = true;
        m.receiveShadow = true;
        bGroup.add(m);
      });
      bGroup.position.set(bx, 0, bz);
      disposables.push(baseG, wallFBG, wallLRG);
      return bGroup;
    };

    const rejectBin = createBin(sortX, 2.15, rejectBinMat);
    const sortedBin = createBin(5.45, 0, binMat);
    group.add(rejectBin, sortedBin);

    // Exit Sensor X6
    const exitSensor = new THREE.Mesh(sensorHousingGeo, sensorMat);
    exitSensor.position.set(4.5, 1.24, 0.66);
    const laserBeamExit = new THREE.Mesh(laserBeamGeo, laserMat.clone());
    laserBeamExit.position.set(4.5, 1.24, 0);
    group.add(exitSensor, laserBeamExit);
    disposables.push(sortArchPostGeo, sortArchTopGeo, cylBodyGeo, rodGeo, paddleGeo, paddleMat, chuteGeo, laserBeamB.material as THREE.Material, laserBeamExit.material as THREE.Material);

    // 5. Industrial Stack Light Tower (Y0/Y1/Y3)
    const poleGeo = new THREE.CylinderGeometry(0.05, 0.06, 1.8, 12);
    const pole = new THREE.Mesh(poleGeo, darkSteelMat);
    pole.position.set(-4.9, 0.9, 1.45);
    const tierGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.18, 16);
    const stackGreenMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, emissive: 0x000000, emissiveIntensity: 0 });
    const stackAmberMat = new THREE.MeshStandardMaterial({ color: 0xd97706, emissive: 0x000000, emissiveIntensity: 0 });
    const stackRedMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, emissive: 0x000000, emissiveIntensity: 0 });
    const tierG = new THREE.Mesh(tierGeo, stackGreenMat);
    tierG.position.set(-4.9, 1.88, 1.45);
    const tierA = new THREE.Mesh(tierGeo, stackAmberMat);
    tierA.position.set(-4.9, 2.08, 1.45);
    const tierR = new THREE.Mesh(tierGeo, stackRedMat);
    tierR.position.set(-4.9, 2.28, 1.45);
    group.add(pole, tierG, tierA, tierR);

    // Operator Start/Stop/E-Stop Pedestal & Safety Curtain Pillars
    const opPost = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.12, 0.11), darkSteelMat);
    opPost.position.set(-5.6, 0.56, 1.45);
    const opHead = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.18, 0.28), frameMat);
    opHead.position.set(-5.6, 1.18, 1.45);
    const pbStart = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.04, 12), stackGreenMat);
    pbStart.position.set(-5.68, 1.28, 1.45);
    const pbStop = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.04, 12), stackRedMat);
    pbStop.position.set(-5.52, 1.28, 1.45);
    const curtainL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.95, 0.1), safetyYellowMat);
    curtainL.position.set(-5.85, 0.975, -1.35);
    const curtainR = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.95, 0.1), safetyYellowMat);
    curtainR.position.set(4.9, 0.975, -1.35);
    group.add(opPost, opHead, pbStart, pbStop, curtainL, curtainR);
    disposables.push(poleGeo, tierGeo, stackGreenMat, stackAmberMat, stackRedMat);

    // Tote Geometries & Materials
    const toteGeo = new THREE.BoxGeometry(0.56, 0.42, 0.56);
    const capGeo = new THREE.BoxGeometry(0.42, 0.06, 0.42);
    const blueToteMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.35, metalness: 0.05 });
    const orangeToteMat = new THREE.MeshStandardMaterial({ color: 0xfb923c, roughness: 0.38, metalness: 0.05 });
    const undosedCapMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.4 });
    const dosedCapMat = new THREE.MeshStandardMaterial({ color: 0x0369a1, roughness: 0.2 });
    disposables.push(toteGeo, capGeo, blueToteMat, orangeToteMat, undosedCapMat, dosedCapMat);

    const items: ToteItem[] = [];
    let spawnTimer = 0;
    let spawnCounter = 0;
    let sortedCount = 0;
    let rejectedCount = 0;
    let dosedCount = 0;
    let pusherExt = 0;
    let elapsedTotal = 0;

    const spawnWorkpiece = (forcedVariant?: 'blue' | 'orange') => {
      if (items.length > 12) return;
      const variant = forcedVariant || (spawnCounter % 3 === 2 ? 'orange' : 'blue');
      spawnCounter++;

      const toteGroup = new THREE.Group();
      const body = new THREE.Mesh(toteGeo, variant === 'blue' ? blueToteMat : orangeToteMat);
      body.castShadow = true;
      body.receiveShadow = true;
      const liquidCap = new THREE.Mesh(capGeo, undosedCapMat.clone());
      liquidCap.position.y = 0.22;
      toteGroup.add(body, liquidCap);

      toteGroup.position.set(-5.0, 1.25, 0);
      group.add(toteGroup);

      items.push({
        mesh: toteGroup,
        liquidCap,
        variant,
        x: -5.0,
        y: 1.25,
        z: 0,
        vy: 0,
        vz: 0,
        dosed: false,
        rejected: false,
        counted: false,
        rejectTimer: 0,
      });
    };

    // Spawn 2 initial totes neatly spaced on the conveyor like Screenshots 3 & 4
    spawnWorkpiece('blue');
    items[0].x = -3.4;
    items[0].mesh.position.x = -3.4;
    spawnWorkpiece('orange');
    items[1].x = -4.8;
    items[1].mesh.position.x = -4.8;

    scene.add(group);

    return {
      group,
      spawnWorkpiece,
      resetPlant() {
        for (const it of items) {
          group.remove(it.mesh);
          (it.liquidCap.material as THREE.Material).dispose();
        }
        items.length = 0;
        sortedCount = 0;
        rejectedCount = 0;
        dosedCount = 0;
        spawnTimer = 0;
        pusherExt = 0;
        spawnWorkpiece('blue');
      },
      step(dtSec, { plcOutputs, plcRegisters, plcRunning, tagMap, setSensorInput }) {
        elapsedTotal += dtSec;
        const addrMotor = tagMap['Conveyor_Belt_M1'] || 'Y0';
        const addrValve = tagMap['Dosing_Solenoid_Y1'] || 'Y1';
        const addrPusher = tagMap['Pneumatic_Sorter_Y2'] || 'Y2';
        const addrFault = tagMap['Alarm_Stack_Red'] || 'Y3';
        const addrRun = tagMap['Run_Stack_Green'] || 'Y4';
        const addrSpeedReg = tagMap['VFD_Speed_Reference'] || 'D10';
        const addrSensorA = tagMap['PhotoEye_Dosing_A'] || 'X2';
        const addrSensorB = tagMap['PhotoEye_Reject_B'] || 'X3';
        const addrSensorExit = tagMap['PhotoEye_Exit_Count'] || 'X6';

        const motorOn = plcRunning && Boolean(plcOutputs[addrMotor]);
        const valveOn = plcRunning && Boolean(plcOutputs[addrValve]);
        const pusherOn = plcRunning && Boolean(plcOutputs[addrPusher]);
        const faultOn = plcRunning && Boolean(plcOutputs[addrFault]);
        const runGreenOn = plcRunning && Boolean(plcOutputs[addrRun]);

        const rawHz = plcRegisters[addrSpeedReg] ?? plcRegisters['D10'] ?? 3000;
        const speedNorm = THREE.MathUtils.clamp(rawHz / 3000, 0.3, 2.0);
        const beltSpeed = motorOn ? 1.45 * speedNorm : 0;

        // Scroll conveyor belt texture & rotate rollers
        if (motorOn) {
          beltTex.offset.x -= dtSec * beltSpeed * 0.78;
          rollerL.rotation.z -= dtSec * beltSpeed * 4;
          rollerR.rotation.z -= dtSec * beltSpeed * 4;
        }

        // Auto-spawn totes while conveyor runs
        if (motorOn) {
          spawnTimer += dtSec;
          if (spawnTimer >= 2.6) {
            spawnTimer = 0;
            spawnWorkpiece();
          }
        }

        // Liquid dosing stream visual (Y1)
        streamMesh.visible = valveOn;
        if (valveOn) {
          streamMesh.scale.x = 0.9 + Math.sin(elapsedTotal * 30) * 0.15;
          streamMesh.scale.z = streamMesh.scale.x;
        }

        // Pneumatic pusher motion (Y2)
        const targetExt = pusherOn ? 0.95 : 0;
        pusherExt = THREE.MathUtils.damp(pusherExt, targetExt, 18, dtSec);
        pusherAssembly.position.z = -0.65 + pusherExt;

        // Stack lights
        stackGreenMat.emissive.setHex(runGreenOn ? 0x22c55e : 0x000000);
        stackGreenMat.emissiveIntensity = runGreenOn ? 1.6 : 0;
        stackAmberMat.emissive.setHex(valveOn || pusherOn ? 0xf59e0b : 0x000000);
        stackAmberMat.emissiveIntensity = valveOn || pusherOn ? 1.6 : 0;
        const flash = Math.sin(elapsedTotal * 12) > 0;
        stackRedMat.emissive.setHex(faultOn && flash ? 0xef4444 : 0x000000);
        stackRedMat.emissiveIntensity = faultOn && flash ? 2.2 : 0;

        let sensorA = false;
        let sensorB = false;
        let sensorExit = false;

        for (let i = items.length - 1; i >= 0; i--) {
          const it = items[i];

          // Horizontal belt motion while on belt
          if (!it.rejected && it.x <= 4.75) {
            it.x += beltSpeed * dtSec;
          }

          // Check Station A Sensor (X2): covers approach + under nozzle so TON finishes right under nozzle
          if (!it.rejected && it.x >= dosingX - 0.55 && it.x <= dosingX + 0.45 && Math.abs(it.z) < 0.4) {
            sensorA = true;
            if (valveOn && !it.dosed && Math.abs(it.x - dosingX) < 0.42) {
              it.dosed = true;
              dosedCount++;
              (it.liquidCap.material as THREE.MeshStandardMaterial).color.setHex(0x0284c7);
              (it.liquidCap.material as THREE.MeshStandardMaterial).roughness = 0.18;
            }
          }

          // Check Station B Sensor (X3): detects Orange Reject Totes
          if (!it.rejected && it.variant === 'orange' && it.x >= sortX - 0.55 && it.x <= sortX + 0.35 && Math.abs(it.z) < 0.4) {
            sensorB = true;
          }

          // Pusher collision kicks item onto reject chute
          if (!it.rejected && pusherExt > 0.35 && Math.abs(it.x - sortX) < 0.45 && it.z < 0.5) {
            it.rejected = true;
            it.vz = 2.4;
          }

          if (it.rejected) {
            it.rejectTimer += dtSec;
            it.z += it.vz * dtSec;
            if (it.z > 0.72) {
              it.vy -= 9.5 * dtSec;
              it.y += it.vy * dtSec;
              it.mesh.rotation.x += dtSec * 2.5;
            }
            if (it.y <= 0.42 && it.z >= 1.55) {
              it.y = 0.42;
              it.vy = 0;
              it.vz *= 0.7;
              if (!it.counted) {
                it.counted = true;
                rejectedCount++;
              }
            }
          } else if (it.x > 4.75) {
            // Falling into sorted bin at end of conveyor
            it.x += 0.9 * dtSec;
            it.vy -= 11.0 * dtSec;
            it.y += it.vy * dtSec;
            it.mesh.rotation.z -= dtSec * 2.0;
            if (it.y <= 0.42) {
              it.y = 0.42;
              it.vy = 0;
              if (!it.counted) {
                it.counted = true;
                sortedCount++;
              }
            }
          }

          // Exit photoeye pulse X6
          if (!it.rejected && it.x >= 4.35 && it.x <= 4.72) {
            sensorExit = true;
          }

          it.mesh.position.set(it.x, it.y, it.z);

          // Prune old settled totes inside bins to keep scene clean
          if (it.counted && it.rejectTimer > 2.2) {
            group.remove(it.mesh);
            (it.liquidCap.material as THREE.Material).dispose();
            items.splice(i, 1);
          } else if (it.counted && it.x > 5.3 && items.filter((k) => k.counted && !k.rejected).length > 4) {
            group.remove(it.mesh);
            (it.liquidCap.material as THREE.Material).dispose();
            items.splice(i, 1);
          }
        }

        // Update laser colors when tripped
        (laserBeamA.material as THREE.MeshBasicMaterial).color.setHex(sensorA ? 0x22c55e : 0xef4444);
        (laserBeamB.material as THREE.MeshBasicMaterial).color.setHex(sensorB ? 0x22c55e : 0xef4444);
        (laserBeamExit.material as THREE.MeshBasicMaterial).color.setHex(sensorExit ? 0x22c55e : 0xef4444);

        // Push real sensor states to dynamically bound PLC input addresses
        setSensorInput(addrSensorA, sensorA);
        setSensorInput(addrSensorB, sensorB);
        setSensorInput(addrSensorExit, sensorExit);

        return {
          sortedCount,
          rejectedCount,
          dosedCount,
          activeItems: items.length,
          conveyorSpeedHz: motorOn ? Number((rawHz / 100).toFixed(1)) : 0,
        };
      },
      dispose() {
        for (const it of items) {
          (it.liquidCap.material as THREE.Material).dispose();
        }
        disposables.forEach((d) => d.dispose());
      },
    };
  },
};
