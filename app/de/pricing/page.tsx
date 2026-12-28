import Link from "next/link";
import { redirect } from "next/navigation";
import { PremiumPageDe } from "@/components/PremiumSiteChrome";
import { InstitutionalPriceCards } from "@/components/institutional/InstitutionalLanding";
export default async function GermanPricingPage({searchParams}:{searchParams:Promise<{edition?:string;team?:string}>}) {
 const params=await searchParams;
 if(typeof params.edition==="string"||params.team==="1"){const query=new URLSearchParams();if(typeof params.edition==="string")query.set("edition",params.edition);if(params.team==="1")query.set("team","1");redirect(`/de/pricing/personal?${query}`);}
 return <PremiumPageDe ctaHref="/de/kontakt?topic=institution-pilot" ctaLabel="Demo anfragen"><section className="ki k-shell ki-band"><p className="k-kicker">Institutionelle Preise</p><h1>Einfache Jahreslizenzen.</h1><p className="ki-lede">Kurze Betrugsübungen, Hinweise am Sperrbildschirm und vereinbarte Auswertungen. Fordere ein unverbindliches Angebot an.</p><InstitutionalPriceCards de/><p className="ki-small">Richtpreise in USD. Endgültiger Umfang, Konditionen und Steuern im schriftlichen Angebot. Institutionelle Angebote werden per SEPA-Überweisung, internationaler Überweisung oder Stripe-Rechnung von PlanetHike OÜ beglichen. Keine Garantie gegen Betrug oder für die Erfüllung von Versicherungsanforderungen. Zertifikate garantieren keine Compliance.</p><p>Einzelne Challenge oder bestehendes Team-Angebot? <Link href="/de/pricing/personal">Persönliche und bisherige Angebote</Link>.</p><Link href="/de/faq">FAQ →</Link></section></PremiumPageDe>;
}
