"use client";

import { useState } from "react";
import { App, Modal } from "antd";
import { Button } from "@/components/ui/Button";
import { formatDate, formatPrice } from "@/lib/utils";

export function CancelRental({ reference, free, freeUntil, fee }: { reference: string; free: boolean; freeUntil: string; fee: number }) {
  const { message } = App.useApp();
  const [open, setOpen] = useState(false);
  const [cancelled, setCancelled] = useState(false);

  if (cancelled) return <p className="text-sm font-semibold text-signal">Cancellation requested (demo).</p>;

  return (
    <>
      <Button variant="outline" size="md" onClick={() => setOpen(true)}>Cancel rental</Button>
      <Modal
        title={`Cancel ${reference}?`}
        open={open}
        onCancel={() => setOpen(false)}
        okText="Cancel rental"
        okButtonProps={{ danger: true }}
        cancelText="Keep rental"
        onOk={() => {
          setCancelled(true);
          setOpen(false);
          message.success(free ? "Rental cancelled. Full refund on its way." : `Rental cancelled. ${formatPrice(fee, { cents: true })} fee applies.`);
        }}
      >
        {free ? (
          <p className="text-sm">Free cancellation applies until {formatDate(freeUntil)}. You will receive a full refund and your deposit hold is released.</p>
        ) : (
          <p className="text-sm">Free cancellation ended {formatDate(freeUntil)} (72 hours before pickup). A cancellation fee of one day&apos;s rental, {formatPrice(fee, { cents: true })}, will be charged.</p>
        )}
        <p className="mt-2 text-xs text-muted">Phase 1 demo: no booking is changed.</p>
      </Modal>
    </>
  );
}
