import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { and, desc, eq, gt } from 'drizzle-orm';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { db } from './src/db/index.ts';
import { customPlcProfiles, projects, sessions, users } from './src/db/schema.ts';
import { INSTRUCTION_LIBRARY } from './src/engine/instructionRegistry.ts';
import { listFactoryExtensions } from './src/factory/factoryRegistry.ts';
import {
  FACTORY_COMPONENT_CATALOG,
  normalizeCustomFactorySceneSpec,
} from './src/factory/factoryKnowledgeGraph.ts';
import {
  validateCopilotProposal,
  type CopilotProposalInput,
} from './src/engine/copilotValidator.ts';
import type {
  InstructionOpcode,
  LadderChainItem,
  LadderInstructionNode,
  LadderProgramBlock,
  SymbolicLabel,
} from './src/engine/ladderTypes.ts';

const PORT = Number(process.env.PORT) || 3000;
const aiClient = process.env.GEMINI_API_KEY
  ? new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    })
  : null;
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days

interface AuthUser {
  id: string;
  email: string;
  displayName: string;
  role: string;
}

interface AuthenticatedRequest extends Request {
  user?: AuthUser;
  sessionId?: string;
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.split(':');
  if (parts.length !== 2) return false;
  const [salt, hashHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(hashHex, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

function hashToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 254;
}

async function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }

  const rawToken = authHeader.slice(7).trim();
  if (!rawToken || rawToken.length < 32) {
    res.status(401).json({ error: 'Invalid session token.' });
    return;
  }

  const tokenHash = hashToken(rawToken);
  const now = Date.now();

  const rows = await db
    .select({
      sessionId: sessions.id,
      userId: users.id,
      email: users.email,
      displayName: users.displayName,
      role: users.role,
    })
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .where(and(eq(sessions.tokenHash, tokenHash), gt(sessions.expiresAt, now)))
    .limit(1);

  if (rows.length === 0) {
    res.status(401).json({ error: 'Session expired or invalid.' });
    return;
  }

  req.user = {
    id: rows[0].userId,
    email: rows[0].email,
    displayName: rows[0].displayName,
    role: rows[0].role,
  };
  req.sessionId = rows[0].sessionId;
  next();
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '15mb' }));

  // Health endpoint
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, app: 'Automation Studio' });
  });

  // Auth: Register
  app.post('/api/auth/register', async (req, res) => {
    try {
      const email = String(req.body?.email || '').trim().toLowerCase();
      const displayName = String(req.body?.displayName || '').trim();
      const password = String(req.body?.password || '');

      if (!isValidEmail(email)) {
        res.status(400).json({ error: 'Please provide a valid email address.' });
        return;
      }
      if (displayName.length < 2 || displayName.length > 64) {
        res.status(400).json({ error: 'Display name must be between 2 and 64 characters.' });
        return;
      }
      if (password.length < 8 || password.length > 128) {
        res.status(400).json({ error: 'Password must be at least 8 characters.' });
        return;
      }

      const existing = await db.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1);
      if (existing.length > 0) {
        res.status(409).json({ error: 'An account with this email already exists.' });
        return;
      }

      const now = Date.now();
      const userId = crypto.randomUUID();
      const passwordHash = hashPassword(password);

      await db.insert(users).values({
        id: userId,
        email,
        displayName,
        passwordHash,
        role: 'engineer',
        createdAt: now,
      });

      const rawToken = crypto.randomBytes(32).toString('hex');
      const sessionId = crypto.randomUUID();
      await db.insert(sessions).values({
        id: sessionId,
        userId,
        tokenHash: hashToken(rawToken),
        expiresAt: now + SESSION_TTL_MS,
        createdAt: now,
      });

      res.status(201).json({
        token: rawToken,
        user: { id: userId, email, displayName, role: 'engineer' },
      });
    } catch (err) {
      console.error('Register error:', err);
      res.status(500).json({ error: 'Registration failed.' });
    }
  });

  // Auth: Login
  app.post('/api/auth/login', async (req, res) => {
    try {
      const email = String(req.body?.email || '').trim().toLowerCase();
      const password = String(req.body?.password || '');

      if (!isValidEmail(email) || !password) {
        res.status(400).json({ error: 'Email and password are required.' });
        return;
      }

      const matched = await db.select().from(users).where(eq(users.email, email)).limit(1);
      if (matched.length === 0 || !verifyPassword(password, matched[0].passwordHash)) {
        res.status(401).json({ error: 'Invalid email or password.' });
        return;
      }

      const user = matched[0];
      const now = Date.now();
      const rawToken = crypto.randomBytes(32).toString('hex');
      const sessionId = crypto.randomUUID();

      await db.insert(sessions).values({
        id: sessionId,
        userId: user.id,
        tokenHash: hashToken(rawToken),
        expiresAt: now + SESSION_TTL_MS,
        createdAt: now,
      });

      res.json({
        token: rawToken,
        user: {
          id: user.id,
          email: user.email,
          displayName: user.displayName,
          role: user.role,
        },
      });
    } catch (err) {
      console.error('Login error:', err);
      res.status(500).json({ error: 'Sign in failed.' });
    }
  });

  // Auth: Current User
  app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
    res.json({ user: req.user });
  });

  // Auth: Logout
  app.post('/api/auth/logout', requireAuth, async (req: AuthenticatedRequest, res) => {
    if (req.sessionId) {
      await db.delete(sessions).where(eq(sessions.id, req.sessionId));
    }
    res.json({ ok: true });
  });

  // Projects: List user's saved PLC projects
  app.get('/api/projects', requireAuth, async (req: AuthenticatedRequest, res) => {
    const rows = await db
      .select({
        id: projects.id,
        name: projects.name,
        plcModelId: projects.plcModelId,
        factoryExtensionId: projects.factoryExtensionId,
        createdAt: projects.createdAt,
        updatedAt: projects.updatedAt,
      })
      .from(projects)
      .where(eq(projects.ownerId, req.user!.id))
      .orderBy(desc(projects.updatedAt));

    res.json({ projects: rows });
  });

  // Projects: Get single project
  app.get('/api/projects/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
    const projectId = String(req.params.id || '');
    const rows = await db
      .select()
      .from(projects)
      .where(and(eq(projects.id, projectId), eq(projects.ownerId, req.user!.id)))
      .limit(1);

    if (rows.length === 0) {
      res.status(404).json({ error: 'Project not found.' });
      return;
    }

    const p = rows[0];
    try {
      res.json({
        project: {
          id: p.id,
          name: p.name,
          plcModelId: p.plcModelId,
          factoryExtensionId: p.factoryExtensionId,
          programBlocks: JSON.parse(p.programBlocksJson),
          labels: JSON.parse(p.labelsJson),
          customInstructions: JSON.parse(p.customInstructionsJson || '[]'),
          createdAt: p.createdAt,
          updatedAt: p.updatedAt,
        },
      });
    } catch {
      res.status(500).json({ error: 'Stored project payload is corrupted.' });
    }
  });

  // Projects: Create or Save
  app.post('/api/projects', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const name = String(req.body?.name || '').trim();
      const plcModelId = String(req.body?.plcModelId || '').trim();
      const factoryExtensionId = String(req.body?.factoryExtensionId || '').trim();
      const programBlocks = req.body?.programBlocks;
      const labels = req.body?.labels;
      const customInstructions = req.body?.customInstructions ?? [];

      if (!name || name.length > 120) {
        res.status(400).json({ error: 'Valid project name is required.' });
        return;
      }
      if (!plcModelId || !factoryExtensionId || !Array.isArray(programBlocks) || !Array.isArray(labels)) {
        res.status(400).json({ error: 'Invalid project payload structure.' });
        return;
      }

      const now = Date.now();
      const id = crypto.randomUUID();
      await db.insert(projects).values({
        id,
        ownerId: req.user!.id,
        name,
        plcModelId,
        factoryExtensionId,
        programBlocksJson: JSON.stringify(programBlocks),
        labelsJson: JSON.stringify(labels),
        customInstructionsJson: JSON.stringify(customInstructions),
        createdAt: now,
        updatedAt: now,
      });

      res.status(201).json({
        project: { id, name, plcModelId, factoryExtensionId, createdAt: now, updatedAt: now },
      });
    } catch (err) {
      console.error('Create project error:', err);
      res.status(500).json({ error: 'Failed to save project.' });
    }
  });

  // Projects: Update existing project
  app.put('/api/projects/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const projectId = String(req.params.id || '');
      const existing = await db
        .select({ id: projects.id })
        .from(projects)
        .where(and(eq(projects.id, projectId), eq(projects.ownerId, req.user!.id)))
        .limit(1);

      if (existing.length === 0) {
        res.status(404).json({ error: 'Project not found.' });
        return;
      }

      const name = String(req.body?.name || '').trim();
      const plcModelId = String(req.body?.plcModelId || '').trim();
      const factoryExtensionId = String(req.body?.factoryExtensionId || '').trim();
      const programBlocks = req.body?.programBlocks;
      const labels = req.body?.labels;
      const customInstructions = req.body?.customInstructions ?? [];

      if (!name || !plcModelId || !factoryExtensionId || !Array.isArray(programBlocks) || !Array.isArray(labels)) {
        res.status(400).json({ error: 'Invalid project payload structure.' });
        return;
      }

      const now = Date.now();
      await db
        .update(projects)
        .set({
          name,
          plcModelId,
          factoryExtensionId,
          programBlocksJson: JSON.stringify(programBlocks),
          labelsJson: JSON.stringify(labels),
          customInstructionsJson: JSON.stringify(customInstructions),
          updatedAt: now,
        })
        .where(and(eq(projects.id, projectId), eq(projects.ownerId, req.user!.id)));

      res.json({ ok: true, updatedAt: now });
    } catch (err) {
      console.error('Update project error:', err);
      res.status(500).json({ error: 'Failed to update project.' });
    }
  });

  // Projects: Delete project
  app.delete('/api/projects/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
    const projectId = String(req.params.id || '');
    const result = await db
      .delete(projects)
      .where(and(eq(projects.id, projectId), eq(projects.ownerId, req.user!.id)));

    if (result.changes === 0) {
      res.status(404).json({ error: 'Project not found.' });
      return;
    }
    res.json({ ok: true });
  });

  // Custom PLC Profiles: List & Create for modular hardware extensibility
  app.get('/api/plc-profiles', requireAuth, async (req: AuthenticatedRequest, res) => {
    const rows = await db
      .select()
      .from(customPlcProfiles)
      .where(eq(customPlcProfiles.ownerId, req.user!.id))
      .orderBy(desc(customPlcProfiles.createdAt));

    res.json({
      profiles: rows.map((r) => ({
        id: r.id,
        name: r.name,
        manufacturer: r.manufacturer,
        spec: JSON.parse(r.specJson),
        createdAt: r.createdAt,
      })),
    });
  });

  app.post('/api/plc-profiles', requireAuth, async (req: AuthenticatedRequest, res) => {
    const name = String(req.body?.name || '').trim();
    const manufacturer = String(req.body?.manufacturer || '').trim();
    const spec = req.body?.spec;
    if (!name || name.length > 120 || !manufacturer || manufacturer.length > 80 || !spec || typeof spec !== 'object') {
      res.status(400).json({ error: 'Invalid PLC profile definition.' });
      return;
    }
    const id = typeof spec.id === 'string' && spec.id.trim() ? spec.id.trim() : `custom-${crypto.randomUUID().slice(0, 8)}`;
    const now = Date.now();
    await db.insert(customPlcProfiles).values({
      id,
      ownerId: req.user!.id,
      name,
      manufacturer,
      specJson: JSON.stringify(spec),
      createdAt: now,
    });
    res.status(201).json({ profile: { id, name, manufacturer, spec, createdAt: now } });
  });

  app.delete('/api/plc-profiles/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
    const profileId = String(req.params.id || '');
    const result = await db
      .delete(customPlcProfiles)
      .where(and(eq(customPlcProfiles.id, profileId), eq(customPlcProfiles.ownerId, req.user!.id)));
    if (result.changes === 0) {
      res.status(404).json({ error: 'PLC profile not found.' });
      return;
    }
    res.json({ ok: true });
  });

  // Multimodal AI Copilot: Ladder Designer, FX5U 3D Pin Setup, and 3D Factory I/O Generator
  app.post('/api/copilot', async (req: Request, res: Response) => {
    try {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey || !aiClient) {
        res.status(503).json({
          error:
            'GEMINI_API_KEY belum dikonfigurasi di server. Atur secret GEMINI_API_KEY di panel Settings > Secrets AI Studio.',
        });
        return;
      }

      const message = String(req.body?.message || '').trim();
      const images = Array.isArray(req.body?.images) ? req.body.images : [];
      const workspaceContext = req.body?.workspaceContext || {};

      if (!message && images.length === 0) {
        res.status(400).json({ error: 'Prompt pesan atau gambar lampiran diperlukan.' });
        return;
      }

      const opcodesList = INSTRUCTION_LIBRARY.map(
        (m) => `${m.opcode}(${m.role}: addr=${m.defaultAddress}${m.defaultPreset ? ', preset=' + m.defaultPreset : ''}${m.defaultOperand2 ? ', op2=' + m.defaultOperand2 : ''}${m.defaultOperand3 ? ', op3=' + m.defaultOperand3 : ''})`
      ).join('\n');

      const builtinPlants = listFactoryExtensions();
      const plantCatalog = builtinPlants
        .map(
          (p) =>
            `- ${p.id} ("${p.name}"): tags=[${p.ioTags.map((t) => `${t.tag}->${t.defaultAddress}`).join(', ')}]`
        )
        .join('\n');

      const componentCatalogText = Object.values(FACTORY_COMPONENT_CATALOG)
        .map((c) => `- ${c.type} [${c.direction}, defaultColor=${c.defaultColor}]: ${c.description}`)
        .join('\n');

      const systemInstruction = `You are Automation Studio Senior PLC & Factory I/O Engineering Copilot for Mitsubishi MELSEC iQ-F FX5U-32MR/ES (Octal inputs X0..X17, X10..X17; Octal outputs Y0..Y17, Y10..Y17; registers D0..D7999; bits M0..M7679; timers T0..T511 base 100ms K10=1.0s; counters C0..C255; special relays SM400=AlwaysON, SM402=Init, SM412=1s).
You can inspect user screenshots (Ladder diagram, 3D FX5U PLC terminal view, 3D Factory I/O scene) and design real, executable, error-free automation configurations.

Supported Ladder Opcodes:
${opcodesList}

Built-in 3D Factory I/O Plants (use ONLY when the user asks for that full machine):
${plantCatalog}

3D Factory I/O Knowledge Graph Component Catalog (for customFactoryScene.knowledgeGraph):
${componentCatalogText}

Rules when proposing workspace changes ("applyAction"):
1. Only include "applyAction" when the user asks to generate, build, wire, fix, audit/repair, or design a Ladder program, FX5U pin setup, or 3D Factory I/O plant. If the user just asks a conceptual question, set applyAction = null.
2. CRITICAL — 3D Factory I/O Knowledge Graph Precision:
   - Whenever the user asks for a custom hardware layout, simple pushbutton/lamp demo, traffic light, control desk, or explicitly asks to remove/exclude conveyors or motors (e.g., "hanya ada lampu dan button", "tanpa conveyor", "2 tombol 2 lampu"):
     * ALWAYS set factoryExtensionId = "custom" (NEVER return a built-in plant like control-bench-3d or sorting-dosing-plant that adds unrequested motors/conveyors!).
     * Provide "customFactoryScene" with environmentMode = "discrete_panel" (for control panel/buttons/lamps/switches/buzzers/relays ONLY), "motor_bench" (if motor_3phase is requested), "process_cell" (if process_tank is requested), or "conveyor_line" (ONLY if a conveyor/sorter/dosing line is requested).
     * Construct "customFactoryScene.knowledgeGraph" with exact "nodes" (only the components the user asked for!) and causal "edges" ("INPUT_TO_PLC", "PLC_DRIVES_ACTUATOR", "INTERLOCKS", "SENSES_PROCESS", "DRIVES_REG").
     * Every input node (pushbutton_no, pushbutton_nc, selector_switch, estop_mushroom, photoeye_sensor, etc.) MUST use an Input pin (X0..X17). Every output/indicator/actuator node (pilot_lamp, stack_light, buzzer_alarm, relay_contactor, etc.) MUST use an Output pin (Y0..Y17).
3. When generating Ladder blocks, ALWAYS follow real industrial fail-safe NC/NO polarity:
   - If you include an NC Stop Pushbutton (pushbutton_nc / Plant_Stop_PB, 1=Idle, 0=Pressed) or NC Safety E-Stop (estop_mushroom / Safety_EStop_Loop, 1=Safe, 0=Tripped): ALWAYS use NO contact (LD/AND) in series on run rungs so normal idle=1 passes power and pressing Stop (0) breaks the latch!
   - If you include Thermal Overload (thermal_overload / Motor_M1_OL_Fault, 0=Healthy, 1=Trip): use NC contact (LDI/ANI) on motor rungs and NO contact (LD -> OUT fault) on alarm rungs.
   - For a simple NO Pushbutton (pushbutton_no, 0=Idle, 1=Pressed) lighting a Pilot Lamp: use LD X0 -> OUT Y0 (momentary) or 3-wire parallel OR seal-in if latching with Stop is requested.
   - Never leave empty rungs, double-coil conflicts on the same OUT address, or invalid FX5U octal pins (no X8/X9/Y8/Y9!).
4. Each rung's "chain" is an array of items:
   - Series instruction item: {"kind":"instruction","opcode":"LD","address":"X0"} (use LD/LDI for first contact, AND/ANI for series contacts, OUT/SET/RST/TON/CTU etc. for output/coil). Omit "preset", "operand2", "operand3" unless the opcode uses them (e.g. TON preset="K20").
   - Parallel OR branch item: {"kind":"parallel","branches":[[{"opcode":"LD","address":"X0"}],[{"opcode":"LD","address":"Y0"}]]}.
5. Ensure EVERY physical I/O pin (X*, Y*, D*) referenced in Ladder AND EVERY node in customFactoryScene.knowledgeGraph has a matching entry in "labels" where "address" matches plcAddress and "pinBinding" EXACTLY matches ioTag! Internal bits/timers/counters (M*, T*, C*) can omit pinBinding.
6. Reply clearly and concisely (2-5 sentences) in the same language as the user (Indonesian if asked in Indonesian). Keep all JSON IDs, descriptions, and rung comments concise and single-line — NEVER emit huge or repetitive text.`;

      const parts: Array<{ text?: string; inlineData?: { mimeType: string; data: string } }> = [];
      for (const img of images.slice(0, 4)) {
        if (img && typeof img.base64 === 'string' && img.base64.length > 0) {
          parts.push({
            inlineData: {
              mimeType: String(img.mimeType || 'image/png'),
              data: img.base64,
            },
          });
        }
      }

      const ctxLabels = Array.isArray(workspaceContext?.labels)
        ? workspaceContext.labels
            .slice(0, 24)
            .map((l: Record<string, unknown>) => `${String(l?.address || '')}=${String(l?.tagName || '')}`)
            .join(', ')
        : '';
      const ctxBlocks = Array.isArray(workspaceContext?.programBlocks)
        ? workspaceContext.programBlocks
            .slice(0, 3)
            .map((b: Record<string, unknown>) => {
              const rungs = Array.isArray(b?.rungs) ? b.rungs : [];
              return `${String(b?.name || 'MAIN')}(${rungs.length} rungs)`;
            })
            .join(', ')
        : '';
      const contextText = `Current Active Workspace: project="${String(workspaceContext?.projectName || '')}", plc="${String(workspaceContext?.plcModelName || 'FX5U-32MR/ES')}", factory="${String(workspaceContext?.factoryExtensionId || '')}" (${String(workspaceContext?.activeFactoryName || '')}), blocks=[${ctxBlocks}], tags=[${ctxLabels}].

User Request:
${message || 'Tolong analisa gambar lampiran ini dan berikan saran atau perbaikan engineering.'}`;

      parts.push({ text: contextText });

      const branchLeafSchema = {
        type: Type.OBJECT,
        properties: {
          opcode: { type: Type.STRING },
          address: { type: Type.STRING },
          preset: { type: Type.STRING },
          operand2: { type: Type.STRING },
          operand3: { type: Type.STRING },
          comment: { type: Type.STRING },
        },
        required: ['opcode', 'address'],
      };

      const seriesInstructionSchema = {
        type: Type.OBJECT,
        properties: {
          kind: { type: Type.STRING, enum: ['instruction'] },
          opcode: { type: Type.STRING },
          address: { type: Type.STRING },
          preset: { type: Type.STRING },
          operand2: { type: Type.STRING },
          operand3: { type: Type.STRING },
          comment: { type: Type.STRING },
        },
        required: ['kind', 'opcode', 'address'],
      };

      const parallelBranchSchema = {
        type: Type.OBJECT,
        properties: {
          kind: { type: Type.STRING, enum: ['parallel'] },
          branches: {
            type: Type.ARRAY,
            items: {
              type: Type.ARRAY,
              items: branchLeafSchema,
            },
          },
        },
        required: ['kind', 'branches'],
      };

      const componentEnum = Object.keys(FACTORY_COMPONENT_CATALOG);

      const copilotResponseSchema = {
        type: Type.OBJECT,
        properties: {
          reply: {
            type: Type.STRING,
            description: 'Concise engineering explanation (2-5 sentences) for the user.',
          },
          applyAction: {
            type: Type.OBJECT,
            nullable: true,
            properties: {
              summary: { type: Type.STRING },
              projectName: { type: Type.STRING },
              factoryExtensionId: { type: Type.STRING },
              customFactoryScene: {
                type: Type.OBJECT,
                nullable: true,
                properties: {
                  id: { type: Type.STRING },
                  name: { type: Type.STRING },
                  title: { type: Type.STRING },
                  description: { type: Type.STRING },
                  environmentMode: {
                    type: Type.STRING,
                    enum: ['discrete_panel', 'motor_bench', 'conveyor_line', 'process_cell'],
                  },
                  workpieceType: {
                    type: Type.STRING,
                    enum: ['tote', 'bottle', 'crate'],
                  },
                  conveyorLength: { type: Type.NUMBER },
                  stations: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        type: {
                          type: Type.STRING,
                          enum: ['dosing_tank', 'fill_head', 'reject_pusher', 'vision_camera', 'stamping_press'],
                        },
                        xOffset: { type: Type.NUMBER },
                        label: { type: Type.STRING },
                      },
                      required: ['type', 'xOffset'],
                    },
                  },
                  knowledgeGraph: {
                    type: Type.OBJECT,
                    nullable: true,
                    properties: {
                      environmentMode: {
                        type: Type.STRING,
                        enum: ['discrete_panel', 'motor_bench', 'conveyor_line', 'process_cell'],
                      },
                      nodes: {
                        type: Type.ARRAY,
                        items: {
                          type: Type.OBJECT,
                          properties: {
                            id: { type: Type.STRING },
                            componentType: { type: Type.STRING, enum: componentEnum },
                            label: { type: Type.STRING },
                            ioTag: { type: Type.STRING },
                            plcAddress: { type: Type.STRING },
                            color: { type: Type.STRING, enum: ['green', 'red', 'amber', 'blue', 'white', 'slate'] },
                            normallyClosed: { type: Type.BOOLEAN },
                            xOffset: { type: Type.NUMBER },
                            zOffset: { type: Type.NUMBER },
                          },
                          required: ['id', 'componentType', 'label', 'ioTag', 'plcAddress'],
                        },
                      },
                      edges: {
                        type: Type.ARRAY,
                        items: {
                          type: Type.OBJECT,
                          properties: {
                            fromNodeId: { type: Type.STRING },
                            toNodeId: { type: Type.STRING },
                            relation: {
                              type: Type.STRING,
                              enum: ['INPUT_TO_PLC', 'PLC_DRIVES_ACTUATOR', 'INTERLOCKS', 'SENSES_PROCESS', 'DRIVES_REG'],
                            },
                            plcAddress: { type: Type.STRING },
                            description: { type: Type.STRING },
                          },
                          required: ['fromNodeId', 'toNodeId', 'relation'],
                        },
                      },
                    },
                    required: ['environmentMode', 'nodes', 'edges'],
                  },
                },
                required: ['name', 'title', 'description', 'environmentMode', 'knowledgeGraph'],
              },
              labels: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    address: { type: Type.STRING },
                    tagName: { type: Type.STRING },
                    description: { type: Type.STRING },
                    pinBinding: { type: Type.STRING },
                    dataType: { type: Type.STRING, enum: ['BIT', 'WORD', 'TIMER', 'COUNTER'] },
                  },
                  required: ['address', 'tagName', 'description', 'dataType'],
                },
              },
              programBlocks: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    name: { type: Type.STRING },
                    rungs: {
                      type: Type.ARRAY,
                      items: {
                        type: Type.OBJECT,
                        properties: {
                          number: { type: Type.STRING },
                          comment: { type: Type.STRING },
                          chain: {
                            type: Type.ARRAY,
                            items: { anyOf: [seriesInstructionSchema, parallelBranchSchema] },
                          },
                        },
                        required: ['number', 'comment', 'chain'],
                      },
                    },
                  },
                  required: ['name', 'rungs'],
                },
              },
            },
            required: ['summary', 'projectName', 'factoryExtensionId', 'customFactoryScene', 'labels', 'programBlocks'],
          },
        },
        required: ['reply'],
      };

      const validOpcodes = new Set(INSTRUCTION_LIBRARY.map((m) => m.opcode));
      const contactAliasMap: Record<string, InstructionOpcode> = {
        AND: 'LD',
        OR: 'LD',
        ANI: 'LDI',
        ORI: 'LDI',
        ANDP: 'LDP',
        ORP: 'LDP',
        ANDF: 'LDF',
        ORF: 'LDF',
      };
      const toNormalizedProposal = (raw: Record<string, unknown> | null | undefined): CopilotProposalInput | null => {
        if (!raw || typeof raw !== 'object') return null;
        const seed = Date.now();
        const normalizeLeaf = (leafRaw: Record<string, unknown>, key: string): LadderInstructionNode => {
          const rawStr = String(leafRaw.opcode || 'LD').trim().toUpperCase();
          const rawOp = (contactAliasMap[rawStr] || rawStr) as InstructionOpcode;
          const opcode: InstructionOpcode = validOpcodes.has(rawOp) ? rawOp : 'LD';
          const node: LadderInstructionNode = {
            id: `srv-node-${key}`,
            kind: 'instruction',
            opcode,
            address: String(leafRaw.address || 'X0').trim().toUpperCase(),
          };
          if (leafRaw.preset) node.preset = String(leafRaw.preset).trim().toUpperCase();
          if (leafRaw.operand2) node.operand2 = String(leafRaw.operand2).trim().toUpperCase();
          if (leafRaw.operand3) node.operand3 = String(leafRaw.operand3).trim().toUpperCase();
          if (leafRaw.comment) node.comment = String(leafRaw.comment).trim();
          return node;
        };

        const programBlocks: LadderProgramBlock[] | undefined = Array.isArray(raw.programBlocks)
          ? raw.programBlocks.map((bRaw, bIdx) => {
              const bObj = (bRaw || {}) as Record<string, unknown>;
              const rawRungs = Array.isArray(bObj.rungs) ? bObj.rungs : [];
              return {
                id: `srv-blk-${seed}-${bIdx}`,
                name: String(bObj.name || `MAIN_OB${bIdx + 1}`).trim(),
                language: 'LD' as const,
                rungs: rawRungs.map((rRaw, rIdx) => {
                  const rObj = (rRaw || {}) as Record<string, unknown>;
                  const rawChain = Array.isArray(rObj.chain) ? rObj.chain : [];
                  const chain: LadderChainItem[] = rawChain.map((cRaw, cIdx) => {
                    const cObj = (cRaw || {}) as Record<string, unknown>;
                    if (cObj.kind === 'parallel' && Array.isArray(cObj.branches)) {
                      return {
                        id: `srv-par-${seed}-${bIdx}-${rIdx}-${cIdx}`,
                        kind: 'parallel' as const,
                        branches: cObj.branches.map((br, brIdx) =>
                          (Array.isArray(br) ? br : []).map((leaf, lIdx) =>
                            normalizeLeaf(
                              (leaf || {}) as Record<string, unknown>,
                              `${seed}-${bIdx}-${rIdx}-${cIdx}-${brIdx}-${lIdx}`
                            )
                          )
                        ),
                      };
                    }
                    return normalizeLeaf(cObj, `${seed}-${bIdx}-${rIdx}-${cIdx}`);
                  });
                  return {
                    id: `srv-rung-${seed}-${bIdx}-${rIdx}`,
                    number: String(rObj.number ?? String(rIdx).padStart(4, '0')),
                    comment: String(rObj.comment || `Network ${String(rIdx).padStart(4, '0')}`),
                    chain,
                  };
                }),
              };
            })
          : undefined;

        const labels: SymbolicLabel[] | undefined = Array.isArray(raw.labels)
          ? raw.labels.map((lRaw) => {
              const lObj = (lRaw || {}) as Record<string, unknown>;
              const dt = String(lObj.dataType || 'BIT').toUpperCase();
              return {
                address: String(lObj.address || 'X0').trim().toUpperCase(),
                tagName: String(lObj.tagName || lObj.address || 'Tag').trim(),
                description: String(lObj.description || '').trim(),
                pinBinding: lObj.pinBinding ? String(lObj.pinBinding).trim() : undefined,
                dataType: dt === 'WORD' || dt === 'TIMER' || dt === 'COUNTER' ? dt : 'BIT',
              };
            })
          : undefined;

        const customFactoryScene = normalizeCustomFactorySceneSpec(raw.customFactoryScene, seed);
        return {
          summary: raw.summary ? String(raw.summary) : undefined,
          projectName: raw.projectName ? String(raw.projectName) : undefined,
          factoryExtensionId: raw.factoryExtensionId ? String(raw.factoryExtensionId).trim() : undefined,
          customFactoryScene,
          labels,
          programBlocks,
        };
      };

      type CopilotJsonPayload = {
        reply: string;
        applyAction?: Record<string, unknown> | null;
      };

      const parseCopilotJson = (raw: string): CopilotJsonPayload | null => {
        const cleaned = raw
          .trim()
          .replace(/^```(?:json)?\s*/i, '')
          .replace(/\s*```$/i, '')
          .trim();
        if (!cleaned) return null;
        try {
          const obj = JSON.parse(cleaned) as CopilotJsonPayload;
          return obj && typeof obj === 'object' ? obj : null;
        } catch {
          // Attempt balanced top-level JSON object extraction if trailing chars exist
          const start = cleaned.indexOf('{');
          if (start >= 0) {
            let depth = 0;
            let inStr = false;
            let esc = false;
            for (let i = start; i < cleaned.length; i++) {
              const ch = cleaned[i];
              if (esc) {
                esc = false;
                continue;
              }
              if (ch === '\\' && inStr) {
                esc = true;
                continue;
              }
              if (ch === '"') {
                inStr = !inStr;
                continue;
              }
              if (!inStr) {
                if (ch === '{') depth++;
                else if (ch === '}') {
                  depth--;
                  if (depth === 0) {
                    try {
                      const sub = JSON.parse(cleaned.slice(start, i + 1)) as CopilotJsonPayload;
                      return sub && typeof sub === 'object' ? sub : null;
                    } catch {
                      break;
                    }
                  }
                }
              }
            }
          }
          return null;
        }
      };

      const response = await aiClient.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: { parts },
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: copilotResponseSchema,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        res.status(502).json({ error: 'Gemini mengembalikan respons kosong.' });
        return;
      }

      let parsed = parseCopilotJson(rawText);
      if (!parsed) {
        console.warn(
          'Copilot primary JSON parse failed (length=%d, finishReason=%s). Retrying compact JSON...',
          rawText.length,
          response.candidates?.[0]?.finishReason
        );
        const compactParts = [
          ...parts.slice(0, -1),
          {
            text: `User Request: ${message || 'Analisa lampiran gambar ini.'}\n\nIMPORTANT: Produce a COMPACT, valid JSON response strictly matching the schema. Keep reply under 400 characters and keep rungs/nodes/edges minimal.`,
          },
        ];
        const retryRes = await aiClient.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: { parts: compactParts },
          config: {
            systemInstruction,
            responseMimeType: 'application/json',
            responseSchema: copilotResponseSchema,
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          },
        });
        const retryText = (retryRes.text ?? '').trim();
        parsed = parseCopilotJson(retryText);
        if (!parsed) {
          res.status(502).json({
            error: 'Respons JSON Copilot terpotong atau tidak valid. Silakan coba kirim ulang dengan prompt lebih spesifik.',
          });
          return;
        }
      }

      const builtinMeta = builtinPlants.map((p) => ({ id: p.id, name: p.name, ioTags: p.ioTags }));
      let validationReport = validateCopilotProposal({
        proposal: toNormalizedProposal(parsed.applyAction),
        userMessage: message,
        builtinPlants: builtinMeta,
      });

      // Self-verification repair pass if any Ladder, Pin Assignment, or 3D Knowledge Graph check fails
      if (parsed.applyAction && !validationReport.valid) {
        const errorList = validationReport.issues
          .filter((i) => i.severity === 'error')
          .map((i) => `- [${i.layer.toUpperCase()}] ${i.message}`)
          .join('\n');

        const repairPrompt = `Your previous automation blueprint failed automated engineering validation checks:
${errorList}

Original User Request: ${message}
Previous JSON Output (compact):
${JSON.stringify(parsed).slice(0, 8000)}

Fix ALL validation errors above across Ladder rungs, FX5U-32MR/ES pin labels/pinBinding, and customFactoryScene.knowledgeGraph (preserving environmentMode, exact nodes requested, and exact ioTag/plcAddress parity). Return a compact corrected JSON.`;

        try {
          const repairRes = await aiClient.models.generateContent({
            model: 'gemini-4-hydrogen',
            contents: { parts: [{ text: repairPrompt }] },
            config: {
              systemInstruction,
              responseMimeType: 'application/json',
              responseSchema: copilotResponseSchema,
              thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            },
          });
          const repairText = (repairRes.text ?? '').trim();
          const repairedParsed = repairText ? parseCopilotJson(repairText) : null;
          if (repairedParsed) {
            const repairedReport = validateCopilotProposal({
              proposal: toNormalizedProposal(repairedParsed.applyAction),
              userMessage: message,
              builtinPlants: builtinMeta,
            });
            if (
              repairedReport.valid ||
              repairedReport.issues.filter((i) => i.severity === 'error').length <=
                validationReport.issues.filter((i) => i.severity === 'error').length
            ) {
              parsed = repairedParsed;
              validationReport = repairedReport;
            }
          }
        } catch (repairErr) {
          console.warn('Copilot self-repair skipped:', repairErr);
        }
      }

      res.json({
        ...parsed,
        reply: String(parsed.reply || 'Konfigurasi selesai disiapkan.'),
        validationReport,
      });
    } catch (err: unknown) {
      console.error('Copilot Gemini error:', err);
      const msg = err instanceof Error ? err.message : 'Gagal memproses permintaan Copilot Gemini.';
      const status = msg.includes('PERMISSION_DENIED') || msg.includes('API_KEY') ? 403 : 500;
      res.status(status).json({ error: msg });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Automation Studio server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
