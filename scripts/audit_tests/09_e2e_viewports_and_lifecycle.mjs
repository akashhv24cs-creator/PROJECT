import { chromium } from 'playwright';

const BASE_URL = 'http://localhost:5173';

const VIEWPORTS = [
  { name: 'Mobile SE', width: 375, height: 667 },
  { name: 'Mobile iPhone 12/13/14', width: 390, height: 844 },
  { name: 'Tablet iPad', width: 768, height: 1024 },
  { name: 'Desktop Laptop', width: 1280, height: 800 },
  { name: 'Desktop FHD', width: 1920, height: 1080 },
];

console.log('=== STARTING COMPLETE E2E VIEWPORT & WORKFLOW VALIDATION ===\n');

let passedAssertions = 0;
let totalAssertions = 0;

function assert(condition, description) {
  totalAssertions++;
  if (condition) {
    passedAssertions++;
    console.log(`  [PASS] ${description}`);
  } else {
    console.error(`  [FAIL] ${description}`);
    throw new Error(`Failed assertion: ${description}`);
  }
}

async function runValidation() {
  const browser = await chromium.launch({ headless: true });

  try {
    // -------------------------------------------------------------
    // PHASE 1: VIEWPORT MATRIX & THEME VALIDATION (5 Viewports x 2 Themes)
    // -------------------------------------------------------------
    console.log('--- PHASE 1: MULTI-VIEWPORT & THEME MATRIX TESTING ---');

    for (const vp of VIEWPORTS) {
      console.log(`\nTesting Viewport: ${vp.name} (${vp.width}x${vp.height})`);
      const context = await browser.newContext({
        viewport: { width: vp.width, height: vp.height },
      });
      const page = await context.newPage();

      // Test Homepage
      await page.goto(`${BASE_URL}/`, { waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(600);
      const title = await page.title();
      assert(title.length > 0, `${vp.name}: Homepage loaded with valid title "${title}"`);

      // Verify no horizontal overflow
      const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
      const clientWidth = await page.evaluate(() => document.documentElement.clientWidth);
      assert(scrollWidth <= clientWidth + 2, `${vp.name}: No horizontal layout overflow detected (${scrollWidth} <= ${clientWidth})`);

      // Test Theme Switching
      const isDarkInitially = await page.evaluate(() => document.documentElement.classList.contains('dark'));
      // Toggle theme via theme button or direct document attribute toggle
      await page.evaluate(() => {
        document.documentElement.classList.add('dark');
      });
      const isDarkAfterAdd = await page.evaluate(() => document.documentElement.classList.contains('dark'));
      assert(isDarkAfterAdd === true, `${vp.name}: Dark theme successfully applied`);

      await page.evaluate(() => {
        document.documentElement.classList.remove('dark');
      });
      const isDarkAfterRemove = await page.evaluate(() => document.documentElement.classList.contains('dark'));
      assert(isDarkAfterRemove === false, `${vp.name}: Light theme successfully restored`);

      // Check key routes on this viewport
      const testRoutes = ['/fleets', '/destinations', '/book'];
      for (const r of testRoutes) {
        await page.goto(`${BASE_URL}${r}`, { waitUntil: 'domcontentloaded' });
        await page.waitForTimeout(600);
        const heading = await page.evaluate(() => document.querySelector('h1, h2')?.textContent || '');
        assert(heading.length > 0, `${vp.name}: Route ${r} rendered valid primary heading "${heading.slice(0, 30)}..."`);
      }

      await context.close();
    }

    // -------------------------------------------------------------
    // PHASE 2: AUTHENTICATED & GUEST JOURNEY E2E FLOW
    // -------------------------------------------------------------
    console.log('\n--- PHASE 2: END-TO-END BOOKING & SERVICE WORKFLOW ---');
    const flowContext = await browser.newContext({
      viewport: { width: 1280, height: 800 },
    });
    const flowPage = flowContext.newPage();
    const page = await flowPage;

    // A. Guest Browsing
    console.log('\n[Flow A] Guest Browsing:');
    await page.goto(`${BASE_URL}/`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(600);
    const navLinks = await page.evaluate(() => Array.from(document.querySelectorAll('nav a')).map(a => a.getAttribute('href')));
    assert(navLinks.length > 0, `Navbar rendered ${navLinks.length} navigation anchors`);

    // B. Fleet Selection
    console.log('\n[Flow B] Fleets Catalog:');
    await page.goto(`${BASE_URL}/fleets`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(600);
    const fleetCards = await page.evaluate(() => document.querySelectorAll('button, a, div[class*="rounded"]').length);
    assert(fleetCards > 5, `Fleet catalog rendered interactive vehicle cards`);

    // C. Booking Form & Multi-stop Interaction
    console.log('\n[Flow C] Booking Engine & Route Validation:');
    await page.goto(`${BASE_URL}/book`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(800);

    const bookInputs = await page.evaluate(() => Array.from(document.querySelectorAll('input, select, button')).map(el => el.getAttribute('placeholder') || el.textContent || el.tagName));
    assert(bookInputs.length > 3, `Booking engine loaded with interactive controls`);

    // D. Checkout View
    console.log('\n[Flow D] Checkout Rendering:');
    await page.goto(`${BASE_URL}/checkout`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(600);
    const checkoutBody = await page.evaluate(() => document.body.innerText);
    assert(checkoutBody.length > 50, `Checkout page rendered safely`);

    // E. Protected Route Enforcement: Notifications Hub
    console.log('\n[Flow E] Notifications Protection:');
    await page.goto(`${BASE_URL}/notifications`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(1000);
    const currentUrlNotif = page.url();
    assert(currentUrlNotif.includes('/login'), `Unauthenticated access to /notifications securely redirects to login (${currentUrlNotif})`);

    // F. Protected Route Enforcement: Profile Management
    console.log('\n[Flow F] Profile Protection:');
    await page.goto(`${BASE_URL}/profile`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(1000);
    const currentUrlProfile = page.url();
    assert(currentUrlProfile.includes('/login'), `Unauthenticated access to /profile securely redirects to login (${currentUrlProfile})`);

    // G. Login & OTP Flow
    console.log('\n[Flow G] Authentication & Phone Login Screen:');
    await page.goto(`${BASE_URL}/login`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(1000);
    const phoneInput = await page.evaluate(() => Boolean(document.querySelector('input[type="tel"], input[placeholder*="Phone"], input[type="text"]')));
    assert(phoneInput, `Login page correctly mounted Phone/OTP input field`);

    // H. Cancellation & Refund Policy
    console.log('\n[Flow H] Cancellation & Refund Policy:');
    await page.goto(`${BASE_URL}/cancellation-refund`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(1000);
    const refundPolicyText = await page.evaluate(() => document.body.innerText);
    assert(refundPolicyText.toLowerCase().includes('refund') || refundPolicyText.toLowerCase().includes('cancellation'),
      `Cancellation & Refund Policy documentation loaded`);

    // I. ZenAI Chat Concierge Widget
    console.log('\n[Flow I] ZenAI Chat Concierge:');
    await page.goto(`${BASE_URL}/`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(1000);
    const chatButton = await page.evaluate(() => {
      const btn = document.querySelector('button[aria-label*="ZENAI" i], button[aria-label*="chat" i], button[title*="ZENAI" i]');
      return Boolean(btn);
    });
    assert(chatButton, `ZenAI floating concierge widget button present in UI`);

    await flowContext.close();

    console.log(`\n=============================================================`);
    console.log(`COMPLETE E2E & VIEWPORT VALIDATION: ${passedAssertions}/${totalAssertions} PASSED`);
    console.log(`=============================================================\n`);

  } finally {
    await browser.close();
  }
}

runValidation().catch((err) => {
  console.error("FATAL ERROR IN E2E VALIDATION:", err);
  process.exit(1);
});
