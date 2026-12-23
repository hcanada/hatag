"use client";
import { FormField } from "@/components/items/form-field";
import Wrapper from "@/components/layout/Wrapper";
import type { Profile } from "@/components/types/item";
import BackButton from "@/components/ui/back-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  MAX_BIO_LENGTH,
  MAX_NAME_LENGTH,
  validateProfileFields,
  type ProfileInput,
  type ProfileInputErrors,
} from "@/lib/profile/profile-fields";
import { readError } from "@/lib/read-error";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

type EditProfileFormProps = {
  profile: Pick<Profile, "username" | "first_name" | "last_name" | "bio">;
};

export default function EditProfileForm({ profile }: EditProfileFormProps) {
  const router = useRouter();
  const [form, setForm] = useState<ProfileInput>({
    first_name: profile.first_name,
    last_name: profile.last_name,
    bio: profile.bio ?? "",
  });
  const [errors, setErrors] = useState<ProfileInputErrors>({});
  const [saving, setSaving] = useState(false);

  /** What every control in this form needs. */
  const control = (name: keyof ProfileInput) => ({
    id: name,
    value: form[name],
    onChange: (
      event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
    ) => {
      const { value } = event.target;
      setForm((all) => ({ ...all, [name]: value }));
      setErrors((all) => ({ ...all, [name]: undefined }));
    },
    "aria-invalid": Boolean(errors[name]),
    "aria-describedby": errors[name] ? `${name}-error` : undefined,
  });

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (saving) return;

    const checked = validateProfileFields(form);
    if (!checked.ok) {
      setErrors(checked.errors);
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (!res.ok) {
        toast.error(await readError(res), { duration: 5000 });
        return;
      }
      toast.success("Profile saved");
      router.push(`/u/${encodeURIComponent(profile.username)}`);
      // The name also shows in the nav bar.
      router.refresh();
    } catch {
      toast.error("Your changes were not saved. Check your connection.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Wrapper className="max-w-xl py-8 md:py-12">
      <BackButton />
      <h1 className="mt-6 font-serif text-4xl md:text-5xl leading-tight">
        Edit profile
      </h1>
      <p className="mt-3 text-muted-foreground">
        Everyone can see your name and bio.
      </p>
      <form onSubmit={handleSubmit} noValidate className="mt-8 space-y-6">
        <div className="grid sm:grid-cols-2 gap-6">
          <FormField
            name="first_name"
            label="First name"
            error={errors.first_name}
          >
            <Input
              {...control("first_name")}
              maxLength={MAX_NAME_LENGTH}
              autoComplete="given-name"
            />
          </FormField>
          <FormField name="last_name" label="Last name" error={errors.last_name}>
            <Input
              {...control("last_name")}
              maxLength={MAX_NAME_LENGTH}
              autoComplete="family-name"
            />
          </FormField>
        </div>
        <FormField name="bio" label="Bio (optional)" error={errors.bio}>
          <Textarea
            {...control("bio")}
            maxLength={MAX_BIO_LENGTH}
            placeholder="Tell your neighbors a little about yourself. Leave out your address and phone number."
            className="min-h-28"
          />
          <p className="text-xs text-muted-foreground text-right">
            {form.bio.length}/{MAX_BIO_LENGTH}
          </p>
        </FormField>
        <Button type="submit" className="w-full" size="lg" disabled={saving}>
          {saving ? "Saving..." : "Save"}
        </Button>
      </form>
    </Wrapper>
  );
}
