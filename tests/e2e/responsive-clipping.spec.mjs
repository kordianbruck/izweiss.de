import { expect, test } from '@playwright/test';

const PAGES = ['/', '/team/', '/geschichte/', '/kooperationspartner/', '/termin/', '/impressum/', '/datenschutz/'];
const MEDIA_CROP_SELECTORS = '.portrait-frame, .doctor-portrait-frame, .staff-thumb, .svg-map, .booking-iframe-wrap, .faq-item';

async function scrollFullPage(page) {
  await page.evaluate(async () => {
    for (let y = 0; y < document.body.scrollHeight; y += Math.max(250, window.innerHeight * 0.7)) {
      window.scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 40));
    }
    window.scrollTo(0, 0);
  });
  await page.waitForLoadState('networkidle');
}

async function auditLayoutAndClipping(page, route) {
  return page.evaluate(({ cropSelectors, routeName }) => {
    const vw = document.documentElement.clientWidth;
    const issues = [];

    if (document.documentElement.scrollWidth > vw + 1) {
      issues.push(`html scrollWidth (${document.documentElement.scrollWidth}) > clientWidth (${vw})`);
    }
    if (document.body.scrollWidth > vw + 1) {
      issues.push(`body scrollWidth (${document.body.scrollWidth}) > clientWidth (${vw})`);
    }

    const isVisible = (el) => {
      if (el.closest('[hidden], .skip-link, svg')) return false;
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) === 0) return false;
      const rect = el.getBoundingClientRect();
      return rect.width > 0.5 && rect.height > 0.5;
    };

    const describe = (el) => {
      const cls = typeof el.className === 'string' && el.className.trim() ? '.' + el.className.trim().split(/\s+/).slice(0, 3).join('.') : '';
      const txt = (el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 32);
      return `${el.tagName.toLowerCase()}${cls}${txt ? `("${txt}")` : ''}`;
    };

    // 1. Check horizontal viewport clipping on visible elements
    for (const el of document.querySelectorAll('header *, main *, footer *')) {
      if (!isVisible(el)) continue;
      if (el.closest('.mobile-drawer, .drawer-backdrop')) continue;
      const rect = el.getBoundingClientRect();
      if (rect.left < -1.5 || rect.right > vw + 1.5) {
        issues.push(`[${routeName}] viewport clip: ${describe(el)} left=${rect.left.toFixed(1)} right=${rect.right.toFixed(1)} vw=${vw}`);
        if (issues.length >= 12) return issues;
      }
    }

    // 2. Check internal horizontal/vertical clipping on text & UI containers
    const textSelector = 'h1, h2, h3, h4, h5, h6, p, a, button, li, dt, dd, strong, article, .btn, .filter-tab, .coverage-tag, .booking-badge, .tag-item, .hours-status, .kicker';
    for (const el of document.querySelectorAll(textSelector)) {
      if (!isVisible(el)) continue;
      if (el.closest('.mobile-drawer, .drawer-backdrop')) continue;
      const cs = getComputedStyle(el);
      const clipsX = ['hidden', 'clip', 'scroll', 'auto'].includes(cs.overflowX);
      const checkX = clipsX || el.matches('h1, h2, h3, .btn, .filter-tab, .coverage-tag, .booking-badge, .tag-item, .hours-status, article');
      if (checkX && el.clientWidth > 0 && el.scrollWidth > el.clientWidth + 2) {
        issues.push(`[${routeName}] X clip: ${describe(el)} scrollW=${el.scrollWidth} clientW=${el.clientWidth}`);
        if (issues.length >= 12) return issues;
      }
      const clipsY = ['hidden', 'clip'].includes(cs.overflowY);
      if (clipsY && !el.matches(cropSelectors) && !el.closest(cropSelectors) && el.clientHeight > 0 && el.scrollHeight > el.clientHeight + 2) {
        issues.push(`[${routeName}] Y clip: ${describe(el)} scrollH=${el.scrollHeight} clientH=${el.clientHeight}`);
        if (issues.length >= 12) return issues;
      }
    }

    // 3. Check header interactive items stay inside header container and never overlap
    const header = document.querySelector('.site-header');
    if (header) {
      const headerInner = header.querySelector('.header-inner') || header;
      const hr = headerInner.getBoundingClientRect();
      const items = [...header.querySelectorAll('a, button')].filter((el) => {
        const cs = getComputedStyle(el);
        if (cs.display === 'none' || cs.visibility === 'hidden') return false;
        const r = el.getBoundingClientRect();
        return r.width > 0.5 && r.height > 0.5;
      });
      for (const el of items) {
        const r = el.getBoundingClientRect();
        if (r.left < hr.left - 1 || r.right > hr.right + 1 || r.top < hr.top - 1 || r.bottom > hr.bottom + 1) {
          issues.push(`[${routeName}] header item clip: ${describe(el)}`);
        }
      }
      for (let i = 0; i < items.length; i++) {
        for (let j = i + 1; j < items.length; j++) {
          const a = items[i];
          const b = items[j];
          if (a.contains(b) || b.contains(a)) continue;
          const ra = a.getBoundingClientRect();
          const rb = b.getBoundingClientRect();
          const overlap = ra.right > rb.left + 1 && rb.right > ra.left + 1 && ra.bottom > rb.top + 1 && rb.bottom > ra.top + 1;
          if (overlap) {
            issues.push(`[${routeName}] header overlap: ${describe(a)} <-> ${describe(b)}`);
          }
        }
      }
    }

    // 4. Check Munich SVG map labels stay inside SVG bounds
    const mapSvg = document.querySelector('.svg-map svg');
    if (mapSvg) {
      const sr = mapSvg.getBoundingClientRect();
      for (const textEl of mapSvg.querySelectorAll('text')) {
        const tr = textEl.getBoundingClientRect();
        if (tr.width === 0 || tr.height === 0) continue;
        if (tr.left < sr.left - 1 || tr.right > sr.right + 1 || tr.top < sr.top - 1 || tr.bottom > sr.bottom + 1) {
          issues.push(`[${routeName}] SVG text clip: "${(textEl.textContent || '').trim()}"`);
        }
      }
    }

    return issues;
  }, { cropSelectors: MEDIA_CROP_SELECTORS, routeName: route });
}

for (const route of PAGES) {
  test(`${route} loads cleanly with zero third-party requests and zero clipping`, async ({ page }) => {
    const errors = [];
    page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(`console.error: ${m.text()}`);
    });
    page.on('requestfailed', (r) => errors.push(`requestfailed: ${r.url()}`));
    page.on('response', (r) => {
      const url = r.url();
      if (!url.startsWith('http://127.0.0.1') && !url.startsWith('http://localhost') && !url.startsWith('data:')) {
        errors.push(`external request: ${url}`);
      }
      if (r.status() >= 400) errors.push(`HTTP ${r.status()}: ${url}`);
    });

    const res = await page.goto(route);
    expect(res?.status()).toBe(200);
    await expect(page.locator('h1').first()).toBeVisible();

    await scrollFullPage(page);

    const brokenImages = await page.locator('img:visible').evaluateAll((imgs) =>
      imgs.filter((img) => !img.complete || img.naturalWidth === 0).map((img) => img.src)
    );
    expect(brokenImages, 'broken images').toEqual([]);

    const issues = await auditLayoutAndClipping(page, route);
    expect(issues, `layout/clipping issues on ${route}`).toEqual([]);
    expect(errors, 'runtime/network errors').toEqual([]);
  });
}

test('header navigation and drawer work without clipping', async ({ page }) => {
  await page.goto('/');
  const vw = page.viewportSize().width;

  if (vw >= 1100) {
    for (const width of [1100, 1160, 1240, 1320, 1360, vw]) {
      await page.setViewportSize({ width, height: 900 });
      await expect(page.locator('.desktop-nav')).toBeVisible();
      await expect(page.locator('.menu-toggle')).toBeHidden();
      const tops = await page.locator('.desktop-nav .nav-link').evaluateAll((els) =>
        els.map((el) => Math.round(el.getBoundingClientRect().top))
      );
      expect(Math.max(...tops) - Math.min(...tops), `desktop nav must stay single-line at ${width}px`).toBeLessThanOrEqual(4);
      const issues = await auditLayoutAndClipping(page, `/ (header @ ${width}px)`);
      expect(issues, `header layout/clipping issues at ${width}px`).toEqual([]);
    }
  } else {
    const toggle = page.locator('#menu-toggle');
    const drawer = page.locator('#mobile-nav');
    await expect(toggle).toBeVisible();
    await expect(page.locator('.desktop-nav')).toBeHidden();
    await expect(drawer).toBeHidden();

    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await expect(drawer).toBeVisible();
    await page.waitForTimeout(320);

    const drawerIssues = await page.evaluate(() => {
      const d = document.getElementById('mobile-nav');
      const dr = d.getBoundingClientRect();
      const out = [];
      if (d.scrollWidth > d.clientWidth + 1) {
        out.push(`drawer scrollWidth (${d.scrollWidth}) > clientWidth (${d.clientWidth})`);
      }
      for (const el of d.querySelectorAll('a, button')) {
        const r = el.getBoundingClientRect();
        if (r.width === 0 || r.height === 0) continue;
        if (r.left < dr.left - 1 || r.right > dr.right + 1) {
          out.push(`drawer item clipped: "${(el.textContent || '').trim()}"`);
        }
      }
      return out;
    });
    expect(drawerIssues, 'mobile/tablet drawer clipping').toEqual([]);

    await page.keyboard.press('Escape');
    await expect(drawer).toBeHidden();
  }
});

test('interactive services filter, FAQ accordion, and map links work without clipping', async ({ page }) => {
  await page.goto('/');

  // Services filter
  const cards = page.locator('[data-services-grid] .service-card:visible');
  await expect(cards).toHaveCount(6);
  await page.getByRole('button', { name: /Alle Kassen/ }).click();
  await expect(cards).toHaveCount(4);
  await page.getByRole('button', { name: /Privat & Selbstzahler/ }).click();
  await expect(cards).toHaveCount(3);
  await page.getByRole('button', { name: /Alle Leistungen/ }).click();
  await expect(cards).toHaveCount(6);

  // FAQ accordion
  const secondFaq = page.locator('.faq-item').nth(1);
  await secondFaq.locator('summary').click();
  await expect(secondFaq).toHaveAttribute('open', '');
  await expect(secondFaq.locator('.faq-answer')).toBeVisible();

  // Live Europe/Berlin Sprechzeiten status
  const hoursStatus = page.locator('[data-hours-status]').first();
  await expect(hoursStatus).toBeVisible();
  await expect(hoursStatus).toHaveText(/(Aktuell geöffnet|Ab \d{2}:\d{2} Uhr geöffnet|Nächste Sprechzeit:)/);

  // Both map buttons visible and unclipped
  const gmaps = page.getByRole('link', { name: 'In Google Maps öffnen' });
  const osm = page.getByRole('link', { name: 'In OpenStreetMap öffnen' });
  await expect(gmaps).toBeVisible();
  await expect(osm).toBeVisible();

  await expect(page.locator('#kontakt').getByRole('link', { name: /sekretariat@izweiss\.de/ })).toBeVisible();
  await expect(page.locator('#kontakt').getByRole('link', { name: /\+49 \(0\)89 6905353/ })).toBeVisible();
  await expect(page.locator('body')).not.toContainText('6095353');
  await expect(page.locator('body')).not.toContainText('weiss@izweiss.de');
  await expect(page.locator('body')).not.toContainText('onkologie_dr.weiss@web.de');

  const issues = await auditLayoutAndClipping(page, '/ (after interactions)');
  expect(issues).toEqual([]);
});

test('/team/ renders full medical team and therapy dog cleanly', async ({ page }) => {
  await page.goto('/team/');
  for (const name of [
    'Dr. Markus Weiß',
    'Dr. Eberhard Koll',
    'Dr. med. Ulrich Valta-Seufzer',
    'Judith Wolf',
    'Olga Dewjatkin',
    'Monika Defant',
    'Markus Ammann',
    'Tim Christopher',
    'Kordian Bruck',
    'Paolo',
  ]) {
    await expect(page.getByText(name, { exact: false }).first()).toBeVisible();
  }

  const kordianRow = page.locator('.staff-row', { hasText: 'Kordian Bruck' });
  await expect(kordianRow).toBeVisible();
  await expect(kordianRow.locator('.staff-role')).toHaveText('IT');
  await expect(kordianRow).not.toContainText('Sprachen:');

  for (const snippet of [
    'weiss@izweiss.de',
    'Ausbildung',
    'Werdegang',
    'Mitgliedschaften',
    'Ludwig-Maximilians-Universität München',
    'Barmherzige Brüder Straubing',
    'Internistisches MVZ Pfaffenhofen',
    'DGHO',
    'BDI',
    'CCC München',
  ]) {
    await expect(page.getByText(snippet, { exact: false }).first()).toBeVisible();
  }

  const bodyText = await page.locator('body').innerText();
  for (const forbidden of [
    'onkologie_dr.weiss@web.de',
    'Böcklinstraße',
    '6363682',
    'DGIM',
  ]) {
    expect(bodyText, `unexpected private/omitted string on /team/: ${forbidden}`).not.toContain(forbidden);
  }
});

test('/geschichte/ documents the Dr. Koll handover and relocation cleanly', async ({ page }) => {
  await page.goto('/geschichte/');
  const vw = page.viewportSize().width;

  if (vw >= 1100) {
    await expect(page.locator('.desktop-nav .nav-link[aria-current="page"]')).toHaveText('Geschichte');
  }

  await expect(page.locator('.history-timeline-item')).toHaveCount(4);
  for (const snippet of [
    'Dr. med. Eberhard Koll',
    'Dr. Markus Weiß',
    'Judith Wolf',
    'Hochvogelplatz 1',
    'Rotbuchenstraße 1',
    '01.01.2027',
    '01.02.2027',
  ]) {
    await expect(page.getByText(snippet, { exact: false }).first()).toBeVisible();
  }
});

test('/kooperationspartner/ and /impressum/ show BSNR, LANR, updated phone, labs, and main-menu placement', async ({ page }) => {
  await page.goto('/');
  const vw = page.viewportSize().width;

  await expect(page.locator('.site-footer').getByRole('link', { name: 'Kooperationspartner' })).toBeVisible();

  if (vw >= 1100) {
    const headerLink = page.locator('.desktop-nav').getByRole('link', { name: 'Kooperationspartner' });
    await expect(headerLink).toBeVisible();
    await headerLink.click();
    await expect(page).toHaveURL(/\/kooperationspartner\/$/);
    await expect(page.locator('.desktop-nav .nav-link[aria-current="page"]')).toHaveText('Kooperationspartner');
  } else {
    await page.locator('#menu-toggle').click();
    const drawerLink = page.locator('#mobile-nav').getByRole('link', { name: 'Kooperationspartner' });
    await expect(drawerLink).toBeVisible();
    await drawerLink.click();
    await expect(page).toHaveURL(/\/kooperationspartner\/$/);
    await expect(page.locator('#mobile-nav .drawer-link[aria-current="page"]')).toHaveText('Kooperationspartner');
  }

  await expect(page.locator('.partner-card')).toHaveCount(19);
  await expect(page.locator('.partner-link')).toHaveCount(18);

  for (const snippet of [
    '632028900',
    '898001603',
    '+49 (0)89 6905353',
    'Augenarztpraxis Dr. med. Hans-Peter Car',
    'Physiotherapie REHAPY',
    'Ergotherapie Röder',
    'Gefäßmedizin München Süd',
    'Hautzentrum Nymphenburg',
    'Onkologie Dr. med. Peter Sandor',
    'Gastropraxis Harlaching',
    'GastroDocs',
    'Enddarmzentrum München-Bavaria',
    'HNO-Praxis Nymphenburg',
    'Pulmologische Praxis Dr. med. Philipp Krainz',
    'Chirurgische Praxis Dr. med. Günther Schäffer',
    'Radiologie München',
    'DIE RADIOLOGIE München',
    'Würmtal diagnostics',
    'wd-labor.de',
    'MLL Münchner Leukämielabor',
    'mll.com',
    'Tumorzentrum München',
    'Prof. Dr. med. Stefan Böck',
    'Alle SAPV-Teams in München und Umgebung',
  ]) {
    await expect(page.locator('main').getByText(snippet, { exact: false }).first()).toBeVisible();
  }

  const partnerBody = await page.locator('body').innerText();
  expect(partnerBody).not.toContain('Würmtal-Labor');
  expect(partnerBody).not.toContain('wuermtallabor.de');
  expect(partnerBody).not.toContain('6095353');
  expect(partnerBody).not.toContain('Böcklinstraße');

  await page.goto('/impressum/');
  const impressumBody = await page.locator('body').innerText();
  expect(impressumBody).toContain('632028900');
  expect(impressumBody).toContain('898001603');
  expect(impressumBody).toContain('+49 (0)89 6905353');
  expect(impressumBody).not.toContain('6095353');
  expect(impressumBody).not.toContain('Böcklinstraße');
});
