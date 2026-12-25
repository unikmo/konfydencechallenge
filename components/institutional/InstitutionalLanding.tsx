import Link from "next/link";
import Image from "next/image";

const t = (de: boolean, en: string, german: string) => de ? german : en;
export const principles = [
  ["01", "Hurry", "Pressure tries to make speed feel more important than verification."],
  ["02", "Authority", "Titles and hierarchy can make a risky request feel unquestionable."],
  ["03", "Comfort", "Familiar people, routines and channels can lower healthy skepticism."],
  ["04", "Kill-Switch", "Pressure often tries to stop you from checking independently."],
];

export function InstitutionalPriceCards({de=false}:{de?:boolean}) {
  const base = de ? "/de/kontakt" : "/contact";
  const prices = [
    {title:t(de,"Workplace & SMB","Unternehmen"), price:"$4", unit:t(de,"/ employee / year","/ Mitarbeitenden / Jahr"), min:t(de,"25 seats · $100 annual minimum","25 Zugänge · $100 Mindestjahrespreis"), desc:t(de,"Invoice fraud, fake approvals and executive impersonation. Short practice for busy teams.","Rechnungsbetrug, gefälschte Freigaben und Chef-Betrug. Kurze Übungen für Teams."), topic:"institution-workplace"},
    {title:t(de,"Schools & colleges","Schulen & Hochschulen"), price:"$2", unit:t(de,"/ student / year","/ Lernenden / Jahr"), min:t(de,"Staff $4 per year · district quotes available","Personal $4 pro Jahr · Angebote für Schulträger"), desc:t(de,"Age-appropriate scenarios and privacy-first planning with the school.","Altersgerechte Szenarien und Datenschutzplanung mit der Schule."), topic:"institution-schools"},
    {title:t(de,"Member & community partners","Mitglieder & Gemeinschaften"), price:"$5,000", unit:t(de,"from / year","ab / Jahr"), min:t(de,"Tailored distribution and co-branding scope","Individuelle Verteilung und Markenanpassung"), desc:t(de,"For credit unions, community banks and senior networks. Member education, not a promise of fraud reduction.","Für Genossenschaftsbanken, lokale Banken und Seniorennetzwerke. Betrugsprävention ohne Erfolgsgarantie."), topic:"institution-members"},
  ];
  return <div className="ki-pricing-grid">{prices.map(p=><article className="ki-price" key={p.topic}><h3>{p.title}</h3><p className="ki-price-value">{p.price}</p><p className="ki-price-unit">{p.unit}</p><p className="ki-small">{p.min}</p><p>{p.desc}</p><Link href={`${base}?topic=${p.topic}`} className="k-button">{t(de,"Request a quote","Angebot anfragen")}</Link></article>)}</div>;
}

export function InstitutionalLanding({de=false}:{de?:boolean}) {
  const base=de?"/de":"";
  const contact=de?"/de/kontakt":"/contact";
  return <div className="ki">
    <section className="k-shell ki-hero">
      <div className="ki-hero-copy">
        <p className="k-kicker">{t(de,"SCAM READINESS FOR WORKPLACES, SCHOOLS & COMMUNITIES","BETRUGSPRÄVENTION FÜR UNTERNEHMEN, SCHULEN & GEMEINSCHAFTEN")}</p>
        <h1>{t(de,"Make spotting a scam","Betrug erkennen")}{' '}<em>{t(de,"second nature.","wird zur Gewohnheit.")}</em></h1>
        <p className="ki-lede">{t(de,"Real-world scam challenges and everyday lockscreen reminders. Help employees, students and members practise safer decisions before pressure strikes.","Realistische Betrugsszenarien und tägliche Hinweise am Sperrbildschirm. Mitarbeitende, Lernende und Mitglieder üben, sicher zu entscheiden, bevor Druck entsteht.")}</p>
        <div className="k-actions"><Link className="k-button" href={`${contact}?topic=institution-pilot`}>{t(de,"Request a 30-day pilot","30-Tage-Pilot anfragen")}</Link><Link className="k-button-quiet" href={`${base}/challenge`}>{t(de,"See sample scam drills","Beispielübungen ansehen")}</Link></div>
        <div className="ki-trust"><span>{t(de,"Browser-based practice","Übungen im Browser")}</span><span>{t(de,"No mail-server integration","Keine Mailserver-Integration")}</span><span>{t(de,"Progress evidence","Lernfortschritt nachvollziehen")}</span></div>
      </div>
      <div className="ki-hero-visual">
        <div className="ki-mini-phone photo-phone">
          <Image src="/hero/konfydence-hero-mother-daughter.jpg" alt={t(de,"Illustrative personal photo wallpaper","Beispiel für ein persönliches Hintergrundfoto")} width={1920} height={1280} unoptimized loading="eager" />
          <span aria-hidden="true" className="ki-mini-clock">9:41<small>{t(de,"Sunday, October 17","Sonntag, 17. Oktober")}</small></span>
          <div className="ki-mini-nudge"><strong>{t(de,"A code from your bank?","Ein Code von deiner Bank?")}</strong><span>{t(de,"Call the number on your card.","Ruf die Nummer auf deiner Karte an.")}</span><small>konfydence.com</small></div>
        </div>
        <div className="ki-mini-phone art-phone">
          <span aria-hidden="true" className="ki-mini-clock">9:41<small>{t(de,"Sunday, October 17","Sonntag, 17. Oktober")}</small></span>
          <div className="ki-mini-mascot" role="img" aria-label={t(de,"Approved Konfydence lockscreen mascot","Freigegebenes Konfydence-Sperrbildschirmmotiv")}/>
          <div className="ki-mini-nudge"><strong>{t(de,"New bank details?","Neue Kontodaten?")}</strong><span>{t(de,"Call your known supplier number.","Ruf die bekannte Lieferantennummer an.")}</span><small>konfydence.com</small></div>
        </div>
        <p>{t(de,"Two ways to keep the habit visible","Zwei Wege, um den Hinweis sichtbar zu halten")}</p>
      </div>
    </section>
    <section className="k-shell ki-band" id="how-it-works">
      <p className="k-kicker">{t(de,"THE EVERYDAY HABIT","DIE ALLTAGSGEWOHNHEIT")}</p>
      <h2>{t(de,"Small reminders. Better decisions.","Kleine Hinweise. Bessere Entscheidungen.")}</h2>
      <div className="ki-three">
      {[
        [t(de,"01 · Practise","01 · Üben"),t(de,"60-second scenario drills","60-Sekunden-Szenarioübungen"),t(de,"Realistic text, voice and payment scams. Rehearse each decision in about a minute. Make fortnightly practice part of your pilot.","Realistische SMS-, Anruf- und Zahlungsmaschen. Übe jede Entscheidung in etwa einer Minute. Zweiwöchige Übungen im Pilotprojekt.")],
        [t(de,"02 · Reinforce","02 · Festigen"),t(de,"Lockscreen reminders","Hinweise am Sperrbildschirm"),t(de,"Keep a personal photo with a discreet reminder, or choose Konfydence artwork. Download a sample and set it as wallpaper.","Behalte dein Foto mit einem dezenten Hinweis oder wähle ein Konfydence-Motiv. Lade ein Beispiel herunter und richte es als Hintergrundbild ein.")],
        [t(de,"03 · Review","03 · Auswerten"),t(de,"Document participation","Teilnahme dokumentieren"),t(de,"Use challenge completion and pilot evidence to review learning. Reporting and privacy scope are agreed before rollout; certificates do not guarantee compliance.","Nutze abgeschlossene Übungen und Pilot-Erkenntnisse zur Auswertung. Berichtsumfang und Datenschutz vor dem Start vereinbaren; kein Compliance-Versprechen.")],
      ].map(([n,h,p])=><article key={n}><small>{n}</small><h3>{h}</h3><p>{p}</p></article>)}
      </div>
    </section>
    <section className="ki-dark" id="who-we-protect"><div className="k-shell ki-band">
      <p className="k-kicker">{t(de,"WHO WE PROTECT","FÜR WEN WIR DA SIND")}</p>
      <h2>{t(de,"Different people. Different scams.","Unterschiedliche Menschen. Unterschiedliche Betrugsmaschen.")}</h2>
      <div className="ki-three">
      {[
        [t(de,"Workplaces","Unternehmen"),t(de,"Fake invoices, supplier changes, urgent executive requests.","Falsche Rechnungen, neue Bankverbindungen, dringende Chef-Anfragen."),"institution-workplace"],
        [t(de,"Schools & colleges","Schulen & Hochschulen"),t(de,"Gaming prizes, account takeovers, group-chat pressure and fake school logins.","Gaming-Preise, Kontodiebstahl, Gruppendruck und gefälschte Schul-Logins."),"institution-schools"],
        [t(de,"Credit unions, banks & senior communities","Banken & Seniorengemeinschaften"),t(de,"Fake bank alerts, voice impersonation, parcel scams and family emergencies.","Falsche Bankwarnungen, Stimmenbetrug, Paketmaschen und vorgetäuschte Familiennotfälle."),"institution-members"],
      ].map(([h,p,topic])=><article key={topic}><h3>{h}</h3><p>{p}</p><Link href={`${contact}?topic=${topic}`}>{t(de,"Discuss a pilot →","Pilot besprechen →")}</Link></article>)}
      </div>
    </div></section>
    <section className="k-shell ki-band" id="lockscreen-modes">
      <p className="k-kicker">{t(de,"THE LOCKSCREEN DIFFERENCE","DER SPERRBILDSCHIRM-UNTERSCHIED")}</p>
      <h2>{t(de,"Keep the photo. Keep the reminder.","Dein Foto bleibt. Der Hinweis auch.")}</h2>
      <p className="ki-lede">{t(de,"Your personal wallpaper is yours. Choose a compact reminder on your own photo or our redesigned artwork. Both keep the OS clock and controls in mind.","Dein Hintergrundbild bleibt persönlich. Wähle einen kleinen Hinweis auf deinem Foto oder unser neu angeordnetes Motiv. Beide berücksichtigen Uhrzeit und Systembedienelemente.")}</p>
      <Link className="k-button" href={`${base}/lockscreens`}>{t(de,"Try both lockscreen modes","Beide Modi ausprobieren")}</Link>
    </section>
    <section className="k-shell ki-band" id="pricing">
      <p className="k-kicker">{t(de,"INSTITUTIONAL LICENSING","LIZENZEN FÜR INSTITUTIONEN")}</p>
      <h2>{t(de,"An annual programme within reach.","Ein Jahresprogramm mit überschaubaren Kosten.")}</h2>
      <InstitutionalPriceCards de={de}/>
      <p className="ki-small">{t(de,"Indicative institutional rates in USD. Final scope, terms and tax confirmed in a written quote. No payment required to enquire.","Richtpreise in USD. Umfang, Konditionen und Steuern im schriftlichen Angebot. Die Anfrage ist unverbindlich.")}</p>
    </section>
    <section className="k-shell ki-band">
      <h2>{t(de,"Start with a real test.","Starte mit einem echten Test.")}</h2>
      <p className="ki-lede">{t(de,"Agree the group, privacy and scope. Practise, compare the decisions and decide whether to scale. No automatic purchase commitment.","Zielgruppe, Datenschutz und Umfang vereinbaren. Üben, Entscheidungen vergleichen und über die Ausweitung entscheiden. Keine Kaufverpflichtung.")}</p>
      <div className="k-actions"><Link className="k-button" href={`${contact}?topic=institution-pilot`}>{t(de,"Request an institutional demo","Demo anfragen")}</Link><Link href={`${base}/faq`} className="k-button-quiet">FAQ</Link></div>
    </section>
  </div>;
}
