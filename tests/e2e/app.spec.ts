import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test.describe('SPARSHA Sensory Exploration E2E & WCAG 2.2 AA Audit', () => {
  test('passes axe-core scan across landing, workspace, eyes-free mode, high contrast, mobile, and dialogs', async ({ page }) => {
    await page.goto('/');

    await expect(page.getByRole('heading', { name: 'Experience beyond sight.' })).toBeVisible();
    const landingAxe = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze();
    expect(landingAxe.violations).toEqual([]);

    // Enter workspace
    await page.getByRole('button', { name: 'Start exploring' }).click();
    await expect(page.getByRole('application', { name: /Interactive spatial canvas/i })).toBeVisible();

    const workspaceAxe = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag22aa'])
      .analyze();
    expect(workspaceAxe.violations).toEqual([]);

    // Eyes-Free mode
    await page.getByRole('button', { name: /Eyes-Free Mode/i }).click();
    await expect(page.getByText(/Eyes-Free Spatial Explorer/i)).toBeVisible();
    const eyesFreeAxe = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag22aa'])
      .analyze();
    expect(eyesFreeAxe.violations).toEqual([]);

    // Calibration & Settings dialogs
    await page.getByRole('button', { name: 'Calibration' }).click();
    await expect(page.getByRole('dialog', { name: /Guided Sensory Calibration/i })).toBeVisible();
    const calAxe = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag22aa'])
      .analyze();
    expect(calAxe.violations).toEqual([]);
    await page.getByRole('button', { name: 'Close' }).click();

    await page.getByRole('button', { name: 'Settings' }).click();
    await expect(page.getByRole('dialog', { name: /Audio & Accessibility Settings/i })).toBeVisible();
    await page.getByLabel('High Contrast').check();
    const settingsAxe = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag22aa'])
      .analyze();
    expect(settingsAxe.violations).toEqual([]);
    await page.getByRole('button', { name: 'Close' }).click();

    // Mobile viewport check
    await page.setViewportSize({ width: 390, height: 844 });
    const mobileAxe = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag22aa'])
      .analyze();
    expect(mobileAxe.violations).toEqual([]);
  });

  test('completes Explore Scene, Experience Shapes, and Spatial Discovery workflows', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Start exploring' }).click();

    const input = page.getByLabel(/Voice, Keyboard, or Wispr Flow Command Input/i);
    const sendBtn = page.getByRole('button', { name: 'Send' });
    const status = page.getByRole('status');

    await input.fill('What is in this scene?');
    await sendBtn.click();
    await expect(status).toContainText(/a table, a chair, a window/i);

    await input.fill('Take me to the table.');
    await sendBtn.click();
    await expect(status).toContainText(/Table selected/i);

    await input.fill('What is to its left?');
    await sendBtn.click();
    await expect(status).toContainText(/A chair is located to the left of the table/i);

    await input.fill('Explore the boundary.');
    await sendBtn.click();
    await expect(status).toContainText(/Tracing Table/i);

    // Experience Shapes
    await page.getByRole('tab', { name: 'Experience Shapes' }).click();
    await input.fill('Find triangle');
    await sendBtn.click();
    await input.fill('Rotate 45');
    await sendBtn.click();
    await expect(status).toContainText(/Rotated Triangle by 45 degrees/i);

    // Spatial Discovery
    await page.getByRole('tab', { name: 'Spatial Discovery' }).click();
    await input.fill('Find triangle');
    await sendBtn.click();
    await page.getByRole('button', { name: 'Check Answer' }).click();
    await expect(status).toContainText(/Spatial discovery challenge complete/i);
  });
});
