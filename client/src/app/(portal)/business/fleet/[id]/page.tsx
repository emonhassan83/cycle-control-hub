import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { QrPreview } from "@/components/business/QrPreview";
import { UnitStatus } from "@/components/business/UnitStatus";
import { PageHeader, Panel, StatusTag } from "@/components/portal/ui";
import { getUnitDetail } from "@/lib/data/business";
import { formatDate, formatNumber, formatPrice, titleCase } from "@/lib/utils";

export const metadata: Metadata = { title: "Unit detail" };

export default async function UnitDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const detail = await getUnitDetail(id);
  if (!detail) notFound();
  const { unit, upcoming, history } = detail;
  const left = unit.nextServiceAtMi - unit.mileage;

  const facts: [string, string][] = [
    ["Model year", unit.year ? String(unit.year) : "n/a"],
    ["Category", titleCase(unit.category || "n/a")],
    ["Condition", titleCase(unit.condition)],
    ["VIN", unit.vin],
    ["Plate", unit.plate || "n/a"],
    ["Colour", unit.color || "n/a"],
  ];

  return (
    <>
      <PageHeader
        title={unit.name}
        description={`${unit.branchName} · plate ${unit.plate || "n/a"} · VIN ending ${unit.vin.slice(-6)}`}
        crumbs={[{ label: "Fleet", href: "/business/fleet" }, { label: unit.name }]}
      />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Panel title="Status & details" action={<UnitStatus id={unit.id} status={unit.status} />}>
            <div className="mb-4 flex flex-wrap items-center gap-3 text-sm">
              <StatusTag status={unit.status} />
              <span className="text-muted">Purpose: {titleCase(unit.purpose)}</span>
              <span className="text-muted">Mileage: {formatNumber(unit.mileage)} mi</span>
              <span className={left <= 500 ? "font-semibold text-[#8a520f]" : "text-muted"}>
                Next service at {formatNumber(unit.nextServiceAtMi)} mi ({formatNumber(left)} mi left){left <= 500 ? " : due soon" : ""}
              </span>
            </div>
            <dl className="grid grid-cols-1 gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
              {facts.map(([k, v]) => (
                <div key={k} className="flex justify-between gap-3 border-b border-line py-1.5"><dt className="text-muted">{k}</dt><dd className="text-right font-medium">{v}</dd></div>
              ))}
            </dl>
            {unit.notes && <p className="mt-4 text-sm text-muted">{unit.notes}</p>}
          </Panel>
          <Panel title="Maintenance history" bodyClassName="p-0">
            <ul className="divide-y divide-line text-sm">
              {history.length === 0 && <li className="p-5 text-muted">No work orders recorded for this unit.</li>}
              {history.map((w) => (
                <li key={w.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3">
                  <span><b>{w.number}</b> · {w.complaint}</span>
                  <span className="flex items-center gap-3 text-muted">{w.date && formatDate(w.date)} <StatusTag status={w.status} /> <span className="tabular">{formatPrice(w.total)}</span></span>
                </li>
              ))}
            </ul>
          </Panel>
          <Panel title="Upcoming bookings" bodyClassName="p-0">
            <ul className="divide-y divide-line text-sm">
              {upcoming.length === 0 && <li className="p-5 text-muted">No upcoming bookings.</li>}
              {upcoming.map((b) => (
                <li key={b.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3">
                  <span><b>{b.reference}</b> · {b.customerName}</span>
                  <span className="flex items-center gap-3 text-muted">{formatDate(b.start)} to {formatDate(b.end)} <StatusTag status={b.status} /></span>
                </li>
              ))}
            </ul>
          </Panel>
        </div>
        <div className="space-y-6">
          <Panel title="QR tag" description="Decorative preview. Scannable tags are not available yet.">
            <div className="flex flex-col items-center gap-2">
              <QrPreview seed={unit.id} />
              <p className="tabular text-xs text-muted">cyclehub.example/u/{unit.id}</p>
            </div>
          </Panel>
          <Panel title="Documents">
            <p className="text-sm text-muted">Unit documents (registration, insurance, inspection) are not available yet.</p>
          </Panel>
        </div>
      </div>
    </>
  );
}
