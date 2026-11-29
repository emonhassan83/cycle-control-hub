"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { App, Input } from "antd";
import { Panel } from "@/components/portal/ui";
import { Button } from "@/components/ui/Button";
import { cancelBooking, updateBookingNotes } from "@/lib/actions/staff";

export function BookingActions({ bookingId, notes, canCancel }: { bookingId: string; notes: string; canCancel: boolean }) {
  const { message, modal } = App.useApp();
  const router = useRouter();
  const [text, setText] = useState(notes);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  const saveNotes = async () => {
    setBusy(true);
    const res = await updateBookingNotes(bookingId, text);
    setBusy(false);
    if (!res.ok) return message.error(res.error);
    message.success("Notes saved");
    router.refresh();
  };

  const cancel = () =>
    modal.confirm({
      title: "Cancel this booking?",
      content: "The customer is notified. This cannot be undone.",
      okText: "Cancel booking",
      okButtonProps: { danger: true },
      onOk: async () => {
        const res = await cancelBooking(bookingId, reason.trim() || "Cancelled by staff");
        if (!res.ok) {
          message.error(res.error);
          throw new Error(res.error);
        }
        message.success("Booking cancelled");
        router.refresh();
      },
    });

  return (
    <Panel title="Notes & actions">
      <Input.TextArea rows={3} value={text} onChange={(e) => setText(e.target.value)} placeholder="Internal notes" aria-label="Booking notes" />
      <Button variant="outline" size="md" className="mt-2" disabled={busy || text === notes} onClick={saveNotes}>Save notes</Button>
      {canCancel && (
        <div className="mt-5 border-t border-line pt-4">
          <Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Cancellation reason (optional)" aria-label="Cancellation reason" />
          <Button variant="outline" size="md" className="mt-2 text-signal" onClick={cancel}>Cancel booking</Button>
        </div>
      )}
    </Panel>
  );
}
