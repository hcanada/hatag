"use client";
import ReportDialog from "@/components/reports/report-dialog";
import { Button } from "@/components/ui/button";
import { authPath } from "@/lib/auth/safe-redirect";
import { ITEM_REASONS } from "@/lib/reports/reports";
import { Flag } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

const LOOK = {
  variant: "ghost",
  size: "sm",
  className: "text-muted-foreground",
} as const;

/** Reports an Item, or first leads a visitor to log in. */
export default function ReportItemButton({
  itemId,
  isLoggedIn,
}: {
  itemId: number;
  isLoggedIn: boolean;
}) {
  const [open, setOpen] = useState(false);
  const label = (
    <>
      <Flag className="h-3.5 w-3.5" />
      Report this item
    </>
  );

  if (!isLoggedIn) {
    return (
      <Button {...LOOK} asChild>
        <Link href={authPath("/login", `/items/${itemId}`)}>{label}</Link>
      </Button>
    );
  }
  return (
    <>
      <Button {...LOOK} onClick={() => setOpen(true)}>
        {label}
      </Button>
      <ReportDialog
        open={open}
        onClose={() => setOpen(false)}
        subject={{ item_id: itemId }}
        title="Report this item"
        description="This sends a copy of the item to the people who run Hatag. They decide whether to take it down. The owner is not told who reported it."
        reasons={ITEM_REASONS}
        thanks="Thank you for looking out for your neighbors."
      />
    </>
  );
}
