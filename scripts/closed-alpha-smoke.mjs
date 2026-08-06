/**
 * Closed Alpha unauthenticated + route smoke (Playwright).
 * Authenticated flows require a real OTP session — reported separately.
 */
import { chromium } from 'playwright'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const BASE = process.env.SMOKE_BASE_URL ?? 'http://localhost:3000'
const OUT = join(process.cwd(), 'tmp', 'smoke')
mkdirSync(OUT, { recursive: true })

const HABITS = {
  reading: '908b1275-2981-44ea-815b-91e37bcb0f95',
  podcasts: 'ee7be714-376a-44fa-ab0f-dc78fa9a1e60',
  water: '45cc29e2-3666-4de0-8053-b6d239a1e8d7',
  sleep: '1f99fbad-a194-4411-ad49-6ef8aff5d4df',
  aim: 'c742765d-b5f6-4c67-b146-f02d2a64b753',
  bootdev: 'a86382cc-fd73-435d-a7b1-7c3001dd55dd',
}

const findings = []
const screens = []

function note(severity, title, detail) {
  findings.push({ severity, title, detail })
}

async function shot(page, name) {
  const path = join(OUT, `${name}.png`)
  await page.screenshot({ path, fullPage: true })
  screens.push({ name, path })
}

async function visit(page, path, name) {
  const url = `${BASE}${path}`
  const errors = []
  const onError = (err) => errors.push(String(err))
  const onPageError = (err) => errors.push(`pageerror: ${err}`)
  page.on('pageerror', onPageError)
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(`console: ${msg.text()}`)
  })

  const response = await page.goto(url, { waitUntil: 'networkidle', timeout: 30000 })
  await page.waitForTimeout(800)
  const bodyText = await page.locator('body').innerText()
  await shot(page, name)

  const status = response?.status() ?? 0
  const lower = bodyText.toLowerCase()
  const flags = {
    login: /send login link|sign in/i.test(bodyText),
    placeholder: /coming soon|lorem ipsum|todo:|placeholder page|not implemented/i.test(bodyText),
    developer: /dashboard debug|developer activity|pipeline trace|module not found/i.test(bodyText),
    mapperError: /dashboard-section-mappers|can't resolve/i.test(bodyText),
  }

  page.off('pageerror', onPageError)

  return {
    name,
    path,
    status,
    title: await page.title(),
    bodyPreview: bodyText.slice(0, 600).replace(/\s+/g, ' ').trim(),
    flags,
    errors: errors.slice(0, 20),
    finalUrl: page.url(),
  }
}

const browser = await chromium.launch({ headless: true })
const results = []

try {
  const desktop = await browser.newContext({
    viewport: { width: 1280, height: 900 },
  })
  const page = await desktop.newPage()

  results.push(await visit(page, '/', '01-home-login'))
  results.push(await visit(page, '/goals', '02-goals'))
  results.push(await visit(page, `/habit/${HABITS.reading}/overview`, '03-reading-overview'))
  results.push(await visit(page, `/habit/${HABITS.podcasts}/overview`, '04-podcasts-overview'))
  results.push(await visit(page, `/habit/${HABITS.water}/overview`, '05-water-overview'))
  results.push(await visit(page, `/habit/${HABITS.sleep}/overview`, '06-sleep-overview'))
  results.push(await visit(page, `/habit/${HABITS.bootdev}/overview`, '07-study-overview'))
  results.push(await visit(page, `/habit/${HABITS.aim}/overview`, '08-aim-overview'))
  results.push(await visit(page, `/habit/${HABITS.aim}/analytics`, '09-aim-analytics'))
  results.push(await visit(page, `/habit/${HABITS.reading}/analytics`, '10-reading-analytics-redirect'))
  results.push(await visit(page, `/habit/${HABITS.water}/history`, '11-water-history'))
  results.push(await visit(page, `/habit/${HABITS.aim}/import`, '12-aim-import'))
  results.push(await visit(page, `/habit/${HABITS.reading}/settings`, '13-reading-settings'))
  results.push(await visit(page, '/goals/ead2abe3-13f7-49c4-92b2-b698ef148cef', '14-goal-detail'))
  results.push(await visit(page, '/does-not-exist', '15-404'))

  // Login CTA behavior (no email send spam — just inspect button)
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' })
  const loginBtn = page.getByRole('button', { name: /send login link/i })
  if (await loginBtn.count()) {
    const disabled = await loginBtn.isDisabled()
    note(
      'Major',
      'Login is single-button OTP with no email field',
      'Home shows only "Send login link" — email is hardcoded in client code. External Closed Alpha testers cannot sign in as themselves.'
    )
    if (disabled) note('Minor', 'Login button disabled unexpectedly', 'Send login link was disabled on load')
  } else {
    note('Critical', 'Login CTA missing', 'Expected Send login link on unauthenticated home')
  }

  // Mobile width
  const mobile = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
  })
  const mpage = await mobile.newPage()
  results.push(await visit(mpage, '/', '16-home-mobile'))
  await mobile.close()
  await desktop.close()
} finally {
  await browser.close()
}

for (const r of results) {
  if (r.flags.mapperError) {
    note('Critical', `Module resolution error on ${r.path}`, r.bodyPreview)
  }
  if (r.flags.placeholder && !r.flags.login) {
    note('Major', `Placeholder copy on ${r.path}`, r.bodyPreview.slice(0, 200))
  }
  if (r.flags.developer) {
    note('Major', `Developer UI visible on ${r.path}`, r.bodyPreview.slice(0, 200))
  }
  if (r.errors.some((e) => /dashboard-section-mappers|Module not found/i.test(e))) {
    note('Critical', `Client module error on ${r.path}`, r.errors.join(' | '))
  }
  if (r.status >= 500) {
    note('Critical', `HTTP ${r.status} on ${r.path}`, r.finalUrl)
  }
}

const report = {
  base: BASE,
  generatedAt: new Date().toISOString(),
  results,
  findings,
  screens,
  authNote:
    'Authenticated scenarios (logging, Focus, AF, Vacation, Goals sync) were NOT exercised in-browser because auth is email OTP with no injectable session in this environment.',
}

writeFileSync(join(OUT, 'report.json'), JSON.stringify(report, null, 2))
console.log(JSON.stringify({ findings, screenCount: screens.length, routes: results.map((r) => ({ name: r.name, status: r.status, flags: r.flags, errors: r.errors.length, finalUrl: r.finalUrl })) }, null, 2))
