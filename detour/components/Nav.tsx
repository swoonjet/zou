import Link from "next/link";

export function Nav({ here }: { here: "Collision" | "Current" | "Constraint" }) {
  return (
    <nav aria-label="Tools">
      {([["Collision", "/"], ["Current", "/current"], ["Constraint", "/constraint"]] as const).map(([name, href]) =>
        // Plain links, so choosing the tool you're in starts it afresh.
        name === here ? <a key={name} href={href} aria-current="page">{name}</a> : <Link key={name} href={href}>{name}</Link>,
      )}
    </nav>
  );
}
