import Link from "next/link";
import { redirect } from "next/navigation";
import { PremiumPage } from "@/components/PremiumSiteChrome";
import { InstitutionalPriceCards } from "@/components/institutional/InstitutionalLanding";

export default async function PricingPage({searchParams}:{searchParams:Promise<{edition?:string;team?:string}>}) {
 const params=await searchParams;
 if (typeof params.edition==="string" || params.team==="1") {
   const query=new URLSearchParams();if(typeof params.edition==="string")query.set("edition",params.edition);if(params.team==="1")query.set("team","1");redirect(`/pricing/personal?${query}`);
 }
 return <PremiumPage ctaHref="/contact?topic=institution-pilot" ctaLabel="Request a demo"><section className="ki k-shell ki-band">
 <p className="k-kicker">Institutional pricing</p><h1>Simple annual licensing.</h1><p className="ki-lede">Short scam practice, lockscreen reinforcement and agreed evidence reporting. Request a written quote for your organisation. No payment required to enquire.</p>
 <InstitutionalPriceCards/><p className="ki-small">Indicative USD rates. Final scope, terms and taxes confirmed in the written quote. Institutional quotes are settled via SEPA bank transfer, international wire, or Stripe invoice issued by PlanetHike OÜ. Konfydence is educational and does not guarantee protection from fraud or meet every insurer’s requirements. Certificates do not guarantee compliance.</p>
 <p>Looking for an individual challenge or an existing team subscription? <Link href="/pricing/personal">Personal and legacy plans</Link>.</p><Link href="/faq">Read the FAQ →</Link></section></PremiumPage>;
}
