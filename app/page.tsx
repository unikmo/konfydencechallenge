import type { Metadata } from "next";
import { PremiumPage } from "@/components/PremiumSiteChrome";
import { InstitutionalLanding } from "@/components/institutional/InstitutionalLanding";

export const metadata: Metadata = {
  title: { absolute: "Konfydence | Make spotting a scam second nature" },
  description: "Scam readiness for workplaces, schools and member communities. Real-world decision practice and everyday lockscreen reminders.",
  alternates: { canonical: "/", languages: { en: "https://konfydence.com", de: "https://konfydence.com/de" } },
  openGraph: { title: "Make spotting a scam second nature | Konfydence", description: "Browser-based practice and discreet lockscreen reminders.", url: "https://konfydence.com", type:"website" },
};
export default function HomePage() {
  return <PremiumPage ctaHref="/contact?topic=institution-pilot" ctaLabel="Request a demo"><InstitutionalLanding/></PremiumPage>;
}
