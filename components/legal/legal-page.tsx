import Wrapper from "@/components/layout/Wrapper";
import BackButton from "@/components/ui/back-button";
import { LEGAL_UPDATED, OPERATOR } from "@/lib/legal/legal";
import type { ReactNode } from "react";

/** The frame of the privacy policy and the terms. */
export function LegalPage({
  title,
  intro,
  children,
}: {
  title: string;
  intro: ReactNode;
  children: ReactNode;
}) {
  return (
    <Wrapper className="max-w-3xl py-8 md:py-12">
      <BackButton />
      <h1 className="mt-6 font-serif text-4xl md:text-5xl leading-tight">
        {title}
      </h1>
      <p className="mt-3 text-sm text-muted-foreground">
        Last updated {LEGAL_UPDATED}
      </p>
      <p className="mt-6 text-lg leading-relaxed">{intro}</p>
      <div className="mt-10 space-y-10">{children}</div>
    </Wrapper>
  );
}

export function LegalSection({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="space-y-3 leading-relaxed text-foreground/85 [&_a]:text-primary [&_a]:underline [&_a]:underline-offset-4 [&_li]:pl-1 [&_ul]:list-disc [&_ul]:space-y-2 [&_ul]:pl-5">
      <h2 className="font-serif text-2xl text-foreground">{title}</h2>
      {children}
    </section>
  );
}

/** How to reach whoever runs Hatag, to use after a comma or "please". */
export function ReachUs() {
  if (!OPERATOR.email) return "contact the person who invited you to Hatag";
  return (
    <>
      write to{" "}
      <a href={`mailto:${OPERATOR.email}`} className="break-words">
        {OPERATOR.email}
      </a>
    </>
  );
}
