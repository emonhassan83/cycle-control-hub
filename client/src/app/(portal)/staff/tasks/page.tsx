import type { Metadata } from "next";
import { PageHeader } from "@/components/portal/ui";
import { TaskList } from "@/components/staff/TaskList";
import { getPlatformUsers } from "@/lib/data/ops";
import { getOpsTasks, MOCK_TODAY } from "@/lib/data/roles";
import { requireRole } from "@/lib/session";

export const metadata: Metadata = { title: "Tasks" };

export default async function StaffTasksPage() {
  const user = await requireRole("staff", "/staff");
  const scope = { organizationId: user.organizationId, branchIds: user.branchIds };
  const [tasks, users] = await Promise.all([getOpsTasks(scope), getPlatformUsers({ organizationId: user.organizationId })]);
  const assignees = users.filter((u) => u.role === "staff" && u.status === "active").map((u) => u.name);

  return (
    <>
      <PageHeader title="Tasks" description="Operational to-dos for your branch." />
      <TaskList
        initial={tasks.map((t) => ({ id: t.id, title: t.title, category: t.category, assignee: t.assignee, due: t.due, done: t.done }))}
        assignees={assignees}
        today={MOCK_TODAY}
      />
    </>
  );
}
