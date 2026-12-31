import fs from 'node:fs';
import path from 'node:path';
import { chromium, firefox, webkit } from 'playwright';

const BASE_URL = (process.env.BASE_URL || 'https://konfydence.com').replace(/\/$/, '');
const OUT_DIR = process.env.QA_OUT_DIR || 'qa-artifacts';
fs.mkdirSync(OUT_DIR, { recursive: true });

const defects = [];
const add = (severity, id, message, meta = {}) => defects.push({ area: 'Commerce', severity, id, message, ...meta });
const browsers = { chromium, firefox, webkit };

for (const [name, browserType] of Object.entries(browsers)) {
  const browser = await browserType.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();

  const response = await page.goto(`${BASE_URL}/pricing?edition=family`, { waitUntil: 'domcontentloaded', timeout: 45000 }).catch(() => null);
  if (!response?.ok()) {
    add('high', `${name}-pricing`, `Pricing is unavailable in ${name} (HTTP ${response?.status() || 'none'})`);
  } else {
    const broken = await page.locator('img').evaluateAll((imgs) => imgs.filter((img) => img.complete && img.naturalWidth === 0).map((img) => img.getAttribute('src') || img.getAttribute('alt') || 'unknown'));
    if (broken.length) add('high', `${name}-pricing-images`, 'Pricing has broken assets', { broken });
    const quote = page.locator('a[href*="topic=institution-"]:visible').first();
    if (!await quote.count()) add('high', `${name}-quote-button`, 'Institutional quote CTA is absent');
    else {
      await quote.click();
      if (!/\/contact/.test(page.url())) add('high', `${name}-quote-navigation`, 'Quote CTA did not navigate to contact');
    }
    const retired = await context.request.post(`${BASE_URL}/api/checkout/create`, { data: { sku: 'CHAL-SINGLE-FAMILY' } }).catch(() => null);
    if (retired?.status() !== 410) add('high', `${name}-retired-checkout`, 'Card checkout must be explicitly unavailable');

  }

  const invalidSku = await context.request.post(`${BASE_URL}/api/checkout/create`, { data: { sku: 'QA-NOT-A-SKU' } }).catch(() => null);
  if (invalidSku?.status() !== 400) add('high', `${name}-invalid-sku`, `Unknown SKU should return 400, got ${invalidSku?.status() || 'none'}`);

  const invalidQty = await context.request.post(`${BASE_URL}/api/checkout/create`, { data: { sku: 'QA-NOT-A-SKU', quantity: 11 } }).catch(() => null);
  if (invalidQty?.status() !== 400) add('high', `${name}-invalid-quantity`, `Quantity 11 should return 400, got ${invalidQty?.status() || 'none'}`);

  await browser.close();
}

const counts = defects.reduce((acc, item) => ({ ...acc, [item.severity]: (acc[item.severity] || 0) + 1 }), {});
const gate = defects.some((d) => d.severity === 'critical' || d.severity === 'high') ? 'FAIL' : 'PASS';
const report = { agent: 'Independent QA Agent — Commerce', generatedAt: new Date().toISOString(), gate, counts, defects };
fs.writeFileSync(path.join(OUT_DIR, 'independent-qa-commerce.json'), JSON.stringify(report, null, 2));
fs.writeFileSync(path.join(OUT_DIR, 'independent-qa-commerce.md'), [
  '# Independent Commerce QA',
  '',
  `**Gate:** **${gate}**`,
  `**Critical:** ${counts.critical || 0} · **High:** ${counts.high || 0} · **Medium:** ${counts.medium || 0}`,
  '',
  ...(defects.length ? defects.map((d) => `- **${d.severity.toUpperCase()} · ${d.id}** — ${d.message}`) : ['- None']),
].join('\n'));
console.log(fs.readFileSync(path.join(OUT_DIR, 'independent-qa-commerce.md'), 'utf8'));
process.exit(gate === 'PASS' ? 0 : 1);
