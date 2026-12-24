"use client";
import PasswordField from "@/components/auth/password-field";
import { FormField } from "@/components/items/form-field";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { checkCurrentPassword } from "@/lib/auth/password";
import { clearDrafts } from "@/lib/items/item-draft";
import { readError } from "@/lib/read-error";
import { createClient } from "@/lib/supabase/client";
import { useState } from "react";
import { toast } from "sonner";

export default function DeleteAccount({ email }: { email: string }) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="destructive">Delete account</Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DeleteAccountForm email={email} />
      </DialogContent>
    </Dialog>
  );
}

function DeleteAccountForm({ email }: { email: string }) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string>();
  const [deleting, setDeleting] = useState(false);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (deleting) return;
    setDeleting(true);
    try {
      const { auth } = createClient();
      const problem = await checkCurrentPassword(auth, email, password);
      if (problem) {
        setError(problem);
        setDeleting(false);
        return;
      }
      const res = await fetch("/api/account", { method: "DELETE" });
      if (!res.ok) {
        toast.error(await readError(res), { duration: 5000 });
        setDeleting(false);
        return;
      }
      clearDrafts();
      // Only clears this browser: the account is gone already.
      await auth.signOut({ scope: "local" });
      // A full page load, so that nothing of the account stays on screen.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.assign("/");
    } catch {
      toast.error("Something went wrong. Check your connection and try again.");
      setDeleting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5">
      <DialogHeader>
        <DialogTitle className="font-serif text-2xl">
          Delete your account?
        </DialogTitle>
        <DialogDescription>
          This happens right away and cannot be undone.
        </DialogDescription>
      </DialogHeader>
      <ul className="list-disc pl-5 space-y-1 text-sm text-muted-foreground">
        <li>Your profile, items, photos and claims are deleted</li>
        <li>
          Your reservations end, and the neighbors they involve get a
          notification
        </li>
        <li>
          People you chatted with keep the messages, without your name, until
          they are 6 months old
        </li>
      </ul>
      {/* Tells a password manager which account this is for. */}
      <input
        type="email"
        value={email}
        autoComplete="username"
        readOnly
        hidden
      />
      <FormField name="delete-password" label="Your password" error={error}>
        <PasswordField
          id="delete-password"
          autoComplete="current-password"
          value={password}
          onChange={({ target }) => {
            setPassword(target.value);
            setError(undefined);
          }}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? "delete-password-error" : undefined}
        />
      </FormField>
      <DialogFooter>
        <DialogClose asChild>
          <Button type="button" variant="outline" disabled={deleting}>
            Cancel
          </Button>
        </DialogClose>
        <Button type="submit" variant="destructive" disabled={deleting}>
          {deleting ? "Deleting..." : "Delete my account"}
        </Button>
      </DialogFooter>
    </form>
  );
}
