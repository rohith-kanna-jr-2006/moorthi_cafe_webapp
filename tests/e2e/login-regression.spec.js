const { test, expect } = require('@playwright/test');

test.describe('Admin Login Regression — Keyboard Input', () => {
  const mockLoginData = {
    success: true,
    data: {
      token: 'valid-admin-jwt-token-for-testing-only',
      user: {
        name: 'Admin User',
        role: 'admin',
        email: 'admin@moorthi-cafe.com'
      }
    }
  };

  test('username and password fields accept keyboard input and update state', async ({ page }) => {
    // Single deterministic route handler for production API host
    await page.route('**moorthi-cafe-api.onrender.com/**', async (route) => {
      const url = route.request().url();
      const method = route.request().method();

      if (method === 'POST' && url.includes('/api/v1/auth/login')) {
        // Return successful mock admin login response
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify(mockLoginData)
        });
      } else {
        // Block all other production API requests
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ success: false, message: 'blocked-test-mock' })
        });
      }
    });

    await page.goto('/admin/login', { waitUntil: 'domcontentloaded' });

    const usernameInput = page.locator('input[name="identifier"]');
    const passwordInput = page.locator('input[name="password"]');
    const submitBtn = page.locator('button[type="submit"]');
    const visibilityToggle = page.locator('button#toggle-passcode-visibility');

    // --- Wait for inputs to be visible ---
    await expect(usernameInput).toBeVisible({ timeout: 15000 });
    await expect(passwordInput).toBeVisible({ timeout: 15000 });

    // --- Username field accepts input ---
    await usernameInput.fill('admin@moorthi-cafe.com');
    await expect(usernameInput).toHaveValue('admin@moorthi-cafe.com');

    // --- Password field accepts input ---
    await passwordInput.fill('AdminSecretPass123!');
    await expect(passwordInput).toHaveValue('AdminSecretPass123!');

    // --- Password initially masked (type="password") ---
    await expect(passwordInput).toHaveAttribute('type', 'password');

    // --- Toggle visibility → type="text", value unchanged ---
    await visibilityToggle.click();
    await expect(passwordInput).toHaveAttribute('type', 'text');
    await expect(passwordInput).toHaveValue('AdminSecretPass123!');

    // --- Toggle back → type="password", value unchanged ---
    await visibilityToggle.click();
    await expect(passwordInput).toHaveAttribute('type', 'password');
    await expect(passwordInput).toHaveValue('AdminSecretPass123!');

    // --- Submit button enabled ---
    await expect(submitBtn).not.toBeDisabled();

    // --- Submit form: mock returns success, app navigates to dashboard ---
    await Promise.all([
      page.waitForURL('**/admin/dashboard'),
      submitBtn.click()
    ]);

    // --- Verify navigation occurred ---
    await expect(page).toHaveURL(/.*\/admin\/dashboard/);

    // --- Verify token stored in localStorage ---
    const storedToken = await page.evaluate(() => localStorage.getItem('moorthi_token'));
    expect(storedToken).toBe('valid-admin-jwt-token-for-testing-only');

    // --- Verify user data stored ---
    const storedUser = await page.evaluate(() => localStorage.getItem('moorthi_user'));
    const user = JSON.parse(storedUser);
    expect(user.role).toBe('admin');
    expect(user.name).toBe('Admin User');
  });
});
