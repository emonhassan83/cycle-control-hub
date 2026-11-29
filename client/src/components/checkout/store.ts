"use client";

import { useSyncExternalStore } from "react";
import { selectHydrated } from "@/store";
import { useAppSelector } from "@/store/hooks";

/* ---- "ready" flag: true once the persisted cart has been restored (store `app.hydrated`). ---- */
export function useCartReady() {
  return useAppSelector(selectHydrated);
}

/* ---- applied promo (session only) ---- */
const PROMO_KEY = "cyclehub:promo";
const promoListeners = new Set<() => void>();

function readPromo(): boolean {
  try {
    return window.sessionStorage.getItem(PROMO_KEY) === "1";
  } catch {
    return false;
  }
}

export function setPromoApplied(on: boolean) {
  try {
    if (on) window.sessionStorage.setItem(PROMO_KEY, "1");
    else window.sessionStorage.removeItem(PROMO_KEY);
  } catch {
    /* storage unavailable */
  }
  promoListeners.forEach((l) => l());
}

export function usePromoApplied() {
  return useSyncExternalStore(
    (cb) => {
      promoListeners.add(cb);
      return () => promoListeners.delete(cb);
    },
    readPromo,
    () => false,
  );
}
