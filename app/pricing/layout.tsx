import type { Metadata } from "next";
import type { ReactNode } from "react";

// app/pricing/page.tsx is a client component because it reads search params.
// This server layout owns pricing-specific metadata.
export const metadata: Metadata = {
  title: { absolute: "Pricing | Konfydence" },
  description:
    "Indicative annual institutional licensing for workplaces, schools and member communities. Request a written quote.",
  alternates: { canonical: "/pricing", languages: { en: "https://konfydence.com/pricing", de: "https://konfydence.com/de/pricing" } },
};

export default function PricingLayout({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
