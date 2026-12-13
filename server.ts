import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { and, desc, eq, gt } from 'drizzle-orm';
import { createServer as createViteServer } from 'vite';
import { db } from './src/db/index.ts';
import { customPlcProfiles, projects, sessions, users } from './src/db/schema.ts';

const PORT = Number(process.env.PORT) || 3000;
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
  app.use(express.json({ limit: '2mb' }));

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
