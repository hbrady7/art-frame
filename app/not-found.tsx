import Link from "next/link";

export default function NotFound() {
  return (
    <main className="bare-room">
      <p>Nothing hangs here.</p>
      <Link href="/">Today’s wall</Link>
    </main>
  );
}
