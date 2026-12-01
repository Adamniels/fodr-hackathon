// The web fonts are served by Fodr itself (#201): a page never makes the visitor's browser contact Google, and the
// pages still use Fraunces for headings and Inter for the text.
import type { Page } from '@playwright/test'
import { expect, seededAccount, test } from './support/helpers'

const GOOGLE_FONT_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com']

/** Records every request the page makes to a Google font host, for the whole test. */
function googleFontRequests(page: Page): string[] {
  const seen: string[] = []
  page.on('request', (request) => {
    if (GOOGLE_FONT_HOSTS.includes(new URL(request.url()).hostname)) seen.push(request.url())
  })
  return seen
}

/** The font families the page has loaded, once every font it asked for has arrived. */
async function loadedFontFamilies(page: Page): Promise<string[]> {
  return page.evaluate(async () => {
    await document.fonts.ready
    return [...document.fonts].filter((font) => font.status === 'loaded').map((font) => font.family.replace(/"/g, ''))
  })
}

test('no page asks Google for fonts, and the pages use Fraunces and Inter', async ({ page }) => {
  const google = googleFontRequests(page)

  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  expect(await loadedFontFamilies(page)).toEqual(expect.arrayContaining(['Fraunces Variable', 'Inter Variable']))

  await page.goto('/integritet')
  await expect(page.getByRole('heading', { level: 1, name: 'Integritetspolicy' })).toBeVisible()
  await page.goto('/villkor')
  await expect(page.getByRole('heading', { level: 1, name: 'Villkor för Fodr' })).toBeVisible()

  await seededAccount(page)
  expect(await loadedFontFamilies(page)).toEqual(expect.arrayContaining(['Fraunces Variable', 'Inter Variable']))

  expect(google).toEqual([])
})
