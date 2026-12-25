import express, { type NextFunction, type Request, type Response } from 'express';
import {
  HttpError,
  dbAuthorizeStaff,
  dbClaimFirstAdmin,
  dbCreateAuthorizedAccount,
  dbGoogleAuth,
  dbRemoveStaffMember,
  dbResetPassword,
  dbSignInWithPassword,
  dbUpdateStaffMember,
  getDatabaseHealth,
  initDatabase,
  readAuthStateSnapshot,
} from './db.ts';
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
        role?: 'admin' | 'incharge' | 'employee';
        department?: string;
        isImportant?: boolean;
      };
      await dbAuthorizeStaff(actorEmail, {
        email: String(email ?? ''),
        role: role as 'admin' | 'incharge' | 'employee',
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
        role?: 'admin' | 'incharge' | 'employee';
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
