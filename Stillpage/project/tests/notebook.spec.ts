import { expect, test, type Page } from '@playwright/test'

const CLOUD_CALL = 'https://firebasevertexai.googleapis.com/**'
const PRIVATE_MARKER = 'Marisol Aspen, marisol485@example.test, 1-415-555-0195, @sableprivate'
const cloudSummary = 'Pick a small task for today and make a little room to rest.'

async function forceNoModel(page: Page) {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'LanguageModel', {
      configurable: true,
      value: { availability: async () => 'unavailable' },
    })
  })
}

async function openNotebook(page: Page) {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Today’s page.' })).toBeVisible()
}

async function mockCloud(page: Page, status = 200): Promise<string[]> {
  const received: string[] = []
  await page.route(CLOUD_CALL, async route => {
    if (route.request().method() === 'POST') received.push(route.request().postData() ?? '')
    await route.fulfill({
      status,
      headers: { 'access-control-allow-origin': '*' },
      json: status === 200
        ? { candidates: [{ content: { role: 'model', parts: [{ text: cloudSummary }] }, finishReason: 'STOP' }] }
        : { error: { message: 'Service unavailable', status: 'UNAVAILABLE' } },
    })
  })
  return received
}

test('saves daily notes and check-ins across reloads and reflects on two different days', async ({ page }) => {
  await forceNoModel(page)
  await openNotebook(page)
  const editor = page.getByRole('textbox', { name: /Journal entry for/ })
  await editor.fill('A quiet walk this morning.')
  await page.getByRole('group', { name: 'Mood' }).getByRole('button', { name: 'Good', exact: true }).click()
  await page.getByRole('group', { name: 'Energy' }).getByRole('button', { name: 'Steady' }).click()
  await page.getByRole('button', { name: 'Save page' }).click()
  await expect(page.getByText('Saved on this device')).toBeVisible()
  await page.reload()
  await expect(editor).toHaveValue('A quiet walk this morning.')
  await expect(page.getByRole('group', { name: 'Mood' }).getByRole('button', { name: 'Good', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: 'Reflect on this page' }).click()
  await expect(page.getByText('Local reflection')).toBeVisible()
  await page.getByRole('button', { name: 'Previous day' }).click()
  await expect(editor).toHaveValue('')
  await editor.fill('Yesterday’s note.')
  await page.getByRole('group', { name: 'Sleep quality' }).getByRole('button', { name: 'Okay' }).click()
  await page.getByRole('button', { name: 'Save page' }).click()
  await expect(page.getByText('Saved on this device')).toBeVisible()
  await page.getByRole('button', { name: 'Weekly pulse' }).click()
  await expect(page.getByText('3.3', { exact: true })).toBeVisible()
  await expect(page.getByRole('list', { name: /Daily wellness averages/ }).getByRole('listitem')).toHaveCount(7)
  await page.getByRole('button', { name: 'Generate reflection' }).click()
  await expect(page.getByText(/You logged 2 check-in days and wrote on 2 days/)).toBeVisible()
  await page.getByRole('button', { name: 'Previous week' }).click()
  await expect(page.getByText('3.3', { exact: true })).toHaveCount(0)
  await page.getByRole('button', { name: 'Next week' }).click()
  await expect(page.getByText('3.3', { exact: true })).toBeVisible()
})

test('switches design demos without resetting the notebook or bypassing cloud consent', async ({ page }) => {
  const requests = await mockCloud(page)
  await forceNoModel(page)
  await page.goto('/?design=folio')
  const picker = page.getByRole('group', { name: 'Design demos' })
  const editor = page.getByRole('textbox', { name: /Journal entry for/ })
  const draft = 'My workload felt heavy today. A walk helped me wind down.'
  await expect(picker.getByRole('button', { name: 'Folio' })).toHaveAttribute('aria-pressed', 'true')
  await editor.fill(draft)
  const mood = page.getByRole('group', { name: 'Mood' }).getByRole('button', { name: 'Good', exact: true })
  await mood.click()
  await picker.getByRole('button', { name: 'Desk' }).click()
  await expect(page).toHaveURL(/design=desk/)
  await expect(editor).toHaveValue(draft)
  await expect(mood).toHaveAttribute('aria-pressed', 'true')

  await page.getByRole('button', { name: 'Browse resources' }).click()
  await expect(page.getByRole('dialog', { name: 'Recovery resources' })).toBeVisible()
  expect(requests).toEqual([])
  await page.getByRole('button', { name: 'Close dialog' }).click()
  await page.getByRole('button', { name: 'Preview cloud question' }).click()
  const airlock = page.getByRole('dialog', { name: 'Privacy Airlock' })
  await expect(airlock.getByText(draft, { exact: true })).toBeVisible()
  await expect(airlock.getByText(/recovering from burnout and heavy demands/)).toBeVisible()
  expect(requests).toEqual([])
  await airlock.getByRole('button', { name: 'Close dialog' }).click()

  await page.getByRole('button', { name: 'Save page' }).click()
  await expect(page.getByText('Saved on this device')).toBeVisible()
  await picker.getByRole('button', { name: 'Daybook' }).click()
  await page.reload()
  await expect(picker.getByRole('button', { name: 'Daybook' })).toHaveAttribute('aria-pressed', 'true')
  await expect(editor).toHaveValue(draft)
  await page.getByRole('button', { name: 'Weekly pulse' }).click()
  await expect(page.getByText('One more check-in to see your weekly average.')).toBeVisible()
  await page.getByRole('group', { name: 'Check-in measure' }).getByRole('button', { name: 'Mood' }).click()
  await expect(page.getByRole('list', { name: 'Mood from zero to five' })).toBeVisible()

  await page.setViewportSize({ width: 390, height: 844 })
  for (const name of ['Folio', 'Desk', 'Daybook']) {
    await picker.getByRole('button', { name }).click()
    await expect(page.getByRole('button', { name: 'Get support' })).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  }
})

test('keeps raw journal and chat text off the network with Gemini Nano unavailable', async ({ page }) => {
  const external: string[] = []
  page.on('request', request => {
    if (!new URL(request.url()).hostname.match(/^(127\.0\.0\.1|localhost)$/)) {
      external.push(`${request.url()}\n${request.postData() ?? ''}`)
    }
  })
  await forceNoModel(page)
  await openNotebook(page)
  await page.getByRole('textbox', { name: /Journal entry for/ }).fill(PRIVATE_MARKER)
  await page.getByRole('button', { name: 'Save page' }).click()
  await expect(page.getByText('Saved on this device')).toBeVisible()
  await page.getByRole('button', { name: 'Private chat' }).click()
  const composer = page.getByRole('textbox', { name: 'Private message' })
  await composer.fill(`I was tired today. ${PRIVATE_MARKER}`)
  await composer.press('Enter')
  await expect(page.getByText('Local reflection')).toBeVisible()
  await page.reload()
  await page.getByRole('button', { name: 'Private chat' }).click()
  await expect(page.getByRole('log').getByText(/marisol485@example.test/)).toBeVisible()
  expect(external).toEqual([])
})

test('initializes Nano and reports the Firebase SDK’s on-device inference result', async ({ page }) => {
  const requests = await mockCloud(page)
  await page.addInitScript(() => {
    let ready = false
    Object.defineProperty(window, 'LanguageModel', {
      configurable: true,
      value: {
        availability: async () => ready ? 'available' : 'downloadable',
        create: async (options?: { monitor?: (target: EventTarget) => void }) => {
          const target = new EventTarget()
          options?.monitor?.(target)
          target.dispatchEvent(new ProgressEvent('downloadprogress', { lengthComputable: true, loaded: 0.5, total: 1 }))
          await new Promise(resolve => setTimeout(resolve, 150))
          ready = true
          return {
            prompt: async (input: unknown) => JSON.stringify(input).includes('Output CRISIS') ? 'OTHER' : 'This came from the local model.',
            destroy: () => {},
          }
        },
      },
    })
  })
  await openNotebook(page)
  await page.getByRole('button', { name: 'Privacy & settings' }).click()
  await expect(page.getByText('Gemini Nano is available to download in this browser.')).toBeVisible()
  await page.getByRole('button', { name: 'Set up local model' }).click()
  await expect(page.getByText('Gemini Nano is ready for on-device reflection.')).toBeVisible()
  await page.getByRole('button', { name: 'Private chat' }).click()
  await page.getByRole('textbox', { name: 'Private message' }).fill('I took a walk.')
  await page.getByRole('button', { name: 'Send private message' }).click()
  await expect(page.getByText('This came from the local model.')).toBeVisible()
  await expect(page.getByText('On-device Gemini')).toBeVisible()
  expect(requests).toEqual([])
})

test('falls back locally when on-device inference throws', async ({ page }) => {
  const requests = await mockCloud(page)
  await page.addInitScript(() => {
    Object.defineProperty(window, 'LanguageModel', {
      configurable: true,
      value: {
        availability: async () => 'available',
        create: async () => { throw new Error('Device model unavailable') },
      },
    })
  })
  await openNotebook(page)
  await page.getByRole('button', { name: 'Private chat' }).click()
  await page.getByRole('textbox', { name: 'Private message' }).fill('I feel exhausted.')
  await page.getByRole('button', { name: 'Send private message' }).click()
  await expect(page.getByText('Local reflection')).toBeVisible()
  expect(requests).toEqual([])
})

test('lets an on-device safety signal interrupt recovery before consent or networking', async ({ page }) => {
  const requests = await mockCloud(page)
  await page.addInitScript(() => {
    Object.defineProperty(window, 'LanguageModel', {
      configurable: true,
      value: {
        availability: async () => 'available',
        create: async () => ({ prompt: async () => 'CRISIS', destroy: () => {} }),
      },
    })
  })
  await openNotebook(page)
  await page.getByRole('textbox', { name: /Journal entry for/ }).fill('I feel as though I have run out of ways forward.')
  await page.getByRole('button', { name: 'Explore resources' }).click()
  await expect(page.getByRole('dialog', { name: 'Support for right now' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Send to Cloud Gemini' })).toHaveCount(0)
  expect(requests).toEqual([])
})

test('requires consent and sends the displayed query without identifying details', async ({ page }) => {
  const requests = await mockCloud(page)
  await forceNoModel(page)
  await openNotebook(page)
  await page.getByRole('textbox', { name: /Journal entry for/ }).fill(`Burnout and heavy workload. ${PRIVATE_MARKER}`)
  await page.getByRole('button', { name: 'Explore resources' }).click()
  const airlock = page.getByRole('dialog', { name: 'Privacy Airlock' })
  await expect(airlock.getByText(PRIVATE_MARKER, { exact: false })).toBeVisible()
  const shown = await airlock.locator('.exact-query').innerText()
  await page.keyboard.press('Escape')
  await expect(airlock).toBeHidden()
  expect(requests).toHaveLength(0)
  await page.getByRole('button', { name: 'Explore resources' }).click()
  await airlock.getByRole('button', { name: 'Send to Cloud Gemini' }).click()
  await expect(page.getByText(cloudSummary)).toBeVisible()
  expect(requests).toHaveLength(1)
  const payload = JSON.parse(requests[0]) as { contents: { parts: { text: string }[] }[] }
  expect(payload.contents[0].parts[0].text.split('\n')[0]).toBe(shown)
  expect(requests[0]).not.toMatch(/Marisol|marisol485|555-0195|sableprivate/)
  await page.getByRole('button', { name: 'Reflect privately' }).click()
  await expect(page.getByText(/Choose one suggestion from the recovery resources/)).toBeVisible()
  await page.getByRole('button', { name: 'Privacy & settings' }).click()
  await expect(page.getByText('Preview closed without sending')).toBeVisible()
  await expect(page.getByText('Summary returned')).toBeVisible()
  expect(requests).toHaveLength(1)
})

test('recovers from a cloud error and requires fresh consent to retry', async ({ page }) => {
  const requests = await mockCloud(page, 503)
  await forceNoModel(page)
  await openNotebook(page)
  await page.getByRole('button', { name: 'Explore resources' }).click()
  await page.getByRole('button', { name: 'Send to Cloud Gemini' }).click()
  await expect(page.getByText(/Cloud Gemini couldn’t return a summary/)).toBeVisible()
  await expect(page.getByRole('link', { name: /Doing What Matters/ })).toBeVisible()
  await page.getByRole('button', { name: 'Back to preview' }).click()
  expect(requests).toHaveLength(1)
  await page.getByRole('button', { name: 'Send to Cloud Gemini' }).click()
  await expect(page.getByText(/Cloud Gemini couldn’t return a summary/)).toBeVisible()
  expect(requests).toHaveLength(2)
})

test('reopens offline and shows crisis resources without contacting the cloud', async ({ page, context }) => {
  const requests = await mockCloud(page)
  await forceNoModel(page)
  await openNotebook(page)
  await page.getByRole('button', { name: 'Privacy & settings' }).click()
  await expect(page.getByText(/Ready. Your notebook and crisis resources can open offline/)).toBeVisible()
  await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true)
  await context.setOffline(true)
  await page.reload()
  await expect(page.getByText('Offline', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Explore resources' }).click()
  await expect(page.getByRole('button', { name: 'Send to Cloud Gemini' })).toBeDisabled()
  await page.getByRole('button', { name: 'View local resources' }).click()
  await expect(page.getByRole('link', { name: /Doing What Matters/ })).toBeVisible()
  await page.getByRole('button', { name: 'Close dialog' }).click()
  await page.getByRole('textbox', { name: /Journal entry for/ }).fill('I want to die.')
  const support = page.getByRole('dialog', { name: 'Support for right now' })
  await expect(support).toBeVisible()
  await support.getByLabel('Country or region').selectOption('in')
  await expect(support.getByRole('link', { name: 'Call 14416' })).toHaveAttribute('href', 'tel:14416')
  await expect(support.getByRole('heading', { name: 'A short grounding exercise' })).toBeVisible()
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Explore resources' }).click()
  await expect(support).toBeVisible()
  expect(requests).toHaveLength(0)
})

test('remains useful when the browser blocks IndexedDB', async ({ page }) => {
  await forceNoModel(page)
  await page.addInitScript(() => {
    Object.defineProperty(indexedDB, 'open', {
      value: () => { throw new DOMException('Private storage disabled', 'SecurityError') },
    })
  })
  await openNotebook(page)
  await expect(page.getByRole('alert')).toContainText('couldn’t open local storage')
  await page.getByRole('textbox', { name: /Journal entry for/ }).fill('An unsaved draft.')
  await expect(page.getByRole('button', { name: 'Save page' })).toBeDisabled()
  await page.getByRole('button', { name: 'Get support' }).click()
  await expect(page.getByRole('dialog', { name: 'Get support' })).toBeVisible()
})

test('requires confirmation before wiping the vault and updates other tabs', async ({ page, context }) => {
  await forceNoModel(page)
  await openNotebook(page)
  const editor = page.getByRole('textbox', { name: /Journal entry for/ })
  await editor.fill('Keep until explicitly cleared.')
  await page.getByRole('button', { name: 'Save page' }).click()
  await expect(page.getByText('Saved on this device')).toBeVisible()
  const otherTab = await context.newPage()
  await openNotebook(otherTab)
  await expect(otherTab.getByRole('textbox', { name: /Journal entry for/ })).toHaveValue('Keep until explicitly cleared.')
  await page.getByRole('button', { name: 'Privacy & settings' }).click()
  await page.getByRole('button', { name: 'Clear local vault' }).click()
  const dialog = page.getByRole('dialog', { name: 'Clear your local vault?' })
  await dialog.getByRole('button', { name: 'Keep my data' }).click()
  await page.getByRole('button', { name: 'Today’s page' }).click()
  await expect(editor).toHaveValue('Keep until explicitly cleared.')
  await page.getByRole('button', { name: 'Privacy & settings' }).click()
  await page.getByRole('button', { name: 'Clear local vault' }).click()
  await dialog.getByRole('button', { name: 'Clear local vault' }).click()
  await expect(editor).toHaveValue('')
  await expect(otherTab.getByRole('textbox', { name: /Journal entry for/ })).toHaveValue('')
  await page.reload()
  await expect(editor).toHaveValue('')
})

test('mobile navigation and keyboard access fit a narrow viewport', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 })
  await openNotebook(page)
  await page.keyboard.press('Tab')
  await expect(page.getByRole('link', { name: 'Skip to notebook' })).toBeFocused()
  await page.getByRole('button', { name: 'Open navigation' }).click()
  await page.getByRole('button', { name: 'Weekly pulse' }).click()
  await expect(page.getByRole('heading', { name: 'Weekly pulse.' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Open navigation' })).toHaveAttribute('aria-expanded', 'false')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360)
  await page.getByRole('button', { name: 'Open navigation' }).click()
  await page.getByRole('button', { name: 'Get support' }).click()
  await expect(page.getByRole('dialog', { name: 'Get support' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toBeHidden()
})
