import { useState } from 'react';
import { Lock, Mail, X } from 'lucide-react';

interface ForgotPasswordModalProps {
  isOpen: boolean;
  initialEmail: string;
  onClose: () => void;
  onResetPassword: (email: string, newPassword: string) => Promise<void>;
}

export function ForgotPasswordModal({
  isOpen,
  initialEmail,
  onClose,
  onResetPassword,
}: ForgotPasswordModalProps) {
  const [email, setEmail] = useState(initialEmail);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      await onResetPassword(email, newPassword);
      setSuccess('Password updated. You can now sign in with your new password.');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reset password.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="reset-password-title"
    >
      <div className="animate-sheet-up max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-2xl border border-[#222631] bg-[#0B0D11] p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl sm:rounded-2xl sm:p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="reset-password-title" className="text-lg font-semibold text-white">
              Reset password
            </h2>
            <p className="mt-1 text-xs text-[#8E95A5]">
              Enter your registered staff email and choose a new password (8+ chars, letters &amp; numbers).
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close reset password dialog"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#1E222B] text-[#8E95A5] transition hover:border-[#343A4A] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label htmlFor="reset-email" className="mb-1.5 block text-xs font-medium text-[#9CA3B2]">
              Email address
            </label>
            <div className="flex h-12 items-center gap-3 rounded-xl border border-[#1E222B] bg-[#07080B] px-3.5 focus-within:border-white/50">
              <Mail className="h-4 w-4 shrink-0 text-[#6F7687]" />
              <input
                id="reset-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@domain.com"
                className="min-w-0 w-full bg-transparent text-base text-white placeholder-[#5A6070] outline-none sm:text-sm"
                required
              />
            </div>
          </div>

          <div>
            <label htmlFor="reset-new-password" className="mb-1.5 block text-xs font-medium text-[#9CA3B2]">
              New password
            </label>
            <div className="flex h-12 items-center gap-3 rounded-xl border border-[#1E222B] bg-[#07080B] px-3.5 focus-within:border-white/50">
              <Lock className="h-4 w-4 shrink-0 text-[#6F7687]" />
              <input
                id="reset-new-password"
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="At least 8 characters"
                className="min-w-0 w-full bg-transparent text-base text-white placeholder-[#5A6070] outline-none sm:text-sm"
                required
              />
            </div>
          </div>

          <div>
            <label htmlFor="reset-confirm-password" className="mb-1.5 block text-xs font-medium text-[#9CA3B2]">
              Confirm new password
            </label>
            <div className="flex h-12 items-center gap-3 rounded-xl border border-[#1E222B] bg-[#07080B] px-3.5 focus-within:border-white/50">
              <Lock className="h-4 w-4 shrink-0 text-[#6F7687]" />
              <input
                id="reset-confirm-password"
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Repeat new password"
                className="min-w-0 w-full bg-transparent text-base text-white placeholder-[#5A6070] outline-none sm:text-sm"
                required
              />
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-200"
            >
              {error}
            </div>
          )}

          {success && (
            <div
              role="status"
              className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-200"
            >
              {success}
            </div>
          )}

          <div className="flex items-center gap-3 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="h-11 flex-1 rounded-full border border-[#222631] text-sm font-medium text-white transition hover:bg-[#13161E]"
            >
              Close
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="h-11 flex-1 rounded-full bg-white text-sm font-semibold text-black transition hover:bg-neutral-200 disabled:opacity-50"
            >
              {submitting ? 'Updating...' : 'Update password'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
