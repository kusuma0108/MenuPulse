import { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle } from 'lucide-react';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  destructive = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onCancel]);

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onCancel}
            className="fixed inset-0 bg-[#252824]/45 backdrop-blur-[2px]"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 8 }}
            role="dialog"
            aria-modal="true"
            className="relative z-10 w-full max-w-md rounded-3xl bg-[#FFFDF8] border border-[#203D32]/15 p-6 shadow-xl"
          >
            <div className="flex items-start gap-3.5">
              <div
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl ${
                  destructive
                    ? 'bg-[#F47745]/15 text-[#DC5D2B]'
                    : 'bg-[#E5ECE0] text-[#203D32]'
                }`}
              >
                <AlertCircle className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-editorial text-lg font-semibold text-[#252824]">
                  {title}
                </h3>
                <p className="mt-1.5 text-sm text-[#5C635A] leading-relaxed">
                  {description}
                </p>
              </div>
            </div>
            <div className="mt-6 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={onCancel}
                className="rounded-xl border border-[#203D32]/15 bg-[#F8F6F0] px-4 py-2 text-sm font-medium text-[#252824] hover:bg-[#F1EDE2] transition-colors"
              >
                {cancelLabel}
              </button>
              <button
                type="button"
                onClick={onConfirm}
                className={`rounded-xl px-4 py-2 text-sm font-medium text-[#FFFDF8] transition-colors ${
                  destructive
                    ? 'bg-[#DC5D2B] hover:bg-[#c24d20]'
                    : 'bg-[#203D32] hover:bg-[#2D5244]'
                }`}
              >
                {confirmLabel}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
