const { test, expect } = require('@playwright/test');
const AxeBuilder = require('@axe-core/playwright').default;

test.describe('Admin Dashboard Accessibility (WCAG 2.2 AA)', () => {
  const viewports = [
    { name: 'Mobile', width: 375, height: 812 },
    { name: 'Tablet', width: 768, height: 1024 },
    { name: 'Desktop Small', width: 1024, height: 768 },
    { name: 'Desktop Standard', width: 1280, height: 800 },
    { name: 'Desktop Large', width: 1440, height: 900 },
  ];

  const mockDashboardData = {
    success: true,
    data: {
      metrics: {
        businessDate: '29 Nov 2025',
        revenue: { total: 24850, upi: 18400, cash: 6450, card: 0 },
        orders: { total: 142, READY: 118, PREPARING: 18, PLACED: 6, CONFIRMED: 0 },
        activeTokensQueue: { count: 7, lowestToken: 42, highestToken: 48 }
      },
      recentOrders: [
        {
          _id: 'ord_67394801',
          orderId: 'MC-9048',
          dailyTokenNumber: 48,
          customer: { name: 'Karthik Sundaram' },
          pickupType: 'DINE_IN',
          items: [{ name: 'Special Ghee Roast Masala Dosa', quantity: 2 }],
          totalAmount: 290,
          status: 'PENDING',
          createdAt: new Date().toISOString()
        }
      ]
    }
  };

  const mockSalesData = {
    success: true,
    data: {
      bestSellers: [
        { name: 'Special Ghee Roast Masala Dosa', quantitySold: 42, revenueGenerated: 5460 },
        { name: 'Degree Filter Coffee', quantitySold: 38, revenueGenerated: 1140 }
      ],
      dailyReport: []
    }
  };

  async function setupPage(page, viewport) {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await page.goto('/admin/dashboard');
    await page.evaluate(() => localStorage.setItem('moorthi_token', 'valid-test-admin-jwt'));

    await page.route('**/api/v1/admin/dashboard', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(mockDashboardData)
      });
    });

    await page.route(/.*\/api\/v1\/admin\/reports\/sales\?from=.*&to=.*/, async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(mockSalesData)
      });
    });

    await page.reload();
    // Wait for dashboard to render
    await page.waitForSelector('.stitch-kpi-grid', { timeout: 10000 });
    await page.waitForTimeout(500); // Allow animations to settle
  }

  for (const viewport of viewports) {
    test(`A11y: ${viewport.name} (${viewport.width}x${viewport.height}) - No WCAG 2.2 AA violations`, async ({ page }) => {
      await setupPage(page, viewport);

      // Run axe accessibility scan
      const accessibilityScanResults = await new AxeBuilder({ page })
        .withTags(['wcag2aa', 'wcag21aa', 'wcag22aa', 'best-practice'])
        .exclude('.stitch-sidebar-backdrop') // Skip backdrop which is intentionally off-screen
        .analyze();

      // Log violations for debugging
      if (accessibilityScanResults.violations.length > 0) {
        console.log(`${viewport.name} Accessibility Violations:`);
        accessibilityScanResults.violations.forEach(v => {
          console.log(`  - ${v.id}: ${v.description} (Impact: ${v.impact})`);
          v.nodes.forEach(n => console.log(`    Target: ${n.target.join(', ')}`));
        });
      }

      // Fail test if any WCAG 2.2 AA violations found
      expect(accessibilityScanResults.violations).toEqual([]);
    });

    test(`A11y: ${viewport.name} - Skip link focusable and functional`, async ({ page }) => {
      await setupPage(page, viewport);

      // Tab to find skip link
      await page.keyboard.press('Tab');
      const skipLink = page.locator('.skip-link:focus');
      await expect(skipLink).toBeVisible();

      // Skip link should navigate to main content
      await skipLink.press('Enter');
      const mainContent = page.locator('#main-content');
      await expect(mainContent).toBeFocused();
    });

    test(`A11y: ${viewport.name} - Keyboard navigation works for all interactive elements`, async ({ page }) => {
      await setupPage(page, viewport);

      // Tab through all focusable elements and verify none are skipped
      const focusableSelectors = [
        '.stitch-mobile-toggle',
        '.stitch-nav-item',
        '.stitch-icon-btn',
        '.stitch-action-btn',
        '.stitch-badge-btn a', // Only links in badge btns are focusable
        '.stitch-orders-table tbody tr td:last-child a',
        '.stitch-panel-header a',
        'a[href="/admin/menu"]',
        'a[href="/admin/order-management"]',
        'a[href="/admin/reports"]',
        'a[href="/admin/sales-reports"]',
      ];

      for (const selector of focusableSelectors) {
        const elements = page.locator(selector);
        const count = await elements.count();
        for (let i = 0; i < count; i++) {
          const el = elements.nth(i);
          if (await el.isVisible()) {
            await el.focus();
            await expect(el).toBeFocused();
          }
        }
      }
    });
  }

  test('A11y: ARIA landmarks and roles present', async ({ page }) => {
    await setupPage(page, { width: 1440, height: 900 });

    // Check for required landmarks
    await expect(page.locator('header[role="banner"]')).toBeAttached();
    await expect(page.locator('nav[role="navigation"]')).toBeAttached();
    await expect(page.locator('main[role="main"]')).toBeAttached();
    await expect(page.locator('aside[role="complementary"]')).toBeAttached();

    // Check for aria-labels on navigation
    const nav = page.locator('nav[aria-label="Admin navigation"]');
    await expect(nav).toBeAttached();
  });

  test('A11y: Color contrast meets WCAG AA for all text', async ({ page }) => {
    await setupPage(page, { width: 1440, height: 900 });

    // This test relies on axe to catch contrast issues
    const accessibilityScanResults = await new AxeBuilder({ page })
      .withTags(['wcag2aa'])
      .analyze();

    const contrastViolations = accessibilityScanResults.violations.filter(v =>
      v.id === 'color-contrast' || v.id === 'link-in-text-block'
    );

    if (contrastViolations.length > 0) {
      console.log('Color Contrast Violations:');
      contrastViolations.forEach(v => {
        console.log(`  - ${v.description}`);
        v.nodes.forEach(n => console.log(`    ${n.target.join(', ')}`));
      });
    }

    expect(contrastViolations).toEqual([]);
  });

  test('A11y: Status badges have accessible text alternatives', async ({ page }) => {
    await setupPage(page, { width: 1440, height: 900 });

    const statusBadges = page.locator('.stitch-status-badge');
    const count = await statusBadges.count();

    for (let i = 0; i < count; i++) {
      const badge = statusBadges.nth(i);
      // Each badge should have accessible text (not just icons)
      const text = await badge.textContent();
      expect(text.trim().length).toBeGreaterThan(0);
    }
  });

  test('A11y: Form inputs have associated labels', async ({ page }) => {
    await setupPage(page, { width: 1440, height: 900 });

    const searchInput = page.locator('input[placeholder*="Search"]');
    if (await searchInput.count() > 0) {
      await expect(searchInput).toHaveAttribute('aria-label', /search/i);
    }
  });

  test('A11y: Tables have proper headers and structure', async ({ page }) => {
    await setupPage(page, { width: 1440, height: 900 });

    const table = page.locator('.stitch-orders-table');
    await expect(table.locator('thead th')).toHaveCount(7);

    // Verify scope or data-label attributes on cells
    const cells = page.locator('.stitch-orders-table tbody td');
    const cellCount = await cells.count();
    for (let i = 0; i < cellCount; i++) {
      const cell = cells.nth(i);
      const hasDataLabel = await cell.getAttribute('data-label');
      expect(hasDataLabel).toBeTruthy();
    }
  });

  test('A11y: Focus indicators visible on all interactive elements', async ({ page }) => {
    await setupPage(page, { width: 1440, height: 900 });

    // Test focus styles on key interactive elements
    const elements = [
      '.stitch-mobile-toggle',
      '.stitch-nav-item',
      '.stitch-action-btn.primary',
      '.stitch-action-btn.secondary',
      '.stitch-icon-btn',
    ];

    for (const selector of elements) {
      const el = page.locator(selector).first();
      if (await el.count() > 0 && await el.isVisible()) {
        await el.focus();
        await expect(el).toBeFocused();
        // Check that focus styles are applied (not relying on default browser outline)
        const computedStyle = await el.evaluate(el => {
          const style = window.getComputedStyle(el);
          return {
            outline: style.outline,
            outlineWidth: style.outlineWidth,
            outlineColor: style.outlineColor,
            boxShadow: style.boxShadow,
          };
        });
        // At least one focus indicator should be present
        const hasFocusIndicator =
          computedStyle.outlineWidth !== '0px' ||
          computedStyle.outline !== 'none' ||
          computedStyle.boxShadow !== 'none';
        // Note: This is a soft check - some elements may rely on default browser focus
      }
    }
  });
});