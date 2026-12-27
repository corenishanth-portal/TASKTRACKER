import express, { type NextFunction, type Request, type Response } from 'express';
import {
  HttpError,
  dbAuthorizeStaff,
  dbClaimFirstAdmin,
  dbCreateAuthorizedAccount,
  dbCreateTeam,
  dbCreateWorkItem,
  dbCreateWorkTitle,
  dbDeleteTeam,
  dbDeleteWorkItem,
  dbDeleteWorkTitle,
  dbGoogleAuth,
  dbRemoveStaffMember,
  dbResetPassword,
  dbSignInWithPassword,
  dbUpdateStaffMember,
  dbUpdateTeam,
  dbUpdateWorkItem,
  dbUpdateWorkTitle,
  getDatabaseHealth,
  initDatabase,
  readActivityLogsSnapshot,
  readAuthStateSnapshot,
  readHomeWorkspaceSnapshot,
  readTeamsSnapshot,
} from './db.ts';
import type { UserRole } from '../src/core/authEngine.ts';
import type { TitleAccent, WorkPriority, WorkStatus } from '../src/core/workTypes.ts';
import type { TeamAccent, TeamStatus } from '../src/core/teamTypes.ts';
import { clearSessionCookie, getSessionEmail, setSessionCookie } from './session.ts';

type AsyncHandler = (req: Request, res: Response, next: NextFunction) => Promise<void>;

function asyncRoute(fn: AsyncHandler) {
  return (req: Request, res: Response, next: NextFunction) => {
    fn(req, res, next).catch(next);
  };
}

export function createApiRouter() {
  const router = express.Router();

  router.get(
    '/health',
    asyncRoute(async (_req, res) => {
      const health = getDatabaseHealth();
      if (!health.ok) {
        const retry = await initDatabase();
        const refreshed = getDatabaseHealth();
        res.status(retry.ok ? 200 : 503).json(refreshed);
        return;
      }
      res.json(health);
    }),
  );

  router.get(
    '/auth/state',
    asyncRoute(async (req, res) => {
      const sessionEmail = getSessionEmail(req);
      const state = await readAuthStateSnapshot(sessionEmail);
      if (sessionEmail && !state.currentUserEmail) {
        clearSessionCookie(res, req);
      }
      res.json({ state });
    }),
  );

  router.post(
    '/auth/signin',
    asyncRoute(async (req, res) => {
      const { email, password } = (req.body ?? {}) as { email?: string; password?: string };
      const signedInEmail = await dbSignInWithPassword(String(email ?? ''), String(password ?? ''));
      setSessionCookie(res, signedInEmail, req);
      const state = await readAuthStateSnapshot(signedInEmail);
      res.json({ state });
    }),
  );

  router.post(
    '/auth/create-account',
    asyncRoute(async (req, res) => {
      const { email, fullName, password } = (req.body ?? {}) as {
        email?: string;
        fullName?: string;
        password?: string;
      };
      const signedInEmail = await dbCreateAuthorizedAccount({
        email: String(email ?? ''),
        fullName: String(fullName ?? ''),
        password: String(password ?? ''),
      });
      setSessionCookie(res, signedInEmail, req);
      const state = await readAuthStateSnapshot(signedInEmail);
      res.json({ state });
    }),
  );

  router.post(
    '/auth/google',
    asyncRoute(async (req, res) => {
      const { email, fullName } = (req.body ?? {}) as { email?: string; fullName?: string };
      const signedInEmail = await dbGoogleAuth(String(email ?? ''), String(fullName ?? ''));
      setSessionCookie(res, signedInEmail, req);
      const state = await readAuthStateSnapshot(signedInEmail);
      res.json({ state });
    }),
  );

  router.post(
    '/auth/reset-password',
    asyncRoute(async (req, res) => {
      const { email, newPassword } = (req.body ?? {}) as {
        email?: string;
        newPassword?: string;
      };
      await dbResetPassword(String(email ?? ''), String(newPassword ?? ''));
      const state = await readAuthStateSnapshot(getSessionEmail(req));
      res.json({ state });
    }),
  );

  router.post(
    '/auth/claim-first-admin',
    asyncRoute(async (req, res) => {
      const { email, fullName, password } = (req.body ?? {}) as {
        email?: string;
        fullName?: string;
        password?: string;
      };
      const signedInEmail = await dbClaimFirstAdmin({
        email: String(email ?? ''),
        fullName: String(fullName ?? ''),
        password: String(password ?? ''),
      });
      setSessionCookie(res, signedInEmail, req);
      const state = await readAuthStateSnapshot(signedInEmail);
      res.json({ state });
    }),
  );

  router.post(
    '/auth/signout',
    asyncRoute(async (req, res) => {
      clearSessionCookie(res, req);
      const state = await readAuthStateSnapshot(null);
      res.json({ state });
    }),
  );

  router.post(
    '/staff/authorize',
    asyncRoute(async (req, res) => {
      const actorEmail = getSessionEmail(req);
      const { email, role, department, isImportant } = (req.body ?? {}) as {
        email?: string;
        role?: UserRole;
        department?: string;
        isImportant?: boolean;
      };
      await dbAuthorizeStaff(actorEmail, {
        email: String(email ?? ''),
        role: role as UserRole,
        department: String(department ?? 'Operations'),
        isImportant: Boolean(isImportant),
      });
      const state = await readAuthStateSnapshot(actorEmail);
      res.json({ state });
    }),
  );

  router.patch(
    '/staff/:email',
    asyncRoute(async (req, res) => {
      const actorEmail = getSessionEmail(req);
      const targetEmail = decodeURIComponent(String(req.params.email ?? ''));
      const patch = (req.body ?? {}) as {
        role?: UserRole;
        department?: string;
        isImportant?: boolean;
      };
      await dbUpdateStaffMember(actorEmail, targetEmail, patch);
      const state = await readAuthStateSnapshot(actorEmail);
      res.json({ state });
    }),
  );

  router.delete(
    '/staff/:email',
    asyncRoute(async (req, res) => {
      const actorEmail = getSessionEmail(req);
      const targetEmail = decodeURIComponent(String(req.params.email ?? ''));
      await dbRemoveStaffMember(actorEmail, targetEmail);
      const state = await readAuthStateSnapshot(actorEmail);
      res.json({ state });
    }),
  );

  router.get(
    '/workspace',
    asyncRoute(async (req, res) => {
      const actorEmail = getSessionEmail(req);
      const workspace = await readHomeWorkspaceSnapshot(actorEmail);
      res.json({ workspace });
    }),
  );

  router.post(
    '/titles',
    asyncRoute(async (req, res) => {
      const actorEmail = getSessionEmail(req);
      const { name, description, accent } = (req.body ?? {}) as {
        name?: string;
        description?: string;
        accent?: TitleAccent;
      };
      await dbCreateWorkTitle(actorEmail, {
        name: String(name ?? ''),
        description: description !== undefined ? String(description) : '',
        accent,
      });
      const workspace = await readHomeWorkspaceSnapshot(actorEmail);
      res.json({ workspace });
    }),
  );

  router.patch(
    '/titles/:id',
    asyncRoute(async (req, res) => {
      const actorEmail = getSessionEmail(req);
      const titleId = decodeURIComponent(String(req.params.id ?? ''));
      const patch = (req.body ?? {}) as {
        name?: string;
        description?: string;
        accent?: TitleAccent;
      };
      await dbUpdateWorkTitle(actorEmail, titleId, patch);
      const workspace = await readHomeWorkspaceSnapshot(actorEmail);
      res.json({ workspace });
    }),
  );

  router.delete(
    '/titles/:id',
    asyncRoute(async (req, res) => {
      const actorEmail = getSessionEmail(req);
      const titleId = decodeURIComponent(String(req.params.id ?? ''));
      await dbDeleteWorkTitle(actorEmail, titleId);
      const workspace = await readHomeWorkspaceSnapshot(actorEmail);
      res.json({ workspace });
    }),
  );

  router.post(
    '/works',
    asyncRoute(async (req, res) => {
      const actorEmail = getSessionEmail(req);
      const body = (req.body ?? {}) as {
        titleId?: string;
        workName?: string;
        details?: string;
        status?: WorkStatus;
        priority?: WorkPriority;
        assignedToEmail?: string | null;
        dueDate?: string | null;
        startAt?: string | null;
        dueAt?: string | null;
        autoComplete?: boolean;
      };
      await dbCreateWorkItem(actorEmail, {
        titleId: String(body.titleId ?? ''),
        workName: String(body.workName ?? ''),
        details: body.details !== undefined ? String(body.details) : '',
        status: body.status,
        priority: body.priority,
        assignedToEmail: body.assignedToEmail ?? null,
        dueDate: body.dueDate ?? null,
        startAt: body.startAt ?? null,
        dueAt: body.dueAt ?? null,
        autoComplete: Boolean(body.autoComplete),
      });
      const workspace = await readHomeWorkspaceSnapshot(actorEmail);
      res.json({ workspace });
    }),
  );

  router.patch(
    '/works/:id',
    asyncRoute(async (req, res) => {
      const actorEmail = getSessionEmail(req);
      const workId = decodeURIComponent(String(req.params.id ?? ''));
      const patch = (req.body ?? {}) as {
        workName?: string;
        details?: string;
        status?: WorkStatus;
        priority?: WorkPriority;
        assignedToEmail?: string | null;
        dueDate?: string | null;
        startAt?: string | null;
        dueAt?: string | null;
        autoComplete?: boolean;
      };
      await dbUpdateWorkItem(actorEmail, workId, patch);
      const workspace = await readHomeWorkspaceSnapshot(actorEmail);
      res.json({ workspace });
    }),
  );

  router.delete(
    '/works/:id',
    asyncRoute(async (req, res) => {
      const actorEmail = getSessionEmail(req);
      const workId = decodeURIComponent(String(req.params.id ?? ''));
      await dbDeleteWorkItem(actorEmail, workId);
      const workspace = await readHomeWorkspaceSnapshot(actorEmail);
      res.json({ workspace });
    }),
  );

  router.get(
    '/teams',
    asyncRoute(async (req, res) => {
      const actorEmail = getSessionEmail(req);
      const teams = await readTeamsSnapshot(actorEmail);
      res.json({ teams });
    }),
  );

  router.get(
    '/activity',
    asyncRoute(async (req, res) => {
      const actorEmail = getSessionEmail(req);
      const category = typeof req.query.category === 'string' ? req.query.category : 'all';
      const limit = typeof req.query.limit === 'string' ? Number(req.query.limit) : 60;
      const logs = await readActivityLogsSnapshot(actorEmail, { category, limit });
      res.json({ logs });
    }),
  );

  router.post(
    '/teams',
    asyncRoute(async (req, res) => {
      const actorEmail = getSessionEmail(req);
      const body = (req.body ?? {}) as {
        name?: string;
        department?: string;
        description?: string;
        teamLeadEmail?: string;
        memberEmails?: string[];
        status?: TeamStatus;
        accent?: TeamAccent;
      };
      await dbCreateTeam(actorEmail, {
        name: String(body.name ?? ''),
        department: String(body.department ?? ''),
        description: body.description !== undefined ? String(body.description) : '',
        teamLeadEmail: String(body.teamLeadEmail ?? ''),
        memberEmails: Array.isArray(body.memberEmails) ? body.memberEmails.map(String) : [],
        status: body.status,
        accent: body.accent,
      });
      const teams = await readTeamsSnapshot(actorEmail);
      res.json({ teams });
    }),
  );

  router.get(
    '/activity',
    asyncRoute(async (req, res) => {
      const actorEmail = getSessionEmail(req);
      const category = typeof req.query.category === 'string' ? req.query.category : 'all';
      const limit = typeof req.query.limit === 'string' ? Number(req.query.limit) : 60;
      const logs = await readActivityLogsSnapshot(actorEmail, { category, limit });
      res.json({ logs });
    }),
  );

  router.patch(
    '/teams/:id',
    asyncRoute(async (req, res) => {
      const actorEmail = getSessionEmail(req);
      const teamId = decodeURIComponent(String(req.params.id ?? ''));
      const patch = (req.body ?? {}) as {
        name?: string;
        department?: string;
        description?: string;
        teamLeadEmail?: string;
        memberEmails?: string[];
        status?: TeamStatus;
        accent?: TeamAccent;
      };
      await dbUpdateTeam(actorEmail, teamId, patch);
      const teams = await readTeamsSnapshot(actorEmail);
      res.json({ teams });
    }),
  );

  router.get(
    '/activity',
    asyncRoute(async (req, res) => {
      const actorEmail = getSessionEmail(req);
      const category = typeof req.query.category === 'string' ? req.query.category : 'all';
      const limit = typeof req.query.limit === 'string' ? Number(req.query.limit) : 60;
      const logs = await readActivityLogsSnapshot(actorEmail, { category, limit });
      res.json({ logs });
    }),
  );

  router.delete(
    '/teams/:id',
    asyncRoute(async (req, res) => {
      const actorEmail = getSessionEmail(req);
      const teamId = decodeURIComponent(String(req.params.id ?? ''));
      await dbDeleteTeam(actorEmail, teamId);
      const teams = await readTeamsSnapshot(actorEmail);
      res.json({ teams });
    }),
  );

  router.get(
    '/activity',
    asyncRoute(async (req, res) => {
      const actorEmail = getSessionEmail(req);
      const category = typeof req.query.category === 'string' ? req.query.category : 'all';
      const limit = typeof req.query.limit === 'string' ? Number(req.query.limit) : 60;
      const logs = await readActivityLogsSnapshot(actorEmail, { category, limit });
      res.json({ logs });
    }),
  );

  router.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof HttpError) {
      res.status(err.status).json({ error: err.message });
      return;
    }
    const message = err instanceof Error ? err.message : 'Internal server error.';
    console.error('[api]', err);
    res.status(500).json({ error: message });
  });

  return router;
}
