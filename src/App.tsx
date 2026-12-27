import { useCallback, useEffect, useState } from 'react';
import {
  TaskTrackerAuthState,
  UserRole,
  createEmptyAuthState,
  getCurrentUser,
} from './core/authEngine';
import {
  authorizeStaffApi,
  claimFirstAdminApi,
  createAccountApi,
  fetchAuthState,
  googleAuthApi,
  removeStaffApi,
  resetPasswordApi,
  signInApi,
  signOutApi,
  updateStaffApi,
} from './services/apiService';
import { AuthScreen } from './components/AuthScreen';
import { BrandMark } from './components/BrandMark';
import { RoleDashboard } from './components/RoleDashboard';

export default function App() {
  const [authState, setAuthState] = useState<TaskTrackerAuthState>(() => createEmptyAuthState());
  const [loading, setLoading] = useState(true);
  const [dbError, setDbError] = useState<string | null>(null);

  const loadStateFromServer = useCallback(async () => {
    setLoading(true);
    setDbError(null);
    try {
      const nextState = await fetchAuthState();
      setAuthState(nextState);
    } catch (err) {
      setDbError(
        err instanceof Error
          ? err.message
          : 'Unable to reach the PostgreSQL backend server.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStateFromServer();
  }, [loadStateFromServer]);

  const handleSignIn = async (email: string, password: string) => {
    const nextState = await signInApi(email, password);
    setAuthState(nextState);
  };

  const handleCreateAccount = async (input: { email: string; fullName: string; password: string }) => {
    const nextState = await createAccountApi(input);
    setAuthState(nextState);
  };

  const handleGoogleAuth = async (email: string, fullName: string) => {
    const nextState = await googleAuthApi(email, fullName);
    setAuthState(nextState);
  };

  const handleResetPassword = async (email: string, newPassword: string) => {
    const nextState = await resetPasswordApi(email, newPassword);
    setAuthState(nextState);
  };

  const handleClaimFirstAdmin = async (input: { email: string; fullName: string; password: string }) => {
    const nextState = await claimFirstAdminApi(input);
    setAuthState(nextState);
  };

  const handleLoadSampleRoster = async () => {
    await loadStateFromServer();
  };

  const currentUser = getCurrentUser(authState);

  return (
    <div className="flex min-h-dvh w-full max-w-full min-w-0 flex-col overflow-x-clip bg-black text-white">
      {dbError && (
        <div
          role="alert"
          className="sticky top-0 z-50 border-b border-red-500/30 bg-[#1A0B0E] px-4 py-2.5 text-xs text-red-200"
        >
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2">
            <span className="min-w-0 flex-1 break-words">{dbError}</span>
            <button
              type="button"
              onClick={() => void loadStateFromServer()}
              className="shrink-0 rounded-full border border-red-400/40 px-3 py-1 text-[11px] font-medium text-white transition hover:bg-red-500/20"
            >
              Retry
            </button>
          </div>
        </div>
      )}

      {loading ? (
        <div className="flex flex-1 items-center justify-center px-6">
          <div className="flex flex-col items-center text-center">
            <div className="relative flex items-center justify-center">
              <div
                className="animate-tt-aura absolute h-28 w-28 rounded-full bg-gradient-to-tr from-[#5B5BFF]/30 via-[#2563EB]/20 to-[#06F2FF]/35 blur-2xl"
                aria-hidden="true"
              />
              <BrandMark size={80} animated className="relative drop-shadow-[0_14px_30px_rgba(6,242,255,0.22)]" />
            </div>
            <p className="mt-5 text-base font-semibold tracking-tight text-white">Task Tracker</p>
            <p className="mt-1 text-xs text-[#8E95A5]">Syncing workspace...</p>
          </div>
        </div>
      ) : !currentUser ? (
        <AuthScreen
          authState={authState}
          onSignIn={handleSignIn}
          onCreateAccount={handleCreateAccount}
          onGoogleAuth={handleGoogleAuth}
          onResetPassword={handleResetPassword}
          onClaimFirstAdmin={handleClaimFirstAdmin}
          onLoadSampleRoster={handleLoadSampleRoster}
        />
      ) : (
        <RoleDashboard
          currentUser={currentUser}
          authState={authState}
          onAuthorizeStaff={async (input: {
            email: string;
            role: UserRole;
            department: string;
            isImportant: boolean;
          }) => {
            const nextState = await authorizeStaffApi(input);
            setAuthState(nextState);
          }}
          onUpdateStaff={async (targetEmail, patch) => {
            const nextState = await updateStaffApi(targetEmail, patch);
            setAuthState(nextState);
          }}
          onRemoveStaff={async (targetEmail) => {
            const nextState = await removeStaffApi(targetEmail);
            setAuthState(nextState);
          }}
          onSignOut={async () => {
            const nextState = await signOutApi();
            setAuthState(nextState);
          }}
        />
      )}
    </div>
  );
}
