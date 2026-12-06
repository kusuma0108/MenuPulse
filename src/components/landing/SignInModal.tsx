import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X, ChefHat, Smartphone, Lock, ArrowRight } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { PulseLogo } from '../shared/PulseLogo';
import {
  DEMO_OWNER_EMAIL,
  DEMO_OWNER_PASSCODE,
  DEMO_STAFF_ACCOUNTS,
  ownerAuth,
} from '../../services/ownerAuth';
import { useMenuPulse } from '../../store/MenuPulseContext';

interface SignInModalProps {
  open: boolean;
  onClose: () => void;
}

export function SignInModal({ open, onClose }: SignInModalProps) {
  const navigate = useNavigate();
  const { refreshState } = useMenuPulse();
  const [email, setEmail] = useState(DEMO_OWNER_EMAIL);
  const [password, setPassword] = useState(DEMO_OWNER_PASSCODE);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const handleOwnerLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    const res = await ownerAuth.login(email, password);
    setSubmitting(false);
    if (!res.ok) {
      setError(res.error || 'Authentication failed.');
      return;
    }
    setError('');
    await refreshState();
    onClose();
    navigate('/dashboard');
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-[#182E26]/75 backdrop-blur-sm"
          />
          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            role="dialog"
            aria-modal="true"
            aria-labelledby="signin-modal-title"
            style={{ backgroundColor: '#FFFDF8' }}
            className="relative z-10 w-full max-w-md rounded-3xl bg-[#FFFDF8] border border-[#203D32]/20 p-6 sm:p-8 shadow-2xl"
          >
            <button
              type="button"
              onClick={onClose}
              className="absolute top-5 right-5 h-8 w-8 rounded-full bg-[#F8F6F0] flex items-center justify-center text-[#5C635A] hover:text-[#252824]"
              aria-label="Close sign in"
            >
              <X className="h-4 w-4" />
            </button>

            <PulseLogo />
            <h3
              id="signin-modal-title"
              className="font-editorial text-2xl font-semibold text-[#203D32] mt-5"
            >
              Staff & Owner Sign In
            </h3>
            <p className="text-sm text-[#5C635A] mt-1">
              Sign in with role-based access to the POS, Kitchen Display, and
              Menu Management.
            </p>

            {/* Quick Role Selector */}
            <div className="mt-4 flex flex-wrap gap-1.5">
              {DEMO_STAFF_ACCOUNTS.map((acc) => (
                <button
                  key={acc.role}
                  type="button"
                  onClick={() => {
                    setEmail(acc.email);
                    setPassword(acc.passcode);
                  }}
                  className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                    email === acc.email
                      ? 'bg-[#203D32] text-[#F2D98C]'
                      : 'bg-[#F8F6F0] text-[#5C635A] border border-[#203D32]/12'
                  }`}
                >
                  {acc.label}
                </button>
              ))}
            </div>

            <form onSubmit={handleOwnerLogin} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#5C635A] mb-1.5">
                  Staff Email
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  className="w-full rounded-xl border border-[#203D32]/15 bg-[#F8F6F0] px-3.5 py-2.5 text-sm text-[#252824] focus:outline-none focus:border-[#203D32]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#5C635A] mb-1.5">
                  Passcode <span className="font-mono">(Demo: 2026)</span>
                </label>
                <div className="relative">
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    className="w-full rounded-xl border border-[#203D32]/15 bg-[#F8F6F0] px-3.5 py-2.5 text-sm text-[#252824] focus:outline-none focus:border-[#203D32]"
                  />
                  <Lock className="h-4 w-4 text-[#5C635A] absolute right-3.5 top-3" />
                </div>
              </div>

              {error && (
                <p className="text-xs font-medium text-[#DC5D2B]">{error}</p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#203D32] text-[#F8F6F0] py-3 text-sm font-semibold hover:bg-[#2D5244] transition-colors disabled:opacity-60"
              >
                <ChefHat className="h-4 w-4 text-[#F2D98C]" />
                {submitting ? 'Signing In...' : 'Enter Workspace'}
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>

            <div className="mt-5 pt-4 border-t border-[#203D32]/10 flex items-center justify-between">
              <span className="text-xs text-[#5C635A]">
                Want to order as a diner?
              </span>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  navigate('/menu?table=4');
                }}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#F47745] hover:text-[#DC5D2B]"
              >
                <Smartphone className="h-3.5 w-3.5" />
                Open Table 4 QR Menu
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
