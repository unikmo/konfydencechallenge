import type { Metadata } from "next";
import { PremiumPageDe } from "@/components/PremiumSiteChrome";
import { InstitutionalLanding } from "@/components/institutional/InstitutionalLanding";
export const metadata: Metadata = {
 title: {absolute:"Konfydence | Betrug erkennen wird zur Gewohnheit"},
 description:"Betrugsprävention für Unternehmen, Schulen und Gemeinschaften. Kurze Übungen und dezente Hinweise am Sperrbildschirm.",
 alternates:{canonical:"/de",languages:{en:"https://konfydence.com",de:"https://konfydence.com/de"}}
};
export default function GermanHomePage(){return <PremiumPageDe ctaHref="/de/kontakt?topic=institution-pilot" ctaLabel="Demo anfragen"><InstitutionalLanding de/></PremiumPageDe>}
