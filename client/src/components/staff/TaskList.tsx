"use client";

import { useState } from "react";
import { App, Checkbox, Input, Select } from "antd";
import { Plus } from "lucide-react";
import { Panel } from "@/components/portal/ui";
import { Button } from "@/components/ui/Button";
import { cn, formatDate, titleCase } from "@/lib/utils";

export interface TaskItem {
  id: string;
  title: string;
  category: string;
  assignee: string;
  due: string;
  done: boolean;
}

const categories = ["cleaning", "charging", "stock", "admin", "safety"];

export function TaskList({ initial, assignees, today }: { initial: TaskItem[]; assignees: string[]; today: string }) {
  const { message } = App.useApp();
  const [tasks, setTasks] = useState(initial);
  const [title, setTitle] = useState("");
  const [assignee, setAssignee] = useState(assignees[0] ?? "");
  const [category, setCategory] = useState("admin");
  const [due, setDue] = useState(`${today}T17:00`);
  const [nextId, setNextId] = useState(1);

  const add = () => {
    if (!title.trim()) return message.warning("Give the task a title.");
    setTasks((t) => [...t, { id: `new_${nextId}`, title: title.trim(), category, assignee, due, done: false }]);
    setNextId((n) => n + 1);
    setTitle("");
  };

  const toggle = (id: string) => setTasks((t) => t.map((x) => (x.id === id ? { ...x, done: !x.done } : x)));
  const sorted = [...tasks].sort((a, b) => Number(a.done) - Number(b.done) || a.due.localeCompare(b.due));
  const open = tasks.filter((t) => !t.done).length;

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
      <Panel title="Add a task" className="h-fit">
        <div className="space-y-3">
          <Input size="large" placeholder="e.g. Wash returned bikes" value={title} onChange={(e) => setTitle(e.target.value)} onPressEnter={add} aria-label="Task title" />
          <Select size="large" className="w-full" value={category} onChange={setCategory} options={categories.map((c) => ({ value: c, label: titleCase(c) }))} aria-label="Category" />
          <Select size="large" className="w-full" value={assignee} onChange={setAssignee} options={assignees.map((a) => ({ value: a, label: a }))} aria-label="Assignee" />
          <Input size="large" type="datetime-local" value={due} onChange={(e) => setDue(e.target.value)} aria-label="Due" />
          <Button variant="brass" size="lg" className="w-full" onClick={add}>
            <Plus className="h-4 w-4" aria-hidden="true" /> Add task
          </Button>
        </div>
      </Panel>
      <Panel title="Tasks" description={`${open} open`} className="lg:col-span-2" bodyClassName="p-2 sm:p-3">
        {sorted.length === 0 ? (
          <p className="p-3 text-sm text-muted">No tasks yet.</p>
        ) : (
          <ul className="divide-y divide-line">
            {sorted.map((t) => (
              <li key={t.id} className="flex items-start gap-3 px-2 py-3">
                <Checkbox checked={t.done} onChange={() => toggle(t.id)} className="mt-0.5 [&_.ant-checkbox-inner]:h-6 [&_.ant-checkbox-inner]:w-6" aria-label={`Complete ${t.title}`} />
                <div className="min-w-0 flex-1">
                  <p className={cn("text-sm font-medium", t.done && "text-muted line-through")}>{t.title}</p>
                  <p className="text-xs text-muted">
                    {titleCase(t.category)} · {t.assignee} · due {t.due.startsWith(today) ? "today" : formatDate(t.due.slice(0, 10), { month: "short", day: "numeric" })} {t.due.slice(11, 16)}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
