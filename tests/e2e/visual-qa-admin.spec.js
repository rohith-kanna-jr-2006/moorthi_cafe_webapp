const { test, expect } = require('@playwright/test');
const path = require('path');
const fs = require('fs');

// 5 required viewports
const VIEWPORTS = [
  { name: '360px', width: 360, height: 800 },
  { name: '390px', width: 390, height: 844 },
  { name: '768px', width: 768, height: 1024 },
  { name: '1024px', width: 1024, height: 768 },
  { name: '1440px', width: 1440, height: 900 },
];

// 8 admin routes to capture (including login)
const ADMIN_ROUTES = [
  { path: '/admin/login', title: 'Admin Login' },
  { path: '/admin/dashboard', title: 'Dashboard' },
  { path: '/admin/order-management', title: 'Order Management' },
  { path: '/admin/menu-management', title: 'Menu Management' },
  { path: '/admin/category-management', title: 'Category Management' },
  { path: '/admin/add-edit-food', title: 'Add-Edit Food' },
  { path: '/admin/customer-management', title: 'Customer Management' },
  { path: '/admin/sales-reports', title: 'Sales Reports' },
];

const artifactsDir = path.resolve(__dirname, '../../artifacts/playwright/moorthi-cafe-e2e/visual-qa');

// Mock data for each page
const mockDashboardData = {
  success: true,
  data: {
    metrics: {
      businessDate: '30 Nov 2025',
      revenue: { total: 24850, upi: 18400, cash: 6450, card: 0 },
      orders: { total: 142, READY: 118, PREPARING: 18, PLACED: 6, CONFIRMED: 0 },
      activeTokensQueue: { count: 7, lowestToken: 42, highestToken: 48 }
    },
    recentOrders: [{
      _id: 'ord_67394801',
      orderId: 'MC-9048',
      dailyTokenNumber: 48,
      customer: { name: 'Karthik Sundaram' },
      pickupType: 'DINE_IN',
      items: [{ name: 'Special Ghee Roast Masala Dosa', quantity: 2 }],
      totalAmount: 290,
      status: 'PENDING',
      createdAt: new Date().toISOString()
    }]
  }
};

const mockOrdersData = {
  success: true,
  data: {
    orders: [{
      _id: 'ord_67394801',
      orderId: 'MC-9048',
      dailyTokenNumber: 48,
      customer: { name: 'Karthik Sundaram', phone: '9876543210' },
      pickupType: 'DINE_IN',
      items: [{ name: 'Special Ghee Roast Masala Dosa', quantity: 2, price: 145 }],
      totalAmount: 290,
      status: 'PREPARING',
      createdAt: new Date().toISOString()
    }],
    pagination: { total: 1, page: 1, limit: 20, pages: 1 }
  }
};

const mockMenuData = {
  success: true,
  data: {
    foods: [
      { _id: 'f1', name: 'Special Ghee Roast Masala Dosa', price: 145, category: 'Morning Tiffin', isAvailable: true, image: '/images/dosa.jpg' },
      { _id: 'f2', name: 'Filter Coffee', price: 45, category: 'Beverages', isAvailable: true, image: '/images/coffee.jpg' },
      { _id: 'f3', name: 'Idli Sambar', price: 80, category: 'Morning Tiffin', isAvailable: true, image: '/images/idli.jpg' },
    ],
    pagination: { total: 3, page: 1, limit: 20, pages: 1 }
  }
};

const mockCategoriesData = {
  success: true,
  data: {
    count: 6,
    categories: [
      { _id: 'c1', name: 'Morning Tiffin', slug: 'morning-tiffin', displayOrder: 1, isActive: true },
      { _id: 'c2', name: 'Lunch Thalis & Meals', slug: 'lunch-thalis', displayOrder: 2, isActive: true },
      { _id: 'c3', name: 'Evening Tiffin & Snacks', slug: 'evening-snacks', displayOrder: 3, isActive: true },
      { _id: 'c4', name: 'Traditional Sweets', slug: 'traditional-sweets', displayOrder: 4, isActive: true },
      { _id: 'c5', name: 'Degree Kaapi & Drinks', slug: 'beverages-kaapi', displayOrder: 5, isActive: true },
      { _id: 'c6', name: 'Podis & Pickles', slug: 'podis-pickles', displayOrder: 6, isActive: true },
    ]
  }
};

const mockSalesData = {
  success: true,
  data: {
    bestSellers: [
      { name: 'Special Ghee Roast Masala Dosa', quantitySold: 42, revenueGenerated: 5460 },
      { name: 'Filter Coffee', quantitySold: 38, revenueGenerated: 1140 }
    ],
    dailyReport: [
      { date: '2025-11-25', orders: 12, sales: 1800, gst: 90, avgOrderValue: 150 },
      { date: '2025-11-26', orders: 15, sales: 2250, gst: 112, avgOrderValue: 150 },
      { date: '2025-11-27', orders: 18, sales: 2700, gst: 135, avgOrderValue: 150 },
      { date: '2025-11-28', orders: 20, sales: 3000, gst: 150, avgOrderValue: 150 },
      { date: '2025-11-29', orders: 22, sales: 3300, gst: 165, avgOrderValue: 150 },
      { date: '2025-11-30', orders: 25, sales: 3750, gst: 187, avgOrderValue: 150 },
    ]
  }
};

const mockCustomersData = {
  success: true,
  data: {
    customers: [
      { _id: 'cust1', name: 'Karthik Sundaram', email: 'karthik@example.com', phone: '9876543210', totalOrders: 12, totalSpent: 3600, isActive: true, createdAt: '2025-01-15T00:00:00.000Z' },
      { _id: 'cust2', name: 'Priya Sharma', email: 'priya@example.com', phone: '9876543211', totalOrders: 8, totalSpent: 2400, isActive: true, createdAt: '2025-02-20T00:00:00.000Z' },
    ],
    pagination: { total: 2, page: 1, limit: 20, pages: 1 }
  }
};

async function setupPage(page, route) {
  // Set routes BEFORE navigation so no request ever reaches the real API
  await page.route('**/api/v1/admin/dashboard', async (r) => {
    await r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(mockDashboardData) });
  });
  await page.route('**/api/v1/admin/orders**', async (r) => {
    await r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(mockOrdersData) });
  });
  await page.route('**/api/v1/foods**', async (r) => {
    await r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(mockMenuData) });
  });
  await page.route('**/api/v1/categories**', async (r) => {
    await r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(mockCategoriesData) });
  });
  await page.route('**/api/v1/admin/reports/sales**', async (r) => {
    await r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(mockSalesData) });
  });
  await page.route('**/api/v1/admin/customers**', async (r) => {
    await r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(mockCustomersData) });
  });
  // Block production API calls
  await page.route('**moorthi-cafe-api.onrender.com/**', async (r) => {
    await r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: false, message: 'blocked-test-mock' }) });
  });

  if (route.path === '/admin/login') {
    await page.goto(route.path, { waitUntil: 'domcontentloaded', timeout: 60000 });
    // Wait for the login form to be visible
    await page.waitForSelector('input[name="identifier"]', { timeout: 30000 });
    await page.waitForSelector('input[name="password"]', { timeout: 30000 });
    await page.waitForTimeout(800); // Allow animations/rendering to settle
    return;
  }

  await page.goto(route.path, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.evaluate(() => localStorage.setItem('moorthi_token', 'valid-test-admin-jwt'));

  await page.reload({ waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForLoadState('domcontentloaded');
  // Wait for the main content area to be rendered
  await page.waitForSelector('.stitch-main-content', { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(800); // Allow animations/rendering to settle
}

test.describe('Visual QA: Admin Pages at 5 Viewports', () => {
  test.beforeAll(() => {
    if (!fs.existsSync(artifactsDir)) {
      fs.mkdirSync(artifactsDir, { recursive: true });
    }
  });

  for (const route of ADMIN_ROUTES) {
    test(`${route.title} - all viewports`, async ({ page }) => {
      test.setTimeout(180000); // 3 minutes per test (7 routes * 5 viewports each)
      for (const vp of VIEWPORTS) {
        await page.setViewportSize({ width: vp.width, height: vp.height });
        await setupPage(page, route);

        const filename = `${route.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${vp.name}.png`;
        await page.screenshot({
          path: path.join(artifactsDir, filename),
          fullPage: true
        });
        console.log(`[Visual QA] Captured: ${filename} (${vp.width}x${vp.height})`);
      }
    });
  }
});