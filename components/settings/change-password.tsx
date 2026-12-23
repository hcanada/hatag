"use client";
import { FormField } from "@/components/items/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  changePassword,
  type PasswordErrors,
  type PasswordInput,
} from "@/lib/auth/password";
import { createClient } from "@/lib/supabase/client";
import { useState } from "react";
import { toast } from "sonner";

const EMPTY: PasswordInput = { current: "", next: "", repeat: "" };

const FIELDS = [
  { name: "current", label: "Current password", fill: "current-password" },
  { name: "next", label: "New password", fill: "new-password" },
  { name: "repeat", label: "Repeat the new password", fill: "new-password" },
] as const;

export default function ChangePassword({ email }: { email: string }) {
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState<PasswordErrors>({});
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      const result = await changePassword(createClient().auth, email, form);
      if (!result.ok) {
        setErrors(result.errors);
        return;
      }
      setForm(EMPTY);
      setErrors({});
      toast.success("Password changed", {
        description: "You were logged out on your other devices.",
        duration: 5000,
      });
    } catch {
      toast.error("Your password was not changed. Check your connection.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5">
      {/* Tells a password manager which account this is for. */}
      <input
        type="email"
        value={email}
        autoComplete="username"
        readOnly
        hidden
      />
      {FIELDS.map(({ name, label, fill }) => (
        <FormField key={name} name={name} label={label} error={errors[name]}>
          <Input
            id={name}
            type="password"
            autoComplete={fill}
            value={form[name]}
            onChange={({ target }) => {
              setForm((all) => ({ ...all, [name]: target.value }));
              setErrors((all) => ({ ...all, [name]: undefined }));
            }}
            aria-invalid={Boolean(errors[name])}
            aria-describedby={errors[name] ? `${name}-error` : undefined}
          />
        </FormField>
      ))}
      <Button type="submit" disabled={saving}>
        {saving ? "Changing..." : "Change password"}
      </Button>
    </form>
  );
}
