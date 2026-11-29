"use client";

import { App, Button } from "antd";
import { connectPayoutsAction } from "@/lib/actions/business";
import { useExec } from "./kit";

/** Starts Stripe Connect onboarding. In simulation mode the API activates the account directly. */
export function ConnectButton() {
  const { message } = App.useApp();
  const { busy, exec } = useExec();
  return (
    <Button
      type="primary"
      loading={busy}
      onClick={async () => {
        const r = await exec(() => connectPayoutsAction());
        if (!r.ok) return;
        if (r.data.url) window.location.assign(r.data.url);
        else message.success("Payouts connected (test mode).");
      }}
    >
      Connect payouts
    </Button>
  );
}
