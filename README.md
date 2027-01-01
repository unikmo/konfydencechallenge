# Konfydence

Konfydence is scenario-based scam-readiness training. Instead of asking whether someone knows scams exist, it puts realistic decisions under pressure in front of the player, scores the quality of the next move, and teaches a reusable verification rule immediately after each answer.

## Product model

Konfydence ships five challenge editions:

- **Family** — impersonation, payment requests, shared devices, account access and emotional pressure.
- **School** — gaming, social platforms, fake links, account takeover and peer pressure for ages 12–18.
- **University** — housing, jobs, tuition, identity, international-student and campus impersonation scenarios.
- **Workplace** — invoices, payroll, executive impersonation, phishing and sensitive-data requests.
- **TravelSafe** — flights, refunds, hotels, taxis, QR codes, Wi-Fi, payments, documents and travel pressure.

Each edition has a source bank of **48 scored scenarios** (12/12/12/12, added to regularly — public copy always says "40+") balanced across the H.A.C.K. pressure framework:

- **H — Hurry**: urgency, deadlines, scarcity or fear of missing out.
- **A — Authority**: official-looking requests, status, titles, uniforms or institutional pressure.
- **C — Comfort**: familiarity, trust, routine or emotion that lowers scrutiny.
- **K — Kill-Switch**: the critical action moment where the requester pushes a click, payment, credential, approval, share or reply while independent verification is being cut off.

### Session structure

- **Free readiness check:** a short scored run, balanced 2 each across H/A/C/K (internal: 8 cards).
- **Full challenge:** played in short balanced rounds of 12 (3 each across H/A/C/K). Four rounds clear the full 48-card bank before anything repeats.
- Round size is game design and is deliberately kept out of product copy — see `scripts/validate-product-claims.cjs`.
- Session generation prioritizes unseen cards while preserving pressure-pattern balance.
- Every scored scenario has exactly three plausible actions with one unique strongest move.
- Results show a Konfydence Readiness Score and a separate H.A.C.K. vulnerability profile so an overall percentage cannot hide a repeatable weak pattern.

## Commercial model

- Free readiness check: **$0**
- Single full challenge: **$6.99**
- All five challenges: **$24.99**
- Shopify handles checkout. Paid access is granted from signed Shopify purchase webhooks and represented by server-side entitlements.

The free result is useful on its own. Paid conversion is based on deeper practice and broader scenario coverage, not on withholding the diagnostic insight needed to understand the result.

## Technology

- **Next.js 16.3.1 Active LTS**
- **React 19.2**
- TypeScript with strict checking
- Prisma 5
- Local PostgreSQL
- Stripe checkout, invoicing and subscriptions
- Self-managed Host Europe VPS (Caddy reverse proxy)
- SMTP transactional mail (`lib/mail`); Resend/Mailgun optional
- Optional GA4 analytics behind explicit consent

Admin routes are protected by fail-closed Basic Auth through `proxy.ts`. Security headers are configured in `next.config.mjs`.

## Local development

Requirements:

- Node.js 20.9 or newer (Node 22 recommended)
- Local PostgreSQL database
- environment variables based on `.env.example`

```bash
npm ci
npx prisma generate
npm run dev
```

The local app is available at `http://localhost:3000` by default.

## Production quality gates

The repository treats scenario content as production code. Every release to `main` is checked for:

1. locked dependency installation (`npm ci`)
2. production dependency security audit (`npm audit --omit=dev --audit-level=high`)
3. five complete 48-card scenario banks
4. 12/12/12/12 H/A/C/K balance per edition
5. 8 curated diagnostic cards per edition, 2 per pressure dimension
6. exactly three playable choices per scored scenario
7. one unique strongest answer and valid 0–4 scoring
8. duplicate scenario/title protection
9. minimum explanation, rule and category coverage quality
10. canonical **Comfort** source metadata for C-pattern cards
11. public product-claim consistency — "40+ scenarios" only, never the per-round count
12. unit tests
13. ESLint with zero warnings
14. strict TypeScript
15. a full Next.js production build

Production runs on the self-managed Host Europe VPS. After deploy, apply schema changes with `npx prisma migrate deploy`.

Useful commands:

```bash
npm run audit:scenarios
npm run audit:claims
npm run audit:production
npm test -- --runInBand
npm run lint -- --max-warnings=0
npx tsc --noEmit
npm run build
```

## Scenario source

Canonical source cards live in `data/scenarios/`. The Prisma seed imports these into the database. Do not bypass the source-card quality gate by editing production scenario rows manually without updating the corresponding source file.

The runtime fields use `hackKey` (`H`, `A`, `C`, `K`). C-pattern source metadata must use `hackTrigger: "Comfort"`.

## Important product boundaries

- The readiness score is a training signal, not a guarantee that a person will avoid scams.
- Konfydence teaches safer decision processes; it does not provide legal, financial or cybersecurity incident-response advice.
- Public claims must match the implemented session model. The claim regression gate intentionally blocks stale 50-scenario and four-answer language.

## Production

Primary site: `https://konfydence.com`

Repository: `unikmo/konfydencechallenge`

Hosting: self-managed Host Europe VPS (Next.js + Prisma + local PostgreSQL + Caddy). Do not add Vercel, Supabase, Netlify, or other external cloud runtime dependencies.

### Deploy notes

1. Set env vars listed in `.env.example` (names only there). Required for mail: `SMTP_USER`, `SMTP_PASSWORD`, `ADMIN_NOTIFY_EMAIL`. Defaults: `SMTP_HOST=mail.konfydence.com`, `SMTP_PORT=465`, `SMTP_FALLBACK_PORT=587`, `MAIL_FROM=Konfydence <noreply@konfydence.com>`, `MAIL_TRANSPORT=smtp`.
2. `SMTP_*` falls back to legacy `CONTACT_SMTP_*` if those are already on the server.
3. `MAIL_TRANSPORT=resend` or `mailgun` is optional. SMTP works without Resend or Brevo keys.
4. Run `npx prisma migrate deploy` so `EmailVerification` exists and existing accounts are marked verified.
5. Restart the Next.js process behind Caddy.

Public inquiries go through `/contact` and `/de/kontakt`. Do not publish mailbox addresses in HTML or client JS.

Evidence framing stays: member education, not a promise of fraud reduction; certificates do not guarantee compliance.
