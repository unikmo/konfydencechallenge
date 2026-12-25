import Link from "next/link";
import type { Metadata } from "next";
import { PremiumPage } from "@/components/PremiumSiteChrome";
import { WallpaperStudio } from "@/components/institutional/WallpaperStudio";
export const metadata: Metadata = {
 title: {absolute:"Konfydence Lockscreens | Keep your photo or choose our artwork"},
 description:"Try two ways to make safer decisions a daily habit: a discreet reminder on your own photo, or a Konfydence artwork lockscreen.",
 alternates:{canonical:"/lockscreens",languages:{en:"https://konfydence.com/lockscreens",de:"https://konfydence.com/de/lockscreens"}}
};
export default function LockscreensPage(){return <PremiumPage ctaHref="/contact?topic=institution-pilot" ctaLabel="Request a demo"><div className="ki">
<section className="k-shell ki-band"><p className="k-kicker">KONFYDENCE LOCKSCREENS</p><h1>Keep your photo. <em>Keep the reminder.</em></h1><p className="ki-lede">A small reminder at the moment you need it. Choose your own photo or the Konfydence design, adjust the layout and download a free sample. Nothing is uploaded.</p><WallpaperStudio/></section>
<section className="k-shell ki-band"><h2>For your organisation</h2><div className="ki-three"><article><h3>Workplace</h3><p>Payment changes, secret requests and fake approvals.</p></article><article><h3>Schools</h3><p>Account takeovers, fake prizes and school login traps.</p></article><article><h3>Member communities</h3><p>Bank impersonation, parcel scams and familiar voices.</p></article></div><div className="k-actions"><Link href="/contact?topic=institution-pilot" className="k-button">Discuss an institutional pilot</Link><Link href="/pricing" className="k-button-quiet">Institutional pricing</Link></div>
<p className="ki-small">Already using our original wallpaper programme? <Link href="/lockscreens/classic">Existing products and managed-device downloads</Link> remain available. Screens are educational reminders, not live detection. Installation and optional rotation depend on your device; no automatic installation is promised.</p></section></div></PremiumPage>}
