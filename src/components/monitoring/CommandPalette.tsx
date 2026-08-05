import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";

import { riskAssessment } from "@/lib/monitoring";
import { useMonitoring } from "@/lib/monitoring-store";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";

/** Cmd+K / Ctrl+K global search — find a patient by name, bed or ID. */
export function CommandPalette() {
  const [open, setOpen] = useState(false);
  const { patients } = useMonitoring();
  const navigate = useNavigate();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <CommandDialog open={open} onOpenChange={setOpen}>
      <CommandInput placeholder="Search by patient name, bed number or ID…" />
      <CommandList>
        <CommandEmpty>No matching patient.</CommandEmpty>
        <CommandGroup heading="Patients">
          {patients.map((p) => {
            const risk = riskAssessment(p);
            return (
              <CommandItem
                key={p.id}
                value={`${p.name} ${p.bed} ${p.id} ${p.diagnosis}`}
                onSelect={() => {
                  setOpen(false);
                  void navigate({ to: "/patients/$patientId", params: { patientId: p.id } });
                }}
              >
                <span className="numeric text-muted-foreground">Bed {p.bed}</span>
                <span className="font-medium">{p.name}</span>
                <span className="ml-auto text-[11px] text-muted-foreground">
                  {risk.level} · {risk.score}
                </span>
              </CommandItem>
            );
          })}
        </CommandGroup>
      </CommandList>
    </CommandDialog>
  );
}
