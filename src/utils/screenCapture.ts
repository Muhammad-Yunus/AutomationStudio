import type {
  LadderChainItem,
  LadderInstructionNode,
  LadderProgramBlock,
  SymbolicLabel,
} from '../engine/ladderTypes.ts';
import { getInstructionMeta } from '../engine/instructionRegistry.ts';

export interface CopilotImageAttachment {
  id: string;
  label: string;
  mimeType: string;
  dataUrl: string;
  base64: string;
}

export function captureViewportPng(target: 'factory-3d' | 'plc-3d'): CopilotImageAttachment | null {
  const container = document.querySelector(`[data-capture-target="${target}"]`);
  const canvas = container?.querySelector('canvas');
  if (!canvas) return null;

  try {
    const dataUrl = canvas.toDataURL('image/png');
    const commaIdx = dataUrl.indexOf(',');
    if (commaIdx === -1) return null;
    const base64 = dataUrl.slice(commaIdx + 1);
    return {
      id: `cap-${target}-${Date.now()}`,
      label: target === 'factory-3d' ? 'Factory I/O 3D' : 'FX5U PLC 3D',
      mimeType: 'image/png',
      dataUrl,
      base64,
    };
  } catch {
    return null;
  }
}

export function readImageFileAsAttachment(file: File): Promise<CopilotImageAttachment> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const commaIdx = dataUrl.indexOf(',');
      if (commaIdx === -1) {
        reject(new Error('Invalid image file encoding.'));
        return;
      }
      resolve({
        id: `file-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        label: file.name || 'Uploaded Image',
        mimeType: file.type || 'image/png',
        dataUrl,
        base64: dataUrl.slice(commaIdx + 1),
      });
    };
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });
}

function getLabelName(labels: SymbolicLabel[], addr: string): string {
  const norm = addr.trim().toUpperCase();
  return labels.find((l) => l.address.toUpperCase() === norm)?.tagName || '';
}

function isBoxOpcode(node: LadderInstructionNode): boolean {
  const meta = getInstructionMeta(node.opcode);
  const inlineContacts = ['LD', 'LDI', 'LDP', 'LDF', 'INV', 'MEP', 'MEF', 'SM_ON', 'SM_INIT', 'SM_CLK'];
  const roundCoils = ['OUT', 'SET', 'RST'];
  if (inlineContacts.includes(node.opcode) || roundCoils.includes(node.opcode)) return false;
  return (
    meta.role === 'timer' ||
    meta.role === 'counter' ||
    meta.role === 'math' ||
    meta.role === 'comm' ||
    node.opcode === 'CUSTOM' ||
    !roundCoils.includes(node.opcode)
  );
}

function drawInstructionNode(
  ctx: CanvasRenderingContext2D,
  node: LadderInstructionNode,
  x: number,
  y: number,
  w: number,
  labels: SymbolicLabel[]
) {
  const tag = getLabelName(labels, node.address);
  const cx = x + w / 2;

  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 2;

  // Horizontal wire stub left & right
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + 22, y);
  ctx.moveTo(x + w - 22, y);
  ctx.lineTo(x + w, y);
  ctx.stroke();

  if (tag) {
    ctx.fillStyle = '#0265B8';
    ctx.font = 'bold 11px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(tag.slice(0, 16), cx, y - 28);
  }

  ctx.fillStyle = '#0F172A';
  ctx.font = 'bold 11px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'center';
  ctx.fillText(node.address, cx, y - 15);

  if (['LD', 'LDI', 'LDP', 'LDF', 'INV', 'MEP', 'MEF', 'SM_ON', 'SM_INIT', 'SM_CLK'].includes(node.opcode)) {
    const gap = 14;
    ctx.beginPath();
    ctx.moveTo(cx - gap, y - 11);
    ctx.lineTo(cx - gap, y + 11);
    ctx.moveTo(cx + gap, y - 11);
    ctx.lineTo(cx + gap, y + 11);
    if (node.opcode === 'LDI' || node.opcode === 'INV') {
      ctx.moveTo(cx - 10, y + 10);
      ctx.lineTo(cx + 10, y - 10);
    }
    ctx.stroke();

    if (node.opcode === 'LDP' || node.opcode === 'MEP') {
      ctx.fillStyle = '#0265B8';
      ctx.font = 'bold 12px sans-serif';
      ctx.fillText('↑', cx, y + 4);
    } else if (node.opcode === 'LDF' || node.opcode === 'MEF') {
      ctx.fillStyle = '#0265B8';
      ctx.font = 'bold 12px sans-serif';
      ctx.fillText('↓', cx, y + 4);
    } else if (node.opcode.startsWith('SM_')) {
      ctx.fillStyle = '#0265B8';
      ctx.font = 'bold 9px monospace';
      ctx.fillText('SM', cx, y + 3);
    }
  } else if (['OUT', 'SET', 'RST'].includes(node.opcode)) {
    ctx.beginPath();
    ctx.arc(cx, y, 13, Math.PI * 0.65, Math.PI * 1.35);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, y, 13, -Math.PI * 0.35, Math.PI * 0.35);
    ctx.stroke();
    if (node.opcode !== 'OUT') {
      ctx.fillStyle = node.opcode === 'SET' ? '#15803D' : '#DC2626';
      ctx.font = 'bold 11px monospace';
      ctx.fillText(node.opcode === 'SET' ? 'S' : 'R', cx, y + 4);
    }
  } else {
    // Function / Timer / Counter / Math / Comm box
    const boxW = w - 40;
    const boxH = 34;
    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(cx - boxW / 2, y - boxH / 2, boxW, boxH);
    ctx.strokeStyle = '#0265B8';
    ctx.strokeRect(cx - boxW / 2, y - boxH / 2, boxW, boxH);

    ctx.fillStyle = '#0F172A';
    ctx.font = 'bold 10px ui-monospace, Menlo, monospace';
    const opLabel = node.customOpName || node.opcode;
    const line1 = `${opLabel}${node.preset ? ` ${node.preset}` : ''}`;
    ctx.fillText(line1.slice(0, 15), cx, y - 2);
    const extra = [node.operand2, node.operand3].filter(Boolean).join(' ');
    if (extra) {
      ctx.fillStyle = '#475569';
      ctx.font = '10px ui-monospace, Menlo, monospace';
      ctx.fillText(extra.slice(0, 15), cx, y + 11);
    }
  }
}

export function captureLadderPng(
  projectName: string,
  block: LadderProgramBlock,
  labels: SymbolicLabel[]
): CopilotImageAttachment | null {
  try {
    const cellW = 112;
    const padX = 42;
    const rungHeights = block.rungs.map((r) => {
      const maxBranches = r.chain.reduce(
        (acc, it) => (it.kind === 'parallel' ? Math.max(acc, it.branches.length) : acc),
        1
      );
      return 64 + maxBranches * 66;
    });
    const maxCols = Math.max(
      4,
      ...block.rungs.map((r) =>
        r.chain.reduce(
          (cols, it) =>
            cols + (it.kind === 'parallel' ? Math.max(1, ...it.branches.map((b) => b.length)) : 1),
          0
        )
      )
    );

    const width = Math.max(820, Math.min(1600, padX * 2 + maxCols * cellW + 40));
    const totalHeight = Math.max(360, Math.min(2200, 74 + rungHeights.reduce((a, b) => a + b, 0)));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = totalHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, totalHeight);

    // Header banner
    ctx.fillStyle = '#0265B8';
    ctx.fillRect(0, 0, width, 42);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`Automation Studio Ladder Diagram — ${projectName} / ${block.name}`, 16, 26);

    // Power Rails
    ctx.strokeStyle = '#0265B8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(padX, 54);
    ctx.lineTo(padX, totalHeight - 18);
    ctx.moveTo(width - padX, 54);
    ctx.lineTo(width - padX, totalHeight - 18);
    ctx.stroke();

    let curY = 58;
    block.rungs.forEach((rung, rIdx) => {
      const rh = rungHeights[rIdx];
      // Rung comment strip
      ctx.fillStyle = '#EFF6FF';
      ctx.fillRect(padX + 6, curY, width - padX * 2 - 12, 22);
      ctx.fillStyle = '#0265B8';
      ctx.font = 'bold 11px ui-monospace, Menlo, monospace';
      ctx.textAlign = 'left';
      ctx.fillText(`${rung.number}  ${rung.comment}`.slice(0, 110), padX + 12, curY + 15);

      const baseLineY = curY + 60;
      let curX = padX + 8;

      const drawChainItem = (item: LadderChainItem, startX: number, y: number): number => {
        if (item.kind === 'instruction') {
          const w = isBoxOpcode(item) ? cellW + 14 : cellW;
          drawInstructionNode(ctx, item, startX, y, w, labels);
          return w;
        }
        const maxBrLen = Math.max(1, ...item.branches.map((b) => b.length));
        const groupW = maxBrLen * cellW;
        item.branches.forEach((br, bIdx) => {
          const by = y + bIdx * 64;
          let bx = startX;
          for (const sub of br) {
            if (sub.kind === 'instruction') {
              drawInstructionNode(ctx, sub, bx, by, cellW, labels);
              bx += cellW;
            }
          }
          if (bx < startX + groupW) {
            ctx.strokeStyle = '#1E293B';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(bx, by);
            ctx.lineTo(startX + groupW, by);
            ctx.stroke();
          }
        });
        if (item.branches.length > 1) {
          const topY = y;
          const botY = y + (item.branches.length - 1) * 64;
          ctx.strokeStyle = '#1E293B';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(startX, topY);
          ctx.lineTo(startX, botY);
          ctx.moveTo(startX + groupW, topY);
          ctx.lineTo(startX + groupW, botY);
          ctx.stroke();
        }
        return groupW;
      };

      for (const item of rung.chain) {
        const w = drawChainItem(item, curX, baseLineY);
        curX += w;
      }

      // Connect last node to right rail
      if (curX < width - padX) {
        ctx.strokeStyle = '#1E293B';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(curX, baseLineY);
        ctx.lineTo(width - padX, baseLineY);
        ctx.stroke();
      }

      curY += rh;
    });

    const dataUrl = canvas.toDataURL('image/png');
    const commaIdx = dataUrl.indexOf(',');
    if (commaIdx === -1) return null;
    return {
      id: `cap-ladder-${Date.now()}`,
      label: `Ladder (${block.name})`,
      mimeType: 'image/png',
      dataUrl,
      base64: dataUrl.slice(commaIdx + 1),
    };
  } catch {
    return null;
  }
}
