import type { Metadata } from "next";
import { ProfileForms } from "@/components/account/ProfileForms";
import { PageHeader } from "@/components/portal/ui";
import { getLicence } from "@/lib/data/roles";
import { requireRole } from "@/lib/session";

export const metadata: Metadata = { title: "Profile & security" };

export default async function AccountProfilePage() {
  const user = await requireRole("customer", "/account");
  const licence = await getLicence(user.id);

  return (
    <>
      <PageHeader title="Profile & security" description="Personal details, licence, password and notifications." />
      <ProfileForms
        initial={{
          name: user.name,
          email: user.email,
          phone: licence?.phone ?? "",
          licenceNumber: licence?.number ?? "",
          licenceState: licence?.state ?? "CO",
          licenceExpiry: licence?.expiry ?? "",
        }}
        licenceVerified={licence?.verified ?? false}
      />
    </>
  );
}
