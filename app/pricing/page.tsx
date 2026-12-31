import Link from "next/link";
import { PremiumPage } from "@/components/PremiumSiteChrome";
import { InstitutionalPriceCards } from "@/components/institutional/InstitutionalLanding";

export default function PricingPage() {
 return <PremiumPage ctaHref="/contact?topic=institution-pilot" ctaLabel="Request a demo"><section className="ki k-shell ki-band">
 <p className="k-kicker">Institutional pricing</p><h1>Simple annual licensing.</h1><p className="ki-lede">Short scam practice, lockscreen reinforcement and agreed evidence reporting. Request a written quote for your organisation. No payment required to enquire.</p>
 <InstitutionalPriceCards/><p className="ki-small">Indicative USD rates. Final scope, terms and taxes confirmed in the written quote. Once you accept the quote, PlanetHike OÜ issues an annual invoice with bank details. Payment is by SEPA or international bank transfer only; access activates after payment is confirmed. Konfydence is educational and does not guarantee protection from fraud or meet every insurer’s requirements. Certificates do not guarantee compliance.</p>
 <p>Already a customer? <Link href="/account">Access your account</Link>.</p><Link href="/faq">Read the FAQ →</Link></section></PremiumPage>;
}
