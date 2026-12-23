import { Label } from "@/components/ui/label";
import type { ReactNode } from "react";

type FormFieldProps = {
  name: string;
  label: string;
  error?: string;
  children: ReactNode;
};

/** A label, a control with `id={name}`, and the error under it. */
export function FormField({ name, label, error, children }: FormFieldProps) {
  return (
    <div className="space-y-2 min-w-0">
      <Label
        htmlFor={name}
        className="text-xs uppercase tracking-wider text-muted-foreground font-medium"
      >
        {label}
      </Label>
      {children}
      {error && (
        <p id={`${name}-error`} className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
