import { Lock } from "lucide-react";
import { Panel, StatusTag } from "@/components/portal/ui";

/** Read-only: the API exposes no settings endpoint yet. */
export function SettingsForm({ plans }: { plans: { name: string; commissionBps: number | null }[] }) {
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      <Panel title="General" description="Editing platform settings is not available yet.">
        <dl className="space-y-2 text-sm">
          <div className="flex justify-between gap-3"><dt className="text-muted">Platform name</dt><dd>CycleHub</dd></div>
          <div className="flex justify-between gap-3"><dt className="text-muted">Currency</dt><dd>USD</dd></div>
          <div className="flex justify-between gap-3"><dt className="text-muted">Payments</dt><dd>Stripe, with Connect payouts for businesses</dd></div>
        </dl>
      </Panel>

      <Panel title="Commission defaults" description="Set per plan. Edit them under Subscriptions.">
        <ul className="space-y-2 text-sm">
          {plans.map((p) => (
            <li key={p.name} className="flex justify-between gap-3">
              <span className="text-muted">{p.name}</span>
              <span className="tabular">{p.commissionBps === null ? "-" : `${(p.commissionBps / 100).toFixed(1)}%`}</span>
            </li>
          ))}
        </ul>
        <div className="mt-4 rounded-md border border-line bg-bone p-4">
          <div className="flex items-center justify-between gap-3">
            <p className="flex items-center gap-2 text-sm font-semibold"><Lock className="h-4 w-4" aria-hidden="true" /> Stripe mode</p>
            <StatusTag status="held" label="Test mode" />
          </div>
          <p className="mt-2 text-xs text-muted">Read-only. API keys and webhook secrets live in server environment variables and are never shown here.</p>
        </div>
      </Panel>

      <Panel title="Rental policy, tax and feature flags" className="lg:col-span-2">
        <p className="py-6 text-center text-sm text-muted">Not available yet. Rental rules are configured per branch by each business, and feature flags are not exposed by the API.</p>
      </Panel>
    </div>
  );
}
