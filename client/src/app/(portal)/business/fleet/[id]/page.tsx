import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { QrPreview } from "@/components/business/QrPreview";
import { getBizScope } from "@/components/business/scope";
import { PageHeader, Panel, StatusTag } from "@/components/portal/ui";
import { getUnitDocuments } from "@/lib/data/business";
import { getBookings, getInventoryUnits, getWorkOrders, lookups } from "@/lib/data/ops";
import { formatDate, formatNumber, formatPrice, titleCase } from "@/lib/utils";

export const metadata: Metadata = { title: "Unit detail" };

export default async function UnitDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { scope } = await getBizScope(`/business/fleet/${id}`);
  const units = await getInventoryUnits(scope);
  const unit = units.find((u) => u.id === id);
  if (!unit) notFound();

  const [bookings, workOrders, docs] = await Promise.all([getBookings(scope), getWorkOrders(scope), getUnitDocuments()]);
  const model = lookups.model(unit.modelId);
  const branch = lookups.branch(unit.branchId);
  const name = model ? `${model.make} ${model.model}` : unit.modelId;
  const upcoming = bookings.filter((b) => b.unitId === unit.id && ["pending_payment", "confirmed", "checked_out"].includes(b.status));
  const history = workOrders.filter((w) => model && w.vehicle.includes(model.model) && w.branchId === unit.branchId);
  const left = unit.nextServiceAtMi - unit.mileage;

  const specs: [string, string][] = model
    ? [
        ["Engine", model.specs.engine],
        ["Power", `${model.specs.powerHp} hp`],
        ["Torque", `${model.specs.torqueNm} Nm`],
        ["Wet weight", `${model.specs.wetWeightKg} kg`],
        ["Seat height", `${model.specs.seatHeightMm} mm`],
        ["Transmission", model.specs.transmission],
        ["Colour", unit.color],
      ]
    : [];

  return (
    <>
      <PageHeader
        title={name}
        description={`${branch?.name ?? ""} · plate ${unit.plate} · VIN ending ${unit.vinLast6}`}
        crumbs={[{ label: "Fleet", href: "/business/fleet" }, { label: name }]}
      />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Panel title="Status & specs">
            <div className="mb-4 flex flex-wrap items-center gap-3 text-sm">
              <StatusTag status={unit.status} />
              <span className="text-muted">Purpose: {titleCase(unit.purpose)}</span>
              <span className="text-muted">Mileage: {formatNumber(unit.mileage)} mi</span>
              <span className={left <= 500 ? "font-semibold text-[#8a520f]" : "text-muted"}>
                Next service at {formatNumber(unit.nextServiceAtMi)} mi ({formatNumber(left)} mi left){left <= 500 ? " : due soon" : ""}
              </span>
            </div>
            <dl className="grid grid-cols-1 gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
              {specs.map(([k, v]) => (
                <div key={k} className="flex justify-between gap-3 border-b border-line py-1.5"><dt className="text-muted">{k}</dt><dd className="text-right font-medium">{v}</dd></div>
              ))}
            </dl>
          </Panel>
          <Panel title="Maintenance history" bodyClassName="p-0">
            <ul className="divide-y divide-line text-sm">
              {history.length === 0 && <li className="p-5 text-muted">No work orders recorded for this model at this branch.</li>}
              {history.map((w) => (
                <li key={w.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3">
                  <span><b>{w.number}</b> · {w.complaint}</span>
                  <span className="flex items-center gap-3 text-muted">{formatDate(w.scheduledFor)} <StatusTag status={w.status} /> <span className="tabular">{formatPrice(w.laborHours * w.laborRate + w.partsUsed.reduce((s, p) => s + p.quantity * p.unitCost, 0))}</span></span>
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
          <Panel title="QR tag" description="Scan at handover to open this unit.">
            <div className="flex flex-col items-center gap-2">
              <QrPreview seed={unit.id} />
              <p className="tabular text-xs text-muted">cyclehub.example/u/{unit.id}</p>
            </div>
          </Panel>
          <Panel title="Documents" bodyClassName="p-0">
            <ul className="divide-y divide-line text-sm">
              {docs.map((d) => (
                <li key={d.name} className="flex items-center justify-between px-5 py-3"><span>{d.name}</span><span className="text-xs text-muted">{d.kind} · {formatDate(d.updated)}</span></li>
              ))}
            </ul>
          </Panel>
        </div>
      </div>
    </>
  );
}
