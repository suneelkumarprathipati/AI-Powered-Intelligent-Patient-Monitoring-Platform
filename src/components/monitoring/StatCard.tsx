import type { LucideIcon } from "lucide-react";

export function StatCard({
  icon: Icon,
  label,
  value,
  hint,
  token = "primary",
}: {
  icon: LucideIcon;
  label: string;
  value: string | number;
  hint?: string;
  token?: string;
}) {
  return (
    <div className="panel flex items-center gap-3 p-4">
      <span
        className="grid size-10 shrink-0 place-items-center rounded-lg"
        style={{
          backgroundColor: `color-mix(in oklch, var(--${token}) 14%, transparent)`,
          color: `var(--${token})`,
        }}
      >
        <Icon className="size-5" />
      </span>
      <div className="min-w-0">
        <p className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</p>
        <p className="numeric text-xl font-semibold leading-tight">{value}</p>
        {hint && <p className="truncate text-[11px] text-muted-foreground">{hint}</p>}
      </div>
    </div>
  );
}
