"use client";

import { useState } from "react";
import { CheckCircle2, CircleHelp, XCircle } from "lucide-react";
import { VehicleSelector } from "@/components/commerce/VehicleSelector";
import { cn, fitsVehicle, vehicleLabel } from "@/lib/utils";
import { selectVehicleSel } from "@/store";
import { useAppSelector } from "@/store/hooks";
import type { Make, Product } from "@/types";

/** "Does it fit my bike?" check against the store's selected vehicle. */
export function FitmentPanel({ fitment, makes }: { fitment: Product["fitment"]; makes: Make[] }) {
  const vehicle = useAppSelector(selectVehicleSel);
  const [changing, setChanging] = useState(false);
  const universal = fitment === "universal";

  let tone = "border-line bg-bone";
  let icon = <CircleHelp className="h-5 w-5 text-muted" aria-hidden="true" />;
  let title = "Check fitment for your bike";
  let body = "Select your motorcycle to confirm this part fits.";

  if (universal) {
    tone = "border-trail/30 bg-trail-soft";
    icon = <CheckCircle2 className="h-5 w-5 text-trail" aria-hidden="true" />;
    title = "Universal fit";
    body = "This item fits all motorcycles.";
  } else if (vehicle) {
    const fits = fitsVehicle(fitment, vehicle);
    tone = fits ? "border-trail/30 bg-trail-soft" : "border-signal/30 bg-signal-soft";
    icon = fits ? <CheckCircle2 className="h-5 w-5 text-trail" aria-hidden="true" /> : <XCircle className="h-5 w-5 text-signal" aria-hidden="true" />;
    title = fits ? `Fits your ${vehicleLabel(vehicle)}` : `Doesn't fit your ${vehicleLabel(vehicle)}`;
    body = fits ? "Confirmed compatible with your selected bike." : "See the fitment table below for compatible models.";
  }

  return (
    <section aria-labelledby="fitment-check" className={cn("rounded-md border p-4", tone)}>
      <div className="flex items-start gap-3" role="status">
        <span className="mt-0.5">{icon}</span>
        <div>
          <h2 id="fitment-check" className="text-sm font-bold">{title}</h2>
          <p className="text-sm text-muted">{body}</p>
        </div>
      </div>
      {!universal && (
        <div className="mt-3">
          {changing || !vehicle ? (
            <VehicleSelector makes={makes} navigate={false} submitLabel="Check fit" />
          ) : (
            <button type="button" className="text-xs font-semibold uppercase tracking-[0.1em] text-brass-strong underline-offset-2 hover:underline" onClick={() => setChanging(true)}>
              Check another bike
            </button>
          )}
        </div>
      )}
    </section>
  );
}
