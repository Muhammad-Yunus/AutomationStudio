import type {
  LadderChainItem,
  LadderInstructionNode,
  LadderProgramBlock,
  SymbolicLabel,
} from './ladderTypes.ts';
import type { PlcHardwareProfile } from './plcProfiles.ts';
import { BUILTIN_PLC_PROFILES } from './plcProfiles.ts';
import { isValidDeviceAddress, PlcRuntimeEngine, verifyLadderProgram } from './plcEngine.ts';
import {
  deriveIoTagsFromCustomScene,
  FACTORY_COMPONENT_CATALOG,
  type CustomFactorySceneSpec,
} from '../factory/factoryKnowledgeGraph.ts';
import type { FactoryIoTagSpec } from '../factory/factoryTypes.ts';

export interface CopilotProposalInput {
  summary?: string;
  projectName?: string;
  factoryExtensionId?: string;
  customFactoryScene?: CustomFactorySceneSpec | null;
  labels?: SymbolicLabel[];
  programBlocks?: LadderProgramBlock[];
}

export interface ValidationIssue {
  layer: 'ladder' | 'pins' | 'factory3d';
  severity: 'error' | 'warning';
  message: string;
}

export interface CopilotValidationReport {
  valid: boolean;
  ladderValid: boolean;
  pinBindingValid: boolean;
  factory3dValid: boolean;
  issues: ValidationIssue[];
  graphSummary?: {
    environmentMode: string;
    nodeCount: number;
    edgeCount: number;
    ioSummary: string[];
  };
}

export interface BuiltinPlantMetadata {
  id: string;
  name: string;
  ioTags: FactoryIoTagSpec[];
}

const OUTPUT_OR_ACTION_OPCODES = new Set([
  'OUT',
  'SET',
  'RST',
  'ZRST',
  'PLS',
  'PLF',
  'ALT',
  'FF',
  'BSET',
  'BRST',
  'TON',
  'TONH',
  'TOF',
  'TP',
  'TONR',
  'CTU',
  'CTD',
  'CTUD',
  'DHSC',
  'MOV',
  'DMOV',
  'CML',
  'BMOV',
  'FMOV',
  'XCH',
  'SWAP',
  'ROR',
  'ROL',
  'SFR',
  'SFL',
  'SFTL',
  'SFTR',
  'WSFR',
  'BCD',
  'BIN',
  'DECO',
  'ENCO',
  'ADD',
  'SUB',
  'MUL',
  'DIV',
  'MOD',
  'MIN',
  'MAX',
  'INC',
  'DEC',
  'NEG',
  'ABS',
  'SUM',
  'MEAN',
  'LIMIT',
  'WAND',
  'WOR',
  'WXOR',
  'CMP',
  'ZCP',
  'SCL',
  'SCL2',
  'RAMP',
  'PID',
  'RD3A',
  'WR3A',
  'SPD',
  'PLSY',
  'PLSR',
  'PWM',
  'DRVI',
  'DRVA',
  'ZRN',
  'MTR',
  'ADPRW',
  'IVCK',
  'IVDR',
  'SPSOCSND',
  'SPSOCRCV',
  'CCLINK',
  'MCR',
  'MC',
  'STOP',
  'CUSTOM',
]);

function flattenChainNodes(chain: LadderChainItem[]): LadderInstructionNode[] {
  const out: LadderInstructionNode[] = [];
  for (const item of chain) {
    if (item.kind === 'parallel') {
      for (const br of item.branches) {
        out.push(...flattenChainNodes(br));
      }
    } else {
      out.push(item);
    }
  }
  return out;
}

export function detectPureButtonLampIntent(userMessage: string): boolean {
  const lower = userMessage.toLowerCase();
  const asksButton = /\b(button|pushbutton|tombol|pb)\b/.test(lower);
  const asksLamp = /\b(lamp|lampu|indicator|indikator|led|pilot)\b/.test(lower);
  const explicitOnly =
    /\b(hanya|only|cuma|aja|saja|tanpa\s+conveyor|no\s+conveyor|tanpa\s+motor|no\s+motor)\b/.test(
      lower
    );
  const mentionsProcessMachine =
    /\b(conveyor|motor|dosing|tank|tangki|botol|bottle|sorting|reject|stamping|press|rotary|pick|gantry|vfd)\b/.test(
      lower
    );
  return asksButton && asksLamp && (explicitOnly || !mentionsProcessMachine);
}

export function validateCopilotProposal(params: {
  proposal: CopilotProposalInput | null;
  userMessage?: string;
  builtinPlants: BuiltinPlantMetadata[];
  plcProfile?: PlcHardwareProfile;
}): CopilotValidationReport {
  const { proposal, userMessage = '', builtinPlants, plcProfile = BUILTIN_PLC_PROFILES[0] } = params;
  const issues: ValidationIssue[] = [];

  if (!proposal) {
    return {
      valid: true,
      ladderValid: true,
      pinBindingValid: true,
      factory3dValid: true,
      issues: [],
    };
  }

  const blocks = proposal.programBlocks || [];
  const labels = proposal.labels || [];
  const customScene = proposal.customFactoryScene || null;
  const rawFactoryId = (proposal.factoryExtensionId || '').trim();

  // =========================================================================
  // 1. LADDER DESIGN VALIDATION
  // =========================================================================
  if (blocks.length === 0) {
    issues.push({
      layer: 'ladder',
      severity: 'error',
      message: 'Program blocks kosong: minimal 1 program block (MAIN_OB1) wajib dibuat.',
    });
  } else {
    const nonEmptyRungs = blocks.reduce(
      (sum, b) => sum + b.rungs.filter((r) => r.chain.length > 0).length,
      0
    );
    if (nonEmptyRungs === 0) {
      issues.push({
        layer: 'ladder',
        severity: 'error',
        message: 'Tidak ada rung aktif di program Ladder.',
      });
    }

    const diags = verifyLadderProgram(blocks, plcProfile);
    for (const d of diags) {
      if (d.severity === 'error') {
        issues.push({
          layer: 'ladder',
          severity: 'error',
          message: d.message,
        });
      } else if (d.severity === 'warning' && d.message.includes('Double-coil')) {
        issues.push({
          layer: 'ladder',
          severity: 'error',
          message: d.message,
        });
      }
    }

    for (const blk of blocks) {
      for (const rung of blk.rungs) {
        if (rung.chain.length === 0) continue;
        const nodes = flattenChainNodes(rung.chain);
        const hasAction = nodes.some((n) => OUTPUT_OR_ACTION_OPCODES.has(n.opcode));
        if (!hasAction) {
          issues.push({
            layer: 'ladder',
            severity: 'error',
            message: `Network ${rung.number} (${blk.name}) tidak memiliki instruksi output/coil/timer/data.`,
          });
        }

        // NC polarity check for stop/estop contacts driving normal coils
        const outAddrs = nodes
          .filter((n) => n.opcode === 'OUT' || n.opcode === 'SET')
          .map((n) => n.address.trim().toUpperCase());
        const isStopResetOrAlarmRung =
          nodes.some((n) => ['RST', 'ZRST', 'ZRN', 'FMOV', 'STOP'].includes(n.opcode)) ||
          outAddrs.some((addr) => {
            const lbl = labels.find((l) => l.address.trim().toUpperCase() === addr);
            const tagText = `${lbl?.tagName || ''} ${lbl?.pinBinding || ''} ${lbl?.description || ''}`.toLowerCase();
            return /fault|alarm|red|trip|error/.test(tagText);
          });

        if (!isStopResetOrAlarmRung) {
          for (const n of nodes) {
            const addr = n.address.trim().toUpperCase();
            const lbl = labels.find((l) => l.address.trim().toUpperCase() === addr);
            const kgNode = customScene?.knowledgeGraph?.nodes.find(
              (kn) => kn.plcAddress.trim().toUpperCase() === addr
            );
            const isNcStopOrEstop =
              Boolean(kgNode?.normallyClosed) ||
              kgNode?.componentType === 'pushbutton_nc' ||
              kgNode?.componentType === 'estop_mushroom' ||
              /plant_stop|estop|e-stop|\(nc\)/.test(
                `${lbl?.tagName || ''} ${lbl?.pinBinding || ''} ${lbl?.description || ''}`.toLowerCase()
              );
            if (isNcStopOrEstop && n.opcode === 'LDI') {
              issues.push({
                layer: 'ladder',
                severity: 'error',
                message: `Kesalahan polaritas NC pada Network ${rung.number}: ${addr} bertipe NC (1=Idle/Safe), harus memakai kontak NO (LD) agar rung tidak terputus saat idle.`,
              });
            }

            const isThermalOl =
              kgNode?.componentType === 'thermal_overload' ||
              /thermal_ol|ol_fault|overload/.test(
                `${lbl?.tagName || ''} ${lbl?.pinBinding || ''} ${lbl?.description || ''}`.toLowerCase()
              );
            if (isThermalOl && n.opcode === 'LD') {
              issues.push({
                layer: 'ladder',
                severity: 'error',
                message: `Kesalahan polaritas Overload pada Network ${rung.number}: ${addr} aktif HIGH saat trip (0=Healthy), gunakan kontak NC (LDI) untuk interlock motor.`,
              });
            }
          }
        }
      }
    }

    // Dry-run PLC scan execution sanity check
    try {
      const testEngine = new PlcRuntimeEngine();
      testEngine.stepScan(blocks, 35);
    } catch (err) {
      issues.push({
        layer: 'ladder',
        severity: 'error',
        message: `Simulasi scan cycle PLC gagal: ${err instanceof Error ? err.message : String(err)}`,
      });
    }
  }

  // =========================================================================
  // 2. RESOLVE TARGET 3D FACTORY I/O SCENE & TAGS
  // =========================================================================
  let resolvedTargetTags: FactoryIoTagSpec[] = [];
  let matchedBuiltin: BuiltinPlantMetadata | undefined;

  if (customScene) {
    resolvedTargetTags = deriveIoTagsFromCustomScene(customScene);
  } else if (rawFactoryId && rawFactoryId !== 'custom') {
    matchedBuiltin = builtinPlants.find((p) => p.id === rawFactoryId);
    if (!matchedBuiltin) {
      issues.push({
        layer: 'factory3d',
        severity: 'error',
        message: `factoryExtensionId "${rawFactoryId}" tidak ditemukan di registry 3D Factory I/O. Gunakan "custom" dengan customFactoryScene atau ID built-in yang valid.`,
      });
    } else {
      resolvedTargetTags = matchedBuiltin.ioTags;
    }
  } else if (rawFactoryId === 'custom' && !customScene) {
    issues.push({
      layer: 'factory3d',
      severity: 'error',
      message: 'factoryExtensionId="custom" dipilih tetapi customFactoryScene kosong.',
    });
  } else {
    issues.push({
      layer: 'factory3d',
      severity: 'error',
      message: 'factoryExtensionId tidak ditentukan pada rancangan Copilot.',
    });
  }

  // =========================================================================
  // 3. PIN ASSIGNMENT & TAG BINDING VALIDATION
  // =========================================================================
  const usedPhysicalAddrs = new Set<string>();
  const usedOutputs = new Set<string>();
  for (const blk of blocks) {
    for (const rung of blk.rungs) {
      for (const n of flattenChainNodes(rung.chain)) {
        const candidates = [n.address, n.operand2, n.operand3].filter(
          (v): v is string => Boolean(v && v.trim())
        );
        for (const rawAddr of candidates) {
          const addr = rawAddr.trim().toUpperCase();
          if (/^(X|Y)[0-7]{1,2}$/.test(addr) || /^(X|Y)1[0-7]$/.test(addr) || /^(I|Q)\d+\.\d+$/.test(addr)) {
            usedPhysicalAddrs.add(addr);
            if (addr.startsWith(plcProfile.outputPrefix)) {
              usedOutputs.add(addr);
            }
          }
          if (
            !['INV', 'MEP', 'MEF', 'SM_ON', 'SM_INIT', 'SM_CLK', 'STOP'].includes(n.opcode) &&
            !isValidDeviceAddress(addr, plcProfile)
          ) {
            issues.push({
              layer: 'pins',
              severity: 'error',
              message: `Alamat "${addr}" tidak valid untuk profil PLC ${plcProfile.name}.`,
            });
          }
        }
      }
    }
  }

  if (usedOutputs.size === 0 && blocks.length > 0) {
    issues.push({
      layer: 'ladder',
      severity: 'warning',
      message: 'Tidak ada output fisik (Y*) yang dikendalikan oleh Ladder.',
    });
  }

  const labelByAddr = new Map<string, SymbolicLabel>();
  const seenPinBindings = new Map<string, string>();
  for (const lbl of labels) {
    const addr = lbl.address.trim().toUpperCase();
    if (labelByAddr.has(addr)) {
      issues.push({
        layer: 'pins',
        severity: 'error',
        message: `Konflik pin assignment: alamat ${addr} didefinisikan ganda pada tabel labels.`,
      });
    }
    labelByAddr.set(addr, lbl);

    if (lbl.pinBinding) {
      const prevAddr = seenPinBindings.get(lbl.pinBinding);
      if (prevAddr && prevAddr !== addr) {
        issues.push({
          layer: 'pins',
          severity: 'error',
          message: `Konflik Factory I/O tag "${lbl.pinBinding}": di-bind ke ${prevAddr} dan ${addr} sekaligus.`,
        });
      }
      seenPinBindings.set(lbl.pinBinding, addr);
    }
  }

  for (const addr of usedPhysicalAddrs) {
    const lbl = labelByAddr.get(addr);
    if (!lbl) {
      issues.push({
        layer: 'pins',
        severity: 'error',
        message: `Pin fisik ${addr} dipakai di Ladder tetapi belum terdaftar di tabel pin/labels PLC.`,
      });
      continue;
    }
    if (resolvedTargetTags.length > 0) {
      const boundByName = lbl.pinBinding
        ? resolvedTargetTags.some((t) => t.tag === lbl.pinBinding)
        : false;
      const boundByAddr = resolvedTargetTags.some(
        (t) => t.defaultAddress.toUpperCase() === addr
      );
      if (!boundByName && !boundByAddr) {
        issues.push({
          layer: 'pins',
          severity: 'error',
          message: `Pin ${addr} (${lbl.tagName}) dengan binding "${lbl.pinBinding || '-'}" tidak ada pada 3D Factory I/O scene terpilih.`,
        });
      }
    }
  }

  // =========================================================================
  // 4. 3D KNOWLEDGE GRAPH & HARDWARE ALIGNMENT VALIDATION
  // =========================================================================
  let graphSummary: CopilotValidationReport['graphSummary'];
  const pureButtonLampRequested = detectPureButtonLampIntent(userMessage);

  if (pureButtonLampRequested && (!customScene || customScene.environmentMode !== 'discrete_panel')) {
    issues.push({
      layer: 'factory3d',
      severity: 'error',
      message:
        'Permintaan pengguna hanya membutuhkan Pushbutton & Lampu (tanpa conveyor/motor). Wajib menggunakan customFactoryScene dengan environmentMode="discrete_panel".',
    });
  }

  if (customScene) {
    const kg = customScene.knowledgeGraph;
    if (kg && kg.nodes.length > 0) {
      const nodeIds = new Set<string>();
      const nodeByAddr = new Map<string, string>();
      const forbiddenForPanel = new Set([
        'conveyor_belt',
        'motor_3phase',
        'dosing_tank',
        'fill_head',
        'reject_pusher',
        'vision_camera',
        'stamping_press',
        'process_tank',
      ]);

      for (const node of kg.nodes) {
        if (nodeIds.has(node.id)) {
          issues.push({
            layer: 'factory3d',
            severity: 'error',
            message: `Knowledge Graph memiliki node id duplikat "${node.id}".`,
          });
        }
        nodeIds.add(node.id);

        const cat = FACTORY_COMPONENT_CATALOG[node.componentType];
        const addr = node.plcAddress.trim().toUpperCase();
        if (!cat) {
          issues.push({
            layer: 'factory3d',
            severity: 'error',
            message: `Tipe komponen 3D "${node.componentType}" tidak dikenal.`,
          });
          continue;
        }

        if (nodeByAddr.has(addr)) {
          issues.push({
            layer: 'pins',
            severity: 'error',
            message: `Pin ${addr} dipakai oleh lebih dari satu komponen 3D (${nodeByAddr.get(addr)} dan ${node.ioTag}).`,
          });
        }
        nodeByAddr.set(addr, node.ioTag);

        if (cat.direction === 'SENSOR_OUT_TO_PLC_IN' && !addr.startsWith(plcProfile.inputPrefix)) {
          issues.push({
            layer: 'pins',
            severity: 'error',
            message: `Komponen input/sensor "${node.label}" (${node.componentType}) harus di-assign ke terminal Input (${plcProfile.inputPrefix}*), bukan ${addr}.`,
          });
        }
        if (cat.direction === 'PLC_OUT_TO_ACTUATOR_IN' && !addr.startsWith(plcProfile.outputPrefix)) {
          issues.push({
            layer: 'pins',
            severity: 'error',
            message: `Komponen aktuator/lampu "${node.label}" (${node.componentType}) harus di-assign ke terminal Output (${plcProfile.outputPrefix}*), bukan ${addr}.`,
          });
        }
        if (cat.direction === 'PLC_REG_TO_DRIVE' && !addr.startsWith(plcProfile.registerPrefix)) {
          issues.push({
            layer: 'pins',
            severity: 'error',
            message: `Komponen drive "${node.label}" harus di-assign ke register (${plcProfile.registerPrefix}*), bukan ${addr}.`,
          });
        }

        if (
          (kg.environmentMode === 'discrete_panel' || pureButtonLampRequested) &&
          forbiddenForPanel.has(node.componentType)
        ) {
          issues.push({
            layer: 'factory3d',
            severity: 'error',
            message: `Komponen "${node.componentType}" (${node.label}) tidak boleh muncul pada mode discrete_panel / scene khusus tombol & lampu.`,
          });
        }

        // Verify 3D component is actually wired in Ladder or labels
        if (!usedPhysicalAddrs.has(addr) && cat.direction !== 'PLC_REG_TO_DRIVE') {
          issues.push({
            layer: 'factory3d',
            severity: 'warning',
            message: `Komponen 3D "${node.label}" (${addr}) belum direferensikan oleh rung Ladder manapun.`,
          });
        }
      }

      for (const edge of kg.edges) {
        const fromOk = edge.fromNodeId === 'PLC_FX5U' || nodeIds.has(edge.fromNodeId);
        const toOk = edge.toNodeId === 'PLC_FX5U' || nodeIds.has(edge.toNodeId);
        if (!fromOk || !toOk) {
          issues.push({
            layer: 'factory3d',
            severity: 'error',
            message: `Knowledge Graph edge (${edge.fromNodeId} -> ${edge.toNodeId}) mereferensikan node yang tidak ada.`,
          });
        }
      }

      graphSummary = {
        environmentMode: kg.environmentMode,
        nodeCount: kg.nodes.length,
        edgeCount: kg.edges.length,
        ioSummary: kg.nodes.map((n) => `${n.plcAddress}:${n.componentType}(${n.ioTag})`),
      };
    } else if (pureButtonLampRequested) {
      issues.push({
        layer: 'factory3d',
        severity: 'error',
        message: 'Scene button & lampu wajib menyertakan knowledgeGraph dengan node tombol dan lampu.',
      });
    }
  } else if (matchedBuiltin) {
    graphSummary = {
      environmentMode: matchedBuiltin.id,
      nodeCount: matchedBuiltin.ioTags.length,
      edgeCount: matchedBuiltin.ioTags.length,
      ioSummary: matchedBuiltin.ioTags.slice(0, 8).map((t) => `${t.defaultAddress}:${t.tag}`),
    };
  }

  const ladderValid = !issues.some((i) => i.layer === 'ladder' && i.severity === 'error');
  const pinBindingValid = !issues.some((i) => i.layer === 'pins' && i.severity === 'error');
  const factory3dValid = !issues.some((i) => i.layer === 'factory3d' && i.severity === 'error');

  return {
    valid: ladderValid && pinBindingValid && factory3dValid,
    ladderValid,
    pinBindingValid,
    factory3dValid,
    issues,
    graphSummary,
  };
}
