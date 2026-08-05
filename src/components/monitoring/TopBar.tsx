import { Activity, Moon, Pause, Play, Radio, Search, ShieldCheck, Sun } from "lucide-react";
import { Link } from "@tanstack/react-router";

import { HOSPITALS, type Role } from "@/lib/monitoring";
import { useMonitoring } from "@/lib/monitoring-store";
import { useTheme } from "@/lib/theme";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";

const ROLES: Role[] = ["Admin", "Physician", "Nurse", "Viewer"];

export function TopBar() {
  const { connected, paused, togglePaused, role, setRole, hospitalId, setHospitalId, patients, alerts } =
    useMonitoring();
  const { theme, toggle } = useTheme();
  const sensors = patients.filter((p) => p.hospitalId === hospitalId).length * 5;
  const openAlerts = alerts.filter((a) => !a.resolved).length;

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-background/80 backdrop-blur-xl">
      <div className="mx-auto flex max-w-[1600px] flex-wrap items-center gap-3 px-4 py-3 md:px-6">
        <Link to="/" className="flex items-center gap-2.5">
          <span className="grid size-9 place-items-center rounded-lg bg-primary/15 text-primary">
            <Activity className="size-5" />
          </span>
          <span className="leading-tight">
            <span className="block font-display text-sm font-semibold">Vitalis ICU</span>
            <span className="block text-[11px] text-muted-foreground">
              AI patient monitoring platform
            </span>
          </span>
        </Link>

        <div className="ml-auto flex flex-wrap items-center gap-2">
          <span
            className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium ${
              connected && !paused
                ? "border-ok/30 bg-ok/10 text-ok"
                : "border-warning/30 bg-warning/10 text-warning"
            }`}
          >
            <Radio className="size-3 animate-pulse-dot" />
            {paused ? "Stream paused" : connected ? "Live · 1 Hz" : "Reconnecting…"}
          </span>

          <span className="numeric hidden rounded-full border border-border px-2.5 py-1 text-[11px] text-muted-foreground md:inline">
            {sensors} sensors · {openAlerts} alerts
          </span>

          <button
            onClick={() => window.dispatchEvent(new KeyboardEvent("keydown", { key: "k", ctrlKey: true }))}
            className="hidden items-center gap-1.5 rounded-md border border-border px-2.5 py-1 text-[11px] text-muted-foreground hover:text-foreground lg:flex"
          >
            <Search className="size-3" /> Search patients
            <kbd className="numeric rounded bg-secondary px-1">⌘K</kbd>
          </button>

          <Select value={hospitalId} onValueChange={setHospitalId}>
            <SelectTrigger className="h-8 w-[190px] text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {HOSPITALS.map((h) => (
                <SelectItem key={h.id} value={h.id} className="text-xs">
                  {h.name} · {h.unit}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={role} onValueChange={(v) => setRole(v as Role)}>
            <SelectTrigger className="h-8 w-[130px] text-xs">
              <ShieldCheck className="size-3.5 text-primary" />
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {ROLES.map((r) => (
                <SelectItem key={r} value={r} className="text-xs">
                  {r}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Button size="sm" variant="secondary" className="h-8 gap-1.5 text-xs" onClick={togglePaused}>
            {paused ? <Play className="size-3.5" /> : <Pause className="size-3.5" />}
            {paused ? "Resume" : "Pause"}
          </Button>

          <Button size="icon-sm" variant="secondary" onClick={toggle} title="Toggle theme">
            {theme === "dark" ? <Sun className="size-3.5" /> : <Moon className="size-3.5" />}
          </Button>
        </div>
      </div>
    </header>
  );
}
