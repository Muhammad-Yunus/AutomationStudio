import React, { useRef } from 'react';
import { Trash2, Zap, Link2, Download, Upload, X } from 'lucide-react';
import type {
  CustomInstructionDef,
  InstructionOpcode,
  LadderInstructionNode,
  PlcRuntimeSnapshot,
  SymbolicLabel,
} from '../engine/ladderTypes.ts';
import type { PlcHardwareProfile } from '../engine/plcProfiles.ts';
import { findPinByAddress } from '../engine/plcProfiles.ts';
import type { FactoryPlantExtension } from '../factory/factoryTypes.ts';
import { INSTRUCTION_LIBRARY } from '../engine/instructionRegistry.ts';

interface InspectorSidebarProps {
  profile: PlcHardwareProfile;
  extension: FactoryPlantExtension;
  snapshot: PlcRuntimeSnapshot;
  tagMap: Record<string, string>;
  selectedAddress: string;
  selectedNode: { rungId: string; node: LadderInstructionNode } | null;
  labels: SymbolicLabel[];
  customInstructions: CustomInstructionDef[];
  onToggleInputBit: (address: string) => void;
  onUpdateLabel: (address: string, patch: Partial<SymbolicLabel>) => void;
  onBindFactoryTag: (factoryTag: string, plcAddress: string) => void;
  onUpdateNode: (rungId: string, nodeId: string, patch: Partial<LadderInstructionNode>) => void;
  onDeleteNode: (rungId: string, nodeId: string) => void;
  onSelectAddress: (address: string) => void;
  onExportFactoryIoMap: () => void;
  onImportFactoryIoMap: (file: File) => void;
  onCloseMobile?: () => void;
}

export const InspectorSidebar: React.FC<InspectorSidebarProps> = ({
  profile,
  extension,
  snapshot,
  tagMap,
  selectedAddress,
  selectedNode,
  labels,
  customInstructions,
  onToggleInputBit,
  onUpdateLabel,
  onBindFactoryTag,
  onUpdateNode,
  onDeleteNode,
  onSelectAddress,
  onExportFactoryIoMap,
  onImportFactoryIoMap,
  onCloseMobile,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const normAddr = selectedAddress.trim().toUpperCase();
  const pin = findPinByAddress(profile, normAddr);
  const labelObj = labels.find((l) => l.address.toUpperCase() === normAddr);
  const isBit = !normAddr.startsWith('D') && !normAddr.startsWith('MW');
  const bitVal = Boolean(snapshot.bits[normAddr]);
  const regVal = snapshot.registers[normAddr];
  const isInput = pin?.direction === 'IN' || normAddr.startsWith('M');

  const boundFactoryTag =
    labelObj?.pinBinding ||
    Object.entries(tagMap).find(([, addr]) => addr.toUpperCase() === normAddr)?.[0] ||
    '';

  return (
    <aside className="fixed lg:static right-0 top-[82px] bottom-6 lg:top-auto lg:bottom-auto z-30 w-[284px] lg:w-[270px] shrink-0 bg-white border-l border-[#E2E8F0] shadow-xl lg:shadow-none flex flex-col overflow-hidden">
      {/* Top: Property Inspector */}
      <div className="flex flex-col border-b border-[#E2E8F0] overflow-y-auto max-h-[58%]">
        <div className="flex items-center justify-between px-3 py-2 border-b border-[#E2E8F0] bg-[#F8FAFC]">
          <span className="text-[11px] font-semibold tracking-wider text-[#334155]">INSPECTOR</span>
          <div className="flex items-center gap-1.5">
            <span className="px-1.5 py-0.5 text-[10px] font-mono font-semibold bg-[#EFF6FF] text-[#0265B8] border border-[#BFDBFE] rounded">
              {pin ? pin.pinLabel : normAddr}
            </span>
            {onCloseMobile && (
              <button
                type="button"
                onClick={onCloseMobile}
                className="lg:hidden p-0.5 rounded text-[#64748B] hover:text-[#0F172A] cursor-pointer"
                title="Close Inspector"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        <div className="p-3 space-y-2.5">
          {/* Active Address & Live Value */}
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#F1F5F9]">
            <div className="text-sm font-mono font-bold text-[#0F172A]">
              {normAddr}{' '}
              <span className="text-xs font-normal text-[#64748B]">
                ({pin ? pin.direction : labelObj?.dataType || 'DEV'})
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <span
                className={`px-2 py-0.5 rounded text-[11px] font-mono font-bold tabular-nums ${
                  isBit
                    ? bitVal
                      ? 'bg-[#16A34A] text-white'
                      : 'bg-[#0265B8] text-white'
                    : 'bg-[#0F172A] text-white'
                }`}
              >
                {isBit ? `VAL: ${bitVal ? 1 : 0}` : `VAL: ${regVal ?? 0}`}
              </span>
              {isInput && (
                <button
                  type="button"
                  onClick={() => onToggleInputBit(normAddr)}
                  title="Toggle / Pulse Pin State"
                  className="p-1 rounded bg-[#F1F5F9] hover:bg-[#E2E8F0] text-[#0F172A] transition-colors cursor-pointer"
                >
                  <Zap className="w-3.5 h-3.5 text-[#16A34A]" />
                </button>
              )}
            </div>
          </div>

          {/* Symbolic Tag Name */}
          <div>
            <label className="block text-[11px] font-medium text-[#64748B] mb-1">
              Symbolic Tag Name
            </label>
            <input
              type="text"
              value={labelObj?.tagName || ''}
              onChange={(e) => onUpdateLabel(normAddr, { tagName: e.target.value })}
              placeholder="e.g. Sensor_A"
              className="w-full px-2.5 py-1.5 text-xs font-mono text-[#0F172A] bg-white border border-[#CBD5E1] rounded focus:outline-none focus:border-[#0265B8]"
            />
          </div>

          {/* Hardware Description */}
          <div>
            <label className="block text-[11px] font-medium text-[#64748B] mb-1">
              Hardware Description
            </label>
            <input
              type="text"
              value={labelObj?.description || ''}
              onChange={(e) => onUpdateLabel(normAddr, { description: e.target.value })}
              placeholder="Device description..."
              className="w-full px-2.5 py-1.5 text-xs text-[#334155] bg-white border border-[#CBD5E1] rounded focus:outline-none focus:border-[#0265B8]"
            />
          </div>

          {/* Dynamic Factory I/O Pin Binding Selector */}
          <div>
            <label className="block text-[11px] font-medium text-[#64748B] mb-1">
              Factory I/O Hardware Binding
            </label>
            <select
              value={boundFactoryTag}
              onChange={(e) => onBindFactoryTag(e.target.value, normAddr)}
              className="w-full px-2 py-1.5 text-xs font-mono text-[#0F172A] bg-white border border-[#CBD5E1] rounded focus:outline-none focus:border-[#0265B8]"
            >
              <option value="">-- Unbound --</option>
              {extension.ioTags.map((io) => (
                <option key={io.tag} value={io.tag}>
                  {io.tag} ({io.direction === 'SENSOR_OUT_TO_PLC_IN' ? 'IN' : io.direction === 'PLC_REG_TO_DRIVE' ? 'REG' : 'OUT'})
                </option>
              ))}
            </select>
          </div>

          {/* Selected Ladder Instruction Editor */}
          {selectedNode && (
            <div className="pt-2 border-t border-[#E2E8F0] space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-[#0F172A]">
                  Selected Ladder Node
                </span>
                <button
                  type="button"
                  onClick={() => onDeleteNode(selectedNode.rungId, selectedNode.node.id)}
                  className="inline-flex items-center gap-1 text-[11px] text-[#DC2626] hover:underline cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                  Remove
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] font-medium text-[#64748B] mb-0.5">Opcode</label>
                  <select
                    value={
                      selectedNode.node.opcode === 'CUSTOM' && selectedNode.node.customOpName
                        ? `CUSTOM:${selectedNode.node.customOpName}`
                        : selectedNode.node.opcode
                    }
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val.startsWith('CUSTOM:')) {
                        onUpdateNode(selectedNode.rungId, selectedNode.node.id, {
                          opcode: 'CUSTOM',
                          customOpName: val.slice(7),
                        });
                      } else {
                        onUpdateNode(selectedNode.rungId, selectedNode.node.id, {
                          opcode: val as InstructionOpcode,
                          customOpName: undefined,
                        });
                      }
                    }}
                    className="w-full px-2 py-1 text-xs font-mono bg-white border border-[#CBD5E1] rounded focus:outline-none focus:border-[#0265B8]"
                  >
                    {INSTRUCTION_LIBRARY.map((m) => (
                      <option key={m.opcode} value={m.opcode}>
                        {m.opcode}
                      </option>
                    ))}
                    {customInstructions.map((c) => (
                      <option key={c.id} value={`CUSTOM:${c.opcodeName}`}>
                        {c.opcodeName}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-medium text-[#64748B] mb-0.5">Operand</label>
                  <input
                    type="text"
                    value={selectedNode.node.address}
                    onChange={(e) => {
                      const val = e.target.value.toUpperCase();
                      onUpdateNode(selectedNode.rungId, selectedNode.node.id, { address: val });
                    }}
                    className="w-full px-2 py-1 text-xs font-mono bg-white border border-[#CBD5E1] rounded focus:outline-none focus:border-[#0265B8]"
                  />
                </div>
              </div>

              {(selectedNode.node.preset !== undefined ||
                [
                  'TON', 'TONH', 'TOF', 'TP', 'TONR', 'CTU', 'CTD', 'CTUD', 'DHSC',
                  'LD_BIT', 'BSET', 'BRST', 'LD_EQ', 'LD_NEQ', 'LD_GTE', 'LD_GT', 'LD_LTE', 'LD_LT', 'LD_ZCP',
                  'ZCP', 'LIMIT', 'MEAN', 'BMOV', 'FMOV', 'ROR', 'ROL', 'SFR', 'SFL', 'SFTL', 'SFTR', 'WSFR',
                  'SCL', 'SCL2', 'RAMP', 'PID', 'SPD', 'PLSY', 'PLSR', 'DRVI', 'DRVA', 'ZRN', 'PWM',
                  'ADPRW', 'IVCK', 'IVDR', 'SPSOCSND', 'SPSOCRCV', 'CCLINK', 'CUSTOM',
                ].includes(selectedNode.node.opcode)) && (
                <div>
                  <label className="block text-[10px] font-medium text-[#64748B] mb-0.5">
                    Preset / Constant / Setpoint (e.g. K12)
                  </label>
                  <input
                    type="text"
                    value={selectedNode.node.preset || ''}
                    onChange={(e) =>
                      onUpdateNode(selectedNode.rungId, selectedNode.node.id, {
                        preset: e.target.value.toUpperCase(),
                      })
                    }
                    className="w-full px-2 py-1 text-xs font-mono bg-white border border-[#CBD5E1] rounded focus:outline-none focus:border-[#0265B8]"
                  />
                </div>
              )}

              {(selectedNode.node.operand2 !== undefined ||
                [
                  'ZRST', 'MC', 'CTUD', 'DHSC', 'LD_ZCP', 'ABS', 'MEAN', 'SUM', 'LIMIT',
                  'ADD', 'SUB', 'MUL', 'DIV', 'MOD', 'MIN', 'MAX',
                  'MOV', 'DMOV', 'CML', 'BMOV', 'FMOV', 'XCH', 'WAND', 'WOR', 'WXOR',
                  'SFTL', 'SFTR', 'WSFR', 'BCD', 'BIN', 'DECO', 'ENCO',
                  'CMP', 'ZCP', 'SCL', 'SCL2', 'RAMP', 'PID', 'RD3A', 'WR3A',
                  'SPD', 'PLSY', 'PLSR', 'DRVI', 'DRVA', 'ZRN', 'PWM', 'MTR',
                  'ADPRW', 'IVCK', 'IVDR', 'CCLINK', 'CUSTOM',
                ].includes(selectedNode.node.opcode)) && (
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] font-medium text-[#64748B] mb-0.5">Op 2 / Dest</label>
                    <input
                      type="text"
                      value={selectedNode.node.operand2 || ''}
                      onChange={(e) =>
                        onUpdateNode(selectedNode.rungId, selectedNode.node.id, {
                          operand2: e.target.value.toUpperCase(),
                        })
                      }
                      className="w-full px-2 py-1 text-xs font-mono bg-white border border-[#CBD5E1] rounded focus:outline-none focus:border-[#0265B8]"
                    />
                  </div>
                  {[
                    'ADD', 'SUB', 'MUL', 'DIV', 'MOD', 'MIN', 'MAX', 'LIMIT',
                    'WAND', 'WOR', 'WXOR', 'CMP', 'ZCP', 'SCL', 'SCL2', 'RAMP', 'PID',
                    'DRVI', 'DRVA', 'ZRN', 'MTR',
                  ].includes(selectedNode.node.opcode) && (
                    <div>
                      <label className="block text-[10px] font-medium text-[#64748B] mb-0.5">Result / CV</label>
                      <input
                        type="text"
                        value={selectedNode.node.operand3 || ''}
                        onChange={(e) =>
                          onUpdateNode(selectedNode.rungId, selectedNode.node.id, {
                            operand3: e.target.value.toUpperCase(),
                          })
                        }
                        className="w-full px-2 py-1 text-xs font-mono bg-white border border-[#CBD5E1] rounded focus:outline-none focus:border-[#0265B8]"
                      />
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Electrical Hardware Spec */}
          {pin && (
            <div className="p-2 rounded bg-[#F8FAFC] border border-[#E2E8F0] text-[11px] text-[#475569]">
              <div className="font-semibold text-[#334155]">Hardware Spec:</div>
              <div className="font-mono text-[10px] mt-0.5">{pin.hardwareSpec}</div>
              {boundFactoryTag && (
                <div className="mt-1 pt-1 border-t border-[#E2E8F0] text-[10px] text-[#0265B8] font-mono">
                  Factory I/O: {boundFactoryTag}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Bottom: Factory I/O Hardware Driver & Pin Map */}
      <div className="flex-1 flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-3 py-2 bg-[#0265B8] text-white">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold">
            <Link2 className="w-3.5 h-3.5" />
            <span>Factory I/O Driver</span>
          </div>
          <div className="flex items-center gap-1">
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onImportFactoryIoMap(file);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              title="Import Factory I/O Tag Map JSON"
              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#014E8F] hover:bg-[#013F73] text-[10px] font-mono cursor-pointer"
            >
              <Upload className="w-3 h-3" />
              Import
            </button>
            <button
              type="button"
              onClick={onExportFactoryIoMap}
              title="Export Factory I/O Compatible Tag Map"
              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#014E8F] hover:bg-[#013F73] text-[10px] font-mono cursor-pointer"
            >
              <Download className="w-3 h-3" />
              JSON
            </button>
          </div>
        </div>

        <div className="px-3 py-2 bg-[#F8FAFC] border-b border-[#E2E8F0] text-[11px] text-[#475569]">
          <div className="font-semibold text-[#0F172A] truncate">{extension.name}</div>
          <div className="text-[10px] font-mono text-[#64748B] truncate">{extension.compatibleDriver}</div>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-[#F1F5F9]">
          {extension.ioTags.map((io) => {
            const boundAddr = (tagMap[io.tag] || io.defaultAddress).toUpperCase();
            const isReg = io.direction === 'PLC_REG_TO_DRIVE';
            const active = !isReg && Boolean(snapshot.bits[boundAddr]);
            const valText = isReg ? String(snapshot.registers[boundAddr] ?? 0) : active ? '1' : '0';
            const isSelected = normAddr === boundAddr;
            const isSensor = io.direction === 'SENSOR_OUT_TO_PLC_IN';
            return (
              <div
                key={io.tag}
                onClick={() => onSelectAddress(boundAddr)}
                className={`px-3 py-1.5 flex items-center justify-between gap-2 text-xs cursor-pointer transition-colors ${
                  isSelected ? 'bg-[#EFF6FF]' : 'hover:bg-[#F8FAFC]'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono font-bold text-[#0F172A] min-w-[30px]">{boundAddr}</span>
                    <span className="font-mono text-[11px] text-[#4F46E5] truncate">{io.tag}</span>
                    {io.normallyClosed && (
                      <span className="px-1 py-0.2 rounded bg-[#FEE2E2] text-[#B91C1C] text-[9px] font-mono font-semibold shrink-0">
                        NC
                      </span>
                    )}
                  </div>
                  <div className="text-[10px] text-[#64748B] truncate pl-9">{io.description}</div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <span
                    className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold tabular-nums ${
                      active
                        ? 'bg-[#DCFCE7] text-[#15803D]'
                        : isReg
                        ? 'bg-[#EFF6FF] text-[#0265B8]'
                        : 'bg-[#F1F5F9] text-[#64748B]'
                    }`}
                  >
                    {valText}
                  </span>
                  {isSensor && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleInputBit(boundAddr);
                      }}
                      title={`Toggle ${boundAddr}`}
                      className="p-1 rounded hover:bg-[#E2E8F0] text-[#475569] cursor-pointer"
                    >
                      <Zap className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </aside>
  );
};
