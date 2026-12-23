import { ArrowUpRight } from "lucide-react";
import Link from "next/link";

export default function SeeEverything() {
  return (
    <Link
      href="/items"
      className="group shrink-0 inline-flex items-center gap-1 py-2 text-sm font-medium text-foreground hover:text-primary transition-colors"
    >
      See everything
      <ArrowUpRight
        size={16}
        className="transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
      />
    </Link>
  );
}
