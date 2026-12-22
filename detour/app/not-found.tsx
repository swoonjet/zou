import Link from "next/link";
export default function NotFound() {
  return (
    <main className="missing">
      <h1>There’s nothing at this link.</h1>
      <Link href="/">Start with Collision</Link>
    </main>
  );
}
