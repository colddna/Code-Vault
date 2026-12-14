import Link from "next/link";

// A bad link, or an entry or topic that doesn't exist.
export default function NotFound() {
  return (
    <section className="shell">
      <h1>Not found</h1>
      <code>app/not-found.tsx</code>
      <p>That page doesn&apos;t exist, or it isn&apos;t yours.</p>
      <Link href="/">Back to the Library</Link>
    </section>
  );
}
