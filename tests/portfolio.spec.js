import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('.featured-grid .project-card').first()).toBeVisible();
});

test('featured and all-project tabs switch panels correctly', async ({ page }) => {
    const featuredTab = page.getByRole('tab', { name: 'Featured' });
    const allTab = page.getByRole('tab', { name: 'All projects' });
    const featuredPanel = page.getByRole('tabpanel', { name: 'Featured' });
    const allPanel = page.getByRole('tabpanel', { name: 'All projects' });

    await expect(featuredTab).toHaveAttribute('aria-selected', 'true');
    await expect(featuredPanel).toBeVisible();
    await expect(allPanel).toBeHidden();
    await expect(page.locator('.featured-grid .project-card')).toHaveCount(4);
    await expect(page.locator('.projects-grid .project-card')).toHaveCount(11);

    await allTab.click();
    await expect(allTab).toHaveAttribute('aria-selected', 'true');
    await expect(allPanel).toBeVisible();
    await expect(featuredPanel).toBeHidden();

    await featuredTab.click();
    await expect(featuredTab).toHaveAttribute('aria-selected', 'true');
    await expect(featuredPanel).toBeVisible();
    await expect(allPanel).toBeHidden();
});

test('category filters show matching projects and reset to all', async ({ page }) => {
    await page.getByRole('tab', { name: 'All projects' }).click();
    const cards = page.locator('.projects-grid .project-card');
    const hardwareFilter = page.locator('.category-filter .filter-btn[data-filter="Hardware"]');

    await expect(cards).toHaveCount(11);
    await hardwareFilter.click();
    await expect(hardwareFilter).toHaveAttribute('aria-pressed', 'true');
    await expect(cards.filter({ has: page.getByRole('heading', { name: 'ESP32 NS GamePad' }) })).toBeVisible();
    await expect.poll(() => cards.evaluateAll(items => items.filter(item => !item.hidden).length)).toBe(1);

    const allFilter = page.locator('.category-filter .filter-btn[data-filter="all"]');
    await allFilter.click();
    await expect(allFilter).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(() => cards.evaluateAll(items => items.filter(item => !item.hidden).length)).toBe(11);
});

test('project modal displays the selected project information', async ({ page }) => {
    await page.getByRole('tab', { name: 'All projects' }).click();
    const card = page.locator('.projects-grid .project-card').filter({
        has: page.getByRole('heading', { name: 'ESP32 NS GamePad' })
    });
    await card.click();

    const modal = page.locator('#project-modal');
    await expect(modal).toHaveClass(/active/);
    await expect(modal.locator('#modal-title')).toHaveText('ESP32 NS GamePad');
    await expect(modal.locator('#modal-description')).toContainText('Nintendo Switch');
    await expect(modal.locator('#modal-tags')).toContainText('ESP32');
    await expect(modal.locator('#modal-github')).toHaveAttribute('href', 'https://github.com/marcmeru11/Mando-switch');
    await expect(modal.locator('#modal-link')).toBeHidden();

    await page.keyboard.press('Escape');
    await expect(modal).not.toHaveClass(/active/);
});

test('modal only exposes links that have valid configured URLs', async ({ page }) => {
    const cards = page.locator('.featured-grid .project-card');
    const modal = page.locator('#project-modal');

    await cards.filter({ has: page.getByRole('heading', { name: 'Vulnasaur' }) }).click();
    await expect(modal.locator('#modal-github')).toBeVisible();
    await expect(modal.locator('#modal-link')).toBeHidden();
    await page.keyboard.press('Escape');

    await cards.filter({ has: page.getByRole('heading', { name: 'Enhanced Egg of Flealia' }) }).click();
    await expect(modal.locator('#modal-github')).toBeVisible();
    await expect(modal.locator('#modal-link')).toBeVisible();
    await expect(modal.locator('#modal-link')).toHaveAttribute('href', 'https://www.nexusmods.com/hollowknightsilksong/mods/628');
});

test('lightbox opens the project image and closes with its close button or Escape', async ({ page }) => {
    await page.locator('.featured-grid .project-card').filter({
        has: page.getByRole('heading', { name: 'Vulnasaur' })
    }).click();

    const projectModal = page.locator('#project-modal');
    await projectModal.locator('#modal-view-full').click();

    const lightbox = page.locator('#lightbox-modal');
    await expect(lightbox).toHaveClass(/active/);
    await expect(lightbox.locator('#lightbox-image')).toHaveAttribute('src', /Vulnasaur\.png$/);

    await page.keyboard.press('Escape');
    await expect(lightbox).not.toHaveClass(/active/);
    await expect(projectModal).toHaveClass(/active/);

    await projectModal.locator('#modal-view-full').click();
    await lightbox.locator('.modal-close').click();
    await expect(lightbox).not.toHaveClass(/active/);
});

test('project modal also closes when its overlay is clicked', async ({ page }) => {
    await page.locator('.featured-grid .project-card').first().click();
    const modal = page.locator('#project-modal');
    await expect(modal).toHaveClass(/active/);
    // Click the overlay near its top-left corner, outside the centered modal container.
    await modal.locator('.modal-overlay').click({ position: { x: 1, y: 1 }, force: true });
    await expect(modal).not.toHaveClass(/active/);
});

test('all internal navigation links point to existing page targets and respond to clicks', async ({ page, isMobile }) => {
    const links = page.locator('.nav-links a[href^="#"]');
    const hrefs = await links.evaluateAll(anchors => anchors.map(anchor => anchor.getAttribute('href')).filter(href => href && href !== '#'));

    for (const href of hrefs) {
        const targetExists = await page.evaluate(selector => Boolean(document.querySelector(selector)), href);
        expect(targetExists, `Navigation target ${href} should exist`).toBe(true);

        if (isMobile) {
            const burger = page.locator('.burger');
            if (await burger.getAttribute('aria-expanded') !== 'true') await burger.click();
        }

        // The site deliberately prevents the default hash change and uses smooth scrollIntoView().
        // Trigger the real anchor click handler without Playwright's off-screen mobile-menu hit testing.
        await page.locator(`.nav-links a[href="${href}"]`).evaluate(anchor => anchor.click());

        if (isMobile) {
            await expect(page.locator('.burger')).toHaveAttribute('aria-expanded', 'false');
        }
    }
});

test('project images load successfully', async ({ page }) => {
    await page.getByRole('tab', { name: 'All projects' }).click();
    const brokenImages = await page.locator('.projects-grid img').evaluateAll(async images => {
        await Promise.all(images.map(image => {
            image.loading = 'eager';
            return image.decode().catch(() => null);
        }));
        return images.filter(image => !image.complete || image.naturalWidth === 0).map(image => image.src);
    });
    expect(brokenImages, 'Project images should load').toEqual([]);
});

test('mobile navigation opens and closes', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'Mobile-only navigation check');
    const burger = page.locator('.burger');
    await burger.click();
    await expect(burger).toHaveAttribute('aria-expanded', 'true');
    await page.locator('.nav-links a[href="#projects"]').click();
    await expect(burger).toHaveAttribute('aria-expanded', 'false');
});

test('page has no horizontal overflow at the tested viewport', async ({ page }) => {
    const dimensions = await page.evaluate(() => ({
        viewport: document.documentElement.clientWidth,
        content: document.documentElement.scrollWidth
    }));
    expect(dimensions.content).toBeLessThanOrEqual(dimensions.viewport + 1);
});

test('page has no uncaught JavaScript exceptions', async ({ page }) => {
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await expect(page.locator('.featured-grid .project-card').first()).toBeVisible();
    expect(errors).toEqual([]);
});
