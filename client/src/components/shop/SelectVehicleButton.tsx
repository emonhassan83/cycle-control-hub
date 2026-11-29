"use client";

import { Bike, Check } from "lucide-react";
import { buttonClass } from "@/components/ui/Button";
import { selectVehicle, selectVehicleSel } from "@/store";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import type { VehicleSelection } from "@/types";

/** Sets the given vehicle as the shopper's selected bike. */
export function SelectVehicleButton({ vehicle, className }: { vehicle: VehicleSelection; className?: string }) {
  const dispatch = useAppDispatch();
  const selected = useAppSelector(selectVehicleSel);
  const active = !!selected && selected.make === vehicle.make && selected.model === vehicle.model && selected.year === vehicle.year;
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={() => dispatch(selectVehicle(vehicle))}
      className={buttonClass({ variant: active ? "light" : "outline-light", size: "lg", className })}
    >
      {active ? <Check className="h-4 w-4" aria-hidden="true" /> : <Bike className="h-4 w-4" aria-hidden="true" />}
      {active ? "Selected as my bike" : "Use as my bike"}
    </button>
  );
}
