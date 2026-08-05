import { useEffect, useState } from "react";

import { PHYSICIANS, PRIORITY_META, type Alert } from "@/lib/monitoring";
import { useMonitoring } from "@/lib/monitoring-store";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

/** Acknowledge / assign physician / escalate workflow for a single alert. */
export function AlertActionDialog({
  alert,
  onOpenChange,
}: {
  alert: Alert | null;
  onOpenChange: (open: boolean) => void;
}) {
  const { acknowledge, assign, escalate, resolve } = useMonitoring();
  const [physician, setPhysician] = useState(PHYSICIANS[0]!);

  useEffect(() => {
    if (alert?.assignedTo) setPhysician(alert.assignedTo);
  }, [alert?.assignedTo]);

  const meta = alert ? PRIORITY_META[alert.priority] : null;

  return (
    <Dialog open={alert !== null} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        {alert && meta && (
          <>
            <DialogHeader>
              <DialogTitle className="text-base">Alert workflow</DialogTitle>
              <DialogDescription className="text-xs">
                {alert.priority} · {meta.description}
              </DialogDescription>
            </DialogHeader>

            <div className="rounded-lg border border-border bg-surface/60 p-3">
              <p className="text-sm font-medium">{alert.message}</p>
              <p className="mt-1 text-[11px] text-muted-foreground">
                Bed {alert.bed} · {alert.patientName}
              </p>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-medium text-muted-foreground">Assign physician</label>
              <Select value={physician} onValueChange={setPhysician}>
                <SelectTrigger className="h-9 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PHYSICIANS.map((p) => (
                    <SelectItem key={p} value={p} className="text-xs">
                      {p}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <DialogFooter className="flex-col gap-2 sm:flex-row">
              <Button
                variant="secondary"
                size="sm"
                disabled={alert.acknowledged}
                onClick={() => {
                  acknowledge(alert.id);
                  onOpenChange(false);
                }}
              >
                Acknowledge
              </Button>
              <Button
                size="sm"
                onClick={() => {
                  assign(alert.id, physician);
                  onOpenChange(false);
                }}
              >
                Assign
              </Button>
              <Button
                variant="destructive"
                size="sm"
                onClick={() => {
                  escalate(alert.id);
                  onOpenChange(false);
                }}
              >
                Escalate to P1
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  resolve(alert.id);
                  onOpenChange(false);
                }}
              >
                Resolve
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
