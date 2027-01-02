import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { pdf, picture, upload } from './fixtures';

const PATHS = ['/', ...[...readFileSync('src/tools/list.js', 'utf8').matchAll(/\('(\/[\w-]+)'/g)].map((match) => match[1]), '/nope'];

for (const path of PATHS) {
  test(`fits the screen, with one h1 and big targets: ${path}`, async ({ page }, info) => {
    await page.goto(path);
    await expect(page.locator('h1')).toHaveCount(1);
    if (path !== '/nope') {
      const isPdf = path.startsWith('/pdf');
      await upload(page, [isPdf
        ? { name: `${'a very long file name '.repeat(5)}.pdf`, type: 'application/pdf', data: await pdf({ pages: 4 }) }
        : { name: `${'a very long file name '.repeat(5)}.jpg`, type: 'image/jpeg', data: await picture(page, { w: 1200, h: 800 }) }]);
      await expect(page.locator('.ticket, .fitting').first()).toBeVisible();
      if (path === '/pdf-pages') await expect(page.locator('.sheet img')).toHaveCount(4);
    }
    if (/split|crop|edit|sign|form|numbers|watermark|redact|ocr/.test(path) && path !== '/crop') await expect(page.locator('.stage-page canvas')).toBeVisible();
    const wide = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(wide).toBe(0);
    if (info.project.name === 'phone') {
      const small = await page.evaluate(() => [...document.querySelectorAll('a, button, summary, .choice label, .drop, .pages label')]
        .filter((el) => el.checkVisibility() && !el.closest('p') && !el.matches('.skip'))
        .map((el) => [el.textContent || el.ariaLabel, el.getBoundingClientRect()])
        .filter(([, box]) => Math.round(box.width) < 44 || Math.round(box.height) < 44)
        .map(([name, box]) => `${name} ${box.width}x${box.height}`));
      expect(small).toEqual([]);
    }
    if (process.env.SHOTS) await page.screenshot({ path: `design/${info.project.name}${path.replace('/', '-')}.png`, fullPage: true });
  });
}
