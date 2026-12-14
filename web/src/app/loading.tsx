import { StatusBox } from "@/components/ui/StatusBox";

// Shown while a page loads.
export default function Loading() {
  return <StatusBox kind="loading">Loading…</StatusBox>;
}
