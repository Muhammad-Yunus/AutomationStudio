import React from 'react';
import { Plus, Trash2, GitBranch } from 'lucide-react';
import type {
  CustomInstructionDef,
  LadderChainItem,
  LadderInstructionNode,
  LadderProgramBlock,
  LadderRung,
  PlcRuntimeSnapshot,
  SymbolicLabel,
} from '../engine/ladderTypes.ts';
import type { PlcHardwareProfile } from '../engine/plcProfiles.ts';
import { findPinByAddress } from '../engine/plcProfiles.ts';

interface LadderCanvasProps {
  block: LadderProgramBlock;
  profile: PlcHardwareProfile;
  labels: SymbolicLabel[];
  customInstructions?: CustomInstructionDef[];
  snapshot: PlcRuntimeSnapshot;
  selectedRungId: string | null;
  selectedNodeId: string | null;
  onSelectRung: (rungId: string) => void;
  onSelectNode: (rungId: string, node: LadderInstructionNode) => void;
  onUpdateRungComment: (rungId: string, comment: string) => void;
  onDeleteRung: (rungId: string) => void;
  onAddRung: () => void;
  onWrapOrBranch: (rungId: string, nodeId: string) => void;
}

const ROW_H = 76;
const WIRE_Y = 46; // Exact Y centerline for horizontal power bus inside every 76px row

function isContactOpcode(op: LadderInstructionNode['opcode']): boolean {
  return (
    op === 'LD' ||
    op === 'LDI' ||
    op === 'LDP' ||
    op === 'LDF' ||
    op === 'INV' ||
    op === 'MEP' ||
    op === 'MEF' ||
    op === 'SM_ON' ||
    op === 'SM_INIT' ||
    op === 'SM_CLK' ||
    op === 'LD_BIT' ||
    op === 'LD_EQ' ||
    op === 'LD_NEQ' ||
    op === 'LD_GTE' ||
    op === 'LD_GT' ||
    op === 'LD_LTE' ||
    op === 'LD_LT' ||
    op === 'LD_ZCP'
  );
}

function isCoilOpcode(op: LadderInstructionNode['opcode']): boolean {
  return (
    op === 'OUT' ||
    op === 'SET' ||
    op === 'RST' ||
    op === 'PLS' ||
    op === 'PLF' ||
    op === 'ALT' ||
    op === 'FF'
  );
}

function isRightTerminalOpcode(op: LadderInstructionNode['opcode']): boolean {
  return (
    isCoilOpcode(op) ||
    op === 'ZRST' ||
    op === 'BSET' ||
    op === 'BRST' ||
    op === 'MC' ||
    op === 'MCR' ||
    op === 'STOP' ||
    op === 'CTU' ||
    op === 'CTD' ||
    op === 'CTUD' ||
    op === 'DHSC' ||
    op === 'INC' ||
    op === 'DEC' ||
    op === 'ADD' ||
    op === 'SUB' ||
    op === 'MUL' ||
    op === 'DIV' ||
    op === 'MOD' ||
    op === 'NEG' ||
    op === 'ABS' ||
    op === 'MIN' ||
    op === 'MAX' ||
    op === 'LIMIT' ||
    op === 'MEAN' ||
    op === 'SUM' ||
    op === 'CMP' ||
    op === 'ZCP' ||
    op === 'MOV' ||
    op === 'DMOV' ||
    op === 'CML' ||
    op === 'BMOV' ||
    op === 'FMOV' ||
    op === 'XCH' ||
    op === 'SWAP' ||
    op === 'WAND' ||
    op === 'WOR' ||
    op === 'WXOR' ||
    op === 'ROR' ||
    op === 'ROL' ||
    op === 'SFR' ||
    op === 'SFL' ||
    op === 'SFTL' ||
    op === 'SFTR' ||
    op === 'WSFR' ||
    op === 'BCD' ||
    op === 'BIN' ||
    op === 'DECO' ||
    op === 'ENCO' ||
    op === 'SCL' ||
    op === 'SCL2' ||
    op === 'RAMP' ||
    op === 'PID' ||
    op === 'RD3A' ||
    op === 'WR3A' ||
    op === 'SPD' ||
    op === 'PLSY' ||
    op === 'PLSR' ||
    op === 'DRVI' ||
    op === 'DRVA' ||
    op === 'ZRN' ||
    op === 'PWM' ||
    op === 'MTR' ||
    op === 'ADPRW' ||
    op === 'IVCK' ||
    op === 'IVDR' ||
    op === 'SPSOCSND' ||
    op === 'SPSOCRCV' ||
    op === 'CCLINK'
  );
}

function isRightTerminalNode(
  node: LadderInstructionNode,
  customInstructions: CustomInstructionDef[]
): boolean {
  if (isRightTerminalOpcode(node.opcode)) return true;
  if (node.opcode === 'CUSTOM') {
    const def = customInstructions.find((c) => c.opcodeName === node.customOpName);
    return def?.role !== 'contact';
  }
  return false;
}

function countChainRows(chain: LadderChainItem[]): number {
  let maxRows = 1;
  for (const item of chain) {
    if (item.kind === 'parallel') {
      const sum = item.branches.reduce((acc, b) => acc + countChainRows(b), 0);
      maxRows = Math.max(maxRows, sum);
    }
  }
  return maxRows;
}

export const LadderCanvas: React.FC<LadderCanvasProps> = ({
  block,
  profile,
  labels,
  customInstructions = [],
  snapshot,
  selectedRungId,
  selectedNodeId,
  onSelectRung,
  onSelectNode,
  onUpdateRungComment,
  onDeleteRung,
  onAddRung,
  onWrapOrBranch,
}) => {
  const getTag = (addr: string) => {
    const norm = addr.trim().toUpperCase();
    return labels.find((l) => l.address.toUpperCase() === norm)?.tagName || '';
  };

  const getPinSubLabel = (node: LadderInstructionNode) => {
    const norm = node.address.trim().toUpperCase();
    const pin = findPinByAddress(profile, norm);
    if (pin) return pin.pinLabel;
    if (['TON', 'TONH', 'TOF', 'TP', 'TONR'].includes(node.opcode)) return 'TMR';
    if (['CTU', 'CTD', 'CTUD', 'DHSC'].includes(node.opcode)) return 'CNT';
    if (['INC', 'DEC', 'ADD', 'SUB', 'MUL', 'DIV', 'MOD', 'NEG', 'ABS', 'MIN', 'MAX', 'LIMIT', 'MEAN', 'SUM', 'CMP', 'ZCP'].includes(node.opcode)) return 'ALU';
    if (['MOV', 'DMOV', 'CML', 'BMOV', 'FMOV', 'XCH', 'SWAP', 'WAND', 'WOR', 'WXOR', 'ROR', 'ROL', 'SFR', 'SFL', 'SFTL', 'SFTR', 'WSFR', 'BCD', 'BIN', 'DECO', 'ENCO'].includes(node.opcode)) return 'DAT';
    if (['SCL', 'SCL2', 'RAMP', 'PID', 'RD3A', 'WR3A'].includes(node.opcode)) return 'ANA';
    if (['SPD', 'PLSY', 'PLSR', 'DRVI', 'DRVA', 'ZRN', 'PWM', 'MTR'].includes(node.opcode)) return 'POS';
    if (['ADPRW', 'IVCK', 'IVDR', 'SPSOCSND', 'SPSOCRCV', 'CCLINK'].includes(node.opcode)) return 'COM';
    if (['SM_ON', 'SM_INIT', 'SM_CLK'].includes(node.opcode)) return 'SM';
    if (['LD_BIT', 'BSET', 'BRST'].includes(node.opcode)) return 'BIT';
    if (['MC', 'MCR', 'STOP'].includes(node.opcode)) return 'SEQ';
    if (node.opcode === 'ZRST') return 'RST';
    if (node.opcode === 'CUSTOM') return 'UDF';
    if (node.opcode === 'INV' || node.opcode === 'MEP' || node.opcode === 'MEF') return 'FLOW';
    return norm;
  };

  const renderInstructionSymbol = (
    node: LadderInstructionNode,
    powerIn: boolean,
    powerOut: boolean,
    rungId: string
  ) => {
    const isSelected = selectedNodeId === node.id;
    const tag = getTag(node.address);
    const pinSub = getPinSubLabel(node);
    const leftWireColor = powerIn ? '#10B981' : '#1E293B';
    const rightWireColor = powerOut ? '#10B981' : '#1E293B';
    const symbolColor = powerOut ? '#10B981' : '#1E293B';

    const boxRing = isSelected
      ? 'ring-1 ring-[#0265B8] bg-[#EFF6FF]/90'
      : 'hover:bg-[#F8FAFC]';

    if (isContactOpcode(node.opcode)) {
      return (
        <button
          key={node.id}
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onSelectNode(rungId, node);
          }}
          className={`relative h-[76px] w-[78px] shrink-0 rounded transition-colors cursor-pointer select-none ${boxRing}`}
        >
          {/* Top Symbolic Tag & Address */}
          <div className="absolute top-1 left-0.5 right-0.5 flex flex-col items-center leading-none">
            <span className="text-[10.5px] font-semibold text-[#4F46E5] truncate max-w-[74px] h-[13px]">
              {tag || '\u00A0'}
            </span>
            <span className="text-[11px] font-mono font-bold text-[#0F172A] mt-0.5">
              {node.address}
            </span>
          </div>

          {/* Exact Horizontal Contact SVG centered on WIRE_Y = 46px */}
          <svg
            viewBox="0 0 78 24"
            className="absolute left-0 top-[34px] w-[78px] h-[24px] overflow-visible"
          >
            <line x1="0" y1="12" x2="31" y2="12" stroke={leftWireColor} strokeWidth="2.2" />
            <line x1="47" y1="12" x2="78" y2="12" stroke={rightWireColor} strokeWidth="2.2" />

            {['LD_EQ', 'LD_NEQ', 'LD_GTE', 'LD_GT', 'LD_LTE', 'LD_LT', 'LD_ZCP', 'LD_BIT'].includes(node.opcode) ? (
              <>
                <rect
                  x="11"
                  y="2"
                  width="56"
                  height="20"
                  rx="3"
                  fill="#FFFFFF"
                  stroke={symbolColor}
                  strokeWidth="1.8"
                />
                <text
                  x="39"
                  y="15.5"
                  textAnchor="middle"
                  fill={symbolColor}
                  fontSize="9"
                  fontWeight="700"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {node.opcode === 'LD_EQ'
                    ? `=${node.preset || 'K0'}`
                    : node.opcode === 'LD_NEQ'
                    ? `<>${node.preset || 'K0'}`
                    : node.opcode === 'LD_GTE'
                    ? `≥${node.preset || 'K0'}`
                    : node.opcode === 'LD_GT'
                    ? `>${node.preset || 'K0'}`
                    : node.opcode === 'LD_LTE'
                    ? `≤${node.preset || 'K0'}`
                    : node.opcode === 'LD_LT'
                    ? `<${node.preset || 'K0'}`
                    : node.opcode === 'LD_ZCP'
                    ? `RNG:${node.preset || 'K0'}`
                    : `BIT.${(node.preset || 'K0').replace(/^K/, '')}`}
                </text>
              </>
            ) : node.opcode === 'INV' || node.opcode === 'MEP' || node.opcode === 'MEF' ? (
              <>
                <line x1="30" y1="12" x2="48" y2="12" stroke={symbolColor} strokeWidth="2.0" strokeDasharray="2 2" />
                {node.opcode === 'INV' ? (
                  <line x1="31" y1="20" x2="47" y2="4" stroke={symbolColor} strokeWidth="2.4" />
                ) : (
                  <text x="39" y="16" textAnchor="middle" fill={symbolColor} fontSize="13" fontWeight="800">
                    {node.opcode === 'MEP' ? '↑' : '↓'}
                  </text>
                )}
              </>
            ) : (
              <>
                <line x1="31" y1="3" x2="31" y2="21" stroke={symbolColor} strokeWidth="2.4" />
                <line x1="47" y1="3" x2="47" y2="21" stroke={symbolColor} strokeWidth="2.4" />
                {node.opcode === 'LDI' && (
                  <line x1="27" y1="20" x2="51" y2="4" stroke={symbolColor} strokeWidth="2.0" />
                )}
                {(node.opcode === 'LDP' || node.opcode === 'LDF') && (
                  <text
                    x="39"
                    y="16"
                    textAnchor="middle"
                    fill={symbolColor}
                    fontSize="12"
                    fontWeight="700"
                  >
                    {node.opcode === 'LDP' ? '↑' : '↓'}
                  </text>
                )}
                {(node.opcode === 'SM_ON' || node.opcode === 'SM_INIT' || node.opcode === 'SM_CLK') && (
                  <text
                    x="39"
                    y="15.5"
                    textAnchor="middle"
                    fill={symbolColor}
                    fontSize="8.5"
                    fontWeight="700"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {node.opcode === 'SM_ON' ? 'ON' : node.opcode === 'SM_INIT' ? 'IN' : '1s'}
                  </text>
                )}
              </>
            )}
          </svg>

          {/* Bottom Physical Pin Label */}
          <span className="absolute bottom-1 left-0 right-0 text-center text-[9.5px] font-mono text-[#64748B] leading-none">
            {pinSub}
          </span>
        </button>
      );
    }

    if (isCoilOpcode(node.opcode)) {
      const letter =
        node.opcode === 'SET'
          ? 'S'
          : node.opcode === 'RST'
          ? 'R'
          : node.opcode === 'PLS'
          ? 'P'
          : node.opcode === 'PLF'
          ? 'F'
          : node.opcode === 'ALT'
          ? 'A'
          : node.opcode === 'FF'
          ? 'FF'
          : '';

      return (
        <button
          key={node.id}
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onSelectNode(rungId, node);
          }}
          className={`relative h-[76px] w-[78px] shrink-0 rounded transition-colors cursor-pointer select-none ${boxRing}`}
        >
          <div className="absolute top-1 left-0.5 right-0.5 flex flex-col items-center leading-none">
            <span className="text-[10.5px] font-semibold text-[#4F46E5] truncate max-w-[74px] h-[13px]">
              {tag || '\u00A0'}
            </span>
            <span className="text-[11px] font-mono font-bold text-[#0F172A] mt-0.5">
              {node.address}
            </span>
          </div>

          <svg
            viewBox="0 0 78 24"
            className="absolute left-0 top-[34px] w-[78px] h-[24px] overflow-visible"
          >
            <line x1="0" y1="12" x2="27" y2="12" stroke={leftWireColor} strokeWidth="2.2" />
            <path d="M 31 3 A 10 10 0 0 0 31 21" fill="none" stroke={symbolColor} strokeWidth="2.4" />
            <path d="M 47 3 A 10 10 0 0 1 47 21" fill="none" stroke={symbolColor} strokeWidth="2.4" />
            {letter && (
              <text
                x="39"
                y="16"
                textAnchor="middle"
                fill={symbolColor}
                fontSize="11"
                fontWeight="700"
                fontFamily="JetBrains Mono, monospace"
              >
                {letter}
              </text>
            )}
            <line x1="51" y1="12" x2="78" y2="12" stroke={rightWireColor} strokeWidth="2.2" />
          </svg>

          <span className="absolute bottom-1 left-0 right-0 text-center text-[9.5px] font-mono text-[#64748B] leading-none">
            {pinSub}
          </span>
        </button>
      );
    }

    // Function Blocks (Timers, Counters, Math, Shift/Rotate, Analog, Motion, Comms, CUSTOM)
    const isTimer = ['TON', 'TONH', 'TOF', 'TP', 'TONR'].includes(node.opcode);
    const isCounter = ['CTU', 'CTD', 'CTUD', 'DHSC'].includes(node.opcode);
    const tState = isTimer ? snapshot.timers[node.address.toUpperCase()] : undefined;
    const cState = isCounter ? snapshot.counters[node.address.toUpperCase()] : undefined;
    const etSec = tState ? (tState.etMs / 1000).toFixed(node.opcode === 'TONH' ? 2 : 1) : '0.0';
    const isTiming = Boolean(tState?.active && !tState?.q);

    const fbBorder = powerOut
      ? 'border-[#10B981] bg-[#F0FDF4]'
      : isTiming
      ? 'border-[#7C3AED] bg-[#FAF5FF]'
      : 'border-[#7C3AED] bg-white';

    return (
      <button
        key={node.id}
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onSelectNode(rungId, node);
        }}
        className={`relative h-[76px] w-[96px] shrink-0 rounded transition-colors cursor-pointer select-none ${boxRing}`}
      >
        <div className="absolute top-0.5 left-0.5 right-0.5 flex flex-col items-center leading-none">
          <span className="text-[10.5px] font-semibold text-[#4F46E5] truncate max-w-[92px] h-[13px]">
            {tag || '\u00A0'}
          </span>
          <span className="text-[10.5px] font-mono font-bold text-[#0F172A] mt-0.5">
            {node.address}
          </span>
        </div>

        {/* Wire + Function Box centered on WIRE_Y = 46px */}
        <div className="absolute left-0 right-0 top-[31px] h-[30px] flex items-center">
          <div className="w-2.5 h-[2.2px] shrink-0" style={{ backgroundColor: leftWireColor }} />
          <div className={`flex-1 px-1 py-0.5 border-[1.8px] rounded text-center leading-tight ${fbBorder}`}>
            <div className="text-[10px] font-mono font-bold text-[#0F172A] whitespace-nowrap">
              {node.opcode === 'CUSTOM' ? node.customOpName : node.opcode}{' '}
              {node.preset || node.operand2 || ''}
            </div>
            {isTimer && (
              <div className="text-[9px] font-mono text-[#475569] tabular-nums">ET:{etSec}s</div>
            )}
            {isCounter && (
              <div className="text-[9px] font-mono text-[#475569] tabular-nums">
                CV:{cState?.cv ?? 0}
              </div>
            )}
            {!isTimer && !isCounter && node.operand3 && (
              <div className="text-[9px] font-mono text-[#475569]">→{node.operand3}</div>
            )}
          </div>
          <div className="w-2.5 h-[2.2px] shrink-0" style={{ backgroundColor: rightWireColor }} />
        </div>

        <span className="absolute bottom-0.5 left-0 right-0 text-center text-[9.5px] font-mono text-[#64748B] leading-none">
          {pinSub}
        </span>
      </button>
    );
  };

  const renderChain = (
    chain: LadderChainItem[],
    incomingPower: boolean,
    rungId: string
  ): { elements: React.ReactNode[]; outgoingPower: boolean } => {
    let currPower = incomingPower;
    const elements: React.ReactNode[] = [];

    for (const item of chain) {
      if (item.kind === 'parallel') {
        const groupPowerOut = Boolean(snapshot.energizedNodes[item.id]);
        const branchRows = item.branches.map((branch, bIdx) => {
          const rendered = renderChain(branch, currPower, rungId);
          const rows = countChainRows(branch);
          return { bIdx, elements: rendered.elements, outPower: rendered.outgoingPower, rows };
        });

        const totalRows = branchRows.reduce((acc, b) => acc + b.rows, 0);
        const lastBranchRows = branchRows[branchRows.length - 1]?.rows || 1;
        const totalH = totalRows * ROW_H;
        const dropH = Math.max(0, (totalRows - lastBranchRows) * ROW_H);
        const anyLowerBranchOut = branchRows.slice(1).some((b) => b.outPower);

        elements.push(
          <div
            key={item.id}
            className="relative flex flex-col shrink-0"
            style={{ height: `${totalH}px` }}
          >
            {/* Left vertical drop wire connecting main wire down to parallel branches */}
            <div
              className="absolute left-0 w-[2.4px]"
              style={{
                top: `${WIRE_Y}px`,
                height: `${dropH}px`,
                backgroundColor: currPower ? '#10B981' : '#1E293B',
              }}
            />

            {/* Right vertical join wire connecting parallel branches back up to main wire */}
            <div
              className="absolute right-0 w-[2.4px]"
              style={{
                top: `${WIRE_Y}px`,
                height: `${dropH}px`,
                backgroundColor: anyLowerBranchOut ? '#10B981' : '#1E293B',
              }}
            />

            {branchRows.map((row) => (
              <div
                key={`${item.id}-b-${row.bIdx}`}
                className="relative flex items-start w-full"
                style={{ height: `${row.rows * ROW_H}px` }}
              >
                {/* Left horizontal stub to branch row */}
                <div
                  className="w-2.5 h-[2.2px] shrink-0"
                  style={{
                    marginTop: `${WIRE_Y - 1}px`,
                    backgroundColor: currPower ? '#10B981' : '#1E293B',
                  }}
                />
                <div className="flex items-start shrink-0">{row.elements}</div>
                {/* Horizontal continuation wire filling shorter branches up to right join rail */}
                <div
                  className="flex-1 min-w-[10px] h-[2.2px]"
                  style={{
                    marginTop: `${WIRE_Y - 1}px`,
                    backgroundColor: row.outPower ? '#10B981' : '#1E293B',
                  }}
                />
              </div>
            ))}
          </div>
        );

        currPower = groupPowerOut;
      } else {
        const nodePowerOut = Boolean(snapshot.energizedNodes[item.id]);
        elements.push(renderInstructionSymbol(item, currPower, nodePowerOut, rungId));
        currPower = nodePowerOut;
      }
    }

    return { elements, outgoingPower: currPower };
  };

  return (
    <div className="flex-1 overflow-auto ladder-grid-bg p-2.5 space-y-2.5">
      {/* Power Rail Header */}
      <div className="flex items-center justify-between text-[11px] font-mono border-b border-[#E2E8F0] pb-1.5 px-1">
        <span className="px-2 py-0.5 bg-[#EFF6FF] border border-[#BFDBFE] text-[#1D4ED8] rounded font-semibold">
          L+ (24V POWER RAIL)
        </span>
        <span className="text-[#475569] tracking-wide hidden sm:inline">
          GX WORKS3 / IEC 61131-3 PRECISION LADDER NETWORKS
        </span>
        <span className="px-2 py-0.5 bg-[#F8FAFC] border border-[#CBD5E1] text-[#475569] rounded font-semibold">
          N / COM (0V)
        </span>
      </div>

      {/* Rungs */}
      {block.rungs.map((rung: LadderRung) => {
        const isRungSelected = selectedRungId === rung.id;
        const leftRailGreen = snapshot.running;
        const rightRailGreen = Boolean(snapshot.energizedRungs[rung.id]);

        const contactsAndMiddle: LadderChainItem[] = [];
        const rightCoils: LadderChainItem[] = [];

        rung.chain.forEach((item, idx) => {
          if (
            idx === rung.chain.length - 1 &&
            item.kind === 'instruction' &&
            isRightTerminalNode(item, customInstructions)
          ) {
            rightCoils.push(item);
          } else {
            contactsAndMiddle.push(item);
          }
        });

        const midRendered = renderChain(contactsAndMiddle, leftRailGreen, rung.id);
        const rightRendered = renderChain(rightCoils, midRendered.outgoingPower, rung.id);

        const maxRows = countChainRows(contactsAndMiddle);
        const railHeight = maxRows * ROW_H;

        return (
          <div
            key={rung.id}
            onClick={() => onSelectRung(rung.id)}
            className={`rounded-md border transition-colors bg-white/95 ${
              isRungSelected
                ? 'border-[#0265B8] ring-1 ring-[#0265B8]/30'
                : 'border-[#CBD5E1] hover:border-[#94A3B8]'
            }`}
          >
            {/* Rung Header */}
            <div className="flex items-center justify-between gap-2 px-2.5 py-1 bg-[#F8FAFC] border-b border-[#E2E8F0] rounded-t-md">
              <div className="flex items-center gap-2 min-w-0 flex-1">
                <span
                  className={`px-2 py-0.5 text-[11px] font-mono font-bold rounded tabular-nums shrink-0 ${
                    isRungSelected ? 'bg-[#0265B8] text-white' : 'bg-[#E2E8F0] text-[#334155]'
                  }`}
                >
                  {rung.number}
                </span>
                <input
                  type="text"
                  value={`// ${rung.comment.replace(/^\/\/\s*/, '')}`}
                  onChange={(e) => onUpdateRungComment(rung.id, e.target.value.replace(/^\/\/\s*/, ''))}
                  onClick={(e) => e.stopPropagation()}
                  className="text-xs font-mono text-[#047857] bg-transparent border-0 focus:outline-none focus:bg-white focus:ring-1 focus:ring-[#0265B8] rounded px-1.5 py-0.5 w-full truncate"
                />
              </div>

              <div className="flex items-center gap-1 shrink-0">
                {selectedNodeId &&
                  rung.chain.some((c) => c.kind === 'instruction' && c.id === selectedNodeId && isContactOpcode(c.opcode)) && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onWrapOrBranch(rung.id, selectedNodeId);
                      }}
                      title="Create Parallel OR Branch"
                      className="p-1 text-[#475569] hover:text-[#0265B8] hover:bg-[#EFF6FF] rounded transition-colors cursor-pointer"
                    >
                      <GitBranch className="w-3.5 h-3.5" />
                    </button>
                  )}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeleteRung(rung.id);
                  }}
                  title="Delete Network"
                  className="p-1 text-[#94A3B8] hover:text-[#DC2626] hover:bg-[#FEF2F2] rounded transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Precision Ladder Network Wire & Symbols */}
            <div className="px-2.5 py-2 overflow-x-auto">
              <div className="flex items-start min-w-[360px]">
                {/* Left L+ Power Rail */}
                <div
                  className="w-[3.5px] rounded-full shrink-0"
                  style={{
                    height: `${railHeight}px`,
                    backgroundColor: leftRailGreen ? '#10B981' : '#0265B8',
                  }}
                />
                {/* Lead-in horizontal wire aligned strictly at WIRE_Y */}
                <div
                  className="w-2.5 h-[2.2px] shrink-0"
                  style={{
                    marginTop: `${WIRE_Y - 1}px`,
                    backgroundColor: leftRailGreen ? '#10B981' : '#1E293B',
                  }}
                />

                {/* Series-Parallel Contacts & Logic aligned to TOP main wire */}
                <div className="flex items-start">{midRendered.elements}</div>

                {/* Spanning Power Bus to Right Output Column */}
                <div
                  className="flex-1 min-w-[14px] h-[2.2px]"
                  style={{
                    marginTop: `${WIRE_Y - 1}px`,
                    backgroundColor: midRendered.outgoingPower ? '#10B981' : '#1E293B',
                  }}
                />

                {/* Right Output Coil / Function aligned to TOP main wire */}
                <div className="flex items-start">{rightRendered.elements}</div>

                {/* Lead-out horizontal wire */}
                <div
                  className="w-2.5 h-[2.2px] shrink-0"
                  style={{
                    marginTop: `${WIRE_Y - 1}px`,
                    backgroundColor: rightRendered.outgoingPower ? '#10B981' : '#1E293B',
                  }}
                />
                {/* Right N/COM Rail */}
                <div
                  className="w-[3.5px] rounded-full shrink-0"
                  style={{
                    height: `${railHeight}px`,
                    backgroundColor: rightRailGreen ? '#10B981' : '#64748B',
                  }}
                />
              </div>
            </div>
          </div>
        );
      })}

      {/* Append New Ladder Network */}
      <div className="pt-1 pb-4 flex justify-center">
        <button
          type="button"
          onClick={onAddRung}
          className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full border border-dashed border-[#60A5FA] bg-[#EFF6FF]/60 hover:bg-[#EFF6FF] text-[#0265B8] text-xs font-medium transition-colors cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          Append New Ladder Network
        </button>
      </div>
    </div>
  );
};
