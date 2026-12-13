import * as THREE from 'three';
import type { PlcHardwareProfile, PlcPinSpec } from '../engine/plcProfiles.ts';

export interface Plc3DTerminalHandle {
  address: string;
  direction: 'IN' | 'OUT' | 'PWR';
  pinLabel: string;
  screwMesh: THREE.Mesh;
  hitMesh: THREE.Mesh;
  ringMesh: THREE.Mesh;
}

export interface Plc3DModelHandle {
  root: THREE.Group;
  clickables: THREE.Object3D[];
  terminals: Plc3DTerminalHandle[];
  ledMaterials: {
    pwr: THREE.MeshStandardMaterial;
    err: THREE.MeshStandardMaterial;
    prun: THREE.MeshStandardMaterial;
    bat: THREE.MeshStandardMaterial;
    rd: THREE.MeshStandardMaterial;
    sd: THREE.MeshStandardMaterial;
    inputs: Map<string, THREE.MeshStandardMaterial>;
    outputs: Map<string, THREE.MeshStandardMaterial>;
  };
  runSwitchMesh: THREE.Mesh;
  updateState(params: {
    running: boolean;
    faultActive: boolean;
    commsActive: boolean;
    bits: Record<string, boolean>;
    selectedAddress: string | null;
    elapsedSec: number;
  }): void;
  dispose(): void;
}

interface TerminalItem {
  label: string;
  addr: string;
  dir: 'IN' | 'OUT' | 'PWR';
}

function createLeftBezelTexture(profile: PlcHardwareProfile, maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 768;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#1D2025';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(16, 130);
  ctx.lineTo(496, 130);
  ctx.moveTo(16, 285);
  ctx.lineTo(496, 285);
  ctx.stroke();

  const isSiemens = profile.manufacturer.toLowerCase().includes('siemens');
  ctx.fillStyle = '#F8FAFC';
  ctx.font = 'bold 34px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(isSiemens ? 'DIAG' : 'CARD', 460, 108);
  ctx.fillText('RD', 460, 196);
  ctx.fillText('SD', 460, 260);
  ctx.fillText('SD/RD', 460, 344);

  ctx.textAlign = 'left';
  ctx.fillText(isSiemens ? 'PN' : 'RS-485', 38, 224);
  ctx.fillText('LAN', 38, 344);

  ctx.font = 'bold 24px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = '#E2E8F0';
  ctx.textAlign = 'center';
  ctx.fillText(profile.commsLabel, 256, 430);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createCenterBezelTexture(profile: PlcHardwareProfile, maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 768;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#1A1D22';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const mfgLower = profile.manufacturer.toLowerCase();
  if (mfgLower.includes('mitsubishi')) {
    const cx = 138;
    const cy = 128;
    ctx.fillStyle = '#E60012';
    ctx.beginPath();
    ctx.moveTo(cx, cy - 58);
    ctx.lineTo(cx + 22, cy - 18);
    ctx.lineTo(cx, cy + 20);
    ctx.lineTo(cx - 22, cy - 18);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(cx, cy + 20);
    ctx.lineTo(cx - 22, cy + 56);
    ctx.lineTo(cx - 66, cy + 56);
    ctx.lineTo(cx - 44, cy + 20);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(cx, cy + 20);
    ctx.lineTo(cx + 44, cy + 20);
    ctx.lineTo(cx + 66, cy + 56);
    ctx.lineTo(cx + 22, cy + 56);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#F8FAFC';
    ctx.font = 'bold 34px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('MITSUBISHI', 216, 128);
    ctx.fillText('ELECTRIC', 216, 170);

    ctx.fillStyle = '#DC2626';
    ctx.fillRect(28, 224, 456, 6);
  } else {
    ctx.fillStyle = mfgLower.includes('siemens') ? '#009999' : '#0265B8';
    ctx.fillRect(36, 95, 440, 76);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 34px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(profile.manufacturer.toUpperCase(), 256, 146);

    ctx.fillStyle = mfgLower.includes('siemens') ? '#00B5B5' : '#38BDF8';
    ctx.fillRect(28, 224, 456, 6);
  }

  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 3;
  ctx.font = 'bold 46px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'left';
  const brandSeries = profile.series.includes('MELSEC') ? 'MELSEC' : profile.series;
  ctx.strokeText(brandSeries.slice(0, 12), 34, 712);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function formatPinShort(pin: PlcPinSpec): string {
  return pin.address.replace(/^[XIYQ]/, '');
}

function createRightBezelTexture(
  profile: PlcHardwareProfile,
  ledPerRowCols: number,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 768;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#1C1F24';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Subtle horizontal group separators
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(20, 212);
  ctx.lineTo(620, 212);
  ctx.moveTo(20, 535);
  ctx.lineTo(620, 535);
  ctx.stroke();

  const cols = ledPerRowCols;
  const colSpan = 480 / Math.max(cols, 1);
  const startPx = 118 + colSpan * 0.5;
  const fontSz = cols > 8 ? 20 : 28;

  // IN header + cleanly spaced numerals (LED bars sit right below at py=86 & py=168)
  ctx.fillStyle = '#F8FAFC';
  ctx.font = 'bold 30px "JetBrains Mono", monospace';
  ctx.textAlign = 'left';
  ctx.fillText('IN', 24, 58);

  ctx.font = `bold ${fontSz}px "JetBrains Mono", monospace`;
  ctx.textAlign = 'center';
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < cols; col++) {
      const idx = row * cols + col;
      const pin = profile.inputPins[idx];
      if (pin) {
        const lbl = formatPinShort(pin);
        const x = startPx + col * colSpan;
        const y = row === 0 ? 58 : 140;
        ctx.fillStyle = '#F1F5F9';
        ctx.fillText(lbl, x, y);
      }
    }
  }

  // Status LED labels (PWR, ERR, P.RUN, BAT) with LEDs to their right (no overlap)
  ctx.textAlign = 'left';
  ctx.font = 'bold 26px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = '#F1F5F9';
  ctx.fillText('PWR', 36, 286);
  ctx.fillText('ERR', 36, 346);
  ctx.fillText('P.RUN', 36, 406);
  ctx.fillText('BAT', 36, 466);

  const shortModel = profile.name.replace('Mitsubishi ', '').replace('Siemens ', '');
  ctx.textAlign = 'right';
  ctx.font = 'bold 28px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = '#F8FAFC';
  ctx.fillText(shortModel.replace('/ES', ''), 610, 444);

  // OUT header + cleanly spaced numerals (LED bars sit right below at py=622 & py=704)
  ctx.textAlign = 'left';
  ctx.font = 'bold 30px "JetBrains Mono", monospace';
  ctx.fillText('OUT', 24, 594);

  ctx.font = `bold ${fontSz}px "JetBrains Mono", monospace`;
  ctx.textAlign = 'center';
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < cols; col++) {
      const idx = row * cols + col;
      const pin = profile.outputPins[idx];
      if (pin) {
        const lbl = formatPinShort(pin);
        const x = startPx + col * colSpan;
        const y = row === 0 ? 594 : 676;
        ctx.fillStyle = '#F1F5F9';
        ctx.fillText(lbl, x, y);
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createPullCoverTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 768;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#E5E8EC';
  ctx.fillRect(0, 0, 256, 768);

  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 248, 760);

  ctx.fillStyle = '#64748B';
  ctx.font = 'bold 30px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('◀ PULL', 128, 420);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createTwoRowLegendTexture(
  topRow: string[],
  bottomRow: string[],
  topOffsetRatio: number,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 176;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 3;
  ctx.strokeRect(2, 2, canvas.width - 4, canvas.height - 4);

  ctx.beginPath();
  ctx.moveTo(0, 88);
  ctx.lineTo(canvas.width, 88);
  ctx.stroke();

  const cols = Math.max(topRow.length, bottomRow.length);
  const step = canvas.width / (cols + Math.abs(topOffsetRatio));
  const topShiftPx = topOffsetRatio > 0 ? topOffsetRatio * step : 0;
  const botShiftPx = topOffsetRatio < 0 ? Math.abs(topOffsetRatio) * step : 0;
  const fontSz = cols > 14 ? 26 : 36;

  ctx.font = `bold ${fontSz}px "JetBrains Mono", monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (let i = 0; i < cols; i++) {
    const topX = topShiftPx + step * (i + 0.5);
    const botX = botShiftPx + step * (i + 0.5);

    if (topRow[i]) {
      ctx.fillStyle = '#0F172A';
      ctx.fillText(topRow[i], topX, 45);
    }
    if (bottomRow[i]) {
      ctx.fillStyle = '#0F172A';
      ctx.fillText(bottomRow[i], botX, 133);
    }

    ctx.strokeStyle = '#64748B';
    ctx.lineWidth = 2.5;
    if (i > 0) {
      ctx.beginPath();
      ctx.moveTo(topShiftPx + step * i, 4);
      ctx.lineTo(topShiftPx + step * i, 88);
      ctx.moveTo(botShiftPx + step * i, 88);
      ctx.lineTo(botShiftPx + step * i, 172);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createSideNameplateTexture(profile: PlcHardwareProfile, maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#E2E8F0';
  ctx.fillRect(0, 0, 512, 512);
  ctx.strokeStyle = '#94A3B8';
  ctx.lineWidth = 4;
  ctx.strokeRect(18, 18, 476, 476);

  ctx.fillStyle = '#0F172A';
  ctx.font = 'bold 26px "JetBrains Mono", monospace';
  ctx.fillText(profile.manufacturer.toUpperCase().slice(0, 20), 38, 84);
  ctx.font = 'bold 30px "JetBrains Mono", monospace';
  const modelShort = profile.name.replace(`${profile.manufacturer} `, '').slice(0, 20);
  ctx.fillText(modelShort, 38, 132);
  ctx.font = '21px "JetBrains Mono", monospace';
  ctx.fillStyle = '#334155';
  ctx.fillText('SUPPLY: 100-240VAC 50/60Hz', 38, 194);
  ctx.fillText(`IN: DC24V ${profile.inputPins.length}PT (${profile.addressingMode.toUpperCase()})`, 38, 232);
  ctx.fillText(`OUT: RELAY 2A/PT ${profile.outputPins.length}PT`, 38, 270);
  ctx.fillText(`NET: ${profile.ipAddress}`, 38, 322);

  ctx.fillStyle = '#0F172A';
  for (let x = 38; x < 450; x += 9) {
    const w = x % 18 === 0 ? 5 : 2;
    ctx.fillRect(x, 370, w, 80);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createVentedPanelTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#E4E7EC';
  ctx.fillRect(0, 0, 512, 512);

  for (let row = 0; row < 6; row++) {
    for (let col = 0; col < 10; col++) {
      const x = 36 + col * 44;
      const y = 36 + row * 74;
      ctx.fillStyle = '#334155';
      ctx.fillRect(x, y, 30, 52);
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(x + 3, y + 6, 24, 40);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function buildTerminalBanksForProfile(profile: PlcHardwareProfile): {
  topRear: TerminalItem[];
  topFront: TerminalItem[];
  botRear: TerminalItem[];
  botFront: TerminalItem[];
} {
  if (profile.id === 'fx5u-32mr-es') {
    // Exact FX5U-32MR/ES datasheet pinout (verified against FX5U-32M diagram)
    // IN (Rear -Z): topRear is outer/upper row (shifted +0.5 pitch right), topFront is inner row
    // OUT (Front +Z): botRear is inner row (closer to faceplate, shifted +0.5 pitch right), botFront is outer row
    return {
      topRear: [
        { label: '⏚', addr: 'PE', dir: 'PWR' },
        { label: 'S/S', addr: 'S/S', dir: 'PWR' },
        { label: '0V', addr: '0V', dir: 'PWR' },
        { label: 'X0', addr: 'X0', dir: 'IN' },
        { label: '2', addr: 'X2', dir: 'IN' },
        { label: '4', addr: 'X4', dir: 'IN' },
        { label: '6', addr: 'X6', dir: 'IN' },
        { label: 'X10', addr: 'X10', dir: 'IN' },
        { label: '12', addr: 'X12', dir: 'IN' },
        { label: '14', addr: 'X14', dir: 'IN' },
        { label: '16', addr: 'X16', dir: 'IN' },
        { label: '•', addr: 'NC-IN', dir: 'PWR' },
      ],
      topFront: [
        { label: 'L', addr: 'L', dir: 'PWR' },
        { label: 'N', addr: 'N', dir: 'PWR' },
        { label: '•', addr: 'NC-PWR', dir: 'PWR' },
        { label: '24V', addr: '24V', dir: 'PWR' },
        { label: '1', addr: 'X1', dir: 'IN' },
        { label: '3', addr: 'X3', dir: 'IN' },
        { label: '5', addr: 'X5', dir: 'IN' },
        { label: '7', addr: 'X7', dir: 'IN' },
        { label: '11', addr: 'X11', dir: 'IN' },
        { label: '13', addr: 'X13', dir: 'IN' },
        { label: '15', addr: 'X15', dir: 'IN' },
        { label: '17', addr: 'X17', dir: 'IN' },
      ],
      botRear: [
        { label: 'Y0', addr: 'Y0', dir: 'OUT' },
        { label: '2', addr: 'Y2', dir: 'OUT' },
        { label: '•', addr: 'NC-O1', dir: 'PWR' },
        { label: 'Y4', addr: 'Y4', dir: 'OUT' },
        { label: '6', addr: 'Y6', dir: 'OUT' },
        { label: '•', addr: 'NC-O2', dir: 'PWR' },
        { label: 'Y10', addr: 'Y10', dir: 'OUT' },
        { label: '12', addr: 'Y12', dir: 'OUT' },
        { label: '•', addr: 'NC-O3', dir: 'PWR' },
        { label: 'Y14', addr: 'Y14', dir: 'OUT' },
        { label: '16', addr: 'Y16', dir: 'OUT' },
        { label: '•', addr: 'NC-O4', dir: 'PWR' },
      ],
      botFront: [
        { label: 'COM0', addr: 'COM0', dir: 'PWR' },
        { label: '1', addr: 'Y1', dir: 'OUT' },
        { label: '3', addr: 'Y3', dir: 'OUT' },
        { label: 'COM1', addr: 'COM1', dir: 'PWR' },
        { label: '5', addr: 'Y5', dir: 'OUT' },
        { label: '7', addr: 'Y7', dir: 'OUT' },
        { label: 'COM2', addr: 'COM2', dir: 'PWR' },
        { label: '11', addr: 'Y11', dir: 'OUT' },
        { label: '13', addr: 'Y13', dir: 'OUT' },
        { label: 'COM3', addr: 'COM3', dir: 'PWR' },
        { label: '15', addr: 'Y15', dir: 'OUT' },
        { label: '17', addr: 'Y17', dir: 'OUT' },
      ],
    };
  }

  // Dynamic staggered 2-row generation for 64pt, Siemens S7-1200, or custom PLCs
  const inEven: TerminalItem[] = [];
  const inOdd: TerminalItem[] = [];
  const pwrTop = profile.topPowerLabels.slice(0, 4);
  inEven.push({ label: pwrTop[0] || 'L', addr: pwrTop[0] || 'L', dir: 'PWR' });
  inOdd.push({ label: pwrTop[1] || 'N', addr: pwrTop[1] || 'N', dir: 'PWR' });
  inEven.push({ label: pwrTop[2] || '0V', addr: pwrTop[2] || '0V', dir: 'PWR' });
  inOdd.push({ label: pwrTop[3] || '24V', addr: pwrTop[3] || '24V', dir: 'PWR' });

  for (let i = 0; i < profile.inputPins.length; i += 2) {
    const pA = profile.inputPins[i];
    const pB = profile.inputPins[i + 1];
    inEven.push({ label: pA.address, addr: pA.address, dir: 'IN' });
    inOdd.push(pB ? { label: pB.address, addr: pB.address, dir: 'IN' } : { label: '•', addr: `NC-I${i}`, dir: 'PWR' });
  }

  const outEven: TerminalItem[] = [];
  const outOdd: TerminalItem[] = [];
  const pwrBot = profile.bottomPowerLabels;
  outEven.push({ label: pwrBot[0] || 'COM0', addr: pwrBot[0] || 'COM0', dir: 'PWR' });
  outOdd.push({ label: pwrBot[1] || 'COM1', addr: pwrBot[1] || 'COM1', dir: 'PWR' });
  for (let i = 0; i < profile.outputPins.length; i += 2) {
    const pA = profile.outputPins[i];
    const pB = profile.outputPins[i + 1];
    outEven.push({ label: pA.address, addr: pA.address, dir: 'OUT' });
    outOdd.push(pB ? { label: pB.address, addr: pB.address, dir: 'OUT' } : { label: '•', addr: `NC-O${i}`, dir: 'PWR' });
  }

  while (outEven.length < inEven.length) {
    outEven.push({ label: '•', addr: `SPARE-${outEven.length}`, dir: 'PWR' });
    outOdd.push({ label: '•', addr: `SPARE-B-${outOdd.length}`, dir: 'PWR' });
  }
  while (inEven.length < outEven.length) {
    inEven.push({ label: '•', addr: `SPARE-I-${inEven.length}`, dir: 'PWR' });
    inOdd.push({ label: '•', addr: `SPARE-IB-${inOdd.length}`, dir: 'PWR' });
  }

  return {
    topRear: inEven,
    topFront: inOdd,
    botRear: outEven,
    botFront: outOdd,
  };
}

export function buildPlc3DModel(profile: PlcHardwareProfile, maxAnisotropy: number): Plc3DModelHandle {
  const root = new THREE.Group();
  const unitGroup = new THREE.Group();
  // Orient FX5U flat facing UP (+Y), matching real tabletop/panel orientation:
  // local +Z (faceplate) -> world +Y, local -Y (OUT bay) -> world +Z, local +Y (IN bay) -> world -Z, local -Z (DIN) -> world -Y
  unitGroup.rotation.x = -Math.PI / 2;
  root.add(unitGroup);

  const disposables: { dispose: () => void }[] = [];
  const clickables: THREE.Object3D[] = [];
  const terminals: Plc3DTerminalHandle[] = [];

  const banks = buildTerminalBanksForProfile(profile);
  const terminalCols = Math.max(banks.topRear.length, banks.botRear.length);
  const extraWidth = Math.max(0, (terminalCols - 12) * 0.28);

  // FX5U-32MR/ES exact datasheet proportions (150mm W x 90mm H x 83mm D)
  const W = 6.0 + extraWidth;
  const H = 3.6;
  const D = 3.32;

  const isSiemens = profile.manufacturer.toLowerCase().includes('siemens');
  const bodyMat = new THREE.MeshStandardMaterial({
    color: isSiemens ? 0xdde3ea : 0xe7eaef,
    roughness: 0.42,
    metalness: 0.05,
  });
  const bodyShadeMat = new THREE.MeshStandardMaterial({
    color: 0xd1d5dc,
    roughness: 0.52,
    metalness: 0.08,
  });
  const darkPlasticMat = new THREE.MeshStandardMaterial({
    color: 0x16191e,
    roughness: 0.55,
    metalness: 0.14,
  });
  const screwMetalMat = new THREE.MeshStandardMaterial({
    color: 0xd4dbe4,
    roughness: 0.22,
    metalness: 0.9,
  });
  const screwSlotMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.7,
    metalness: 0.2,
  });
  const dinRailMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    roughness: 0.3,
    metalness: 0.85,
  });
  const coverVisorMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.18,
    metalness: 0.05,
    transparent: true,
    opacity: 0.24,
  });
  const ventTex = createVentedPanelTexture(maxAnisotropy);
  const ventMat = new THREE.MeshStandardMaterial({
    map: ventTex,
    roughness: 0.5,
    metalness: 0.08,
  });

  disposables.push(bodyMat, bodyShadeMat, darkPlasticMat, screwMetalMat, screwSlotMat, dinRailMat, coverVisorMat, ventTex, ventMat);

  // 1. Rear/Lower Main Housing Block
  const rearBlockGeo = new THREE.BoxGeometry(W - 1.25, H, D * 0.58);
  const rearBlock = new THREE.Mesh(rearBlockGeo, [
    bodyMat,
    bodyMat,
    ventMat,
    ventMat,
    bodyMat,
    ventMat,
  ]);
  rearBlock.position.set(0.625, 0, -D * 0.21);
  rearBlock.castShadow = true;
  rearBlock.receiveShadow = true;
  unitGroup.add(rearBlock);
  disposables.push(rearBlockGeo);

  // Right-side nameplate sticker on +X
  const plateTex = createSideNameplateTexture(profile, maxAnisotropy);
  const plateMat = new THREE.MeshStandardMaterial({ map: plateTex, roughness: 0.4 });
  const plateGeo = new THREE.PlaneGeometry(1.7, 2.3);
  const plateMesh = new THREE.Mesh(plateGeo, plateMat);
  plateMesh.rotation.y = Math.PI / 2;
  plateMesh.position.set(W / 2 + 0.005, 0, -0.5);
  unitGroup.add(plateMesh);
  disposables.push(plateTex, plateMat, plateGeo);

  // DIN-Rail mounting track & bottom mounting tabs underneath PLC (local -Z -> world -Y)
  const dinGeo = new THREE.BoxGeometry(W + 1.4, 1.4, 0.2);
  const dinRail = new THREE.Mesh(dinGeo, dinRailMat);
  dinRail.position.set(0, 0, -D / 2 - 0.1);
  dinRail.receiveShadow = true;
  unitGroup.add(dinRail);
  disposables.push(dinGeo);

  const tabGeo = new THREE.BoxGeometry(0.65, 0.18, 0.24);
  [-W / 2 + 1.4, W / 2 - 0.55].forEach((tx) => {
    const tab = new THREE.Mesh(tabGeo, bodyShadeMat);
    tab.position.set(tx, -H / 2 - 0.05, -D / 2 + 0.14);
    unitGroup.add(tab);
  });
  disposables.push(tabGeo);

  // 2. Left-side "◀ PULL" Expansion Cover (-X, full depth)
  const pullTex = createPullCoverTexture(maxAnisotropy);
  const pullMat = new THREE.MeshStandardMaterial({ map: pullTex, roughness: 0.42, metalness: 0.04 });
  const pullBlockGeo = new THREE.BoxGeometry(1.22, H, D);
  const pullBlock = new THREE.Mesh(pullBlockGeo, [
    bodyShadeMat,
    ventMat,
    ventMat,
    ventMat,
    pullMat,
    ventMat,
  ]);
  pullBlock.position.set(-W / 2 + 0.61, 0, 0);
  pullBlock.castShadow = true;
  pullBlock.receiveShadow = true;
  unitGroup.add(pullBlock);
  disposables.push(pullTex, pullMat, pullBlockGeo);

  const notchGeo = new THREE.BoxGeometry(0.85, 0.22, 0.45);
  const notchMesh = new THREE.Mesh(notchGeo, bodyShadeMat);
  notchMesh.position.set(-W / 2 + 0.61, H / 2 - 0.1, D / 2 - 0.35);
  unitGroup.add(notchMesh);
  disposables.push(notchGeo);

  // 3. Central Top Body (between Rear IN & Front OUT terminal bays)
  const centerBodyGeo = new THREE.BoxGeometry(W - 1.25, H * 0.56, D * 0.42);
  const centerBody = new THREE.Mesh(centerBodyGeo, bodyMat);
  centerBody.position.set(0.625, 0, D * 0.29);
  centerBody.castShadow = true;
  centerBody.receiveShadow = true;
  unitGroup.add(centerBody);
  disposables.push(centerBodyGeo);

  // 4. Three-Section Black Faceplate (+Z) centered along the main housing [W - 1.25]
  const faceZ = D / 2 + 0.04;
  const faceH = H * 0.52;
  const mainFrontLeftX = -W / 2 + 1.25;
  const mainFrontW = W - 1.25;

  const leftW = mainFrontW * 0.286;
  const centerW = mainFrontW * 0.332;
  const rightW = mainFrontW * 0.362;
  const leftCenterX = mainFrontLeftX + leftW / 2 + 0.02;
  const centerCenterX = leftCenterX + leftW / 2 + centerW / 2 + 0.02;
  const rightCenterX = centerCenterX + centerW / 2 + rightW / 2 + 0.02;

  // Left Comms Bezel (CARD / RS-485 / LAN + RJ45)
  const leftTex = createLeftBezelTexture(profile, maxAnisotropy);
  const leftMat = new THREE.MeshStandardMaterial({ map: leftTex, roughness: 0.36, metalness: 0.14 });
  const leftGeo = new THREE.BoxGeometry(leftW, faceH, 0.14);
  const leftBezel = new THREE.Mesh(leftGeo, [
    darkPlasticMat, darkPlasticMat, darkPlasticMat, darkPlasticMat, leftMat, darkPlasticMat,
  ]);
  leftBezel.position.set(leftCenterX, 0, faceZ);
  unitGroup.add(leftBezel);
  disposables.push(leftTex, leftMat, leftGeo);

  // Recessed RJ45 LAN Port
  const rjRecessGeo = new THREE.BoxGeometry(0.66, 0.54, 0.12);
  const rjRecessMat = new THREE.MeshStandardMaterial({ color: 0x05070a, roughness: 0.7 });
  const rjRecess = new THREE.Mesh(rjRecessGeo, rjRecessMat);
  rjRecess.position.set(leftCenterX, -0.45, faceZ + 0.03);
  const rjShieldGeo = new THREE.BoxGeometry(0.54, 0.42, 0.08);
  const rjShield = new THREE.Mesh(rjShieldGeo, dinRailMat);
  rjShield.position.set(leftCenterX, -0.45, faceZ + 0.055);
  const rjHoleGeo = new THREE.BoxGeometry(0.4, 0.3, 0.08);
  const rjHole = new THREE.Mesh(rjHoleGeo, darkPlasticMat);
  rjHole.position.set(leftCenterX, -0.45, faceZ + 0.07);
  unitGroup.add(rjRecess, rjShield, rjHole);
  disposables.push(rjRecessGeo, rjRecessMat, rjShieldGeo, rjHoleGeo);

  // Center Brand Bezel
  const centerTex = createCenterBezelTexture(profile, maxAnisotropy);
  const centerMat = new THREE.MeshStandardMaterial({ map: centerTex, roughness: 0.36, metalness: 0.14 });
  const centerGeo = new THREE.BoxGeometry(centerW, faceH, 0.14);
  const centerBezel = new THREE.Mesh(centerGeo, [
    darkPlasticMat, darkPlasticMat, darkPlasticMat, darkPlasticMat, centerMat, darkPlasticMat,
  ]);
  centerBezel.position.set(centerCenterX, 0, faceZ);
  unitGroup.add(centerBezel);
  disposables.push(centerTex, centerMat, centerGeo);

  // Right I/O LED Matrix & Status Bezel
  const maxPins = Math.max(profile.inputPins.length, profile.outputPins.length);
  const ledPerRowCols = maxPins > 16 ? Math.min(16, Math.ceil(maxPins / 2)) : 8;
  const rightTex = createRightBezelTexture(profile, ledPerRowCols, maxAnisotropy);
  const rightMat = new THREE.MeshStandardMaterial({ map: rightTex, roughness: 0.36, metalness: 0.14 });
  const rightGeo = new THREE.BoxGeometry(rightW, faceH, 0.14);
  const rightBezel = new THREE.Mesh(rightGeo, [
    darkPlasticMat, darkPlasticMat, darkPlasticMat, darkPlasticMat, rightMat, darkPlasticMat,
  ]);
  rightBezel.position.set(rightCenterX, 0, faceZ);
  unitGroup.add(rightBezel);
  disposables.push(rightTex, rightMat, rightGeo);

  // Physical RUN / STOP Toggle Switch on right hinge edge
  const switchGeo = new THREE.BoxGeometry(0.16, 0.22, 0.16);
  const switchMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.35, metalness: 0.45 });
  const runSwitchMesh = new THREE.Mesh(switchGeo, switchMat);
  runSwitchMesh.position.set(centerCenterX + centerW / 2 + 0.02, -0.22, faceZ + 0.08);
  runSwitchMesh.userData = { type: 'run-switch' };
  unitGroup.add(runSwitchMesh);
  clickables.push(runSwitchMesh);
  disposables.push(switchGeo, switchMat);

  // 5. Glowing 3D LEDs on Faceplate (+Z) — mapped directly from rightTex UV coordinates (0 overlap!)
  const makeLedMat = (offColor = 0x162220) => {
    const mat = new THREE.MeshStandardMaterial({
      color: offColor,
      emissive: 0x000000,
      emissiveIntensity: 0,
      roughness: 0.18,
      metalness: 0.08,
    });
    disposables.push(mat);
    return mat;
  };

  const uvToWorldRight = (px: number, py: number) => ({
    x: rightCenterX - rightW / 2 + (px / 640) * rightW,
    y: faceH / 2 - (py / 768) * faceH,
  });

  const statusLedGeo = new THREE.BoxGeometry(0.13, 0.055, 0.055);
  const ioLedW = Math.min(0.085, (rightW * 0.66) / ledPerRowCols);
  const ioLedGeo = new THREE.BoxGeometry(ioLedW, 0.045, 0.05);
  disposables.push(statusLedGeo, ioLedGeo);

  const pwrMat = makeLedMat(0x064e3b);
  const errMat = makeLedMat(0x450a0a);
  const prunMat = makeLedMat(0x064e3b);
  const batMat = makeLedMat(0x451a03);
  const rdMat = makeLedMat(0x064e3b);
  const sdMat = makeLedMat(0x064e3b);

  const addLed = (mat: THREE.MeshStandardMaterial, x: number, y: number, geo: THREE.BufferGeometry) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, faceZ + 0.068);
    unitGroup.add(m);
  };

  // PWR, ERR, P.RUN, BAT capsules aligned cleanly right of printed labels (px=216)
  [
    { mat: pwrMat, py: 277 },
    { mat: errMat, py: 337 },
    { mat: prunMat, py: 397 },
    { mat: batMat, py: 457 },
  ].forEach(({ mat, py }) => {
    const p = uvToWorldRight(216, py);
    addLed(mat, p.x, p.y, statusLedGeo);
  });

  // RD / SD LEDs on left bezel
  addLed(rdMat, leftCenterX + leftW * 0.25, 0.45, statusLedGeo);
  addLed(sdMat, leftCenterX + leftW * 0.25, 0.28, statusLedGeo);

  const inputLedMats = new Map<string, THREE.MeshStandardMaterial>();
  const outputLedMats = new Map<string, THREE.MeshStandardMaterial>();

  const colSpanPx = 480 / Math.max(ledPerRowCols, 1);
  const startPx = 118 + colSpanPx * 0.5;

  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < ledPerRowCols; col++) {
      const idx = row * ledPerRowCols + col;
      const px = startPx + col * colSpanPx;

      const inPin = profile.inputPins[idx];
      if (inPin) {
        const mat = makeLedMat(0x0d2820);
        inputLedMats.set(inPin.address, mat);
        const pos = uvToWorldRight(px, row === 0 ? 88 : 170);
        addLed(mat, pos.x, pos.y, ioLedGeo);
      }

      const outPin = profile.outputPins[idx];
      if (outPin) {
        const mat = makeLedMat(0x0d2820);
        outputLedMats.set(outPin.address, mat);
        const pos = uvToWorldRight(px, row === 0 ? 624 : 706);
        addLed(mat, pos.x, pos.y, ioLedGeo);
      }
    }
  }

  // 6. Staggered 2-Tier Top (Rear IN) & Bottom (Front OUT) Screw Terminal Blocks
  const screwRadius = Math.min(0.11, (mainFrontW / (terminalCols + 0.5)) * 0.27);
  const screwGeo = new THREE.CylinderGeometry(screwRadius, screwRadius, 0.11, 16);
  const slot1Geo = new THREE.BoxGeometry(screwRadius * 1.15, 0.026, 0.025);
  const slot2Geo = new THREE.BoxGeometry(0.026, screwRadius * 1.15, 0.025);
  const hitGeo = new THREE.BoxGeometry(Math.max(0.22, mainFrontW / terminalCols), 0.34, 0.36);
  const ringGeo = new THREE.RingGeometry(screwRadius * 1.08, screwRadius * 1.4, 20);
  const barrierGeo = new THREE.BoxGeometry(0.032, 0.32, 0.28);
  disposables.push(screwGeo, slot1Geo, slot2Geo, hitGeo, ringGeo, barrierGeo);

  const buildStaggeredTerminalBay = (
    isTop: boolean,
    rearRow: TerminalItem[],
    frontRow: TerminalItem[]
  ) => {
    const bayW = W - 1.3;
    const bayCenterX = 0.625;
    const innerSpan = bayW - 0.18;
    const stepX = innerSpan / (rearRow.length + 0.5);
    const startX = bayCenterX - innerSpan / 2 + stepX / 2;

    const signY = isTop ? 1 : -1;

    // Stepped 2-tier terminal block bases completely forward of rearBlock (z > 0.27)
    const innerBaseGeo = new THREE.BoxGeometry(bayW, 0.42, 0.72);
    const innerBase = new THREE.Mesh(innerBaseGeo, bodyShadeMat);
    innerBase.position.set(bayCenterX, signY * (H * 0.28 + 0.21), D / 2 - 0.82);
    innerBase.receiveShadow = true;

    const outerBaseGeo = new THREE.BoxGeometry(bayW, 0.38, 0.72);
    const outerBase = new THREE.Mesh(outerBaseGeo, bodyMat);
    outerBase.position.set(bayCenterX, signY * (H * 0.28 + 0.58), D / 2 - 1.18);
    outerBase.receiveShadow = true;

    unitGroup.add(innerBase, outerBase);
    disposables.push(innerBaseGeo, outerBaseGeo);

    // Legend strip tucked cleanly along faceplate edge with exact staggered cells
    // Image 3 orientation (from front): top row is rearRow (IN) / botRear (OUT), both shifted +0.5 pitch right
    const legendTex = createTwoRowLegendTexture(
      rearRow.map((r) => r.label),
      frontRow.map((r) => r.label),
      0.5,
      maxAnisotropy
    );
    const legendMat = new THREE.MeshStandardMaterial({ map: legendTex, roughness: 0.38 });
    const legendGeo = new THREE.PlaneGeometry(bayW, 0.34);
    const legendPlane = new THREE.Mesh(legendGeo, legendMat);
    legendPlane.position.set(bayCenterX, signY * (H * 0.28 + 0.15), D / 2 - 0.08);
    legendPlane.rotation.x = isTop ? -0.22 : 0.24;
    unitGroup.add(legendPlane);
    disposables.push(legendTex, legendMat, legendGeo);

    // Clear hinged protective cover flange standing upright above bezel lip (never hides legend or screws)
    const visorGeo = new THREE.BoxGeometry(bayW + 0.04, 0.06, 0.32);
    const visorMesh = new THREE.Mesh(visorGeo, coverVisorMat);
    visorMesh.position.set(bayCenterX, signY * (H * 0.28 + 0.03), D / 2 + 0.18);
    unitGroup.add(visorMesh);
    disposables.push(visorGeo);

    const placeScrewRow = (
      items: TerminalItem[],
      rowY: number,
      rowZ: number,
      xShift: number
    ) => {
      items.forEach((it, idx) => {
        const tx = startX + idx * stepX + xShift;
        if (idx > 0) {
          const b = new THREE.Mesh(barrierGeo, bodyMat);
          b.position.set(tx - stepX / 2, rowY, rowZ);
          unitGroup.add(b);
        }

        const screwMesh = new THREE.Mesh(screwGeo, screwMetalMat.clone());
        screwMesh.position.set(tx, rowY, rowZ);
        // Cylinder axis points along local +Z (World UP +Y) so every screw head faces operator
        screwMesh.rotation.x = Math.PI / 2;
        screwMesh.castShadow = true;
        unitGroup.add(screwMesh);
        disposables.push(screwMesh.material as THREE.Material);

        const s1 = new THREE.Mesh(slot1Geo, screwSlotMat);
        s1.position.set(tx, rowY, rowZ + 0.056);
        s1.rotation.z = (idx * 0.45) % Math.PI;
        const s2 = new THREE.Mesh(slot2Geo, screwSlotMat);
        s2.position.set(tx, rowY, rowZ + 0.056);
        s2.rotation.z = (idx * 0.45) % Math.PI;
        unitGroup.add(s1, s2);

        const ringMat = new THREE.MeshBasicMaterial({
          color: 0x0284c7,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0,
        });
        const ringMesh = new THREE.Mesh(ringGeo, ringMat);
        ringMesh.position.set(tx, rowY, rowZ + 0.065);
        unitGroup.add(ringMesh);
        disposables.push(ringMat);

        const hitMat = new THREE.MeshBasicMaterial({ visible: false });
        const hitMesh = new THREE.Mesh(hitGeo, hitMat);
        hitMesh.position.set(tx, rowY, rowZ + 0.04);
        hitMesh.userData = {
          type: 'terminal',
          address: it.addr,
          direction: it.dir,
          pinLabel: `${it.dir} ${it.addr}`,
        };
        unitGroup.add(hitMesh);
        clickables.push(hitMesh);
        disposables.push(hitMat);

        terminals.push({
          address: it.addr,
          direction: it.dir,
          pinLabel: `${it.dir} ${it.addr}`,
          screwMesh,
          hitMesh,
          ringMesh,
        });
      });
    };

    if (isTop) {
      // Rear IN bay: frontRow (L, N, •, 24V, 1..17) is inner/higher step (left-aligned);
      // rearRow (⏚, S/S, 0V, X0..16, •) is outer/lower step (shifted +0.5 pitch right)
      placeScrewRow(frontRow, H * 0.28 + 0.26, D / 2 - 0.42, 0);
      placeScrewRow(rearRow, H * 0.28 + 0.59, D / 2 - 0.78, stepX * 0.5);
    } else {
      // Front OUT bay: rearRow (Y0, 2, •, Y4..16, •) is inner/higher step (shifted +0.5 pitch right);
      // frontRow (COM0, 1, 3, COM1..17) is outer/lower step (left-aligned)
      placeScrewRow(rearRow, -(H * 0.28 + 0.26), D / 2 - 0.42, stepX * 0.5);
      placeScrewRow(frontRow, -(H * 0.28 + 0.59), D / 2 - 0.78, 0);
    }
  };

  buildStaggeredTerminalBay(true, banks.topRear, banks.topFront);
  buildStaggeredTerminalBay(false, banks.botRear, banks.botFront);

  // Soft Ground Contact Shadow beneath lying-flat FX5U unit (outside unitGroup)
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = 256;
  shadowCanvas.height = 256;
  const sCtx = shadowCanvas.getContext('2d')!;
  const grad = sCtx.createRadialGradient(128, 128, 16, 128, 128, 120);
  grad.addColorStop(0, 'rgba(15, 23, 42, 0.24)');
  grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
  sCtx.fillStyle = grad;
  sCtx.fillRect(0, 0, 256, 256);
  const shadowTex = new THREE.CanvasTexture(shadowCanvas);
  const shadowPlaneGeo = new THREE.PlaneGeometry(W + 3.8, H + 3.8);
  const shadowPlaneMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
  });
  const shadowPlane = new THREE.Mesh(shadowPlaneGeo, shadowPlaneMat);
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.set(0, -D / 2 - 0.24, 0);
  root.add(shadowPlane);
  disposables.push(shadowTex, shadowPlaneGeo, shadowPlaneMat);

  return {
    root,
    clickables,
    terminals,
    ledMaterials: {
      pwr: pwrMat,
      err: errMat,
      prun: prunMat,
      bat: batMat,
      rd: rdMat,
      sd: sdMat,
      inputs: inputLedMats,
      outputs: outputLedMats,
    },
    runSwitchMesh,
    updateState({ running, faultActive, commsActive, bits, selectedAddress, elapsedSec }) {
      pwrMat.color.setHex(0x22c55e);
      pwrMat.emissive.setHex(0x16a34a);
      pwrMat.emissiveIntensity = 1.6;

      if (running) {
        prunMat.color.setHex(0x22c55e);
        prunMat.emissive.setHex(0x16a34a);
        prunMat.emissiveIntensity = 1.6;
        runSwitchMesh.position.y = -0.17;
      } else {
        prunMat.color.setHex(0x14532d);
        prunMat.emissive.setHex(0x000000);
        prunMat.emissiveIntensity = 0;
        runSwitchMesh.position.y = -0.27;
      }

      if (faultActive) {
        const blink = Math.sin(elapsedSec * 10) > 0;
        errMat.color.setHex(blink ? 0xef4444 : 0x7f1d1d);
        errMat.emissive.setHex(0xdc2626);
        errMat.emissiveIntensity = blink ? 2.2 : 0.2;
      } else {
        errMat.color.setHex(0x450a0a);
        errMat.emissive.setHex(0x000000);
        errMat.emissiveIntensity = 0;
      }

      if (commsActive && running) {
        const pulse = Math.sin(elapsedSec * 22) > 0;
        sdMat.color.setHex(pulse ? 0x4ade80 : 0x064e3b);
        sdMat.emissive.setHex(0x22c55e);
        sdMat.emissiveIntensity = pulse ? 1.4 : 0.1;
        rdMat.color.setHex(!pulse ? 0x4ade80 : 0x064e3b);
        rdMat.emissive.setHex(0x22c55e);
        rdMat.emissiveIntensity = !pulse ? 1.4 : 0.1;
      } else {
        sdMat.emissiveIntensity = 0;
        rdMat.emissiveIntensity = 0;
      }

      for (const [addr, mat] of inputLedMats.entries()) {
        const on = Boolean(bits[addr]);
        mat.color.setHex(on ? 0x4ade80 : 0x0d2820);
        mat.emissive.setHex(on ? 0x22c55e : 0x000000);
        mat.emissiveIntensity = on ? 1.9 : 0;
      }
      for (const [addr, mat] of outputLedMats.entries()) {
        const on = Boolean(bits[addr]);
        mat.color.setHex(on ? 0x4ade80 : 0x0d2820);
        mat.emissive.setHex(on ? 0x22c55e : 0x000000);
        mat.emissiveIntensity = on ? 1.9 : 0;
      }

      for (const term of terminals) {
        const isSelected = selectedAddress === term.address;
        const isActive = Boolean(bits[term.address]);
        const ringMat = term.ringMesh.material as THREE.MeshBasicMaterial;
        const screwMat = term.screwMesh.material as THREE.MeshStandardMaterial;

        if (isSelected) {
          ringMat.color.setHex(0x0284c7);
          ringMat.opacity = 0.95;
          screwMat.emissive.setHex(0x0284c7);
          screwMat.emissiveIntensity = 0.5;
        } else if (isActive) {
          ringMat.color.setHex(0x10b981);
          ringMat.opacity = 0.75;
          screwMat.emissive.setHex(0x10b981);
          screwMat.emissiveIntensity = 0.35;
        } else {
          ringMat.opacity = 0;
          screwMat.emissive.setHex(0x000000);
          screwMat.emissiveIntensity = 0;
        }
      }
    },
    dispose() {
      disposables.forEach((d) => d.dispose());
    },
  };
}
