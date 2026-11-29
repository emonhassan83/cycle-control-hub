"use client";

import { useEffect } from "react";
import { clearCart } from "@/store";
import { useAppDispatch } from "@/store/hooks";

/** Empties the browser cart once the payment has settled. */
export function ClearCart() {
  const dispatch = useAppDispatch();
  useEffect(() => {
    dispatch(clearCart());
  }, [dispatch]);
  return null;
}
