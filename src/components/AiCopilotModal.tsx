import React, { useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Cpu,
  Factory,
  ImagePlus,
  Loader2,
  Send,
  Sparkles,
  Wrench,
  X,
} from 'lucide-react';
import type {
  InstructionOpcode,
  LadderChainItem,
  LadderInstructionNode,
  LadderProgramBlock,
  SymbolicLabel,
} from '../engine/ladderTypes.ts';
import { INSTRUCTION_LIBRARY } from '../engine/instructionRegistry.ts';
import type { CustomFactorySceneSpec } from '../factory/customSceneFactory.ts';
import { normalizeCustomFactorySceneSpec } from '../factory/factoryKnowledgeGraph.ts';
import { listFactoryExtensions } from '../factory/factoryRegistry.ts';
import {
  validateCopilotProposal,
  type CopilotValidationReport,
} from '../engine/copilotValidator.ts';
import {
  captureLadderPng,
  captureViewportPng,
  readImageFileAsAttachment,
  type CopilotImageAttachment,
} from '../utils/screenCapture.ts';
import type { AutomationProjectData } from '../engine/defaultProject.ts';

export interface CopilotProposal {
  summary?: string;
  projectName?: string;
  factoryExtensionId?: string;
  customFactoryScene?: CustomFactorySceneSpec | null;
  labels?: SymbolicLabel[];
  programBlocks?: LadderProgramBlock[];
  validationReport?: CopilotValidationReport | null;
}

interface ChatEntry {
  id: string;
  role: 'user' | 'assistant' | 'error';
  text: string;
  images?: CopilotImageAttachment[];
  proposal?: CopilotProposal | null;
  applied?: boolean;
}

interface AiCopilotModalProps {
  open: boolean;
  onClose: () => void;
  project: AutomationProjectData;
  activeBlock: LadderProgramBlock;
  activeFactoryName: string;
  plcModelName: string;
  onApplyProposal: (proposal: CopilotProposal) => void;
}

const VALID_OPCODES = new Set(INSTRUCTION_LIBRARY.map((m) => m.opcode));
const CONTACT_ALIAS_MAP: Record<string, InstructionOpcode> = {
  AND: 'LD',
  OR: 'LD',
  ANI: 'LDI',
  ORI: 'LDI',
  ANDP: 'LDP',
  ORP: 'LDP',
  ANDF: 'LDF',
  ORF: 'LDF',
};

function normalizeInstruction(raw: Record<string, unknown>, seed: string): LadderInstructionNode {
  const rawStr = String(raw.opcode || 'LD').trim().toUpperCase();
  const rawOp = (CONTACT_ALIAS_MAP[rawStr] || rawStr) as InstructionOpcode;
  const opcode: InstructionOpcode = VALID_OPCODES.has(rawOp) ? rawOp : 'LD';
  const address = String(raw.address || 'X0').trim().toUpperCase();
  const node: LadderInstructionNode = {
    id: `ai-node-${seed}`,
    kind: 'instruction',
    opcode,
    address,
  };
  if (raw.preset) node.preset = String(raw.preset).trim().toUpperCase();
  if (raw.operand2) node.operand2 = String(raw.operand2).trim().toUpperCase();
  if (raw.operand3) node.operand3 = String(raw.operand3).trim().toUpperCase();
  if (raw.comment) node.comment = String(raw.comment).trim();
  return node;
}

function normalizeProposal(raw: Record<string, unknown>): CopilotProposal | null {
  if (!raw || typeof raw !== 'object') return null;
  const now = Date.now();

  let programBlocks: LadderProgramBlock[] | undefined;
  if (Array.isArray(raw.programBlocks) && raw.programBlocks.length > 0) {
    programBlocks = raw.programBlocks.map((bRaw, bIdx) => {
      const bObj = bRaw as Record<string, unknown>;
      const rawRungs = Array.isArray(bObj.rungs) ? bObj.rungs : [];
      return {
        id: `ai-blk-${now}-${bIdx}`,
        name: String(bObj.name || `MAIN_OB${bIdx + 1}`).trim(),
        language: 'LD' as const,
        rungs: rawRungs.map((rRaw, rIdx) => {
          const rObj = rRaw as Record<string, unknown>;
          const rawChain = Array.isArray(rObj.chain) ? rObj.chain : [];
          const chain: LadderChainItem[] = rawChain.map((cRaw, cIdx) => {
            const cObj = cRaw as Record<string, unknown>;
            if (cObj.kind === 'parallel' && Array.isArray(cObj.branches)) {
              return {
                id: `ai-par-${now}-${bIdx}-${rIdx}-${cIdx}`,
                kind: 'parallel' as const,
                branches: cObj.branches.map((brRaw, brIdx) => {
                  const arr = Array.isArray(brRaw) ? brRaw : [];
                  return arr.map((leaf, lIdx) =>
                    normalizeInstruction(
                      (leaf || {}) as Record<string, unknown>,
                      `${now}-${bIdx}-${rIdx}-${cIdx}-${brIdx}-${lIdx}`
                    )
                  );
                }),
              };
            }
            return normalizeInstruction(cObj, `${now}-${bIdx}-${rIdx}-${cIdx}`);
          });
          return {
            id: `ai-rung-${now}-${bIdx}-${rIdx}`,
            number: String(rObj.number ?? String(rIdx).padStart(4, '0')),
            comment: String(rObj.comment || `Network ${String(rIdx).padStart(4, '0')}`),
            chain,
          };
        }),
      };
    });
  }

  let labels: SymbolicLabel[] | undefined;
  if (Array.isArray(raw.labels) && raw.labels.length > 0) {
    labels = raw.labels.map((lRaw) => {
      const lObj = lRaw as Record<string, unknown>;
      const dt = String(lObj.dataType || 'BIT').toUpperCase();
      return {
        address: String(lObj.address || 'X0').trim().toUpperCase(),
        tagName: String(lObj.tagName || lObj.address || 'Tag').trim(),
        description: String(lObj.description || '').trim(),
        pinBinding: lObj.pinBinding ? String(lObj.pinBinding).trim() : undefined,
        dataType:
          dt === 'WORD' || dt === 'TIMER' || dt === 'COUNTER' ? dt : ('BIT' as const),
      };
    });
  }

  const customFactoryScene = normalizeCustomFactorySceneSpec(raw.customFactoryScene, now);

  return {
    summary: raw.summary ? String(raw.summary) : undefined,
    projectName: raw.projectName ? String(raw.projectName) : undefined,
    factoryExtensionId: raw.factoryExtensionId ? String(raw.factoryExtensionId).trim() : undefined,
    customFactoryScene,
    labels,
    programBlocks,
  };
}

const STARTER_PROMPTS = [
  {
    label: 'Design Sorting + Dosing',
    prompt:
      'Buatkan program Ladder lengkap dengan 3-wire Start/Stop seal-in, dosing 2.5 detik di sensor A, dan pneumatic rejector untuk produk oranye di sensor B, plus mapping pin FX5U-32MR/ES untuk Sorting & Dosing Plant 3D.',
  },
  {
    label: 'Custom 3D Factory + Ladder',
    prompt:
      'Rancang ilustrasi 3D Factory I/O baru (customFactoryScene) dengan workpiece bottle, stasiun fill_head, vision_camera, dan reject_pusher beserta program Ladder FX5U & mapping pin I/O lengkapnya.',
  },
  {
    label: 'Audit Screenshot Terlampir',
    prompt:
      'Analisa gambar screenshot workspace yang saya lampirkan. Evaluasi logika Ladder, wiring terminal FX5U-32MR/ES, dan integrasinya ke 3D Factory I/O, lalu perbaiki bila ada bug atau kekurangan safety.',
  },
  {
    label: 'Setup PID Reactor + SCL',
    prompt:
      'Konfigurasikan FX5U-32MR/ES untuk Process Tank PID Plant 3D: baca sensor level D0, skalakan dengan SCL, jalankan PID loop untuk pompa Y0 dan agitator Y1, serta alarm level tinggi.',
  },
];

export const AiCopilotModal: React.FC<AiCopilotModalProps> = ({
  open,
  onClose,
  project,
  activeBlock,
  activeFactoryName,
  plcModelName,
  onApplyProposal,
}) => {
  const [input, setInput] = useState('');
  const [attachments, setAttachments] = useState<CopilotImageAttachment[]>([]);
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatEntry[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: 'Automation Studio Copilot siap membantu. Saya bisa merancang Ladder diagram FX5U-32MR/ES, memetakan terminal I/O 3D PLC, dan menyiapkan/merancang skenario 3D Factory I/O. Lampirkan capture Ladder atau tampilan 3D jika ingin diaudit langsung.',
    },
  ]);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (!open) return null;

  const addAttachment = (att: CopilotImageAttachment | null) => {
    if (!att) return;
    setAttachments((prev) => [...prev.slice(-3), att]);
  };

  const handleCaptureLadder = () => {
    const cap = captureLadderPng(project.name, activeBlock, project.labels);
    addAttachment(cap);
  };

  const handleCaptureFactory3d = () => {
    const cap = captureViewportPng('factory-3d');
    addAttachment(cap);
  };

  const handleCapturePlc3d = () => {
    const cap = captureViewportPng('plc-3d');
    addAttachment(cap);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    for (const file of files.slice(0, 3)) {
      try {
        const att = await readImageFileAsAttachment(file);
        addAttachment(att);
      } catch {
        // Ignore invalid image files
      }
    }
    e.target.value = '';
  };

  const handleSend = async (overrideText?: string) => {
    const promptText = (overrideText ?? input).trim();
    if ((!promptText && attachments.length === 0) || loading) return;

    const currentImages = [...attachments];
    const userMsg: ChatEntry = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: promptText || 'Analisa lampiran gambar ini.',
      images: currentImages,
    };

    setMessages((prev) => [...prev, userMsg]);
    if (!overrideText) setInput('');
    setAttachments([]);
    setLoading(true);

    try {
      const res = await fetch('/api/copilot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: userMsg.text,
          images: currentImages.map((img) => ({
            mimeType: img.mimeType,
            base64: img.base64,
            label: img.label,
          })),
          workspaceContext: {
            projectName: project.name,
            plcModelId: project.plcModelId,
            plcModelName,
            factoryExtensionId: project.factoryExtensionId,
            activeFactoryName,
            activeBlockName: activeBlock.name,
            labels: project.labels.slice(0, 24),
            programBlocks: project.programBlocks.slice(0, 3),
          },
        }),
      });

      const rawBody = await res.text();
      let data: Record<string, unknown> = {};
      try {
        data = rawBody ? (JSON.parse(rawBody) as Record<string, unknown>) : {};
      } catch {
        throw new Error(`HTTP ${res.status}: Respons server tidak valid.`);
      }
      if (!res.ok) {
        throw new Error(String(data.error || `HTTP ${res.status}`));
      }

      const proposal = data.applyAction
        ? normalizeProposal(data.applyAction as Record<string, unknown>)
        : null;

      if (proposal) {
        const clientReport = validateCopilotProposal({
          proposal,
          userMessage: userMsg.text,
          builtinPlants: listFactoryExtensions().map((p) => ({
            id: p.id,
            name: p.name,
            ioTags: p.ioTags,
          })),
        });
        proposal.validationReport =
          (data.validationReport as CopilotValidationReport | undefined) || clientReport;
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: String(data.reply || 'Konfigurasi selesai disiapkan.'),
          proposal,
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'error',
          text: err instanceof Error ? err.message : 'Gagal menghubungi Automation Copilot.',
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleApplyMessageProposal = (msgId: string, proposal: CopilotProposal) => {
    onApplyProposal(proposal);
    setMessages((prev) =>
      prev.map((m) => (m.id === msgId ? { ...m, applied: true } : m))
    );
  };

  return (
    <div className="fixed inset-y-0 right-0 z-50 w-full sm:w-[460px] bg-white border-l border-[#CBD5E1] shadow-2xl flex flex-col">
      {/* Header */}
      <div className="px-4 py-3 bg-[#0265B8] text-white flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <Sparkles className="w-4 h-4 shrink-0" />
          <div className="truncate">
            <h2 className="text-sm font-bold leading-tight">Automation AI Copilot</h2>
            <p className="text-[11px] text-white/80 truncate">
              Ladder Architect · FX5U Setup · 3D Factory I/O
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1 rounded hover:bg-white/15 cursor-pointer"
          title="Close Copilot"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Quick Starter Prompts */}
      <div className="px-3 py-2 bg-[#F8FAFC] border-b border-[#E2E8F0] flex flex-wrap gap-1.5 shrink-0">
        {STARTER_PROMPTS.map((sp) => (
          <button
            key={sp.label}
            type="button"
            disabled={loading}
            onClick={() => handleSend(sp.prompt)}
            className="px-2 py-1 text-[11px] font-medium text-[#0265B8] bg-white hover:bg-[#EFF6FF] border border-[#BFDBFE] rounded cursor-pointer disabled:opacity-50"
          >
            {sp.label}
          </button>
        ))}
      </div>

      {/* Chat Timeline */}
      <div className="flex-1 overflow-y-auto p-3 space-y-3 bg-[#F1F5F9]">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`rounded-md border p-3 text-xs leading-relaxed ${
              msg.role === 'user'
                ? 'bg-[#EFF6FF] border-[#BFDBFE] ml-6 text-[#0F172A]'
                : msg.role === 'error'
                ? 'bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C]'
                : 'bg-white border-[#E2E8F0] mr-4 text-[#0F172A]'
            }`}
          >
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#64748B] mb-1">
              {msg.role === 'user'
                ? 'Engineer'
                : msg.role === 'error'
                ? 'Error'
                : 'Automation Copilot'}
            </div>

            {msg.images && msg.images.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mb-2">
                {msg.images.map((img) => (
                  <div
                    key={img.id}
                    className="border border-[#CBD5E1] rounded overflow-hidden bg-white w-28"
                  >
                    <img
                      src={img.dataUrl}
                      alt={img.label}
                      className="w-full h-16 object-cover"
                    />
                    <div className="px-1.5 py-0.5 text-[10px] font-mono text-[#475569] truncate">
                      {img.label}
                    </div>
                  </div>
                ))}
              </div>
            )}

            <p className="whitespace-pre-wrap">{msg.text}</p>

            {msg.proposal && (
              <div className="mt-2.5 pt-2.5 border-t border-[#E2E8F0] space-y-2">
                <div className="text-[11px] font-semibold text-[#0265B8] flex items-center gap-1.5">
                  <Wrench className="w-3.5 h-3.5" />
                  <span>{msg.proposal.summary || 'Blueprint siap diterapkan ke Workspace'}</span>
                </div>
                <div className="flex flex-wrap gap-1.5 text-[10px] font-mono text-[#334155]">
                  {msg.proposal.programBlocks && (
                    <span className="px-1.5 py-0.5 bg-[#F8FAFC] border border-[#CBD5E1] rounded">
                      {msg.proposal.programBlocks.reduce((acc, b) => acc + b.rungs.length, 0)} Rungs
                    </span>
                  )}
                  {msg.proposal.labels && (
                    <span className="px-1.5 py-0.5 bg-[#F8FAFC] border border-[#CBD5E1] rounded">
                      {msg.proposal.labels.length} FX5U Pins
                    </span>
                  )}
                  {(msg.proposal.customFactoryScene || msg.proposal.factoryExtensionId) && (
                    <span className="px-1.5 py-0.5 bg-[#F8FAFC] border border-[#CBD5E1] rounded">
                      3D:{' '}
                      {msg.proposal.customFactoryScene
                        ? `${msg.proposal.customFactoryScene.name} (${msg.proposal.customFactoryScene.environmentMode || 'custom'})`
                        : msg.proposal.factoryExtensionId}
                    </span>
                  )}
                </div>

                {msg.proposal.validationReport && (
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap gap-1 text-[10px] font-mono">
                      <span
                        className={`px-1.5 py-0.5 rounded border ${
                          msg.proposal.validationReport.ladderValid
                            ? 'bg-[#F0FDF4] text-[#15803D] border-[#BBF7D0]'
                            : 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]'
                        }`}
                      >
                        Ladder: {msg.proposal.validationReport.ladderValid ? 'VALID' : 'ERROR'}
                      </span>
                      <span
                        className={`px-1.5 py-0.5 rounded border ${
                          msg.proposal.validationReport.pinBindingValid
                            ? 'bg-[#F0FDF4] text-[#15803D] border-[#BBF7D0]'
                            : 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]'
                        }`}
                      >
                        Pins: {msg.proposal.validationReport.pinBindingValid ? 'VALID' : 'ERROR'}
                      </span>
                      <span
                        className={`px-1.5 py-0.5 rounded border ${
                          msg.proposal.validationReport.factory3dValid
                            ? 'bg-[#F0FDF4] text-[#15803D] border-[#BBF7D0]'
                            : 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]'
                        }`}
                      >
                        3D Graph: {msg.proposal.validationReport.factory3dValid ? 'VALID' : 'ERROR'}
                      </span>
                    </div>

                    {msg.proposal.validationReport.graphSummary && (
                      <div className="text-[10px] font-mono text-[#475569] bg-[#F8FAFC] border border-[#E2E8F0] rounded px-2 py-1">
                        Topology ({msg.proposal.validationReport.graphSummary.environmentMode}):{' '}
                        {msg.proposal.validationReport.graphSummary.ioSummary.join(' · ')}
                      </div>
                    )}

                    {msg.proposal.validationReport.issues.length > 0 && (
                      <ul className="text-[10px] space-y-0.5 bg-[#FFFBEB] border border-[#FDE68A] rounded p-1.5 text-[#92400E]">
                        {msg.proposal.validationReport.issues.slice(0, 4).map((iss, idx) => (
                          <li key={idx} className={iss.severity === 'error' ? 'text-[#B91C1C] font-medium' : ''}>
                            [{iss.layer.toUpperCase()}] {iss.message}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => handleApplyMessageProposal(msg.id, msg.proposal!)}
                  className={`w-full py-1.5 px-3 rounded text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                    msg.applied
                      ? 'bg-[#16A34A] text-white'
                      : 'bg-[#0265B8] hover:bg-[#014E8F] text-white'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>
                    {msg.applied
                      ? 'Diterapkan ke Ladder, PLC & Factory 3D'
                      : 'Apply to Workspace (Ladder + PLC + 3D)'}
                  </span>
                </button>
              </div>
            )}
          </div>
        ))}

        {loading && (
          <div className="bg-white border border-[#E2E8F0] rounded-md p-3 mr-4 flex items-center gap-2 text-xs text-[#475569]">
            <Loader2 className="w-4 h-4 animate-spin text-[#0265B8]" />
            <span>Merancang Ladder, mapping pin FX5U & simulasi 3D Factory I/O...</span>
          </div>
        )}
      </div>

      {/* Screen Capture & Image Attachment Strip */}
      <div className="px-3 py-2 bg-[#F8FAFC] border-t border-[#E2E8F0] space-y-2 shrink-0">
        {attachments.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {attachments.map((att) => (
              <div
                key={att.id}
                className="relative border border-[#93C5FD] bg-white rounded overflow-hidden w-24"
              >
                <img src={att.dataUrl} alt={att.label} className="w-full h-14 object-cover" />
                <button
                  type="button"
                  onClick={() => setAttachments((prev) => prev.filter((a) => a.id !== att.id))}
                  className="absolute top-0.5 right-0.5 bg-[#0F172A]/80 text-white rounded p-0.5 cursor-pointer"
                  title="Remove attachment"
                >
                  <X className="w-3 h-3" />
                </button>
                <div className="px-1 py-0.5 text-[9px] font-mono text-[#334155] truncate">
                  {att.label}
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            onClick={handleCaptureLadder}
            className="px-2 py-1 text-[11px] font-medium bg-white hover:bg-[#EFF6FF] text-[#0F172A] border border-[#CBD5E1] rounded inline-flex items-center gap-1 cursor-pointer"
            title="Capture current Ladder diagram PNG"
          >
            <Camera className="w-3 h-3 text-[#0265B8]" />
            <span>Ladder</span>
          </button>
          <button
            type="button"
            onClick={handleCaptureFactory3d}
            className="px-2 py-1 text-[11px] font-medium bg-white hover:bg-[#EFF6FF] text-[#0F172A] border border-[#CBD5E1] rounded inline-flex items-center gap-1 cursor-pointer"
            title="Capture 3D Factory I/O viewport PNG"
          >
            <Factory className="w-3 h-3 text-[#0265B8]" />
            <span>Factory 3D</span>
          </button>
          <button
            type="button"
            onClick={handleCapturePlc3d}
            className="px-2 py-1 text-[11px] font-medium bg-white hover:bg-[#EFF6FF] text-[#0F172A] border border-[#CBD5E1] rounded inline-flex items-center gap-1 cursor-pointer"
            title="Capture 3D Mitsubishi FX5U PLC viewport PNG"
          >
            <Cpu className="w-3 h-3 text-[#0265B8]" />
            <span>PLC 3D</span>
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="px-2 py-1 text-[11px] font-medium bg-white hover:bg-[#EFF6FF] text-[#0F172A] border border-[#CBD5E1] rounded inline-flex items-center gap-1 cursor-pointer"
            title="Upload PNG/JPEG diagram or screenshot"
          >
            <ImagePlus className="w-3 h-3 text-[#0265B8]" />
            <span>Upload</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            multiple
            onChange={handleFileUpload}
            className="hidden"
          />
        </div>

        {/* Prompt Input */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSend();
          }}
          className="flex items-end gap-2"
        >
          <textarea
            rows={2}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSend();
              }
            }}
            placeholder="Minta Copilot buatkan Ladder, setup terminal FX5U, atau rancang 3D Factory I/O..."
            className="flex-1 resize-none px-2.5 py-2 text-xs bg-white border border-[#CBD5E1] rounded focus:outline-none focus:border-[#0265B8]"
          />
          <button
            type="submit"
            disabled={loading || (!input.trim() && attachments.length === 0)}
            className="px-3 py-2 bg-[#0265B8] hover:bg-[#014E8F] disabled:opacity-50 text-white rounded text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0 h-9"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Kirim</span>
          </button>
        </form>
      </div>
    </div>
  );
};
