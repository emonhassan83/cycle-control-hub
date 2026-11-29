"use client";

import { useSyncExternalStore } from "react";
import { toIso } from "./dates";

const noop = () => () => {};

/** Today's local ISO date on the client; "" during SSR/hydration so markup matches. */
export function useToday() {
  return useSyncExternalStore(noop, () => toIso(new Date()), () => "");
}
