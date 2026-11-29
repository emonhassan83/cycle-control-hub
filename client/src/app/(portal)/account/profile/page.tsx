import type { Metadata } from "next";
import { ProfileForms } from "@/components/account/ProfileForms";
import { PageHeader } from "@/components/portal/ui";
import { day } from "@/lib/api/mappers";
import { getProfile } from "@/lib/data/account";
import { requireRole } from "@/lib/session";

export const metadata: Metadata = { title: "Profile & security" };

export default async function AccountProfilePage() {
  await requireRole("customer", "/account");
  const p = await getProfile();
  const lic = p.licence as { number?: string; state?: string; expiresAt?: string; verifiedAt?: string | null } | null;
  const addr = p.defaultAddress as { line1?: string; city?: string; state?: string; postalCode?: string } | null;

  return (
    <>
      <PageHeader title="Profile & security" description="Personal details, licence and password." />
      <ProfileForms
        initial={{
          name: p.name,
          email: p.email,
          phone: p.phone ?? "",
          dateOfBirth: day(p.dateOfBirth),
          line1: addr?.line1 ?? "",
          city: addr?.city ?? "",
          state: addr?.state ?? "",
          postalCode: addr?.postalCode ?? "",
          licenceNumber: lic?.number ?? "",
          licenceState: lic?.state ?? "CO",
          licenceExpiry: day(lic?.expiresAt),
        }}
        licenceVerified={!!lic?.verifiedAt}
      />
    </>
  );
}
