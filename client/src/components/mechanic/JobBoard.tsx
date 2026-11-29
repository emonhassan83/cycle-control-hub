"use client";

import Link from "next/link";
import { useState } from "react";
import { Segmented } from "antd";
import { StatusTag } from "@/components/portal/ui";
import { cn, formatDate, titleCase } from "@/lib/utils";

export interface JobCard {
  id: string;
  number: string;
  vehicle: string;
  customerName: string;
  priority: "low" | "normal" | "high";
  due: string;
  status: string;
}

import { jobColumns } from "./columns";

const priorityClass = { high: "bg-signal-soft text-signal", normal: "bg-bone text-ink", low: "bg-bone text-muted" } as const;

function Card({ job, today }: { job: JobCard; today: string }) {
  return (
    <Link href={`/mechanic/jobs/${job.id}`} className="block min-h-16 rounded-md border border-line bg-white p-4 transition-shadow hover:shadow-md">
      <div className="flex items-center justify-between gap-2">
        <span className="whitespace-nowrap text-sm font-bold">{job.number}</span>
        <span className={cn("rounded-sm px-2 py-0.5 text-[11px] font-semibold", priorityClass[job.priority])}>{titleCase(job.priority)}</span>
      </div>
      <p className="mt-1 text-sm">{job.vehicle}</p>
      <p className="text-xs text-muted">{job.customerName}</p>
      <p className={cn("mt-2 text-xs", job.due < today ? "font-semibold text-signal" : "text-muted")}>
        Due {job.due === today ? "today" : formatDate(job.due, { month: "short", day: "numeric" })}
      </p>
    </Link>
  );
}

export function JobBoard({ jobs, today }: { jobs: JobCard[]; today: string }) {
  const [view, setView] = useState<"board" | "list">("board");

  return (
    <div>
      <div className="mb-4 lg:hidden">
        <Segmented size="large" value={view} onChange={(v) => setView(v as "board" | "list")} options={[{ value: "board", label: "Board" }, { value: "list", label: "List" }]} />
      </div>

      <div className={cn("gap-4 overflow-x-auto pb-2 lg:grid lg:grid-cols-6 lg:overflow-visible", view === "board" ? "flex" : "hidden lg:grid")}>
        {jobColumns.map((status) => {
          const list = jobs.filter((j) => j.status === status);
          return (
            <section key={status} aria-label={titleCase(status)} className="w-72 shrink-0 rounded-md bg-bone/70 p-2 lg:w-auto">
              <header className="flex items-center justify-between px-2 py-2">
                <StatusTag status={status} />
                <span className="tabular text-xs font-bold text-muted">{list.length}</span>
              </header>
              <div className="space-y-2">
                {list.length === 0 && <p className="px-2 py-4 text-center text-xs text-muted">No jobs</p>}
                {list.map((j) => <Card key={j.id} job={j} today={today} />)}
              </div>
            </section>
          );
        })}
      </div>

      <ul className={cn("space-y-2 lg:hidden", view === "list" ? "block" : "hidden")}>
        {jobs.length === 0 && <li className="text-sm text-muted">No jobs assigned.</li>}
        {jobs.map((j) => (
          <li key={j.id}>
            <Link href={`/mechanic/jobs/${j.id}`} className="flex min-h-16 items-center justify-between gap-3 rounded-md border border-line bg-white p-4">
              <span className="min-w-0">
                <span className="block text-sm font-bold">{j.number} · {j.vehicle}</span>
                <span className="block truncate text-xs text-muted">{j.customerName} · due {j.due === today ? "today" : formatDate(j.due, { month: "short", day: "numeric" })}</span>
              </span>
              <StatusTag status={j.status} />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
