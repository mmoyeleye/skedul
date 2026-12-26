import { notFound } from "next/navigation";
import { requirePageAuth } from "@/lib/auth";
import { getTimetableDetail } from "@/lib/data";
import { analyzeTimetable } from "@/lib/analyze";
import { TimetableSpreadsheet } from "@/components/timetable-spreadsheet";

export const dynamic = "force-dynamic";

export default async function TimetableDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { school } = await requirePageAuth();
  const id = Number((await params).id);
  if (!Number.isInteger(id) || !school) notFound();
  const detail = await getTimetableDetail(school.id, id);
  if (!detail) notFound();

  const analysis = analyzeTimetable({ ...detail, periodsPerDay: school.periodsPerDay });

  return <TimetableSpreadsheet initial={detail} school={school} analysis={analysis} />;
}
