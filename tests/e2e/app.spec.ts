import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test.describe('SPARSHA E2E & WCAG 2.2 AA Accessibility Audit', () => {
  test('passes axe-core accessibility scan on main workspace, eyes-free mode, high contrast, mobile, and dialogs', async ({ page }) => {
    await page.goto('/');

    await expect(page.getByRole('heading', { name: 'SPARSHA' })).toBeVisible();

    const mainResults = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze();
    expect(mainResults.violations).toEqual([]);

    // Eyes-Free Mode + High Contrast scan
    await page.getByRole('button', { name: /Eyes-Free Mode/i }).click();
    await expect(page.getByText(/Visual Representation Hidden/i)).toBeVisible();
    await page.getByLabel('High Contrast').check();
    const highContrastResults = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag22aa'])
      .analyze();
    expect(highContrastResults.violations).toEqual([]);

    // Mobile viewport scan
    await page.setViewportSize({ width: 390, height: 844 });
    const mobileResults = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag22aa'])
      .analyze();
    expect(mobileResults.violations).toEqual([]);

    await page.setViewportSize({ width: 1280, height: 800 });

    // Open Sensory Tutorial dialog and scan
    await page.getByRole('button', { name: 'Sensory Tutorial' }).click();
    await expect(page.getByRole('dialog', { name: /Guided Sensory Audio Tutorial/i })).toBeVisible();
    const tutorialResults = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag22aa'])
      .analyze();
    expect(tutorialResults.violations).toEqual([]);
    await page.getByRole('button', { name: 'Close Tutorial' }).click();

    // Open Help & Commands dialog and scan
    await page.getByRole('button', { name: /Help & Commands/i }).click();
    await expect(page.getByRole('dialog', { name: /Supported Voice Commands/i })).toBeVisible();
    const helpResults = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag22aa'])
      .analyze();
    expect(helpResults.violations).toEqual([]);
    await page.getByRole('button', { name: 'Close Help' }).click();
  });

  test('completes BST, Sorting, and Linked List workflows via keyboard and accessible input', async ({ page }) => {
    await page.goto('/');

    const status = page.getByRole('status');
    const input = page.getByLabel(/Accessible Command Input/i);
    const runBtn = page.getByRole('button', { name: 'Run Command' });

    // BST flow
    await input.fill('Create a tree with fifty, thirty, seventy, twenty, forty, sixty and eighty.');
    await runBtn.click();
    await expect(status).toContainText(/I heard 7 values/i);
    await page.getByRole('button', { name: 'Confirm' }).click();
    await expect(status).toContainText(/Binary search tree created with 7 nodes/i);

    await input.fill('Search for forty, one step at a time.');
    await runBtn.click();
    await expect(status).toContainText(/Currently at 50\. Is 40 smaller or greater\?/i);

    await input.fill('Smaller');
    await runBtn.click();
    await expect(status).toContainText(/Correct\. Moving left to 30\./i);

    await input.fill('Greater');
    await runBtn.click();
    await expect(status).toContainText(/Found 40! Search path: 50, 30, 40\. Total comparisons: 3\./i);

    // Sorting lab
    await page.getByRole('tab', { name: 'Sorting Lab' }).click();
    await input.fill('Array lo five, two, four, one pettu.');
    await runBtn.click();
    await page.getByRole('button', { name: 'Confirm' }).click();
    await input.fill('Bubble sort');
    await runBtn.click();
    await expect(status).toContainText(/Sorted array: 1, 2, 4, 5/i);

    // Linked list lab
    await page.getByRole('tab', { name: 'Linked List Lab' }).click();
    await input.fill('Create list with 10, 20, 30');
    await runBtn.click();
    await page.getByRole('button', { name: 'Confirm' }).click();
    await input.fill('Traverse list');
    await runBtn.click();
    await expect(status).toContainText(/10 -> 20 -> 30 -> null/i);
  });
});
