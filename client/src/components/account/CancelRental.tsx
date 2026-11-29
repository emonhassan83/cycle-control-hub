"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { App, Modal } from "antd";
import { Button } from "@/components/ui/Button";
import { cancelBooking } from "@/lib/actions/account";

export function CancelRental({ id, reference }: { id: string; reference: string }) {
  const { message } = App.useApp();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();

  const confirm = () =>
    start(async () => {
      const r = await cancelBooking(id);
      if (!r.ok) { message.error(r.error); return; }
      setOpen(false);
      message.success("Rental cancelled.");
      router.refresh();
    });

  return (
    <>
      <Button variant="outline" size="md" onClick={() => setOpen(true)}>Cancel rental</Button>
      <Modal
        title={`Cancel ${reference}?`}
        open={open}
        onCancel={() => setOpen(false)}
        okText="Cancel rental"
        okButtonProps={{ danger: true, loading: pending }}
        cancelText="Keep rental"
        onOk={confirm}
      >
        <p className="text-sm">Refunds and any cancellation fee follow the rental policy for your booking. The deposit hold is released.</p>
      </Modal>
    </>
  );
}
