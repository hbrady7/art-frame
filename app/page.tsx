import Wall from "@/components/Wall";
import { todayChicago } from "@/lib/dates";

// Correctness over cache cleverness: compute the pick on every request so
// the wall can never show yesterday. Traffic is one laptop.
export const dynamic = "force-dynamic";

export default function Home() {
  return <Wall date={todayChicago()} isToday />;
}
