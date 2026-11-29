import type { Metadata } from "next";
import { CompanyForm } from "@/components/account/CompanyForm";
import { PageHeader, Panel, StatusTag } from "@/components/portal/ui";
import { getCompanyProfile, getCustomerInvoices } from "@/lib/data/roles";
import { requireRole } from "@/lib/session";
import { formatDate, formatPrice } from "@/lib/utils";

export const metadata: Metadata = { title: "Company profile" };

export default async function AccountCompanyPage() {
  const user = await requireRole("customer", "/account");
  const [profile, invoices] = await Promise.all([getCompanyProfile(user.id), getCustomerInvoices(user.id)]);
  const companyInvoices = invoices.filter((i) => i.billedToCompany).sort((a, b) => b.date.localeCompare(a.date));

  return (
    <>
      <PageHeader title="Company profile" description="Business client details for invoicing." />
      <div className="space-y-6">
        <CompanyForm
          initial={{
            companyName: profile?.companyName ?? "",
            taxId: profile?.taxId ?? "",
            billingAddress: profile?.billingAddress ?? "",
            billingEmail: profile?.billingEmail ?? "",
            requirePO: profile?.requirePO ?? false,
            poReference: profile?.poReference ?? "",
            invoiceToCompany: profile?.invoiceToCompany ?? false,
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
                    <span className="block text-xs text-muted">{i.description} · {formatDate(i.date)}</span>
                  </span>
                  <span className="flex items-center gap-3"><StatusTag status={i.status} /><span className="tabular font-semibold">{formatPrice(i.amount, { cents: true })}</span></span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </>
  );
}
