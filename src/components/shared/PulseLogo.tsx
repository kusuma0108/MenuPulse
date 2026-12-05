import { DietaryType } from '../../types/menuPulse';

export function PulseWaveform({
  className = 'h-4',
  color = 'currentColor',
}: {
  className?: string;
  color?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-[2.5px] ${className}`}
      aria-hidden="true"
    >
      <span
        className="w-[2.5px] h-2 rounded-full animate-pulse-bar-1"
        style={{ backgroundColor: color }}
      />
      <span
        className="w-[2.5px] h-4 rounded-full animate-pulse-bar-2"
        style={{ backgroundColor: color }}
      />
      <span
        className="w-[2.5px] h-3 rounded-full animate-pulse-bar-3"
        style={{ backgroundColor: color }}
      />
      <span
        className="w-[2.5px] h-2 rounded-full animate-pulse-bar-4"
        style={{ backgroundColor: color }}
      />
    </span>
  );
}

export function PulseLogo({
  dark = false,
  compact = false,
}: {
  dark?: boolean;
  compact?: boolean;
}) {
  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <span
        className={`flex h-9 w-9 items-center justify-center rounded-xl border ${
          dark
            ? 'bg-[#F8F6F0]/10 border-[#F8F6F0]/20 text-[#F47745]'
            : 'bg-[#203D32] border-[#203D32] text-[#F2D98C]'
        }`}
      >
        <PulseWaveform className="h-4" />
      </span>
      {!compact && (
        <span className="flex flex-col leading-none">
          <span
            className={`font-editorial text-xl font-semibold tracking-tight ${
              dark ? 'text-[#F8F6F0]' : 'text-[#203D32]'
            }`}
          >
            Menu<span className="text-[#F47745]">Pulse</span>
          </span>
          <span
            className={`text-[10px] uppercase tracking-[0.18em] font-medium mt-0.5 ${
              dark ? 'text-[#B8C6A4]' : 'text-[#5C635A]'
            }`}
          >
            Smart Hospitality
          </span>
        </span>
      )}
    </span>
  );
}

export function DietaryBadge({
  dietary,
  showLabel = false,
}: {
  dietary: DietaryType;
  showLabel?: boolean;
}) {
  const isVeg = dietary === 'veg';
  return (
    <span className="inline-flex items-center gap-1.5">
      <span
        title={isVeg ? 'Vegetarian' : 'Non-Vegetarian'}
        className={`inline-flex h-4 w-4 items-center justify-center rounded-[4px] border-[1.5px] ${
          isVeg ? 'border-[#203D32]' : 'border-[#B63D23]'
        }`}
      >
        <span
          className={`h-2 w-2 rounded-full ${
            isVeg ? 'bg-[#203D32]' : 'bg-[#B63D23]'
          }`}
        />
      </span>
      {showLabel && (
        <span className="text-xs font-medium text-[#5C635A]">
          {isVeg ? 'Veg' : 'Non-Veg'}
        </span>
      )}
    </span>
  );
}

export function LivePulseBadge({ label = 'Live Menu' }: { label?: string }) {
  return (
    <span className="inline-flex items-center gap-2 rounded-full bg-[#E5ECE0] border border-[#B8C6A4]/60 px-2.5 py-1 text-xs font-medium text-[#203D32]">
      <span className="relative flex h-2 w-2">
        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#203D32] opacity-60" />
        <span className="relative inline-flex rounded-full h-2 w-2 bg-[#203D32]" />
      </span>
      {label}
    </span>
  );
}
