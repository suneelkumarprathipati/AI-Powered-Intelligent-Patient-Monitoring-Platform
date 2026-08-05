import { RISK_TOKEN, type Risk } from "@/lib/monitoring";

/** Colour-coded AI risk chip: score + clinical level. */
export function RiskBadge({ risk, size = "sm" }: { risk: Risk; size?: "sm" | "lg" }) {
  const token = RISK_TOKEN[risk.level];
  return (
    <span
      className={`flex shrink-0 items-center gap-1.5 rounded-full border font-medium ${
        size === "lg" ? "px-3 py-1.5 text-sm" : "px-2 py-1 text-[11px]"
      }`}
      style={{
        borderColor: `color-mix(in oklch, var(--${token}) 35%, transparent)`,
        backgroundColor: `color-mix(in oklch, var(--${token}) 12%, transparent)`,
        color: `var(--${token})`,
      }}
    >
      <span
        className="size-1.5 rounded-full animate-pulse-dot"
        style={{ backgroundColor: `var(--${token})` }}
      />
      {risk.level}
      <span className="numeric opacity-80">{risk.score}</span>
    </span>
  );
}
