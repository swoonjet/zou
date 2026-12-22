import Link from "next/link";
export default function NotFound() {
  return (
    <main className="missing">
      <h1>There’s no recipe at this link.</h1>
      <Link href="/">Start a new collision</Link>
    </main>
  );
}
