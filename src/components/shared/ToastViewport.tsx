import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, Info, AlertTriangle, X } from 'lucide-react';
import { useMenuPulse } from '../../store/MenuPulseContext';

export function ToastViewport() {
  const { toasts, dismissToast } = useMenuPulse();

  return (
    <div className="fixed bottom-20 md:bottom-6 right-4 z-[90] flex flex-col gap-2.5 max-w-sm w-[calc(100vw-2rem)] pointer-events-none">
      <AnimatePresence>
        {toasts.map((toast) => {
          const Icon =
            toast.tone === 'warning'
              ? AlertTriangle
              : toast.tone === 'info'
              ? Info
              : CheckCircle2;
          const accent =
            toast.tone === 'warning'
              ? 'text-[#F47745]'
              : toast.tone === 'info'
              ? 'text-[#F2D98C]'
              : 'text-[#B8C6A4]';

          return (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, y: 16, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.96 }}
              transition={{ duration: 0.2 }}
              className="pointer-events-auto flex items-start gap-3 rounded-2xl bg-[#203D32] text-[#F8F6F0] px-4 py-3.5 shadow-lg border border-[#B8C6A4]/25"
            >
              <Icon className={`h-5 w-5 shrink-0 mt-0.5 ${accent}`} />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium leading-snug">{toast.title}</p>
                {toast.description && (
                  <p className="text-xs text-[#B8C6A4] mt-0.5 leading-relaxed">
                    {toast.description}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                className="text-[#B8C6A4] hover:text-[#F8F6F0] p-0.5 rounded-lg"
                aria-label="Dismiss notification"
              >
                <X className="h-4 w-4" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
