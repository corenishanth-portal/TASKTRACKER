import { useState } from 'react';
import { X, ArrowRight } from 'lucide-react';
import { GoogleMark } from './BrandMark';

interface GoogleAuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onContinue: (email: string, fullName: string) => void;
  suggestedEmails: Array<{ email: string; label: string }>;
  errorMessage: string | null;
}

export function GoogleAuthModal({
  isOpen,
  onClose,
  onContinue,
  suggestedEmails,
  errorMessage,
}: GoogleAuthModalProps) {
  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onContinue(email, fullName);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="google-auth-title"
    >
      <div className="animate-sheet-up max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-2xl border border-[#222631] bg-[#0B0D11] p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl sm:rounded-2xl sm:p-6">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <GoogleMark />
            <div>
              <h2 id="google-auth-title" className="text-lg font-semibold text-white">
                Continue with Google
              </h2>
              <p className="text-xs text-[#8E95A5]">
                Verified Google emails still require Admin roster authorization.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Google sign-in dialog"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#1E222B] text-[#8E95A5] transition hover:border-[#343A4A] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {suggestedEmails.length > 0 && (
          <div className="mt-5">
            <p className="mb-2 text-xs font-medium text-[#8E95A5]">Authorized workspace accounts</p>
            <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
              {suggestedEmails.map((item) => (
                <button
                  key={item.email}
                  type="button"
                  onClick={() => onContinue(item.email, item.label)}
                  className="flex w-full items-center justify-between rounded-xl border border-[#1E222B] bg-[#07080B] px-3.5 py-2.5 text-left transition hover:border-[#383F50] hover:bg-[#11141B]"
                >
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium text-white">{item.email}</div>
                    <div className="truncate text-xs text-[#7D8596]">{item.label}</div>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-[#8E95A5]" />
                </button>
              ))}
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label htmlFor="google-email-input" className="mb-1.5 block text-xs font-medium text-[#9CA3B2]">
              Google email address
            </label>
            <input
              id="google-email-input"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@domain.com"
              className="h-11 w-full rounded-xl border border-[#1E222B] bg-[#07080B] px-3.5 text-base text-white placeholder-[#5A6070] outline-none transition focus:border-white/50 sm:h-12 sm:text-sm"
              required
            />
          </div>

          <div>
            <label htmlFor="google-name-input" className="mb-1.5 block text-xs font-medium text-[#9CA3B2]">
              Display name (for first sign-in)
            </label>
            <input
              id="google-name-input"
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Your full name"
              className="h-11 w-full rounded-xl border border-[#1E222B] bg-[#07080B] px-3.5 text-base text-white placeholder-[#5A6070] outline-none transition focus:border-white/50 sm:h-12 sm:text-sm"
            />
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-200"
            >
              {errorMessage}
            </div>
          )}

          <div className="flex items-center gap-3 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="h-11 flex-1 rounded-full border border-[#222631] bg-transparent text-sm font-medium text-white transition hover:bg-[#13161E]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="h-11 flex-1 rounded-full bg-white text-sm font-semibold text-black transition hover:bg-neutral-200 active:scale-[0.985]"
            >
              Verify & Sign in
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
