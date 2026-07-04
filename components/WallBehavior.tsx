"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { chicagoDateNow, addDays } from "@/lib/dates-client";

/**
 * Invisible caretaker for a screen that is never touched.
 *  - Rehang: checks the Chicago date every 5 minutes (and on wake/focus);
 *    when midnight passes, reloads so the wall rehangs itself.
 *  - Hides the cursor after a few idle seconds.
 *  - Arrow keys walk the archive: ← yesterday, → forward, never past today.
 */
export default function WallBehavior({
  date,
  epoch,
  isToday,
}: {
  date: string;
  epoch: string;
  isToday: boolean;
}) {
  const router = useRouter();

  // Rehang at midnight.
  useEffect(() => {
    if (!isToday) return;
    const check = () => {
      if (chicagoDateNow() !== date) window.location.reload();
    };
    const id = setInterval(check, 5 * 60 * 1000);
    window.addEventListener("focus", check);
    document.addEventListener("visibilitychange", check);
    return () => {
      clearInterval(id);
      window.removeEventListener("focus", check);
      document.removeEventListener("visibilitychange", check);
    };
  }, [date, isToday]);

  // Idle cursor.
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const rest = () => document.body.classList.add("cursor-idle");
    const wake = () => {
      document.body.classList.remove("cursor-idle");
      clearTimeout(timer);
      timer = setTimeout(rest, 4000);
    };
    wake();
    window.addEventListener("mousemove", wake);
    window.addEventListener("mousedown", wake);
    return () => {
      clearTimeout(timer);
      document.body.classList.remove("cursor-idle");
      window.removeEventListener("mousemove", wake);
      window.removeEventListener("mousedown", wake);
    };
  }, []);

  // Quiet archive: arrow keys only, no visible chrome.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      const today = chicagoDateNow();
      const target = addDays(date, e.key === "ArrowLeft" ? -1 : 1);
      if (target < epoch || target > today) return;
      router.push(target === today ? "/" : `/day/${target}`);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [date, epoch, router]);

  return null;
}
