import type { Metadata } from "next";
import { NewTask } from "@/components/task-detail";
import type { SearchParams } from "@/lib/params";

export const metadata: Metadata = { title: "Nueva tarea" };

export default async function NewTaskPage({ params, searchParams }: { params: Promise<{ client: string }>; searchParams: SearchParams }) {
  return <NewTask clientParam={(await params).client} searchParams={await searchParams} />;
}
