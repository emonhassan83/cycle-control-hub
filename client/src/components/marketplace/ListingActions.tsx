"use client";

import { useId, useState } from "react";
import { App, Modal } from "antd";
import { CalendarCheck, CheckCircle2, HandCoins, ShieldCheck } from "lucide-react";
import { CompareToggle, WishlistButton } from "@/components/commerce/actions";
import { Button } from "@/components/ui/Button";
import { formatPrice } from "@/lib/utils";
import { addLine } from "@/store";
import { useAppDispatch } from "@/store/hooks";

interface Props {
  listingId: string;
  modelId: string;
  title: string;
  price: number;
  media: string;
  branchName: string;
  reserved: boolean;
}

const field = "h-11 w-full rounded-sm border border-line bg-white px-3 text-sm focus:border-ink";
const label = "eyebrow mb-1.5 block text-muted";

function RequestModal({
  open,
  onClose,
  heading,
  intro,
  submitLabel,
  successTitle,
  successBody,
  children,
}: {
  open: boolean;
  onClose: () => void;
  heading: string;
  intro: string;
  submitLabel: string;
  successTitle: string;
  successBody: string;
  children?: React.ReactNode;
}) {
  const uid = useId();
  const [sent, setSent] = useState(false);
  const close = () => {
    onClose();
    setTimeout(() => setSent(false), 300);
  };
  return (
    <Modal open={open} onCancel={close} footer={null} title={sent ? undefined : heading} destroyOnHidden>
      {sent ? (
        <div className="py-6 text-center" role="status">
          <CheckCircle2 className="mx-auto h-12 w-12 text-trail" aria-hidden="true" />
          <p className="mt-4 text-xl font-bold">{successTitle}</p>
          <p className="mx-auto mt-2 max-w-sm text-sm text-muted">{successBody}</p>
          <Button className="mt-6" variant="ink" onClick={close}>Done</Button>
        </div>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setSent(true);
          }}
          className="space-y-4"
        >
          <p className="text-sm text-muted">{intro}</p>
          <div>
            <label htmlFor={`${uid}-name`} className={label}>Full name</label>
            <input id={`${uid}-name`} required autoComplete="name" className={field} />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor={`${uid}-email`} className={label}>Email</label>
              <input id={`${uid}-email`} type="email" required autoComplete="email" className={field} />
            </div>
            <div>
              <label htmlFor={`${uid}-phone`} className={label}>Phone</label>
              <input id={`${uid}-phone`} type="tel" autoComplete="tel" className={field} />
            </div>
          </div>
          {children && <div className="space-y-4">{children}</div>}
          <div>
            <label htmlFor={`${uid}-note`} className={label}>Message (optional)</label>
            <textarea id={`${uid}-note`} rows={3} className="w-full rounded-sm border border-line bg-white p-3 text-sm focus:border-ink" />
          </div>
          <Button type="submit" className="w-full" variant="brass">{submitLabel}</Button>
          <p className="text-xs text-muted">Demo only. Nothing is sent in Phase 1.</p>
        </form>
      )}
    </Modal>
  );
}

export function ListingActions({ listingId, modelId, title, price, media, branchName, reserved }: Props) {
  const dispatch = useAppDispatch();
  const { message } = App.useApp();
  const uid = useId();
  const [modal, setModal] = useState<"ride" | "offer" | null>(null);
  const [today] = useState(() => new Date().toISOString().slice(0, 10));

  return (
    <div className="space-y-3">
      <Button
        size="lg"
        className="w-full"
        variant="brass"
        disabled={reserved}
        onClick={() => {
          dispatch(
            addLine({ id: `deposit:${listingId}`, kind: "motorcycle", refId: listingId, title: `Deposit — ${title}`, subtitle: `Refundable reservation deposit · ${branchName}`, unitPrice: 500, quantity: 1, media }),
          );
          message.success("Deposit added to cart");
        }}
      >
        <ShieldCheck className="h-4 w-4" aria-hidden="true" /> {reserved ? "Currently reserved" : "Reserve with $500 deposit"}
      </Button>
      <div className="grid grid-cols-2 gap-3">
        <Button variant="ink" onClick={() => setModal("ride")}><CalendarCheck className="h-4 w-4" aria-hidden="true" /> Book test ride</Button>
        <Button variant="outline" onClick={() => setModal("offer")}><HandCoins className="h-4 w-4" aria-hidden="true" /> Make an offer</Button>
      </div>
      <div className="flex items-center gap-3">
        <CompareToggle modelId={modelId} />
        <span className="inline-flex items-center gap-2 text-xs text-muted">
          <WishlistButton id={listingId} kind="listing" className="border border-line" /> Save to wishlist
        </span>
      </div>

      <RequestModal
        open={modal === "ride"}
        onClose={() => setModal(null)}
        heading="Book a test ride"
        intro={`Pick a day and ${branchName} will confirm a time. Bring a valid motorcycle licence.`}
        submitLabel="Request test ride"
        successTitle="Test ride requested"
        successBody={`We have passed your request to ${branchName}. Expect a confirmation within one business day.`}
      >
        <div>
          <label htmlFor={`${uid}-date`} className={label}>Preferred date</label>
          <input id={`${uid}-date`} type="date" required min={today} className={field} />
        </div>
      </RequestModal>

      <RequestModal
        open={modal === "offer"}
        onClose={() => setModal(null)}
        heading="Make an offer"
        intro={`Asking price is ${formatPrice(price)}. The dealer will respond with a counter or acceptance.`}
        submitLabel="Send offer"
        successTitle="Offer sent"
        successBody="The dealer will review your offer and reply by email, usually within a day."
      >
        <div>
          <label htmlFor={`${uid}-amount`} className={label}>Your offer ($)</label>
          <input id={`${uid}-amount`} type="number" required min={1} step={50} inputMode="numeric" defaultValue={Math.round(price * 0.95)} className={field} />
        </div>
      </RequestModal>
    </div>
  );
}
