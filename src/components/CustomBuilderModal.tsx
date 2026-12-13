import React, { useState } from 'react';
import { X, Plus, Cpu, Blocks } from 'lucide-react';
import type { CustomInstructionDef, CustomOperationMode } from '../engine/ladderTypes.ts';
import type { AddressingMode, PlcHardwareProfile } from '../engine/plcProfiles.ts';

interface CustomBuilderModalProps {
  open: boolean;
  mode: 'instruction' | 'plc';
  onClose: () => void;
  onAddCustomInstruction: (def: CustomInstructionDef) => void;
  onAddCustomPlc: (profile: PlcHardwareProfile) => Promise<void>;
}

const OP_MODE_EXPRESSIONS: Record<CustomOperationMode, string> = {
  ADD_OFFSET: 'SRC + K -> DST',
  SUB_OFFSET: 'SRC - K -> DST',
  MUL_SCALE: 'SRC * K -> DST',
  DIV_SCALE: 'SRC / K -> DST',
  CLAMP_MAX: 'MIN(SRC, K) -> DST',
  THRESH_GTE: 'POWER && (SRC >= K)',
  LATCH_SET: 'SET BIT = 1 ON RISING',
};

export const CustomBuilderModal: React.FC<CustomBuilderModalProps> = ({
  open,
  mode,
  onClose,
  onAddCustomInstruction,
  onAddCustomPlc,
}) => {
  // Custom instruction fields
  const [opcodeName, setOpcodeName] = useState('SCALE_IO');
  const [instLabel, setInstLabel] = useState('Analog 4-20mA Scale');
  const [instRole, setInstRole] = useState<'contact' | 'coil' | 'function'>('function');
  const [opMode, setOpMode] = useState<CustomOperationMode>('MUL_SCALE');
  const [instPreset, setInstPreset] = useState('K2');
  const [instDesc, setInstDesc] = useState('Scales input register by multiplier K');

  // Custom PLC Profile fields
  const [plcName, setPlcName] = useState('Omron CP1E-N30DR-A');
  const [manufacturer, setManufacturer] = useState('Omron');
  const [series, setSeries] = useState('SYSMAC CP1E');
  const [addressingMode, setAddressingMode] = useState<AddressingMode>('decimal');
  const [ioConvention, setIoConvention] = useState<'XYD' | 'IQMW'>('XYD');
  const [inCount, setInCount] = useState(18);
  const [outCount, setOutCount] = useState(12);
  const [busy, setBusy] = useState(false);

  if (!open) return null;

  const handleInstructionSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanOp = opcodeName.trim().toUpperCase().replace(/[^A-Z0-9_]/g, '') || 'CUSTOM_FB';
    onAddCustomInstruction({
      id: `cust-${Date.now()}`,
      opcodeName: cleanOp,
      label: instLabel.trim() || cleanOp,
      role: instRole,
      operationMode: opMode,
      description: instDesc.trim() || 'User-defined ladder function block',
      expression: OP_MODE_EXPRESSIONS[opMode],
      defaultPreset: instPreset.trim().toUpperCase() || 'K10',
    });
    onClose();
  };

  const handlePlcSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const id = `plc-${Date.now().toString(36)}`;
      const inPrefix = ioConvention === 'IQMW' ? 'I' : 'X';
      const outPrefix = ioConvention === 'IQMW' ? 'Q' : 'Y';
      const regPrefix = ioConvention === 'IQMW' ? 'MW' : 'D';

      const makePins = (count: number, dir: 'IN' | 'OUT') => {
        const prefix = dir === 'IN' ? inPrefix : outPrefix;
        const bank = dir === 'IN' ? ('top' as const) : ('bottom' as const);
        return Array.from({ length: count }, (_, idx) => {
          const num =
            ioConvention === 'IQMW'
              ? `${Math.floor(idx / 8)}.${idx % 8}`
              : addressingMode === 'octal'
              ? idx.toString(8)
              : String(idx);
          return {
            address: `${prefix}${num}`,
            direction: dir,
            pinLabel: `${dir} ${num}`,
            terminalIndex: idx,
            bank,
            hardwareSpec: dir === 'IN' ? '24V DC Digital Input' : 'Relay Output 2A/pt',
          };
        });
      };

      const profile: PlcHardwareProfile = {
        id,
        name: plcName.trim(),
        manufacturer: manufacturer.trim(),
        series: series.trim(),
        addressingMode,
        inputPrefix: inPrefix,
        outputPrefix: outPrefix,
        auxPrefix: 'M',
        timerPrefix: 'T',
        counterPrefix: 'C',
        registerPrefix: regPrefix,
        ipAddress: '192.168.3.252',
        commsLabel: '100BASE-TX / RS-485',
        inputPins: makePins(Math.min(32, Math.max(4, inCount)), 'IN'),
        outputPins: makePins(Math.min(32, Math.max(4, outCount)), 'OUT'),
        topPowerLabels: ['L', 'N', 'S/S', '24V', '0V'],
        bottomPowerLabels: ['COM0', 'COM1', 'COM2', 'COM3'],
        ranges: { auxMax: 4095, timerMax: 255, counterMax: 255, registerMax: 4095 },
      };

      await onAddCustomPlc(profile);
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4">
      <div className="w-full max-w-md bg-white rounded-lg border border-[#CBD5E1] shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 bg-[#0265B8] text-white">
          <div className="flex items-center gap-2 text-sm font-semibold">
            {mode === 'instruction' ? <Blocks className="w-4 h-4" /> : <Cpu className="w-4 h-4" />}
            <span>
              {mode === 'instruction'
                ? 'Register Custom Ladder Instruction'
                : 'Add Modular PLC Hardware Profile'}
            </span>
          </div>
          <button type="button" onClick={onClose} className="p-1 rounded hover:bg-white/15 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        {mode === 'instruction' ? (
          <form onSubmit={handleInstructionSubmit} className="p-4 space-y-3">
            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1">Opcode Identifier</label>
              <input
                type="text"
                required
                value={opcodeName}
                onChange={(e) => setOpcodeName(e.target.value.toUpperCase())}
                className="w-full px-3 py-1.5 text-xs font-mono border border-[#CBD5E1] rounded focus:outline-none focus:border-[#0265B8]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1">Block Title</label>
              <input
                type="text"
                required
                value={instLabel}
                onChange={(e) => setInstLabel(e.target.value)}
                className="w-full px-3 py-1.5 text-xs border border-[#CBD5E1] rounded focus:outline-none focus:border-[#0265B8]"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-medium text-[#334155] mb-1">Block Type</label>
                <select
                  value={instRole}
                  onChange={(e) => {
                    const role = e.target.value as 'contact' | 'coil' | 'function';
                    setInstRole(role);
                    if (role === 'contact') setOpMode('THRESH_GTE');
                    else if (role === 'coil') setOpMode('LATCH_SET');
                    else setOpMode('MUL_SCALE');
                  }}
                  className="w-full px-2.5 py-1.5 text-xs border border-[#CBD5E1] rounded focus:outline-none focus:border-[#0265B8]"
                >
                  <option value="function">Function Block</option>
                  <option value="contact">Contact Condition</option>
                  <option value="coil">Output Coil</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#334155] mb-1">Execution Logic</label>
                <select
                  value={opMode}
                  onChange={(e) => setOpMode(e.target.value as CustomOperationMode)}
                  className="w-full px-2.5 py-1.5 text-xs font-mono border border-[#CBD5E1] rounded focus:outline-none focus:border-[#0265B8]"
                >
                  {instRole === 'function' && (
                    <>
                      <option value="ADD_OFFSET">SRC + K → DST</option>
                      <option value="SUB_OFFSET">SRC - K → DST</option>
                      <option value="MUL_SCALE">SRC * K → DST</option>
                      <option value="DIV_SCALE">SRC / K → DST</option>
                      <option value="CLAMP_MAX">MIN(SRC, K) → DST</option>
                    </>
                  )}
                  {instRole === 'contact' && <option value="THRESH_GTE">SRC &gt;= K</option>}
                  {instRole === 'coil' && <option value="LATCH_SET">Latch Output</option>}
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-medium text-[#334155] mb-1">Default Preset</label>
                <input
                  type="text"
                  value={instPreset}
                  onChange={(e) => setInstPreset(e.target.value.toUpperCase())}
                  className="w-full px-2.5 py-1.5 text-xs font-mono border border-[#CBD5E1] rounded focus:outline-none focus:border-[#0265B8]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#334155] mb-1">Formula</label>
                <div className="px-2.5 py-1.5 text-xs font-mono bg-[#F8FAFC] border border-[#E2E8F0] rounded text-[#475569] truncate">
                  {OP_MODE_EXPRESSIONS[opMode]}
                </div>
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1">Description</label>
              <input
                type="text"
                value={instDesc}
                onChange={(e) => setInstDesc(e.target.value)}
                className="w-full px-3 py-1.5 text-xs border border-[#CBD5E1] rounded focus:outline-none focus:border-[#0265B8]"
              />
            </div>
            <button
              type="submit"
              className="w-full py-2 bg-[#0265B8] hover:bg-[#015398] text-white text-xs font-semibold rounded inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Add to Instruction Toolbox
            </button>
          </form>
        ) : (
          <form onSubmit={handlePlcSubmit} className="p-4 space-y-3">
            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1">PLC Model Name</label>
              <input
                type="text"
                required
                value={plcName}
                onChange={(e) => setPlcName(e.target.value)}
                className="w-full px-3 py-1.5 text-xs border border-[#CBD5E1] rounded focus:outline-none focus:border-[#0265B8]"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-medium text-[#334155] mb-1">Manufacturer</label>
                <input
                  type="text"
                  required
                  value={manufacturer}
                  onChange={(e) => setManufacturer(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs border border-[#CBD5E1] rounded focus:outline-none focus:border-[#0265B8]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#334155] mb-1">Series</label>
                <input
                  type="text"
                  required
                  value={series}
                  onChange={(e) => setSeries(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs border border-[#CBD5E1] rounded focus:outline-none focus:border-[#0265B8]"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-medium text-[#334155] mb-1">I/O Syntax</label>
                <select
                  value={ioConvention}
                  onChange={(e) => setIoConvention(e.target.value as 'XYD' | 'IQMW')}
                  className="w-full px-2 py-1.5 text-xs font-mono border border-[#CBD5E1] rounded"
                >
                  <option value="XYD">MELSEC / IEC (X, Y, D)</option>
                  <option value="IQMW">SIMATIC / IEC (I, Q, MW)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#334155] mb-1">Addressing</label>
                <select
                  value={addressingMode}
                  onChange={(e) => setAddressingMode(e.target.value as AddressingMode)}
                  className="w-full px-2 py-1.5 text-xs border border-[#CBD5E1] rounded"
                >
                  <option value="octal">Octal</option>
                  <option value="decimal">Decimal</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-medium text-[#334155] mb-1">Digital Inputs</label>
                <input
                  type="number"
                  min={4}
                  max={32}
                  value={inCount}
                  onChange={(e) => setInCount(Number(e.target.value))}
                  className="w-full px-2 py-1.5 text-xs font-mono border border-[#CBD5E1] rounded"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#334155] mb-1">Digital Outputs</label>
                <input
                  type="number"
                  min={4}
                  max={32}
                  value={outCount}
                  onChange={(e) => setOutCount(Number(e.target.value))}
                  className="w-full px-2 py-1.5 text-xs font-mono border border-[#CBD5E1] rounded"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={busy}
              className="w-full py-2 bg-[#0265B8] hover:bg-[#015398] text-white text-xs font-semibold rounded inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              {busy ? 'Saving...' : 'Register PLC Hardware Profile'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
