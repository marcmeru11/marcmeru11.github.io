import { test, expect } from '@playwright/test';

test('projects render and local images load', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('.featured-grid .project-card').first()).toBeVisible();
    await expect(page.locator('.projects-grid .project-card')).toHaveCount(11);

    await page.getByRole('tab', { name: 'All projects' }).click();
    const cards = page.locator('.projects-grid .project-card');
    await expect(cards).toHaveCount(11);

    const brokenImages = await page.locator('.projects-grid img').evaluateAll(async images => {
        await Promise.all(images.map(image => {
            image.loading = 'eager';
            return image.decode().catch(() => null);
        }));
        return images.filter(image => !image.complete || image.naturalWidth === 0).map(image => image.src);
    });
    expect(brokenImages, 'Project images should load').toEqual([]);
});

test('project modal only exposes configured links', async ({ page }) => {
    await page.goto('/');
    await page.locator('.featured-grid .project-card').first().click();
    const modal = page.locator('#project-modal');
    await expect(modal).toHaveClass(/active/);
    const github = modal.locator('#modal-github');
    const projectLink = modal.locator('#modal-link');
    await expect(github).toBeVisible();
    await expect(projectLink).toBeHidden();
    await page.keyboard.press('Escape');
    await expect(modal).not.toHaveClass(/active/);
});

test('mobile navigation opens and closes', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'Mobile-only navigation check');
    await page.goto('/');
    const burger = page.locator('.burger');
    await burger.click();
    await expect(burger).toHaveAttribute('aria-expanded', 'true');
    await page.locator('.nav-links a[href="#projects"]').click();
    await expect(burger).toHaveAttribute('aria-expanded', 'false');
});

test('page has no horizontal overflow at the tested viewport', async ({ page }) => {
    await page.goto('/');
    const dimensions = await page.evaluate(() => ({
        viewport: document.documentElement.clientWidth,
        content: document.documentElement.scrollWidth
    }));
    expect(dimensions.content).toBeLessThanOrEqual(dimensions.viewport + 1);
});

test('page has no uncaught JavaScript exceptions', async ({ page }) => {
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto('/');
    await expect(page.locator('.featured-grid .project-card').first()).toBeVisible();
    expect(errors).toEqual([]);
});
