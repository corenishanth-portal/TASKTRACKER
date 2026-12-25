import { useState } from 'react';
import { Lock, Mail, ShieldCheck, User, X } from 'lucide-react';

interface FirstAdminModalProps {
  isOpen: boolean;
  onClose: () => void;
  onClaimFirstAdmin: (input: {
    email: string;
    fullName: string;
    password: string;
  }) => Promise<void>;
}

export function FirstAdminModal({ isOpen, onClose, onClaimFirstAdmin }: FirstAdminModalProps) {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmAck, setConfirmAck] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!confirmAck) {
      setError('Confirm the one-time setup lock acknowledgment before creating the Admin account.');
      return;
    }

    setSubmitting(true);
    try {
      await onClaimFirstAdmin({ email, fullName, password });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not complete Admin setup.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="first-admin-title"
    >
      <div className="animate-sheet-up max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-2xl border border-[#222631] bg-[#0B0D11] p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl sm:rounded-2xl sm:p-6">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#252A36] bg-[#12151D] text-white">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h2 id="first-admin-title" className="text-lg font-semibold text-white">
                First Admin Setup
              </h2>
              <p className="text-xs text-[#8E95A5]">
                One-time initialization. Permanently locks after completion.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close first admin setup dialog"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#1E222B] text-[#8E95A5] transition hover:border-[#343A4A] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label htmlFor="admin-setup-name" className="mb-1.5 block text-xs font-medium text-[#9CA3B2]">
              Full name
            </label>
            <div className="flex h-12 items-center gap-3 rounded-xl border border-[#1E222B] bg-[#07080B] px-3.5 focus-within:border-white/50">
              <User className="h-4 w-4 shrink-0 text-[#6F7687]" />
              <input
                id="admin-setup-name"
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Organization Administrator"
                className="min-w-0 w-full bg-transparent text-base text-white placeholder-[#5A6070] outline-none sm:text-sm"
                required
              />
            </div>
          </div>

          <div>
            <label htmlFor="admin-setup-email" className="mb-1.5 block text-xs font-medium text-[#9CA3B2]">
              Admin email address
            </label>
            <div className="flex h-12 items-center gap-3 rounded-xl border border-[#1E222B] bg-[#07080B] px-3.5 focus-within:border-white/50">
              <Mail className="h-4 w-4 shrink-0 text-[#6F7687]" />
              <input
                id="admin-setup-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@company.com"
                className="min-w-0 w-full bg-transparent text-base text-white placeholder-[#5A6070] outline-none sm:text-sm"
                required
              />
            </div>
          </div>

          <div>
            <label htmlFor="admin-setup-password" className="mb-1.5 block text-xs font-medium text-[#9CA3B2]">
              Create Admin password
            </label>
            <div className="flex h-12 items-center gap-3 rounded-xl border border-[#1E222B] bg-[#07080B] px-3.5 focus-within:border-white/50">
              <Lock className="h-4 w-4 shrink-0 text-[#6F7687]" />
              <input
                id="admin-setup-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="8+ chars with letters and numbers"
                className="min-w-0 w-full bg-transparent text-base text-white placeholder-[#5A6070] outline-none sm:text-sm"
                required
              />
            </div>
          </div>

          <label
            htmlFor="admin-setup-ack"
            className="flex cursor-pointer items-start gap-3 rounded-xl border border-[#1E222B] bg-[#07080B] p-3.5 text-xs text-[#9CA3B2]"
          >
            <input
              id="admin-setup-ack"
              name="confirmAck"
              type="checkbox"
              checked={confirmAck}
              onChange={(e) => setConfirmAck(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-white"
            />
            <span>
              I understand this locks first-time Admin registration and restricts all future sign-ups to emails authorized by an Admin.
            </span>
          </label>

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-200"
            >
              {error}
            </div>
          )}

          <div className="flex items-center gap-3 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="h-11 flex-1 rounded-full border border-[#222631] text-sm font-medium text-white transition hover:bg-[#13161E]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="h-11 flex-1 rounded-full bg-white text-sm font-semibold text-black transition hover:bg-neutral-200 disabled:opacity-50"
            >
              {submitting ? 'Initializing...' : 'Claim Admin role'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
