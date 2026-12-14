import Link from "next/link";
import { StatusBox } from "@/components/ui/StatusBox";

// A bad link, or an entry or topic that doesn't exist.
export default function NotFound() {
  return (
    <StatusBox
      kind="empty"
      action={
        <Link href="/" className="btn btn-small">
          Back to the Library
        </Link>
      }
    >
      That page doesn&apos;t exist, or it isn&apos;t yours.
    </StatusBox>
  );
}
