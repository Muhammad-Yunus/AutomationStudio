import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { and, desc, eq, gt } from 'drizzle-orm';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, Type } from '@google/genai';
import { db } from './src/db/index.ts';
import { customPlcProfiles, projects, sessions, users } from './src/db/schema.ts';
import { INSTRUCTION_LIBRARY } from './src/engine/instructionRegistry.ts';
import { listFactoryExtensions } from './src/factory/factoryRegistry.ts';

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

      const plantCatalog = listFactoryExtensions()
        .map(
          (p) =>
            `- ${p.id} ("${p.name}"): tags=[${p.ioTags.map((t) => `${t.tag}->${t.defaultAddress}`).join(', ')}]`
        )
        .join('\n');

      const systemInstruction = `You are Automation Studio Senior PLC & Factory I/O Engineering Copilot for Mitsubishi MELSEC iQ-F FX5U-32MR/ES (Octal inputs X0..X17, X10..X17; Octal outputs Y0..Y17, Y10..Y17; registers D0..D7999; bits M0..M7679; timers T0..T511 base 100ms K10=1.0s; counters C0..C255; special relays SM400=AlwaysON, SM402=Init, SM412=1s).
You can inspect user screenshots (Ladder diagram, 3D FX5U PLC terminal view, 3D Factory I/O scene) and design real, executable, error-free automation configurations.

Supported Ladder Opcodes:
${opcodesList}

Built-in 3D Factory I/O Plants:
${plantCatalog}

Rules when proposing workspace changes ("applyAction"):
1. Only include "applyAction" when the user asks to generate, build, wire, fix, audit/repair, or design a Ladder program, FX5U pin setup, or 3D Factory I/O plant. If the user just asks a conceptual question, set applyAction = null.
2. When generating Ladder blocks, ALWAYS follow real industrial fail-safe NC/NO polarity matching Automation Studio hardware:
   - Plant_Stop_PB (X1) is wired NC (1=Idle, 0=Pressed) -> ALWAYS use NO contact (LD X1) in series for run/seal-in rungs so normal idle=1 passes power and pressing Stop (0) breaks the latch!
   - Safety_EStop_Loop (X4) is wired NC healthy (1=Safe, 0=Tripped) -> ALWAYS use NO contact (LD X4) in series for run/seal-in rungs!
   - Thermal_OL (X5) is an active-HIGH overload trip relay (0=Healthy, 1=Trip) -> use NC contact (LDI X5) in series on motor/drive rungs, AND use NO contact (LD X5 -> OUT Y3) for Fault_Beacon!
   - Always drive Run_Beacon (Y4) from active run state (e.g. LD Y0 -> OUT Y4) and wire all plant actuators (Y0, Y1, Y2, Y3, Y4) cleanly with 3-wire parallel OR seal-in on X0/Y0 and valid timer/counter presets (K3, K10, K30, etc.).
3. Each rung's "chain" is an array of items. An item has kind="instruction" (with opcode, address, optional preset, operand2, operand3) OR kind="parallel" (with "branches": array of branches, where each branch is an array of instruction objects with opcode, address, preset, operand2, operand3).
4. Ensure all FX5U I/O pins referenced in Ladder are documented in "labels" with accurate "pinBinding" matching the chosen plant's Factory I/O tag names.
5. If user asks for a brand-new custom 3D Factory I/O layout that doesn't fit one of the 6 built-in plants cleanly, set factoryExtensionId="custom" and provide "customFactoryScene" with workpieceType ("tote"|"bottle"|"crate"), conveyorLength (7..12), and 1..4 stations from ("dosing_tank"|"fill_head"|"reject_pusher"|"vision_camera"|"stamping_press") positioned cleanly along xOffset (-3.5..+3.5). Otherwise pick the best matching built-in plant ID.
6. Reply clearly in the same language as the user (Indonesian if asked in Indonesian, concise engineering style).`;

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

      const contextText = `Current Active Workspace State:
${JSON.stringify(workspaceContext).slice(0, 12000)}

User Request:
${message || 'Tolong analisa gambar lampiran ini dan berikan saran atau perbaikan engineering.'}`;

      parts.push({ text: contextText });

      const leafInstructionSchema = {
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

      const chainItemSchema = {
        type: Type.OBJECT,
        properties: {
          kind: { type: Type.STRING, description: '"instruction" or "parallel"' },
          opcode: { type: Type.STRING },
          address: { type: Type.STRING },
          preset: { type: Type.STRING },
          operand2: { type: Type.STRING },
          operand3: { type: Type.STRING },
          comment: { type: Type.STRING },
          branches: {
            type: Type.ARRAY,
            items: {
              type: Type.ARRAY,
              items: leafInstructionSchema,
            },
          },
        },
        required: ['kind'],
      };

      const response = await aiClient.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: { parts },
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              reply: {
                type: Type.STRING,
                description: 'Clear engineering explanation and walkthrough for the user.',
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
                      workpieceType: { type: Type.STRING },
                      conveyorLength: { type: Type.NUMBER },
                      stations: {
                        type: Type.ARRAY,
                        items: {
                          type: Type.OBJECT,
                          properties: {
                            type: { type: Type.STRING },
                            xOffset: { type: Type.NUMBER },
                            label: { type: Type.STRING },
                          },
                          required: ['type', 'xOffset'],
                        },
                      },
                    },
                    required: ['name', 'title', 'description', 'workpieceType', 'stations'],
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
                        dataType: { type: Type.STRING },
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
                                items: chainItemSchema,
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
              },
            },
            required: ['reply'],
          },
        },
      });

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        res.status(502).json({ error: 'Gemini mengembalikan respons kosong.' });
        return;
      }

      const parsed = JSON.parse(rawText);
      res.json(parsed);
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
