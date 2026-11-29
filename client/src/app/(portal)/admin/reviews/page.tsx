import { ReviewsModeration } from "@/components/admin/ReviewsModeration";
import { PageHeader } from "@/components/portal/ui";
import { getReviewQueue } from "@/lib/data/admin";

export const metadata = { title: "Reviews" };

export default async function ReviewsPage() {
  const queue = await getReviewQueue();
  return (
    <>
      <PageHeader title="Review moderation" description="Approve, hide or flag customer reviews. Pending and flagged items surface first." />
      <ReviewsModeration initial={queue} />
    </>
  );
}
