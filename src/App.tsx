import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Blocks,
  Check,
  ChevronDown,
  ChevronUp,
  Cpu,
  Download,
  FolderTree,
  Layers,
  Menu,
  PanelRight,
  Play,
  Plus,
  RotateCcw,
  Save,
  Search,
  Square,
  User,
  Zap,
  AlertTriangle,
  Columns2,
  Rows2,
  Sparkles,
} from 'lucide-react';
import {
  BUILTIN_PLC_PROFILES,
  findPinByAddress,
  getPlcProfileById,
  translateAddressBetweenProfiles,
  type PlcHardwareProfile,
} from './engine/plcProfiles.ts';
import type {
  CompilerDiagnostic,
  CustomInstructionDef,
  InstructionOpcode,
  LadderChainItem,
  LadderInstructionNode,
  LadderProgramBlock,
  PlcRuntimeSnapshot,
  SymbolicLabel,
} from './engine/ladderTypes.ts';
import { INSTRUCTION_LIBRARY, getInstructionMeta } from './engine/instructionRegistry.ts';
import { PlcRuntimeEngine, verifyLadderProgram } from './engine/plcEngine.ts';
import { createDefaultProject, type AutomationProjectData } from './engine/defaultProject.ts';
import { getFactoryExtensionById, listFactoryExtensions, registerFactoryExtension } from './factory/factoryRegistry.ts';
import { buildCustomFactoryExtension } from './factory/customSceneFactory.ts';
import type { FactoryPlantTelemetry } from './factory/factoryTypes.ts';
import { Plc3DViewport, type PlcCameraPresetKey } from './components/Plc3DViewport.tsx';
import { Factory3DViewport } from './components/Factory3DViewport.tsx';
import { LadderCanvas } from './components/LadderCanvas.tsx';
import { InspectorSidebar } from './components/InspectorSidebar.tsx';
import { AuthProjectModal, type AuthUserInfo, type SavedProjectSummary } from './components/AuthProjectModal.tsx';
import { CustomBuilderModal } from './components/CustomBuilderModal.tsx';
import { AiCopilotModal, type CopilotProposal } from './components/AiCopilotModal.tsx';
import { AutomationStudioLogo } from './components/AutomationStudioLogo.tsx';
import { WorkspaceHub } from './components/WorkspaceHub.tsx';
import type { PresetProjectSpec } from './engine/presetProjects.ts';

export default function App() {
  const initialProject = useMemo(() => createDefaultProject(), []);
  const [activeView, setActiveView] = useState<'hub' | 'ide'>('hub');
  const [project, setProject] = useState<AutomationProjectData>(initialProject);
  const [activeBlockId, setActiveBlockId] = useState<string>(initialProject.programBlocks[0].id);
  const [selectedRungId, setSelectedRungId] = useState<string | null>(initialProject.programBlocks[0].rungs[0].id);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [selectedAddress, setSelectedAddress] = useState<string>('X2');

  // Custom PLC profiles & factory extensions
  const [customProfiles, setCustomProfiles] = useState<PlcHardwareProfile[]>([]);
  const allPlcProfiles = useMemo(() => [...BUILTIN_PLC_PROFILES, ...customProfiles], [customProfiles]);
  const activeProfile = useMemo(
    () => getPlcProfileById(project.plcModelId, customProfiles),
    [project.plcModelId, customProfiles]
  );

  const [customFactoryVersion, setCustomFactoryVersion] = useState(0);
  const factoryExtensions = useMemo(() => listFactoryExtensions(), [customFactoryVersion]);
  const activeFactoryExt = useMemo(
    () => getFactoryExtensionById(project.factoryExtensionId),
    [project.factoryExtensionId, customFactoryVersion]
  );

  // IDE Layout & Viewport State (responsive)
  const [leftTab, setLeftTab] = useState<'toolbox' | 'explorer' | 'extensions'>('toolbox');
  const [showLeftSidebar, setShowLeftSidebar] = useState(true);
  const [showRightSidebar, setShowRightSidebar] = useState(true);
  const [splitMode, setSplitMode] = useState<'side-by-side' | 'top-bottom'>('side-by-side');
  const [show3DView, setShow3DView] = useState(true);
  const [view3DMode, setView3DMode] = useState<'dual' | 'factory' | 'plc'>('dual');
  const [bottomTab, setBottomTab] = useState<'output' | 'watch'>('output');
  const [bottomCollapsed, setBottomCollapsed] = useState(false);
  const [toolboxSearch, setToolboxSearch] = useState('');
  const [toolboxCategory, setToolboxCategory] = useState<'all' | 'contacts' | 'coils' | 'timers' | 'math' | 'data' | 'fx5u'>('all');
  const [openMenu, setOpenMenu] = useState<string | null>(null);

  // 3D Camera Presets & Plant Triggers
  const [factoryCamPreset, setFactoryCamPreset] = useState<string>('plant');
  const [factoryPresetTick, setFactoryPresetTick] = useState(0);
  const [plcCamPreset, setPlcCamPreset] = useState<PlcCameraPresetKey>('iso');
  const [plcPresetTick, setPlcPresetTick] = useState(0);
  const [spawnTrigger, setSpawnTrigger] = useState(0);
  const [resetPlantTrigger, setResetPlantTrigger] = useState(0);
  const [telemetry, setTelemetry] = useState<FactoryPlantTelemetry>({
    sortedCount: 0,
    rejectedCount: 0,
    dosedCount: 0,
    activeItems: 2,
    conveyorSpeedHz: 0,
  });

  // PLC Engine & Real-time Scan Loop
  const engineRef = useRef<PlcRuntimeEngine>(new PlcRuntimeEngine());
  const projectRef = useRef(project);
  projectRef.current = project;

  const [monitoring, setMonitoring] = useState(true);
  const [plcRunning, setPlcRunning] = useState(true);
  const [snapshot, setSnapshot] = useState<PlcRuntimeSnapshot>(() => engineRef.current.getSnapshot());
  const [diagnostics, setDiagnostics] = useState<CompilerDiagnostic[]>(() =>
    verifyLadderProgram(initialProject.programBlocks, BUILTIN_PLC_PROFILES[0], initialProject.customInstructions)
  );

  // Auth & SQLite Projects (Bearer token strictly in React memory)
  const [authUser, setAuthUser] = useState<AuthUserInfo | null>(null);
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [savedProjects, setSavedProjects] = useState<SavedProjectSummary[]>([]);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalTab, setAuthModalTab] = useState<'auth' | 'projects'>('auth');
  const [customModalMode, setCustomModalMode] = useState<'instruction' | 'plc' | null>(null);
  const [aiCopilotOpen, setAiCopilotOpen] = useState(false);

  // Build canonical Factory I/O tag -> active PLC address map from labels + active hardware profile
  const tagMap = useMemo(() => {
    const map: Record<string, string> = {};
    const aliasFallback: Record<string, string> = {
      Conveyor_Drive_M1: 'Conveyor_Belt_M1',
      Fill_Head_Valve_Y1: 'Dosing_Solenoid_Y1',
      Reject_Arm_Y2: 'Pneumatic_Sorter_Y2',
      Bottle_Fill_Sensor: 'PhotoEye_Dosing_A',
      Cap_Defect_Sensor: 'PhotoEye_Reject_B',
      Bottle_Exit_Count: 'PhotoEye_Exit_Count',
    };
    for (const io of activeFactoryExt.ioTags) {
      const directLabel = project.labels.find((l) => l.pinBinding === io.tag);
      if (directLabel) {
        map[io.tag] = directLabel.address.toUpperCase();
        continue;
      }
      const aliasTag = aliasFallback[io.tag];
      const aliasLabel = aliasTag ? project.labels.find((l) => l.pinBinding === aliasTag) : undefined;
      if (aliasLabel) {
        map[io.tag] = aliasLabel.address.toUpperCase();
        continue;
      }
      map[io.tag] = translateAddressBetweenProfiles(
        io.defaultAddress,
        BUILTIN_PLC_PROFILES[0],
        activeProfile
      );
    }
    return map;
  }, [activeFactoryExt, project.labels, activeProfile]);

  useEffect(() => {
    const safetyAddresses: string[] = [];
    for (const io of activeFactoryExt.ioTags) {
      if (io.direction !== 'SENSOR_OUT_TO_PLC_IN') continue;
      const addr = tagMap[io.tag];
      const lbl = project.labels.find((l) => l.address.toUpperCase() === (addr || '').toUpperCase());
      const descLower = `${io.tag} ${io.description} ${lbl?.tagName || ''} ${lbl?.description || ''}`.toLowerCase();
      if (
        io.normallyClosed ||
        io.tag === 'Plant_Stop_PB' ||
        io.tag === 'Safety_EStop_Loop' ||
        /\bnc\b|e-stop|estop|normally closed|1=idle|1=safe/.test(descLower)
      ) {
        if (addr && !safetyAddresses.includes(addr)) safetyAddresses.push(addr);
      }
    }
    const faultAddresses: string[] = [];
    if (tagMap['Alarm_Stack_Red']) faultAddresses.push(tagMap['Alarm_Stack_Red']);

    engineRef.current.configureIoAddresses({
      safetyAddresses,
      faultAddresses,
      defaultSpeedReg: tagMap['VFD_Speed_Reference'] || `${activeProfile.registerPrefix}10`,
    });
  }, [activeFactoryExt, tagMap, activeProfile, project.labels]);

  // Cyclic PLC scan loop (runs every 35ms when monitoring/running)
  useEffect(() => {
    engineRef.current.running = plcRunning;
    if (!monitoring) return;

    let last = performance.now();
    const timer = window.setInterval(() => {
      const now = performance.now();
      const dtMs = now - last;
      last = now;
      const snap = engineRef.current.stepScan(
        projectRef.current.programBlocks,
        dtMs,
        projectRef.current.customInstructions
      );
      setSnapshot(snap);
    }, 35);

    return () => window.clearInterval(timer);
  }, [monitoring, plcRunning]);

  // Fetch user's saved projects and custom PLC profiles on sign-in
  const refreshUserResources = useCallback(async (token: string) => {
    try {
      const [projRes, profRes] = await Promise.all([
        fetch('/api/projects', { headers: { Authorization: `Bearer ${token}` } }),
        fetch('/api/plc-profiles', { headers: { Authorization: `Bearer ${token}` } }),
      ]);
      if (projRes.ok) {
        const d = await projRes.json();
        setSavedProjects(d.projects || []);
      }
      if (profRes.ok) {
        const d = await profRes.json();
        if (Array.isArray(d.profiles)) {
          setCustomProfiles(d.profiles.map((p: { spec: PlcHardwareProfile }) => p.spec));
        }
      }
    } catch {
      // Non-fatal offline guard
    }
  }, []);

  // Handlers
  const activeBlock: LadderProgramBlock = useMemo(() => {
    return project.programBlocks.find((b) => b.id === activeBlockId) || project.programBlocks[0];
  }, [project.programBlocks, activeBlockId]);

  const selectedNodePair = useMemo(() => {
    if (!selectedNodeId) return null;
    for (const rung of activeBlock.rungs) {
      const findInChain = (chain: LadderChainItem[]): LadderInstructionNode | null => {
        for (const item of chain) {
          if (item.kind === 'parallel') {
            for (const b of item.branches) {
              const found = findInChain(b);
              if (found) return found;
            }
          } else if (item.id === selectedNodeId) {
            return item;
          }
        }
        return null;
      };
      const found = findInChain(rung.chain);
      if (found) return { rungId: rung.id, node: found };
    }
    return null;
  }, [activeBlock, selectedNodeId]);

  const handleVerify = useCallback(() => {
    const result = verifyLadderProgram(
      project.programBlocks,
      activeProfile,
      project.customInstructions
    );
    setDiagnostics(result);
    setBottomTab('output');
    setBottomCollapsed(false);
  }, [project.programBlocks, activeProfile, project.customInstructions]);

  const handleMomentaryPush = useCallback((address: string, durationMs = 260) => {
    engineRef.current.setInputBit(address, true, true);
    setSnapshot(engineRef.current.getSnapshot());
    window.setTimeout(() => {
      engineRef.current.clearForce(address);
      engineRef.current.setInputBit(address, false, false);
      setSnapshot(engineRef.current.getSnapshot());
    }, durationMs);
  }, []);

  // NC Pushbutton momentary pulse: 1 (Idle/Healthy) -> 0 (Pressed) -> 1 (Released)
  const handleMomentaryNcPush = useCallback((address: string, durationMs = 280) => {
    const norm = address.trim().toUpperCase();
    engineRef.current.setInputBit(norm, false, true);
    setSnapshot(engineRef.current.getSnapshot());
    window.setTimeout(() => {
      engineRef.current.clearForce(norm);
      engineRef.current.setInputBit(norm, true, false);
      setSnapshot(engineRef.current.getSnapshot());
    }, durationMs);
  }, []);

  const handleToggleInputBit = useCallback((address: string) => {
    const norm = address.trim().toUpperCase();
    const curr = Boolean(engineRef.current.bits[norm]);
    engineRef.current.setInputBit(norm, !curr, !curr);
    if (curr) engineRef.current.clearForce(norm);
    setSnapshot(engineRef.current.getSnapshot());
  }, []);

  const handleSensorUpdate = useCallback((address: string, active: boolean) => {
    const norm = address.trim().toUpperCase();
    if (engineRef.current.forcedInputs[norm] !== undefined) return;
    engineRef.current.setInputBit(norm, active, false);
  }, []);

  const handleAnalogUpdate = useCallback((address: string, value: number) => {
    engineRef.current.setRegister(address, value);
  }, []);

  const openProjectInIde = useCallback(
    (nextProject: AutomationProjectData) => {
      const targetProf = getPlcProfileById(nextProject.plcModelId, customProfiles);
      const targetExt = getFactoryExtensionById(nextProject.factoryExtensionId);
      const nextSafety: string[] = [];
      for (const io of targetExt.ioTags) {
        if (io.direction !== 'SENSOR_OUT_TO_PLC_IN') continue;
        const bound = nextProject.labels.find((l) => l.pinBinding === io.tag);
        const addr = (bound ? bound.address : translateAddressBetweenProfiles(io.defaultAddress, BUILTIN_PLC_PROFILES[0], targetProf)).toUpperCase();
        const descLower = `${io.tag} ${io.description} ${bound?.tagName || ''} ${bound?.description || ''}`.toLowerCase();
        if (
          io.normallyClosed ||
          io.tag === 'Plant_Stop_PB' ||
          io.tag === 'Safety_EStop_Loop' ||
          /\bnc\b|e-stop|estop|normally closed|1=idle|1=safe/.test(descLower)
        ) {
          if (!nextSafety.includes(addr)) nextSafety.push(addr);
        }
      }
      engineRef.current.configureIoAddresses({
        safetyAddresses: nextSafety,
        faultAddresses: [],
        defaultSpeedReg: `${targetProf.registerPrefix}10`,
      });
      engineRef.current.reset();
      setProject(nextProject);
      setActiveBlockId(nextProject.programBlocks[0]?.id || '');
      setSelectedRungId(nextProject.programBlocks[0]?.rungs[0]?.id || null);
      setSelectedNodeId(null);
      setSelectedAddress(targetProf.inputPins[0]?.address || 'X0');
      setFactoryCamPreset(targetExt.cameraPresets[0]?.id || 'plant');
      setFactoryPresetTick((t) => t + 1);
      setSnapshot(engineRef.current.getSnapshot());
      setDiagnostics(verifyLadderProgram(nextProject.programBlocks, targetProf, nextProject.customInstructions));
      setResetPlantTrigger((t) => t + 1);
      setActiveView('ide');
    },
    [customProfiles]
  );

  const handleDirectInputAction = useCallback(
    (address: string, mode: 'momentary_no' | 'momentary_nc' | 'toggle', pressed: boolean) => {
      const norm = address.trim().toUpperCase();
      if (mode === 'toggle') {
        if (pressed) handleToggleInputBit(norm);
        return;
      }
      if (mode === 'momentary_nc') {
        if (pressed) {
          engineRef.current.setInputBit(norm, false, true);
        } else {
          engineRef.current.clearForce(norm);
          engineRef.current.setInputBit(norm, true, false);
        }
      } else {
        if (pressed) {
          engineRef.current.setInputBit(norm, true, true);
        } else {
          engineRef.current.clearForce(norm);
          engineRef.current.setInputBit(norm, false, false);
        }
      }
      setSnapshot(engineRef.current.getSnapshot());
    },
    [handleToggleInputBit]
  );

  const handleApplyCopilotProposal = useCallback(
    (proposal: CopilotProposal) => {
      let nextFactoryId = project.factoryExtensionId;

      if (proposal.customFactoryScene) {
        const built = buildCustomFactoryExtension(proposal.customFactoryScene);
        registerFactoryExtension(built);
        nextFactoryId = built.id;
        setCustomFactoryVersion((v) => v + 1);
      } else if (proposal.factoryExtensionId && proposal.factoryExtensionId.trim().toLowerCase() !== 'custom') {
        const wanted = proposal.factoryExtensionId.trim().toLowerCase();
        const exts = listFactoryExtensions();
        const existing =
          exts.find((e) => e.id.toLowerCase() === wanted) ||
          exts.find((e) => wanted.startsWith(e.id.toLowerCase()) || e.name.toLowerCase() === wanted);
        if (existing) nextFactoryId = existing.id;
      }

      const nextLabels =
        proposal.labels && proposal.labels.length > 0 ? proposal.labels : project.labels;
      const nextBlocks =
        proposal.programBlocks && proposal.programBlocks.length > 0
          ? proposal.programBlocks
          : project.programBlocks;
      const nextProject: AutomationProjectData = {
        ...project,
        name: proposal.projectName || project.name,
        factoryExtensionId: nextFactoryId,
        labels: nextLabels,
        programBlocks: nextBlocks,
      };

      const targetExt = getFactoryExtensionById(nextFactoryId);
      const nextSafety: string[] = [];
      for (const io of targetExt.ioTags) {
        if (io.direction !== 'SENSOR_OUT_TO_PLC_IN') continue;
        const bound = nextLabels.find((l) => l.pinBinding === io.tag);
        const addr = (bound ? bound.address : io.defaultAddress).toUpperCase();
        const descLower = `${io.tag} ${io.description} ${bound?.tagName || ''} ${bound?.description || ''}`.toLowerCase();
        if (
          io.normallyClosed ||
          io.tag === 'Plant_Stop_PB' ||
          io.tag === 'Safety_EStop_Loop' ||
          /\bnc\b|e-stop|estop|normally closed|1=idle|1=safe/.test(descLower)
        ) {
          if (!nextSafety.includes(addr)) nextSafety.push(addr);
        }
      }

      engineRef.current.configureIoAddresses({
        safetyAddresses: nextSafety,
        faultAddresses: [],
        defaultSpeedReg: `${activeProfile.registerPrefix}10`,
      });
      engineRef.current.reset();

      setProject(nextProject);
      setActiveBlockId(nextBlocks[0]?.id || '');
      setSelectedRungId(nextBlocks[0]?.rungs[0]?.id || null);
      setSelectedNodeId(null);
      setFactoryCamPreset(targetExt.cameraPresets[0]?.id || 'plant');
      setFactoryPresetTick((t) => t + 1);
      setTelemetry({ sortedCount: 0, rejectedCount: 0, dosedCount: 0, activeItems: 0, conveyorSpeedHz: 0 });
      setSnapshot(engineRef.current.getSnapshot());
      setDiagnostics(verifyLadderProgram(nextBlocks, activeProfile, nextProject.customInstructions));
      setResetPlantTrigger((t) => t + 1);
      setBottomTab('output');
      setBottomCollapsed(false);
    },
    [project, activeProfile]
  );

  const handleSelectTerminal = useCallback((address: string) => {
    setSelectedAddress(address.toUpperCase());
    setSelectedNodeId(null);
  }, []);

  const handleSelectNode = useCallback((rungId: string, node: LadderInstructionNode) => {
    setSelectedRungId(rungId);
    setSelectedNodeId(node.id);
    if (node.address && !node.address.startsWith('K') && !node.address.startsWith('H')) {
      setSelectedAddress(node.address.toUpperCase());
    }
  }, []);

  const handleAddRung = useCallback(() => {
    setProject((prev) => {
      const blocks = prev.programBlocks.map((b) => {
        if (b.id !== activeBlock.id) return b;
        const nextNum = String(b.rungs.length).padStart(4, '0');
        const newRungId = `rung-${Date.now()}`;
        setSelectedRungId(newRungId);
        return {
          ...b,
          rungs: [
            ...b.rungs,
            {
              id: newRungId,
              number: nextNum,
              comment: `Network ${nextNum} — Custom Logic Sequence`,
              chain: [
                {
                  id: `node-${Date.now()}-1`,
                  kind: 'instruction' as const,
                  opcode: 'LD' as const,
                  address: activeProfile.inputPins[0]?.address || 'X0',
                },
                {
                  id: `node-${Date.now()}-2`,
                  kind: 'instruction' as const,
                  opcode: 'OUT' as const,
                  address: activeProfile.outputPins[4]?.address || 'Y4',
                },
              ],
            },
          ],
        };
      });
      return { ...prev, programBlocks: blocks };
    });
  }, [activeBlock.id, activeProfile]);

  const handleDeleteRung = useCallback((rungId: string) => {
    setProject((prev) => ({
      ...prev,
      programBlocks: prev.programBlocks.map((b) => {
        if (b.id !== activeBlock.id) return b;
        const remaining = b.rungs.filter((r) => r.id !== rungId).map((r, i) => ({
          ...r,
          number: String(i).padStart(4, '0'),
        }));
        return { ...b, rungs: remaining };
      }),
    }));
  }, [activeBlock.id]);

  const handleUpdateRungComment = useCallback((rungId: string, comment: string) => {
    setProject((prev) => ({
      ...prev,
      programBlocks: prev.programBlocks.map((b) =>
        b.id !== activeBlock.id
          ? b
          : {
              ...b,
              rungs: b.rungs.map((r) => (r.id === rungId ? { ...r, comment } : r)),
            }
      ),
    }));
  }, [activeBlock.id]);

  const handleSwitchPlcProfile = useCallback(
    (nextModelId: string, overrideProfiles?: PlcHardwareProfile[]) => {
      const pool = overrideProfiles ? [...BUILTIN_PLC_PROFILES, ...overrideProfiles] : customProfiles;
      const fromProf = activeProfile;
      const toProf = getPlcProfileById(nextModelId, pool);

      const mapAddr = (a: string) => translateAddressBetweenProfiles(a, fromProf, toProf);
      const mapChain = (chain: LadderChainItem[]): LadderChainItem[] =>
        chain.map((item) =>
          item.kind === 'parallel'
            ? { ...item, branches: item.branches.map(mapChain) }
            : {
                ...item,
                address: mapAddr(item.address),
                operand2: item.operand2 ? mapAddr(item.operand2) : undefined,
                operand3: item.operand3 ? mapAddr(item.operand3) : undefined,
              }
        );

      const nextBlocks = project.programBlocks.map((b) => ({
        ...b,
        rungs: b.rungs.map((r) => ({ ...r, chain: mapChain(r.chain) })),
      }));
      const nextLabels = project.labels.map((l) => ({
        ...l,
        address: mapAddr(l.address),
      }));

      // Migrate live bit/register/force values to translated addresses
      const nextBits: Record<string, boolean> = {};
      for (const [k, v] of Object.entries(engineRef.current.bits)) {
        nextBits[mapAddr(k)] = v;
      }
      engineRef.current.bits = nextBits;
      const nextForces: Record<string, boolean> = {};
      for (const [k, v] of Object.entries(engineRef.current.forcedInputs)) {
        nextForces[mapAddr(k)] = v;
      }
      engineRef.current.forcedInputs = nextForces;
      const nextRegs: Record<string, number> = {};
      for (const [k, v] of Object.entries(engineRef.current.registers)) {
        nextRegs[mapAddr(k)] = v;
      }
      engineRef.current.registers = nextRegs;

      setSelectedAddress((prev) => mapAddr(prev));
      setProject((p) => ({
        ...p,
        plcModelId: nextModelId,
        programBlocks: nextBlocks,
        labels: nextLabels,
      }));
      setDiagnostics(verifyLadderProgram(nextBlocks, toProf, project.customInstructions));
    },
    [activeProfile, customProfiles, project.programBlocks, project.labels, project.customInstructions]
  );

  const handleAddProgramBlock = useCallback(() => {
    const idx = project.programBlocks.length + 1;
    const newId = `blk-fc-${Date.now()}`;
    const newBlock: LadderProgramBlock = {
      id: newId,
      name: `AUX_FC${idx}`,
      language: 'LD',
      rungs: [
        {
          id: `rung-${Date.now()}`,
          number: '0000',
          comment: `Auxiliary Function Block FC${idx}`,
          chain: [
            {
              id: `node-${Date.now()}-1`,
              kind: 'instruction',
              opcode: 'LD',
              address: activeProfile.inputPins[0]?.address || 'X0',
            },
            {
              id: `node-${Date.now()}-2`,
              kind: 'instruction',
              opcode: 'OUT',
              address: `${activeProfile.auxPrefix}20`,
            },
          ],
        },
      ],
    };
    setProject((p) => ({ ...p, programBlocks: [...p.programBlocks, newBlock] }));
    setActiveBlockId(newId);
    setSelectedRungId(newBlock.rungs[0].id);
  }, [project.programBlocks.length, activeProfile]);

  const handleInsertInstruction = useCallback(
    (opcode: InstructionOpcode, customDef?: CustomInstructionDef, preferredAddress?: string) => {
      const targetRungId = selectedRungId || activeBlock.rungs[0]?.id;
      if (!targetRungId) {
        handleAddRung();
        return;
      }
      const meta = getInstructionMeta(opcode);
      const selPin = findPinByAddress(activeProfile, preferredAddress || selectedAddress);

      let resolvedAddr = translateAddressBetweenProfiles(
        meta.defaultAddress,
        BUILTIN_PLC_PROFILES[0],
        activeProfile
      );
      if (customDef) {
        resolvedAddr =
          customDef.role === 'contact'
            ? selPin?.direction === 'IN'
              ? selPin.address
              : activeProfile.inputPins[0]?.address || 'X0'
            : customDef.role === 'coil'
            ? selPin?.direction === 'OUT'
              ? selPin.address
              : activeProfile.outputPins[0]?.address || 'Y0'
            : `${activeProfile.registerPrefix}0`;
      } else if (preferredAddress) {
        resolvedAddr = preferredAddress.toUpperCase();
      } else if (meta.role === 'contact' && selPin?.direction === 'IN') {
        resolvedAddr = selPin.address;
      } else if (meta.role === 'coil' && selPin?.direction === 'OUT') {
        resolvedAddr = selPin.address;
      }

      const resolvedOp2 = meta.defaultOperand2
        ? translateAddressBetweenProfiles(meta.defaultOperand2, BUILTIN_PLC_PROFILES[0], activeProfile)
        : customDef?.role === 'function'
        ? `${activeProfile.registerPrefix}10`
        : undefined;
      const resolvedOp3 = meta.defaultOperand3
        ? translateAddressBetweenProfiles(meta.defaultOperand3, BUILTIN_PLC_PROFILES[0], activeProfile)
        : undefined;

      const newNode: LadderInstructionNode = {
        id: `node-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        kind: 'instruction',
        opcode,
        customOpName: customDef?.opcodeName,
        address: resolvedAddr,
        preset: customDef ? customDef.defaultPreset : meta.defaultPreset,
        operand2: resolvedOp2,
        operand3: resolvedOp3,
      };

      setProject((prev) => ({
        ...prev,
        programBlocks: prev.programBlocks.map((b) => {
          if (b.id !== activeBlock.id) return b;
          return {
            ...b,
            rungs: b.rungs.map((r) => {
              if (r.id !== targetRungId) return r;
              const inlineCompareSet = ['LD_EQ', 'LD_NEQ', 'LD_GTE', 'LD_GT', 'LD_LTE', 'LD_LT', 'LD_ZCP'];
              const isNewCoil =
                meta.role === 'coil' ||
                meta.role === 'comm' ||
                meta.role === 'counter' ||
                (meta.role === 'math' && !inlineCompareSet.includes(opcode)) ||
                (customDef && customDef.role !== 'contact');
              const nextChain = [...r.chain];
              const last = nextChain[nextChain.length - 1];
              const lastMeta = last?.kind === 'instruction' ? getInstructionMeta(last.opcode) : null;
              const lastIsCoil =
                last?.kind === 'instruction' &&
                (last.opcode === 'CUSTOM' ||
                  lastMeta?.role === 'coil' ||
                  lastMeta?.role === 'comm' ||
                  lastMeta?.role === 'counter' ||
                  (lastMeta?.role === 'math' && !inlineCompareSet.includes(last.opcode)));

              if (!isNewCoil && lastIsCoil) {
                nextChain.splice(nextChain.length - 1, 0, newNode);
              } else {
                nextChain.push(newNode);
              }
              return { ...r, chain: nextChain };
            }),
          };
        }),
      }));
      setSelectedNodeId(newNode.id);
    },
    [selectedRungId, activeBlock, activeProfile, selectedAddress, handleAddRung]
  );

  const handleWrapOrBranch = useCallback(
    (rungId: string, nodeId: string) => {
      const defaultSealAddr = activeProfile.outputPins[0]?.address || 'Y0';
      setProject((prev) => ({
        ...prev,
        programBlocks: prev.programBlocks.map((b) => {
          if (b.id !== activeBlock.id) return b;
          return {
            ...b,
            rungs: b.rungs.map((r) => {
              if (r.id !== rungId) return r;
              const nextChain: LadderChainItem[] = [];
              for (const item of r.chain) {
                if (item.kind === 'instruction' && item.id === nodeId) {
                  nextChain.push({
                    id: `par-${Date.now()}`,
                    kind: 'parallel',
                    branches: [
                      [item],
                      [
                        {
                          id: `node-or-${Date.now()}`,
                          kind: 'instruction',
                          opcode: 'LD',
                          address: defaultSealAddr,
                        },
                      ],
                    ],
                  });
                } else if (
                  item.kind === 'parallel' &&
                  item.branches.some((br) => br.some((n) => n.kind === 'instruction' && n.id === nodeId))
                ) {
                  nextChain.push({
                    ...item,
                    branches: [
                      ...item.branches,
                      [
                        {
                          id: `node-or-${Date.now()}`,
                          kind: 'instruction',
                          opcode: 'LD',
                          address: defaultSealAddr,
                        },
                      ],
                    ],
                  });
                } else {
                  nextChain.push(item);
                }
              }
              return { ...r, chain: nextChain };
            }),
          };
        }),
      }));
    },
    [activeBlock.id, activeProfile]
  );

  const handleUpdateNode = useCallback(
    (rungId: string, nodeId: string, patch: Partial<LadderInstructionNode>) => {
      const updateChain = (chain: LadderChainItem[]): LadderChainItem[] =>
        chain.map((item) => {
          if (item.kind === 'parallel') {
            return { ...item, branches: item.branches.map(updateChain) };
          }
          return item.id === nodeId ? { ...item, ...patch } : item;
        });

      setProject((prev) => ({
        ...prev,
        programBlocks: prev.programBlocks.map((b) =>
          b.id !== activeBlock.id
            ? b
            : {
                ...b,
                rungs: b.rungs.map((r) => (r.id === rungId ? { ...r, chain: updateChain(r.chain) } : r)),
              }
        ),
      }));
    },
    [activeBlock.id]
  );

  const handleDeleteNode = useCallback(
    (rungId: string, nodeId: string) => {
      const filterChain = (chain: LadderChainItem[]): LadderChainItem[] =>
        chain
          .map((item) => {
            if (item.kind === 'parallel') {
              const branches = item.branches.map(filterChain).filter((br) => br.length > 0);
              if (branches.length === 0) return null;
              if (branches.length === 1) return branches[0][0] || null;
              return { ...item, branches };
            }
            return item.id === nodeId ? null : item;
          })
          .filter((x): x is LadderChainItem => x !== null);

      setProject((prev) => ({
        ...prev,
        programBlocks: prev.programBlocks.map((b) =>
          b.id !== activeBlock.id
            ? b
            : {
                ...b,
                rungs: b.rungs.map((r) => (r.id === rungId ? { ...r, chain: filterChain(r.chain) } : r)),
              }
        ),
      }));
      setSelectedNodeId(null);
    },
    [activeBlock.id]
  );

  const handleUpdateLabel = useCallback(
    (address: string, patch: Partial<SymbolicLabel>) => {
      const norm = address.trim().toUpperCase();
      setProject((prev) => {
        const exists = prev.labels.some((l) => l.address.toUpperCase() === norm);
        const nextLabels = exists
          ? prev.labels.map((l) => (l.address.toUpperCase() === norm ? { ...l, ...patch } : l))
          : [
              ...prev.labels,
              {
                address: norm,
                tagName: patch.tagName || norm,
                description: patch.description || '',
                pinBinding: patch.pinBinding,
                dataType:
                  norm.startsWith('D') || norm.startsWith('MW')
                    ? ('WORD' as const)
                    : ('BIT' as const),
              },
            ];
        return { ...prev, labels: nextLabels };
      });
    },
    []
  );

  const handleBindFactoryTag = useCallback((factoryTag: string, plcAddress: string) => {
    const normAddr = plcAddress.trim().toUpperCase();
    const cleanTag = factoryTag.trim();
    setProject((prev) => {
      const cleared = prev.labels.map((l) =>
        cleanTag && l.pinBinding === cleanTag && l.address.toUpperCase() !== normAddr
          ? { ...l, pinBinding: undefined }
          : l
      );
      const exists = cleared.some((l) => l.address.toUpperCase() === normAddr);
      const nextLabels = exists
        ? cleared.map((l) =>
            l.address.toUpperCase() === normAddr ? { ...l, pinBinding: cleanTag || undefined } : l
          )
        : [
            ...cleared,
            {
              address: normAddr,
              tagName: cleanTag || normAddr,
              description: cleanTag ? `Bound to ${cleanTag}` : '',
              pinBinding: cleanTag || undefined,
              dataType:
                normAddr.startsWith('D') || normAddr.startsWith('MW')
                  ? ('WORD' as const)
                  : ('BIT' as const),
            },
          ];
      return { ...prev, labels: nextLabels };
    });
  }, []);

  const handleSaveProjectToDb = async (projectName: string, asNew: boolean) => {
    if (!authToken) {
      setAuthModalTab('auth');
      setAuthModalOpen(true);
      return;
    }

    const payload = {
      name: projectName,
      plcModelId: project.plcModelId,
      factoryExtensionId: project.factoryExtensionId,
      programBlocks: project.programBlocks,
      labels: project.labels,
      customInstructions: project.customInstructions,
    };

    if (project.id && !asNew) {
      const res = await fetch(`/api/projects/${project.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${authToken}` },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error('Failed to update project.');
      setProject((p) => ({ ...p, name: projectName }));
    } else {
      const res = await fetch('/api/projects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${authToken}` },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save project.');
      setProject((p) => ({ ...p, id: data.project.id, name: projectName }));
    }
    await refreshUserResources(authToken);
  };

  const handleLoadProjectFromDb = async (projectId: string) => {
    if (!authToken) return;
    const res = await fetch(`/api/projects/${projectId}`, {
      headers: { Authorization: `Bearer ${authToken}` },
    });
    if (!res.ok) return;
    const data = await res.json();
    const p = data.project;
    const loaded: AutomationProjectData = {
      id: p.id,
      name: p.name,
      plcModelId: p.plcModelId,
      factoryExtensionId: p.factoryExtensionId,
      programBlocks: p.programBlocks,
      labels: p.labels,
      customInstructions: p.customInstructions || [],
    };
    setAuthModalOpen(false);
    openProjectInIde(loaded);
  };

  const handleDeleteProjectFromDb = async (projectId: string) => {
    if (!authToken) return;
    const res = await fetch(`/api/projects/${projectId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${authToken}` },
    });
    if (res.ok) {
      await refreshUserResources(authToken);
      if (project.id === projectId) {
        setProject((p) => ({ ...p, id: undefined }));
      }
    }
  };

  const handleExportFactoryIoJson = () => {
    const driverExport = {
      platform: 'Automation Studio / Factory I/O Compatible Tag Map',
      plcProfile: activeProfile.name,
      plantExtension: activeFactoryExt.name,
      driver: activeFactoryExt.compatibleDriver,
      ipAddress: activeProfile.ipAddress,
      tags: activeFactoryExt.ioTags.map((t) => {
        const boundAddr = tagMap[t.tag] || t.defaultAddress;
        return {
          factoryIoTag: t.tag,
          plcAddress: boundAddr,
          direction: t.direction,
          symbolicLabel: project.labels.find((l) => l.address.toUpperCase() === boundAddr)?.tagName || t.tag,
          description: t.description,
        };
      }),
    };
    const blob = new Blob([JSON.stringify(driverExport, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${project.name.replace('.plcproj', '')}_factoryio_map.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportFactoryIoMap = async (file: File) => {
    try {
      const raw = await file.text();
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed?.tags)) return;
      setProject((prev) => {
        let nextLabels = [...prev.labels];
        for (const row of parsed.tags) {
          const fTag = String(row?.factoryIoTag || '').trim();
          const addr = String(row?.plcAddress || '').trim().toUpperCase();
          if (!fTag || !addr) continue;
          nextLabels = nextLabels.map((l) =>
            l.pinBinding === fTag && l.address.toUpperCase() !== addr ? { ...l, pinBinding: undefined } : l
          );
          const idx = nextLabels.findIndex((l) => l.address.toUpperCase() === addr);
          if (idx >= 0) {
            nextLabels[idx] = {
              ...nextLabels[idx],
              pinBinding: fTag,
              tagName: String(row?.symbolicLabel || nextLabels[idx].tagName),
            };
          } else {
            nextLabels.push({
              address: addr,
              tagName: String(row?.symbolicLabel || fTag),
              description: String(row?.description || ''),
              pinBinding: fTag,
              dataType: addr.startsWith('D') || addr.startsWith('MW') ? 'WORD' : 'BIT',
            });
          }
        }
        return { ...prev, labels: nextLabels };
      });
      setDiagnostics((prev) => [
        {
          id: `diag-imp-${Date.now()}`,
          severity: 'info',
          blockName: 'FACTORY_IO',
          message: `Imported Factory I/O tag bindings from ${file.name}.`,
        },
        ...prev,
      ]);
    } catch {
      setDiagnostics((prev) => [
        {
          id: `diag-imp-err-${Date.now()}`,
          severity: 'error',
          blockName: 'FACTORY_IO',
          message: `Failed to parse Factory I/O tag map JSON (${file.name}).`,
        },
        ...prev,
      ]);
    }
  };

  const filteredToolbox = useMemo(() => {
    const q = toolboxSearch.trim().toLowerCase();
    if (!q) return INSTRUCTION_LIBRARY;
    return INSTRUCTION_LIBRARY.filter(
      (i) =>
        i.opcode.toLowerCase().includes(q) ||
        i.title.toLowerCase().includes(q) ||
        i.subtitle.toLowerCase().includes(q)
    );
  }, [toolboxSearch]);

  const selectedPin = findPinByAddress(activeProfile, selectedAddress);
  const selectedLabel = project.labels.find((l) => l.address.toUpperCase() === selectedAddress.toUpperCase());
  const selectedVal = Boolean(snapshot.bits[selectedAddress.toUpperCase()]);

  const handleOpenPreset = (preset: PresetProjectSpec) => {
    openProjectInIde(preset.buildProject());
  };

  const handleCreateBlankProject = () => {
    const fresh: AutomationProjectData = {
      name: 'New_FX5U_Cell.plcproj',
      plcModelId: 'fx5u-32mr-es',
      factoryExtensionId: 'sorting-dosing-plant',
      labels: createDefaultProject().labels,
      customInstructions: [],
      programBlocks: [
        {
          id: `blk-main-${Date.now()}`,
          name: 'MAIN_OB1',
          language: 'LD',
          rungs: [
            {
              id: `rung-${Date.now()}-0`,
              number: '0000',
              comment: 'Network 0000 — Start Conveyor Motor M1',
              chain: [
                { id: `n-${Date.now()}-1`, kind: 'instruction', opcode: 'LD', address: 'X0' },
                { id: `n-${Date.now()}-2`, kind: 'instruction', opcode: 'OUT', address: 'Y0' },
              ],
            },
          ],
        },
      ],
    };
    openProjectInIde(fresh);
  };

  if (activeView === 'hub') {
    return (
      <>
        <WorkspaceHub
          activeProjectName={project.name}
          user={authUser}
          savedProjects={savedProjects}
          onOpenPreset={handleOpenPreset}
          onOpenSavedProject={handleLoadProjectFromDb}
          onDeleteSavedProject={handleDeleteProjectFromDb}
          onCreateBlankProject={handleCreateBlankProject}
          onResumeActiveWorkspace={() => setActiveView('ide')}
          onOpenAuthModal={() => {
            setAuthModalTab(authUser ? 'projects' : 'auth');
            setAuthModalOpen(true);
          }}
        />
        <AuthProjectModal
          open={authModalOpen}
          initialTab={authModalTab}
          user={authUser}
          token={authToken}
          currentProjectName={project.name}
          currentProjectId={project.id}
          projects={savedProjects}
          onClose={() => setAuthModalOpen(false)}
          onAuthSuccess={(user, token) => {
            setAuthUser(user);
            setAuthToken(token);
            refreshUserResources(token);
          }}
          onLogout={async () => {
            if (authToken) {
              await fetch('/api/auth/logout', {
                method: 'POST',
                headers: { Authorization: `Bearer ${authToken}` },
              }).catch(() => {});
            }
            setAuthUser(null);
            setAuthToken(null);
            setSavedProjects([]);
          }}
          onSaveProject={handleSaveProjectToDb}
          onLoadProject={handleLoadProjectFromDb}
          onDeleteProject={handleDeleteProjectFromDb}
        />
      </>
    );
  }

  return (
    <div className="h-screen w-screen flex flex-col overflow-hidden bg-[#F1F5F9] text-[#0F172A]">
      {/* 1. Top Studio Header Bar */}
      <header className="h-10 bg-[#0265B8] text-white flex items-center justify-between px-3 gap-3 shrink-0 select-none">
        {/* Left: Brand & IDE Menus */}
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setShowLeftSidebar((s) => !s)}
            className="lg:hidden p-1 rounded hover:bg-white/15 cursor-pointer"
            title="Toggle Sidebar"
          >
            <Menu className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setActiveView('hub')}
            title="Open Project Workspace Hub"
            className="flex items-center gap-2 shrink-0 px-1.5 py-0.5 rounded hover:bg-white/15 transition-colors cursor-pointer"
          >
            <AutomationStudioLogo size={24} />
            <span className="font-bold text-sm tracking-tight whitespace-nowrap">
              Automation Studio
            </span>
          </button>

          <nav className="hidden md:flex items-center gap-1 text-xs text-white/90 relative">
            {[
              { id: 'file', label: 'File' },
              { id: 'layout', label: 'Layout' },
              { id: 'build', label: 'Build' },
              { id: 'online', label: 'Online' },
              { id: 'tools', label: 'Tools' },
            ].map((m) => (
              <div key={m.id} className="relative">
                <button
                  type="button"
                  onClick={() => setOpenMenu(openMenu === m.id ? null : m.id)}
                  className="px-2 py-1 rounded hover:bg-white/15 transition-colors whitespace-nowrap cursor-pointer"
                >
                  {m.label}
                </button>
                {openMenu === m.id && (
                  <div
                    onMouseLeave={() => setOpenMenu(null)}
                    className="absolute left-0 top-full mt-1 w-52 bg-white text-[#0F172A] border border-[#CBD5E1] rounded-md shadow-lg py-1 z-50 text-xs"
                  >
                    {m.id === 'file' && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setActiveView('hub');
                            setOpenMenu(null);
                          }}
                          className="w-full text-left px-3 py-1.5 font-semibold text-[#0265B8] hover:bg-[#EFF6FF] cursor-pointer"
                        >
                          Project Workspace Hub (20 Presets)
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            openProjectInIde(createDefaultProject());
                            setOpenMenu(null);
                          }}
                          className="w-full text-left px-3 py-1.5 hover:bg-[#F1F5F9] cursor-pointer"
                        >
                          Reset to Default Workspace
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setAuthModalTab('projects');
                            setAuthModalOpen(true);
                            setOpenMenu(null);
                          }}
                          className="w-full text-left px-3 py-1.5 hover:bg-[#F1F5F9] cursor-pointer"
                        >
                          Save / Open Project (SQLite)
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            handleExportFactoryIoJson();
                            setOpenMenu(null);
                          }}
                          className="w-full text-left px-3 py-1.5 hover:bg-[#F1F5F9] cursor-pointer"
                        >
                          Export Factory I/O Tag Map
                        </button>
                      </>
                    )}
                    {m.id === 'layout' && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setSplitMode('side-by-side');
                            setOpenMenu(null);
                          }}
                          className="w-full text-left px-3 py-1.5 hover:bg-[#F1F5F9] cursor-pointer"
                        >
                          Split: Side-by-Side
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setSplitMode('top-bottom');
                            setOpenMenu(null);
                          }}
                          className="w-full text-left px-3 py-1.5 hover:bg-[#F1F5F9] cursor-pointer"
                        >
                          Split: Top-Bottom
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setShowRightSidebar((s) => !s);
                            setOpenMenu(null);
                          }}
                          className="w-full text-left px-3 py-1.5 hover:bg-[#F1F5F9] cursor-pointer"
                        >
                          Toggle Inspector Panel
                        </button>
                      </>
                    )}
                    {m.id === 'build' && (
                      <button
                        type="button"
                        onClick={() => {
                          handleVerify();
                          setOpenMenu(null);
                        }}
                        className="w-full text-left px-3 py-1.5 hover:bg-[#F1F5F9] cursor-pointer"
                      >
                        Verify Ladder Program
                      </button>
                    )}
                    {m.id === 'online' && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setPlcRunning((r) => !r);
                            setOpenMenu(null);
                          }}
                          className="w-full text-left px-3 py-1.5 hover:bg-[#F1F5F9] cursor-pointer"
                        >
                          {plcRunning ? 'Switch PLC to STOP' : 'Switch PLC to RUN'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            engineRef.current.reset();
                            setResetPlantTrigger((t) => t + 1);
                            setOpenMenu(null);
                          }}
                          className="w-full text-left px-3 py-1.5 hover:bg-[#F1F5F9] cursor-pointer"
                        >
                          Reset PLC Memory & Plant
                        </button>
                      </>
                    )}
                    {m.id === 'tools' && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setCustomModalMode('instruction');
                            setOpenMenu(null);
                          }}
                          className="w-full text-left px-3 py-1.5 hover:bg-[#F1F5F9] cursor-pointer"
                        >
                          New Custom Ladder Block...
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setCustomModalMode('plc');
                            setOpenMenu(null);
                          }}
                          className="w-full text-left px-3 py-1.5 hover:bg-[#F1F5F9] cursor-pointer"
                        >
                          Add Modular PLC Profile...
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setAiCopilotOpen(true);
                            setOpenMenu(null);
                          }}
                          className="w-full text-left px-3 py-1.5 font-semibold text-[#0265B8] hover:bg-[#EFF6FF] cursor-pointer"
                        >
                          Open AI Copilot...
                        </button>
                      </>
                    )}
                  </div>
                )}
              </div>
            ))}
          </nav>
        </div>

        {/* Center: Active Workspace Path (click to switch workspace) */}
        <button
          type="button"
          onClick={() => setActiveView('hub')}
          title="Switch Project Workspace"
          className="hidden xl:flex items-center px-3 py-1 rounded bg-[#014E8F] hover:bg-[#013F73] text-xs font-mono text-white/95 truncate max-w-md cursor-pointer transition-colors"
        >
          Workspace: {project.name} / {activeBlock.name} [LD]
        </button>

        {/* Right: Projects Hub, PLC Target Selector & Account */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setActiveView('hub')}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-white/15 hover:bg-white/25 text-xs font-medium whitespace-nowrap cursor-pointer"
          >
            Projects
          </button>

          <div className="hidden sm:flex items-center gap-1.5 bg-white text-[#0F172A] px-2 py-1 rounded text-xs font-medium">
            <span className="text-[#0265B8] font-semibold">PLC:</span>
            <select
              value={project.plcModelId}
              onChange={(e) => handleSwitchPlcProfile(e.target.value)}
              className="bg-transparent font-semibold text-xs focus:outline-none cursor-pointer"
            >
              {allPlcProfiles.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={() => {
              setAuthModalTab(authUser ? 'projects' : 'auth');
              setAuthModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#014E8F] hover:bg-[#013F73] text-xs font-medium whitespace-nowrap cursor-pointer"
          >
            <User className="w-3.5 h-3.5" />
            <span>{authUser ? authUser.displayName : 'Sign In'}</span>
          </button>
        </div>
      </header>

      {/* 2. Secondary IDE Toolbar */}
      <div className="bg-white border-b border-[#E2E8F0] px-2.5 py-1.5 flex items-center justify-between gap-2 flex-wrap shrink-0">
        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            onClick={handleAddRung}
            title="Add New Ladder Network"
            className="px-2.5 py-1 text-xs font-medium text-[#334155] hover:bg-[#F1F5F9] border border-[#E2E8F0] rounded inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Network
          </button>

          <button
            type="button"
            onClick={handleVerify}
            className="px-2.5 py-1 text-xs font-medium text-[#334155] hover:bg-[#F1F5F9] border border-[#E2E8F0] rounded inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
          >
            <Check className="w-3.5 h-3.5 text-[#0265B8]" />
            Verify
          </button>

          <button
            type="button"
            onClick={() => {
              if (authUser) {
                handleSaveProjectToDb(project.name, false);
              } else {
                setAuthModalTab('projects');
                setAuthModalOpen(true);
              }
            }}
            className="px-2.5 py-1 text-xs font-medium text-[#334155] hover:bg-[#F1F5F9] border border-[#E2E8F0] rounded inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            Write
          </button>

          <button
            type="button"
            onClick={() => setMonitoring((m) => !m)}
            className={`px-3 py-1 text-xs font-semibold rounded inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
              monitoring ? 'bg-[#0265B8] text-white' : 'bg-[#E2E8F0] text-[#334155]'
            }`}
          >
            <Play className="w-3 h-3 fill-current" />
            Monitor / Sim
          </button>

          <div className="h-5 w-px bg-[#E2E8F0] mx-0.5 hidden sm:block" />

          {/* Direct Plant Controls (dynamically bound to active PLC Start/Stop addresses) */}
          {(() => {
            const isNcIo = (io: { tag: string; description: string; normallyClosed?: boolean }) =>
              Boolean(
                io.normallyClosed ||
                  io.tag === 'Plant_Stop_PB' ||
                  io.tag === 'Safety_EStop_Loop' ||
                  /\bnc\b|normally closed|e-stop|estop/.test(`${io.tag} ${io.description}`.toLowerCase())
              );
            const firstNoInput =
              activeFactoryExt.ioTags.find(
                (t) =>
                  t.direction === 'SENSOR_OUT_TO_PLC_IN' &&
                  (t.tag === 'Plant_Start_PB' || (!isNcIo(t) && /start|btn|pb|pushbutton/i.test(`${t.tag} ${t.description}`)))
              ) ||
              activeFactoryExt.ioTags.find((t) => t.direction === 'SENSOR_OUT_TO_PLC_IN' && !isNcIo(t)) ||
              activeFactoryExt.ioTags.find((t) => t.direction === 'SENSOR_OUT_TO_PLC_IN');
            const primaryStartAddr =
              tagMap['Plant_Start_PB'] ||
              (firstNoInput ? tagMap[firstNoInput.tag] || firstNoInput.defaultAddress : 'X0');
            const stopIo = activeFactoryExt.ioTags.find(
              (t) =>
                t.direction === 'SENSOR_OUT_TO_PLC_IN' &&
                t.tag !== 'Safety_EStop_Loop' &&
                (t.tag === 'Plant_Stop_PB' || (isNcIo(t) && !/estop|e-stop/i.test(`${t.tag} ${t.description}`)))
            );
            const stopAddr = tagMap['Plant_Stop_PB'] || (stopIo ? tagMap[stopIo.tag] || stopIo.defaultAddress : undefined);
            const isDiscreteOnly = activeFactoryExt.compatibleDriver.includes('Knowledge Graph');
            return (
              <>
                <button
                  type="button"
                  onClick={() => handleMomentaryPush(primaryStartAddr)}
                  title={`Momentary NO Pushbutton (${primaryStartAddr}: 0=Idle, 1=Pressed)`}
                  className="px-2.5 py-1 text-xs font-semibold rounded bg-[#16A34A] hover:bg-[#15803D] text-white inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                >
                  <Play className="w-3 h-3 fill-current" />
                  {isDiscreteOnly ? `Push (${primaryStartAddr})` : `Start (${primaryStartAddr})`}
                </button>

                {stopAddr && (
                  <button
                    type="button"
                    onClick={() => handleMomentaryNcPush(stopAddr)}
                    title={`Momentary NC Stop Pushbutton (${stopAddr}: 1=Idle, 0=Pressed)`}
                    className={`px-2.5 py-1 text-xs font-semibold rounded text-white inline-flex items-center gap-1 whitespace-nowrap cursor-pointer transition-colors ${
                      snapshot.bits[stopAddr] === false
                        ? 'bg-[#991B1B] ring-2 ring-[#FCA5A5]'
                        : 'bg-[#DC2626] hover:bg-[#B91C1C]'
                    }`}
                  >
                    <Square className="w-3 h-3 fill-current" />
                    Stop ({stopAddr} NC)
                  </button>
                )}

                {!isDiscreteOnly && (
                  <button
                    type="button"
                    onClick={() => setSpawnTrigger((t) => t + 1)}
                    className="px-2.5 py-1 text-xs font-semibold rounded bg-[#F59E0B] hover:bg-[#D97706] text-white inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                    Box
                  </button>
                )}
              </>
            );
          })()}

          <div className="h-5 w-px bg-[#E2E8F0] mx-0.5 hidden md:block" />

          {/* Quick Ladder Instruction Symbols */}
          <div className="hidden md:flex items-center gap-1">
            {INSTRUCTION_LIBRARY.filter((i) => i.quickBar).map((item) => (
              <button
                key={item.opcode}
                type="button"
                onClick={() => handleInsertInstruction(item.opcode)}
                title={`Insert ${item.title}`}
                className={`px-2 py-1 text-[11px] font-mono font-semibold border border-[#E2E8F0] rounded hover:bg-[#F8FAFC] whitespace-nowrap cursor-pointer ${
                  item.role === 'coil'
                    ? 'text-[#15803D]'
                    : item.role === 'timer' || item.role === 'counter'
                    ? 'text-[#7C3AED]'
                    : 'text-[#0265B8]'
                }`}
              >
                {item.shortName}
              </button>
            ))}
            {selectedNodePair && (
              <button
                type="button"
                onClick={() => handleWrapOrBranch(selectedNodePair.rungId, selectedNodePair.node.id)}
                className="px-2 py-1 text-[11px] font-mono font-semibold border border-[#93C5FD] bg-[#EFF6FF] text-[#0265B8] rounded hover:bg-[#DBEAFE] whitespace-nowrap cursor-pointer"
              >
                OR Branch
              </button>
            )}
          </div>
        </div>

        {/* Right Layout Switches */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSplitMode((m) => (m === 'side-by-side' ? 'top-bottom' : 'side-by-side'))}
            className="px-2.5 py-1 text-xs font-medium text-[#334155] bg-[#F8FAFC] hover:bg-[#F1F5F9] border border-[#CBD5E1] rounded inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
          >
            {splitMode === 'side-by-side' ? (
              <Columns2 className="w-3.5 h-3.5 text-[#0265B8]" />
            ) : (
              <Rows2 className="w-3.5 h-3.5 text-[#0265B8]" />
            )}
            <span className="hidden sm:inline">
              Split: {splitMode === 'side-by-side' ? 'Side-by-Side' : 'Top-Bottom'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setShow3DView((v) => !v)}
            className={`px-2.5 py-1 text-xs font-medium border rounded whitespace-nowrap cursor-pointer ${
              show3DView
                ? 'bg-[#EFF6FF] border-[#93C5FD] text-[#0265B8]'
                : 'bg-white border-[#CBD5E1] text-[#475569]'
            }`}
          >
            3D View: {show3DView ? 'ON' : 'OFF'}
          </button>

          <button
            type="button"
            onClick={() => setShowRightSidebar((s) => !s)}
            className="px-2.5 py-1 text-xs font-medium text-[#334155] bg-white hover:bg-[#F8FAFC] border border-[#CBD5E1] rounded inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
          >
            <PanelRight className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Panel</span>
          </button>

          <button
            type="button"
            onClick={() => setAiCopilotOpen((o) => !o)}
            className={`px-2.5 py-1 text-xs font-semibold rounded inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
              aiCopilotOpen
                ? 'bg-[#014E8F] text-white'
                : 'bg-[#0265B8] hover:bg-[#014E8F] text-white'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>AI Copilot</span>
          </button>
        </div>
      </div>

      {/* 3. Main IDE Content */}
      <div className="flex-1 flex overflow-hidden min-h-0">
        {/* Left Activity Rail */}
        <div className="w-11 bg-[#F8FAFC] border-r border-[#E2E8F0] flex flex-col items-center py-2 gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              setShowLeftSidebar((s) => (leftTab === 'toolbox' ? !s : true));
              setLeftTab('toolbox');
            }}
            title="Instruction Toolbox"
            className={`p-2 rounded transition-colors cursor-pointer ${
              showLeftSidebar && leftTab === 'toolbox'
                ? 'bg-[#EFF6FF] text-[#0265B8]'
                : 'text-[#64748B] hover:text-[#0F172A]'
            }`}
          >
            <Blocks className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              setShowLeftSidebar((s) => (leftTab === 'explorer' ? !s : true));
              setLeftTab('explorer');
            }}
            title="Project Explorer"
            className={`p-2 rounded transition-colors cursor-pointer ${
              showLeftSidebar && leftTab === 'explorer'
                ? 'bg-[#EFF6FF] text-[#0265B8]'
                : 'text-[#64748B] hover:text-[#0F172A]'
            }`}
          >
            <FolderTree className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              setShowLeftSidebar((s) => (leftTab === 'extensions' ? !s : true));
              setLeftTab('extensions');
            }}
            title="Factory I/O & Hardware Extensions"
            className={`p-2 rounded transition-colors cursor-pointer ${
              showLeftSidebar && leftTab === 'extensions'
                ? 'bg-[#EFF6FF] text-[#0265B8]'
                : 'text-[#64748B] hover:text-[#0F172A]'
            }`}
          >
            <Layers className="w-4 h-4" />
          </button>
        </div>

        {/* Left Sidebar Panel */}
        {showLeftSidebar && (
          <aside className="fixed lg:static left-11 top-[82px] bottom-6 lg:left-auto lg:top-auto lg:bottom-auto z-30 w-[244px] bg-white border-r border-[#E2E8F0] shadow-xl lg:shadow-none flex flex-col overflow-hidden shrink-0">
            <div className="flex items-center justify-between px-3 py-2 border-b border-[#E2E8F0] bg-[#F8FAFC]">
              <span className="text-[11px] font-semibold tracking-wider text-[#334155]">
                {leftTab === 'toolbox'
                  ? 'INSTRUCTION TOOLBOX'
                  : leftTab === 'explorer'
                  ? 'PROJECT EXPLORER'
                  : 'FACTORY & PLC EXTENSIONS'}
              </span>
              <span className="text-[10px] font-mono text-[#0265B8] font-semibold">
                {activeProfile.addressingMode === 'octal' ? 'FX5/IEC' : 'IEC'}
              </span>
            </div>

            {leftTab === 'toolbox' && (
              <div className="flex-1 flex flex-col overflow-hidden">
                <div className="p-2 border-b border-[#F1F5F9] space-y-1.5">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-[#94A3B8] absolute left-2.5 top-2" />
                    <input
                      type="text"
                      value={toolboxSearch}
                      onChange={(e) => setToolboxSearch(e.target.value)}
                      placeholder={`Filter ${INSTRUCTION_LIBRARY.length} blocks (LD, TON, RAMP)...`}
                      className="w-full pl-7 pr-2.5 py-1.5 text-xs bg-[#F8FAFC] border border-[#E2E8F0] rounded focus:outline-none focus:border-[#0265B8]"
                    />
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {[
                      { id: 'all', label: 'All' },
                      { id: 'contacts', label: 'Contact' },
                      { id: 'coils', label: 'Coil' },
                      { id: 'timers', label: 'Tmr/Cnt' },
                      { id: 'math', label: 'Math' },
                      { id: 'data', label: 'Data' },
                      { id: 'fx5u', label: 'FX5U' },
                    ].map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setToolboxCategory(tab.id as typeof toolboxCategory)}
                        className={`px-1.5 py-0.5 text-[10px] font-medium rounded border transition-colors cursor-pointer ${
                          toolboxCategory === tab.id
                            ? 'bg-[#0265B8] text-white border-[#0265B8]'
                            : 'bg-[#F8FAFC] text-[#475569] border-[#E2E8F0] hover:bg-[#EFF6FF]'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex-1 overflow-y-auto p-2 space-y-3">
                  {[
                    { key: 'contacts', label: 'CONTACTS, SPECIAL RELAYS & FLOW' },
                    { key: 'coils', label: 'COILS, BIT & MASTER CONTROL' },
                    { key: 'timers', label: 'TIMERS, COUNTERS & 32B HSC' },
                    { key: 'math', label: 'COMPARE & 16/32-BIT ARITHMETIC' },
                    { key: 'data', label: 'DATA TRANSFER, SHIFT & BITWISE' },
                    { key: 'fx5u', label: 'FX5U ANALOG, POSITIONING & COMMS' },
                  ]
                    .filter((cat) => toolboxCategory === 'all' || toolboxCategory === cat.key)
                    .map((cat) => {
                      const items = filteredToolbox.filter((i) => i.category === cat.key);
                      if (items.length === 0) return null;
                      const singleCol = cat.key === 'data' || cat.key === 'fx5u';
                    return (
                      <div key={cat.key}>
                        <div className="text-[10px] font-semibold text-[#64748B] mb-1.5 px-0.5">
                          {cat.label}
                        </div>
                        <div className={singleCol ? 'space-y-1.5' : 'grid grid-cols-2 gap-1.5'}>
                          {items.map((item) => (
                            <button
                              key={item.opcode}
                              type="button"
                              onClick={() => handleInsertInstruction(item.opcode)}
                              className="text-left p-1.5 rounded border border-[#E2E8F0] hover:border-[#0265B8] hover:bg-[#EFF6FF]/60 transition-colors cursor-pointer"
                            >
                              <div className="flex items-center justify-between gap-1">
                                <span
                                  className={`text-[11px] font-mono font-bold ${
                                    item.role === 'coil'
                                      ? 'text-[#15803D]'
                                      : item.role === 'timer' || item.role === 'counter'
                                      ? 'text-[#7C3AED]'
                                      : 'text-[#0265B8]'
                                  }`}
                                >
                                  {item.shortName}
                                </span>
                                {item.badge && (
                                  <span className="text-[9px] font-mono px-1 rounded bg-[#F1F5F9] text-[#475569]">
                                    {item.badge}
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] font-medium text-[#0F172A] truncate mt-0.5">
                                {item.title}
                              </div>
                              {singleCol && (
                                <div className="text-[10px] text-[#64748B] truncate">{item.subtitle}</div>
                              )}
                            </button>
                          ))}
                          {cat.key === 'contacts' && (
                            <button
                              type="button"
                              onClick={() => {
                                if (selectedNodePair) {
                                  handleWrapOrBranch(selectedNodePair.rungId, selectedNodePair.node.id);
                                } else {
                                  const firstRung = activeBlock.rungs[0];
                                  const firstInstr = firstRung?.chain.find((c) => c.kind === 'instruction');
                                  if (firstRung && firstInstr && firstInstr.kind === 'instruction') {
                                    handleWrapOrBranch(firstRung.id, firstInstr.id);
                                  }
                                }
                              }}
                              className="col-span-2 flex items-center justify-between px-2 py-1.5 rounded border border-[#E2E8F0] hover:border-[#0265B8] hover:bg-[#EFF6FF]/60 transition-colors cursor-pointer"
                            >
                              <div className="flex items-center gap-2">
                                <span className="text-[11px] font-mono font-bold text-[#0265B8]">
                                  ┐│┌
                                </span>
                                <span className="text-[11px] font-medium text-[#0F172A]">
                                  Parallel OR
                                </span>
                              </div>
                              <span className="text-[10px] text-[#64748B]">Seal-In</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}

                  {/* Custom User Ladder Instructions */}
                  <div>
                    <div className="flex items-center justify-between mb-1.5 px-0.5">
                      <span className="text-[10px] font-semibold text-[#64748B]">CUSTOM BLOCKS</span>
                      <button
                        type="button"
                        onClick={() => setCustomModalMode('instruction')}
                        className="text-[10px] text-[#0265B8] font-semibold hover:underline cursor-pointer"
                      >
                        + New
                      </button>
                    </div>
                    {project.customInstructions.length === 0 ? (
                      <div className="text-[11px] text-[#94A3B8] px-1">
                        Add custom IEC/MELSEC blocks via + New.
                      </div>
                    ) : (
                      <div className="space-y-1">
                        {project.customInstructions.map((c) => (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => handleInsertInstruction('CUSTOM', c)}
                            className="w-full text-left p-1.5 rounded border border-[#E2E8F0] hover:border-[#0265B8] text-xs cursor-pointer"
                          >
                            <div className="font-mono font-bold text-[#7C3AED] text-[11px]">[{c.opcodeName}]</div>
                            <div className="text-[11px] text-[#0F172A] truncate">{c.label}</div>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {leftTab === 'explorer' && (
              <div className="flex-1 overflow-y-auto p-3 text-xs space-y-2">
                <div className="font-semibold text-[#0F172A]">{project.name.replace('.plcproj', '')}</div>
                <div className="pl-2 space-y-1.5 border-l border-[#E2E8F0]">
                  <div className="font-semibold text-[#0265B8] flex items-center gap-1.5">
                    <Cpu className="w-3.5 h-3.5" />
                    <span>CPU: {activeProfile.name.replace('Mitsubishi ', '')}</span>
                  </div>
                  <div className="pl-3 space-y-1">
                    {project.programBlocks.map((blk) => (
                      <button
                        key={blk.id}
                        type="button"
                        onClick={() => {
                          setActiveBlockId(blk.id);
                          setSelectedRungId(blk.rungs[0]?.id || null);
                        }}
                        className={`w-full text-left px-2 py-1 rounded font-mono text-[11px] cursor-pointer ${
                          activeBlock.id === blk.id
                            ? 'bg-[#EFF6FF] text-[#0265B8] font-semibold'
                            : 'text-[#334155] hover:bg-[#F8FAFC]'
                        }`}
                      >
                        {blk.name} [{blk.language}]
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => setBottomTab('watch')}
                      className="w-full text-left px-2 py-1 rounded text-[11px] text-[#475569] hover:bg-[#F8FAFC] cursor-pointer"
                    >
                      Global_Labels ({project.labels.length})
                    </button>
                    <div className="px-2 py-1 text-[11px] font-mono text-[#64748B]">
                      {activeProfile.commsLabel}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {leftTab === 'extensions' && (
              <div className="flex-1 overflow-y-auto p-3 space-y-4 text-xs">
                <div>
                  <div className="text-[11px] font-semibold text-[#334155] mb-1.5">
                    Factory I/O Plant Scene
                  </div>
                  <div className="space-y-1.5">
                    {factoryExtensions.map((ext) => (
                      <button
                        key={ext.id}
                        type="button"
                        onClick={() => {
                          setProject((p) => ({ ...p, factoryExtensionId: ext.id }));
                          setFactoryCamPreset(ext.cameraPresets[0]?.id || 'plant');
                          setFactoryPresetTick((t) => t + 1);
                        }}
                        className={`w-full text-left p-2 rounded border transition-colors cursor-pointer ${
                          project.factoryExtensionId === ext.id
                            ? 'border-[#0265B8] bg-[#EFF6FF]'
                            : 'border-[#E2E8F0] hover:bg-[#F8FAFC]'
                        }`}
                      >
                        <div className="font-semibold text-[#0F172A]">{ext.name}</div>
                        <div className="text-[10px] text-[#64748B] mt-0.5">{ext.description}</div>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="pt-2 border-t border-[#E2E8F0] space-y-2">
                  <div className="text-[11px] font-semibold text-[#334155]">Modular Hardware & Blocks</div>
                  <button
                    type="button"
                    onClick={() => setCustomModalMode('plc')}
                    className="w-full py-1.5 px-2.5 text-xs font-medium border border-[#CBD5E1] rounded hover:bg-[#F8FAFC] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5 text-[#0265B8]" />
                    Add Custom PLC Profile
                  </button>
                  <button
                    type="button"
                    onClick={() => setCustomModalMode('instruction')}
                    className="w-full py-1.5 px-2.5 text-xs font-medium border border-[#CBD5E1] rounded hover:bg-[#F8FAFC] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5 text-[#7C3AED]" />
                    Add Custom Ladder Block
                  </button>
                  <button
                    type="button"
                    onClick={handleExportFactoryIoJson}
                    className="w-full py-1.5 px-2.5 text-xs font-medium border border-[#CBD5E1] rounded hover:bg-[#F8FAFC] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Export Factory I/O Driver
                  </button>
                </div>
              </div>
            )}
          </aside>
        )}

        {/* Center Main Split Workspace: 3D Viewports + Ladder Editor */}
        <main
          className={`flex-1 flex min-w-0 min-h-0 overflow-hidden ${
            splitMode === 'side-by-side' ? 'flex-col lg:flex-row' : 'flex-col'
          }`}
        >
          {/* 3D Viewport Section */}
          {show3DView && (
            <section
              className={`flex flex-col bg-white border-[#E2E8F0] overflow-hidden ${
                splitMode === 'side-by-side'
                  ? 'h-[46%] lg:h-full lg:w-[40%] border-b lg:border-b-0 lg:border-r'
                  : 'h-[48%] w-full border-b'
              }`}
            >
              {/* 3D Sub-Header */}
              <div className="px-2.5 py-1.5 border-b border-[#E2E8F0] bg-[#F8FAFC] flex items-center justify-between gap-2 shrink-0">
                <div className="flex items-center gap-1">
                  {[
                    { id: 'dual', label: 'Dual 3D' },
                    { id: 'factory', label: 'Factory Plant' },
                    { id: 'plc', label: 'PLC FX5U' },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setView3DMode(tab.id as 'dual' | 'factory' | 'plc')}
                      className={`px-2 py-1 text-[11px] font-semibold rounded transition-colors whitespace-nowrap cursor-pointer ${
                        view3DMode === tab.id
                          ? 'bg-[#0265B8] text-white'
                          : 'text-[#475569] hover:bg-[#E2E8F0]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                {/* Camera Presets */}
                <div className="flex items-center gap-1 text-[11px] font-medium text-[#475569] overflow-x-auto">
                  {view3DMode !== 'plc' &&
                    activeFactoryExt.cameraPresets.slice(0, 3).map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          setFactoryCamPreset(p.id);
                          setFactoryPresetTick((t) => t + 1);
                        }}
                        className="px-1.5 py-0.5 rounded hover:bg-[#E2E8F0] whitespace-nowrap cursor-pointer"
                      >
                        {p.label}
                      </button>
                    ))}
                  {view3DMode !== 'factory' &&
                    (['iso', 'topX', 'botY', 'leds'] as PlcCameraPresetKey[]).map((key) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => {
                          setPlcCamPreset(key);
                          setPlcPresetTick((t) => t + 1);
                        }}
                        className="px-1.5 py-0.5 rounded hover:bg-[#E2E8F0] whitespace-nowrap cursor-pointer"
                      >
                        {key === 'iso' ? 'PLC' : key === 'topX' ? 'Rear IN' : key === 'botY' ? 'Front OUT' : 'LEDs'}
                      </button>
                    ))}
                </div>
              </div>

              {/* 3D Canvases */}
              <div className="flex-1 flex flex-col min-h-0">
                {/* Factory Plant 3D */}
                {view3DMode !== 'plc' && (
                  <div className="flex-1 relative min-h-[140px] border-b border-[#E2E8F0]">
                    {/* Top-left Factory HUD */}
                    <div className="absolute top-2 left-2 z-10 flex items-center gap-2 px-2.5 py-1 rounded bg-white/90 border border-[#CBD5E1] text-[11px] shadow-sm">
                      <span className="font-semibold text-[#0F172A]">{activeFactoryExt.title}</span>
                      <span className="font-mono font-bold text-[#0265B8] tabular-nums">
                        {activeFactoryExt.compatibleDriver.includes('Knowledge Graph')
                          ? `Active: ${telemetry.sortedCount}/${telemetry.dosedCount}`
                          : `${project.factoryExtensionId === 'process-tank-pid' ? 'Level' : 'Count'}: ${telemetry.sortedCount}${project.factoryExtensionId === 'process-tank-pid' ? '%' : ''}`}
                      </span>
                      {!activeFactoryExt.compatibleDriver.includes('Knowledge Graph') && (
                        <span className="hidden sm:inline font-mono text-[#64748B] tabular-nums">
                          {telemetry.conveyorSpeedHz}Hz
                        </span>
                      )}
                    </div>

                    {/* Top-right Quick Safety, Fault & Reset Controls */}
                    <div className="absolute top-2 right-2 z-10 flex items-center gap-1">
                      {tagMap['Safety_EStop_Loop'] && (
                        <button
                          type="button"
                          onClick={() => handleToggleInputBit(tagMap['Safety_EStop_Loop'])}
                          title={`Toggle Safety E-Stop Loop (${tagMap['Safety_EStop_Loop']}: 1=Safe/OK, 0=Tripped)`}
                          className={`px-2 py-1 rounded text-[10px] font-mono font-semibold border cursor-pointer transition-colors ${
                            snapshot.bits[tagMap['Safety_EStop_Loop']] !== false
                              ? 'bg-white/90 text-[#15803D] border-[#86EFAC] hover:bg-[#F0FDF4]'
                              : 'bg-[#DC2626] text-white border-[#B91C1C]'
                          }`}
                        >
                          {snapshot.bits[tagMap['Safety_EStop_Loop']] !== false
                            ? `E-Stop OK (${tagMap['Safety_EStop_Loop']})`
                            : `E-STOP TRIP (${tagMap['Safety_EStop_Loop']})`}
                        </button>
                      )}
                      {tagMap['Motor_M1_OL_Fault'] && (
                        <button
                          type="button"
                          onClick={() => handleToggleInputBit(tagMap['Motor_M1_OL_Fault'])}
                          title={`Toggle Thermal Overload Fault (${tagMap['Motor_M1_OL_Fault']}: 0=Healthy, 1=Trip)`}
                          className={`px-2 py-1 rounded text-[10px] font-mono font-semibold border cursor-pointer ${
                            snapshot.bits[tagMap['Motor_M1_OL_Fault']]
                              ? 'bg-[#DC2626] text-white border-[#B91C1C]'
                              : 'bg-white/90 text-[#475569] border-[#CBD5E1] hover:bg-[#F8FAFC]'
                          }`}
                        >
                          <AlertTriangle className="w-3 h-3 inline mr-1" />
                          OL {tagMap['Motor_M1_OL_Fault']}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setResetPlantTrigger((t) => t + 1)}
                        title="Reset Plant Items"
                        className="p-1 rounded bg-white/90 border border-[#CBD5E1] hover:bg-[#F8FAFC] text-[#475569] cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" />
                      </button>
                    </div>

                    <Factory3DViewport
                      extension={activeFactoryExt}
                      snapshot={snapshot}
                      tagMap={tagMap}
                      cameraPresetId={factoryCamPreset}
                      presetTrigger={factoryPresetTick}
                      spawnTrigger={spawnTrigger}
                      resetTrigger={resetPlantTrigger}
                      onSensorUpdate={handleSensorUpdate}
                      onDirectInputAction={handleDirectInputAction}
                      onAnalogUpdate={handleAnalogUpdate}
                      onTelemetryUpdate={setTelemetry}
                    />
                  </div>
                )}

                {/* PLC 3D Twin */}
                {view3DMode !== 'factory' && (
                  <div className="flex-1 relative min-h-[140px] flex flex-col">
                    <div className="absolute top-2 left-2 z-10 flex items-center gap-1.5">
                      <span className="px-2 py-0.5 rounded bg-[#0265B8] text-white text-[10px] font-mono font-bold">
                        PLC TWIN
                      </span>
                      <span className="px-2 py-0.5 rounded bg-white/90 border border-[#CBD5E1] text-[10px] font-mono font-semibold text-[#0F172A]">
                        {activeProfile.name.replace('Mitsubishi ', '')}
                      </span>
                    </div>

                    <div className="flex-1 min-h-0">
                      <Plc3DViewport
                        profile={activeProfile}
                        snapshot={snapshot}
                        selectedAddress={selectedAddress}
                        cameraPreset={plcCamPreset}
                        presetTrigger={plcPresetTick}
                        onSelectTerminal={handleSelectTerminal}
                        onToggleRunStop={() => setPlcRunning((r) => !r)}
                      />
                    </div>

                    {/* Bottom Terminal Action Bar */}
                    <div className="px-2.5 py-1.5 bg-[#F8FAFC] border-t border-[#E2E8F0] flex items-center justify-between gap-2 text-xs shrink-0">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-mono font-bold text-[#0F172A]">{selectedAddress}</span>
                        <span className="text-[#64748B] truncate">
                          | {selectedLabel?.tagName || selectedPin?.pinLabel || 'Unmapped'}
                        </span>
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold tabular-nums ${
                            selectedVal ? 'bg-[#16A34A] text-white' : 'bg-[#E2E8F0] text-[#334155]'
                          }`}
                        >
                          {selectedVal ? 1 : 0}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleToggleInputBit(selectedAddress)}
                          className="px-2.5 py-1 rounded bg-[#16A34A] hover:bg-[#15803D] text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Zap className="w-3 h-3" />
                          0/1
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const pin = findPinByAddress(activeProfile, selectedAddress);
                            const op = pin?.direction === 'OUT' ? 'OUT' : 'LD';
                            handleInsertInstruction(op, undefined, selectedAddress);
                            setShowRightSidebar(true);
                          }}
                          className="px-2.5 py-1 rounded bg-[#0265B8] hover:bg-[#015398] text-white text-[11px] font-semibold cursor-pointer"
                        >
                          + Bind
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </section>
          )}

          {/* Ladder Editor & Output Section */}
          <section className="flex-1 flex flex-col min-w-0 min-h-0 bg-white overflow-hidden">
            {/* Program Block Tabs */}
            <div className="px-3 py-1.5 border-b border-[#E2E8F0] bg-[#F8FAFC] flex items-center justify-between gap-2 shrink-0 overflow-x-auto">
              <div className="flex items-center gap-1.5">
                {project.programBlocks.map((blk) => {
                  const isActive = blk.id === activeBlock.id;
                  return (
                    <button
                      key={blk.id}
                      type="button"
                      onClick={() => {
                        setActiveBlockId(blk.id);
                        setSelectedRungId(blk.rungs[0]?.id || null);
                      }}
                      className={`px-2.5 py-1 rounded text-xs font-mono font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                        isActive
                          ? 'bg-white border border-[#CBD5E1] text-[#0F172A] shadow-xs'
                          : 'text-[#64748B] hover:text-[#0F172A]'
                      }`}
                    >
                      <span className="text-[#0265B8]">LD</span>
                      <span>{blk.name}</span>
                      {isActive && (
                        <span
                          className={`text-[10px] px-1.5 py-0.5 rounded font-semibold ${
                            plcRunning ? 'bg-[#DCFCE7] text-[#15803D]' : 'bg-[#FEE2E2] text-[#B91C1C]'
                          }`}
                        >
                          {plcRunning ? 'ONLINE RUN' : 'STOP'}
                        </span>
                      )}
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={handleAddProgramBlock}
                  title="Add New Ladder Function Block"
                  className="px-2 py-1 rounded text-xs font-mono font-semibold text-[#0265B8] hover:bg-[#EFF6FF] border border-dashed border-[#93C5FD] inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                >
                  <Plus className="w-3 h-3" />
                  Block
                </button>
              </div>

              <div className="text-[11px] font-mono text-[#64748B] whitespace-nowrap hidden sm:block">
                Network: {activeBlock.rungs.find((r) => r.id === selectedRungId)?.number || '0000'} · IEC 61131-3
              </div>
            </div>

            {/* Precision Ladder Canvas */}
            <LadderCanvas
              block={activeBlock}
              profile={activeProfile}
              labels={project.labels}
              customInstructions={project.customInstructions}
              snapshot={snapshot}
              selectedRungId={selectedRungId}
              selectedNodeId={selectedNodeId}
              onSelectRung={setSelectedRungId}
              onSelectNode={handleSelectNode}
              onUpdateRungComment={handleUpdateRungComment}
              onDeleteRung={handleDeleteRung}
              onAddRung={handleAddRung}
              onWrapOrBranch={handleWrapOrBranch}
            />

            {/* Bottom Build Output & Live I/O Watch */}
            <div className="border-t border-[#E2E8F0] bg-white shrink-0">
              <div className="px-3 py-1 bg-[#F8FAFC] border-b border-[#E2E8F0] flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setBottomTab('output');
                      setBottomCollapsed(false);
                    }}
                    className={`text-xs font-semibold pb-0.5 border-b-2 cursor-pointer ${
                      bottomTab === 'output'
                        ? 'border-[#0265B8] text-[#0265B8]'
                        : 'border-transparent text-[#64748B]'
                    }`}
                  >
                    Build Output
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setBottomTab('watch');
                      setBottomCollapsed(false);
                    }}
                    className={`text-xs font-semibold pb-0.5 border-b-2 cursor-pointer ${
                      bottomTab === 'watch'
                        ? 'border-[#0265B8] text-[#0265B8]'
                        : 'border-transparent text-[#64748B]'
                    }`}
                  >
                    Live I/O Watch
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setBottomCollapsed((c) => !c)}
                  className="text-[11px] text-[#64748B] hover:text-[#0F172A] inline-flex items-center gap-1 cursor-pointer"
                >
                  {bottomCollapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                  {bottomCollapsed ? 'Expand' : 'Min'}
                </button>
              </div>

              {!bottomCollapsed && (
                <div className="h-28 overflow-y-auto px-3 py-2 text-[11px] font-mono">
                  {bottomTab === 'output' ? (
                    <div className="space-y-1">
                      {diagnostics.map((d) => (
                        <div
                          key={d.id}
                          className={
                            d.severity === 'error'
                              ? 'text-[#DC2626] font-semibold'
                              : d.severity === 'warning'
                              ? 'text-[#D97706]'
                              : 'text-[#334155]'
                          }
                        >
                          [{d.blockName}] {d.message}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-1.5">
                      {project.labels.map((lbl) => {
                        const isReg = lbl.dataType === 'WORD';
                        const isTmr = lbl.dataType === 'TIMER';
                        const isCnt = lbl.dataType === 'COUNTER';
                        const valStr = isReg
                          ? String(snapshot.registers[lbl.address] ?? 0)
                          : isTmr
                          ? `${((snapshot.timers[lbl.address]?.etMs ?? 0) / 1000).toFixed(1)}s`
                          : isCnt
                          ? String(snapshot.counters[lbl.address]?.cv ?? 0)
                          : snapshot.bits[lbl.address]
                          ? '1'
                          : '0';
                        const active = !isReg && Boolean(snapshot.bits[lbl.address]);

                        return (
                          <button
                            key={lbl.address}
                            type="button"
                            onClick={() => setSelectedAddress(lbl.address)}
                            className={`px-2 py-1 rounded border text-left flex items-center justify-between gap-1 cursor-pointer ${
                              active
                                ? 'bg-[#F0FDF4] border-[#86EFAC] text-[#15803D]'
                                : 'bg-[#F8FAFC] border-[#E2E8F0] text-[#334155]'
                            }`}
                          >
                            <span className="truncate">
                              <strong>{lbl.address}</strong> {lbl.tagName}
                            </span>
                            <span className="font-bold tabular-nums">{valStr}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          </section>
        </main>

        {/* Right Inspector & Pin Map Sidebar */}
        {showRightSidebar && (
          <InspectorSidebar
            profile={activeProfile}
            extension={activeFactoryExt}
            snapshot={snapshot}
            tagMap={tagMap}
            selectedAddress={selectedAddress}
            selectedNode={selectedNodePair}
            labels={project.labels}
            customInstructions={project.customInstructions}
            onToggleInputBit={handleToggleInputBit}
            onUpdateLabel={handleUpdateLabel}
            onBindFactoryTag={handleBindFactoryTag}
            onUpdateNode={handleUpdateNode}
            onDeleteNode={handleDeleteNode}
            onSelectAddress={setSelectedAddress}
            onExportFactoryIoMap={handleExportFactoryIoJson}
            onImportFactoryIoMap={handleImportFactoryIoMap}
            onCloseMobile={() => setShowRightSidebar(false)}
          />
        )}
      </div>

      {/* 4. Bottom Status Strip */}
      <footer className="h-6 bg-[#0265B8] text-white/95 px-3 flex items-center justify-between text-[11px] font-mono shrink-0 select-none">
        <div className="flex items-center gap-2 truncate">
          <span>{plcRunning ? 'Virtual Plant & PLC Simulator Active' : 'PLC CPU in STOP Mode'}</span>
          <span className="hidden sm:inline opacity-75">|</span>
          <span className="hidden sm:inline">
            {activeProfile.commsLabel} ({activeProfile.ipAddress})
          </span>
        </div>
        <div className="flex items-center gap-3 tabular-nums shrink-0">
          <span className="hidden md:inline">Scan: {snapshot.scanTimeMs}ms</span>
          <span>{activeProfile.addressingMode.toUpperCase()} I/O</span>
          <span>IEC 61131-3 LD</span>
          <span className="font-semibold">{activeProfile.name.replace('Mitsubishi ', '')}</span>
        </div>
      </footer>

      {/* Auth & SQLite Project Modal */}
      <AuthProjectModal
        open={authModalOpen}
        initialTab={authModalTab}
        user={authUser}
        token={authToken}
        currentProjectName={project.name}
        currentProjectId={project.id}
        projects={savedProjects}
        onClose={() => setAuthModalOpen(false)}
        onAuthSuccess={(user, token) => {
          setAuthUser(user);
          setAuthToken(token);
          refreshUserResources(token);
        }}
        onLogout={async () => {
          if (authToken) {
            await fetch('/api/auth/logout', {
              method: 'POST',
              headers: { Authorization: `Bearer ${authToken}` },
            }).catch(() => {});
          }
          setAuthUser(null);
          setAuthToken(null);
          setSavedProjects([]);
        }}
        onSaveProject={handleSaveProjectToDb}
        onLoadProject={handleLoadProjectFromDb}
        onDeleteProject={handleDeleteProjectFromDb}
      />

      {/* Custom Instruction & Modular PLC Profile Modal */}
      <CustomBuilderModal
        open={customModalMode !== null}
        mode={customModalMode || 'instruction'}
        onClose={() => setCustomModalMode(null)}
        onAddCustomInstruction={(def) => {
          setProject((p) => ({
            ...p,
            customInstructions: [...p.customInstructions, def],
          }));
        }}
        onAddCustomPlc={async (newProfile) => {
          const nextProfiles = [...customProfiles, newProfile];
          setCustomProfiles(nextProfiles);
          handleSwitchPlcProfile(newProfile.id, nextProfiles);
          if (authToken) {
            await fetch('/api/plc-profiles', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${authToken}`,
              },
              body: JSON.stringify({
                name: newProfile.name,
                manufacturer: newProfile.manufacturer,
                spec: newProfile,
              }),
            }).catch(() => {});
          }
        }}
      />
      {/* Multimodal AI Copilot Drawer */}
      <AiCopilotModal
        open={aiCopilotOpen}
        onClose={() => setAiCopilotOpen(false)}
        project={project}
        activeBlock={activeBlock}
        activeFactoryName={activeFactoryExt.name}
        plcModelName={activeProfile.name}
        onApplyProposal={handleApplyCopilotProposal}
      />
    </div>
  );
}
