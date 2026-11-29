import type { Metadata } from "next";
import { CompanyForm } from "@/components/account/CompanyForm";
import { PageHeader, Panel, StatusTag } from "@/components/portal/ui";
import { dollars } from "@/lib/api/mappers";
import { getMyInvoices, getProfile } from "@/lib/data/account";
import { requireRole } from "@/lib/session";
import { formatDate, formatPrice } from "@/lib/utils";

export const metadata: Metadata = { title: "Company profile" };

export default async function AccountCompanyPage() {
  await requireRole("customer", "/account");
  const [profile, invoices] = await Promise.all([getProfile(), getMyInvoices()]);
  const c = profile.company as { name?: string; taxId?: string; billingAddress?: { line1?: string; city?: string; state?: string; postalCode?: string } } | null;
  const companyInvoices = invoices.filter((i) => i.billTo?.company);

  return (
    <>
      <PageHeader title="Company profile" description="Business client details for invoicing." />
      <div className="space-y-6">
        <CompanyForm
          initial={{
            name: c?.name ?? "",
            taxId: c?.taxId ?? "",
            line1: c?.billingAddress?.line1 ?? "",
            city: c?.billingAddress?.city ?? "",
            state: c?.billingAddress?.state ?? "",
            postalCode: c?.billingAddress?.postalCode ?? "",
          }}
        />
        <Panel title="Invoices to company" bodyClassName="p-2 sm:p-3">
          {companyInvoices.length === 0 ? (
            <p className="p-3 text-sm text-muted">No company invoices.</p>
          ) : (
            <ul className="divide-y divide-line">
              {companyInvoices.map((i) => (
                <li key={i.id} className="flex items-center justify-between gap-3 px-2 py-3 text-sm">
                  <span>
                    <span className="font-semibold">{i.number}</span>
                    <span className="block text-xs text-muted">
                      {((i.lines ?? []) as { description: string }[]).map((l) => l.description).join(", ")} · {formatDate(i.issuedAt)}
                    </span>
                  </span>
                  <span className="flex items-center gap-3">
                    <StatusTag status={i.status} />
                    <span className="tabular font-semibold">{formatPrice(dollars(i.total), { cents: true })}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </>
  );
}
