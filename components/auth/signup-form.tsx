"use client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import PasswordField from "@/components/auth/password-field";
import { Input } from "@/components/ui/input";
import { MIN_PASSWORD_LENGTH } from "@/lib/auth/password";
import { loginError } from "@/lib/auth/login-error";
import { authPath, safeRedirect } from "@/lib/auth/safe-redirect";
import { MIN_AGE } from "@/lib/legal/legal";
import {
  MAX_NAME_LENGTH,
  NAME_HINT,
  NAME_PATTERN,
} from "@/lib/profile/profile-fields";
import { createClient } from "@/lib/supabase/client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";

export function SignupForm({ ...props }: React.ComponentProps<typeof Card>) {
  const searchParams = useSearchParams();
  const redirectTo = safeRedirect(searchParams.get("redirect"));

  const supabase = createClient();
  const route = useRouter();
  const [username, setUsername] = useState("");
  // Until the next page shows.
  const [isPending, startTransition] = useTransition();
  const [firstname, setFirstname] = useState("");
  const [lastname, setLastname] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (isPending) return;

    if (password !== confirmPassword) {
      toast.warning("Passwords do not match");
      return;
    }
    if (!firstname.trim()) {
      toast.warning("First name is required");
      return;
    }
    if (!lastname.trim()) {
      toast.warning("Last name is required");
      return;
    }

    startTransition(async () => {
      const { error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            firstname: firstname.trim(),
            lastname: lastname.trim(),
          },
        },
      });
      if (error) {
        toast.error(loginError(error));
        return;
      }
      startTransition(() => {
        route.push(redirectTo);
        route.refresh();
      });
    });
  };

  return (
    <Card {...props} className="border-border/60 shadow-sm">
      <CardHeader className="text-center space-y-2">
        <CardTitle className="font-serif text-3xl tracking-tight">
          Join the neighborhood
        </CardTitle>
        <p className="text-sm text-muted-foreground">
          Create an account to start sharing what you have to spare.
        </p>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit}>
          <FieldGroup>
            {/* <Field>
              <FieldLabel htmlFor="username">Username</FieldLabel>
              <Input
                id="username"
                type="text"
                placeholder="johndoe123"
                value={username}
                onChange={(e) => setUsername(e.currentTarget.value)}
                pattern="^[a-zA-Z0-9]*$"
                title="Username must only contain letters and numbers"
                required
              />
            </Field> */}
            <FieldGroup className="flex-row">
              <Field>
                <FieldLabel htmlFor="firstname">First Name</FieldLabel>
                <Input
                  id="firstname"
                  autoComplete="given-name"
                  type="text"
                  placeholder="John"
                  value={firstname}
                  onChange={(e) => setFirstname(e.currentTarget.value)}
                  pattern={NAME_PATTERN}
                  maxLength={MAX_NAME_LENGTH}
                  title={NAME_HINT}
                  required
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="lastname">Last Name</FieldLabel>
                <Input
                  id="lastname"
                  autoComplete="family-name"
                  type="text"
                  placeholder="Doe"
                  value={lastname}
                  onChange={(e) => setLastname(e.currentTarget.value)}
                  pattern={NAME_PATTERN}
                  maxLength={MAX_NAME_LENGTH}
                  title={NAME_HINT}
                  required
                />
              </Field>
            </FieldGroup>
            <Field>
              <FieldLabel htmlFor="email">Email</FieldLabel>
              <Input
                id="email"
                type="email"
                autoComplete="username"
                value={email}
                onChange={(e) => setEmail(e.currentTarget.value)}
                placeholder="johndoe@example.com"
                required
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="password">Password</FieldLabel>
              <PasswordField
                id="password"
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.currentTarget.value)}
                required
                minLength={MIN_PASSWORD_LENGTH}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="confirm-password">
                Confirm Password
              </FieldLabel>
              <PasswordField
                id="confirm-password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.currentTarget.value)}
                required
                minLength={MIN_PASSWORD_LENGTH}
              />
            </Field>
            <FieldGroup>
              <Field>
                {/* New tabs, so that the form keeps what was filled in. */}
                <FieldDescription className="text-center">
                  By creating an account, you confirm that you are {MIN_AGE} or
                  older and agree to the{" "}
                  <Link href="/terms" target="_blank">
                    terms
                  </Link>{" "}
                  and{" "}
                  <Link href="/privacy" target="_blank">
                    privacy policy
                  </Link>
                  .
                </FieldDescription>
                <Button type="submit" disabled={isPending}>
                  {isPending ? "Creating Account..." : "Create Account"}
                </Button>
                <FieldDescription className="px-6 text-center">
                  Already have an account?{" "}
                  <Link
                    href={authPath("/login", redirectTo)}
                    className="text-primary font-medium hover:underline underline-offset-4"
                  >
                    Sign in
                  </Link>
                </FieldDescription>
              </Field>
            </FieldGroup>
          </FieldGroup>
        </form>
      </CardContent>
    </Card>
  );
}
