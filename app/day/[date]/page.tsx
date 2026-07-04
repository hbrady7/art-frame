import { notFound } from "next/navigation";
import Wall from "@/components/Wall";
import { todayChicago, dayIndexFor, isValidDateString } from "@/lib/dates";

export const dynamic = "force-dynamic";

/**
 * Any past day's frame, by permalink. Days before the launch epoch and
 * days that haven't happened yet (Chicago time) don't exist.
 */
export default async function Day({
  params,
}: {
  params: Promise<{ date: string }>;
}) {
  const { date } = await params;
  if (!isValidDateString(date)) notFound();
  const today = todayChicago();
  if (dayIndexFor(date) < 0 || date > today) notFound();
  return <Wall date={date} isToday={date === today} />;
}
