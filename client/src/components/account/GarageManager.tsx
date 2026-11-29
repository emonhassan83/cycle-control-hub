"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { App, Input, InputNumber, Progress } from "antd";
import { Bell, Plus, Trash2, Wrench } from "lucide-react";
import { VehicleSelector } from "@/components/commerce/VehicleSelector";
import { Panel } from "@/components/portal/ui";
import { Button, buttonClass } from "@/components/ui/Button";
import { selectVehicleSel } from "@/store";
import { useAppSelector } from "@/store/hooks";
import { addGarageVehicle, removeGarageVehicle, updateGarageMileage } from "@/lib/actions/account";
import { formatDate, formatPrice, slugify, vehicleHref } from "@/lib/utils";
import type { GarageVehicle, Make } from "@/types";

export interface ServiceRecord {
  id: string;
  number: string;
  date: string;
  services: string;
  mileage: number;
  total: number;
}

const INTERVAL_MI = 6000;

function healthColor(score: number) {
  return score >= 85 ? "#3e8e5e" : score >= 70 ? "#c97a1a" : "#d7362b";
}

export function GarageManager({ vehicles, history, makes }: { vehicles: GarageVehicle[]; history: Record<string, ServiceRecord[]>; makes: Make[] }) {
  const { message } = App.useApp();
  const selected = useAppSelector(selectVehicleSel);
  const router = useRouter();
  const [, start] = useTransition();
  const list = vehicles;
  const [nickname, setNickname] = useState("");
  const [mileage, setMileage] = useState<number | null>(null);
  const [edit, setEdit] = useState<Record<string, number | null>>({});
  const [adding, setAdding] = useState(false);

  const add = () => {
    if (!selected) return message.warning("Choose make, model and year first, then press Use this bike.");
    if (mileage === null || mileage < 0) return message.warning("Enter the current mileage.");
    start(async () => {
      const r = await addGarageVehicle({
        nickname: nickname.trim() || selected.model,
        makeSlug: slugify(selected.make),
        make: selected.make,
        model: selected.model,
        year: selected.year,
        mileage,
        nextServiceDueMi: (Math.floor(mileage / INTERVAL_MI) + 1) * INTERVAL_MI,
      });
      if (!r.ok) {
        message.error(r.error);
        return;
      }
      setNickname("");
      setMileage(null);
      setAdding(false);
      message.success("Bike added to your garage.");
      router.refresh();
    });
  };

  const saveMileage = (v: GarageVehicle) => {
    const m = edit[v.id];
    if (m === null || m === undefined) return;
    if (m < v.mileage) return message.warning("Mileage cannot go down.");
    start(async () => {
      const r = await updateGarageMileage(v.id, m);
      if (!r.ok) {
        message.error(r.error);
        return;
      }
      setEdit((e) => {
        const next = { ...e };
        delete next[v.id];
        return next;
      });
      message.success("Mileage updated.");
      router.refresh();
    });
  };

  const remove = (v: GarageVehicle) =>
    start(async () => {
      const r = await removeGarageVehicle(v.id);
      if (!r.ok) message.error(r.error);
      else {
        message.success("Bike removed.");
        router.refresh();
      }
    });

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        {list.map((v) => {
          const remaining = v.nextServiceDueMi - v.mileage;
          const pct = Math.max(0, Math.min(100, Math.round(100 - (remaining / INTERVAL_MI) * 100)));
          const reminders = [
            remaining <= 0 ? `Service overdue by ${Math.abs(remaining).toLocaleString()} mi` : remaining <= 1000 ? `Service due in ${remaining.toLocaleString()} mi` : null,
            v.healthScore < 80 ? "Brake system needs attention" : null,
            v.lastServiceAt && v.lastServiceAt < "2026-06-01" ? "Annual inspection coming up" : null,
          ].filter(Boolean) as string[];
          const recs = history[v.id] ?? [];
          const editing = edit[v.id] !== undefined;
          return (
            <Panel
              key={v.id}
              title={`${v.nickname}`}
              description={`${v.year} ${v.make} ${v.model}`}
              action={
                <div className="text-right">
                  <span className="tabular text-2xl font-bold" style={{ color: healthColor(v.healthScore) }}>{v.healthScore}</span>
                  <span className="block text-[10px] uppercase tracking-wide text-muted">Health</span>
                </div>
              }
            >
              <div className="space-y-5">
                <div className="flex flex-wrap items-end justify-between gap-2">
                  <div>
                    <p className="text-xs text-muted">Mileage</p>
                    {editing ? (
                      <div className="mt-1 flex gap-2">
                        <InputNumber min={v.mileage} value={edit[v.id]} onChange={(n) => setEdit((e) => ({ ...e, [v.id]: n }))} aria-label={`Mileage for ${v.nickname}`} />
                        <Button variant="ink" size="sm" className="h-8" onClick={() => saveMileage(v)}>Save</Button>
                      </div>
                    ) : (
                      <p className="tabular text-lg font-bold">{v.mileage.toLocaleString()} mi</p>
                    )}
                  </div>
                  {!editing && <Button variant="outline" size="sm" onClick={() => setEdit((e) => ({ ...e, [v.id]: v.mileage }))}>Update mileage</Button>}
                </div>

                <div>
                  <div className="mb-1 flex justify-between text-xs">
                    <span className="text-muted">Next service at {v.nextServiceDueMi.toLocaleString()} mi</span>
                    <span className="font-semibold">{remaining > 0 ? `${remaining.toLocaleString()} mi left` : "Due now"}</span>
                  </div>
                  <Progress percent={pct} showInfo={false} strokeColor={pct >= 90 ? "#d7362b" : "#c9a24a"} />
                </div>

                {reminders.length > 0 && (
                  <ul className="space-y-1.5 rounded-md bg-caution-soft/60 p-3 text-sm">
                    {reminders.map((r) => (
                      <li key={r} className="flex items-center gap-2"><Bell className="h-3.5 w-3.5 text-caution" aria-hidden="true" /> {r}</li>
                    ))}
                  </ul>
                )}

                <div className="flex flex-wrap gap-2">
                  <Link href={vehicleHref(v)} className={buttonClass({ variant: "brass", size: "sm" })}>Shop parts that fit</Link>
                  <Link href="/service" className={buttonClass({ variant: "outline", size: "sm" })}><Wrench className="h-3.5 w-3.5" aria-hidden="true" /> Book service</Link>
                  <Button variant="ghost" size="sm" aria-label={`Remove ${v.nickname}`} onClick={() => remove(v)}><Trash2 className="h-3.5 w-3.5" aria-hidden="true" /> Remove</Button>
                </div>

                <div>
                  <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">Service history</h3>
                  {recs.length === 0 ? (
                    <p className="text-sm text-muted">No completed services on record.</p>
                  ) : (
                    <ul className="divide-y divide-line text-sm">
                      {recs.map((r) => (
                        <li key={r.id} className="flex items-start justify-between gap-3 py-2">
                          <span>
                            <span className="font-medium">{r.services}</span>
                            <span className="block text-xs text-muted">{r.number} · {formatDate(r.date)} · {r.mileage.toLocaleString()} mi</span>
                          </span>
                          <span className="tabular font-semibold">{formatPrice(r.total, { cents: true })}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </Panel>
          );
        })}
      </div>

      <Panel
        title="Add a bike"
        action={!adding ? <Button variant="outline" size="sm" onClick={() => setAdding(true)}><Plus className="h-3.5 w-3.5" aria-hidden="true" /> Add vehicle</Button> : undefined}
      >
        {adding ? (
          <div className="space-y-4">
            <VehicleSelector makes={makes} layout="stack" navigate={false} submitLabel="Use this bike" />
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Input size="large" placeholder="Nickname (optional)" value={nickname} onChange={(e) => setNickname(e.target.value)} aria-label="Nickname" />
              <InputNumber size="large" className="!w-full" min={0} placeholder="Current mileage" value={mileage} onChange={setMileage} aria-label="Current mileage" />
            </div>
            <div className="flex gap-2">
              <Button variant="brass" onClick={add}>Add to garage</Button>
              <Button variant="ghost" onClick={() => setAdding(false)}>Cancel</Button>
            </div>
          </div>
        ) : (
          <p className="text-sm text-muted">Save your bikes to get fitment-matched parts and service reminders.</p>
        )}
      </Panel>
    </div>
  );
}
