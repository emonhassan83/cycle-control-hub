import type { Metadata } from "next";
import { PageHeader } from "@/components/portal/ui";
import { TaskList } from "@/components/staff/TaskList";
import { getStaffTasks } from "@/lib/data/staff";
import { requireRole } from "@/lib/session";

export const metadata: Metadata = { title: "Tasks" };

export default async function StaffTasksPage() {
  await requireRole("staff", "/staff");
  const { today, tasks } = await getStaffTasks();
  return (
    <>
      <PageHeader title="Tasks" description="Work waiting at your branch, built from live bookings, orders and stock." />
      <TaskList tasks={tasks} today={today} />
    </>
  );
}
