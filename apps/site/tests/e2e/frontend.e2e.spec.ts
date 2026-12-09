import { test, expect } from '@playwright/test'

// What a visitor sees whatever the database holds: the station's title and header, the old `/posts` address leading to every story,
// and the sitemap index. Content-specific checks belong in the integration tests, which build their own records.
test.describe('Frontend', () => {
  test('the home page carries the station title and header', async ({ page }) => {
    await page.goto('http://localhost:3000')
    await expect(page).toHaveTitle(/WUWF/)
    await expect(page.getByRole('banner')).toBeVisible()
    await expect(page.getByRole('contentinfo')).toBeVisible()
  })

  test('/posts leads to the list of every story', async ({ page }) => {
    await page.goto('http://localhost:3000/posts')
    await expect(page).toHaveURL(/\/latest$/)
  })

  test('the sitemap index answers', async ({ request }) => {
    const response = await request.get('http://localhost:3000/sitemap.xml')
    expect(response.ok()).toBe(true)
    expect(await response.text()).toContain('<sitemapindex')
  })
})
