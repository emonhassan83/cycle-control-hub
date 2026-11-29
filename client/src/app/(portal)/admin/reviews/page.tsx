import { ReviewsModeration } from "@/components/admin/ReviewsModeration";
import { PageHeader } from "@/components/portal/ui";
import { getAdminReviews } from "@/lib/data/admin";

export const metadata = { title: "Reviews" };

export default async function ReviewsPage() {
  const rows = await getAdminReviews();
  return (
    <>
      <PageHeader title="Review moderation" description="Publish, hide or flag customer reviews. Hidden and flagged reviews are removed from the storefront." />
      <ReviewsModeration rows={rows} />
    </>
  );
}
