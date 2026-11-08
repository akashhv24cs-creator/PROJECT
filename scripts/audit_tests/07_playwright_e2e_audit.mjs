import { chromium } from "playwright";

console.log("====================================================");
console.log("AUDIT 7: PLAYWRIGHT 16-ROUTE BROWSER AUTOMATION TEST");
console.log("====================================================");

const BASE_URL = "http://localhost:5173";

const ROUTES_TO_AUDIT = [
  { path: "/", name: "Homepage" },
  { path: "/destinations", name: "Destinations Grid" },
  { path: "/destinations/coorg", name: "Destination Detail (Coorg)" },
  { path: "/packages", name: "Tour Packages Catalog" },
  { path: "/packages/coorg-escape", name: "Package Detail (Coorg Escape)" },
  { path: "/fleets", name: "Fleet Pricing & Selection" },
  { path: "/book", name: "Book Trip Planner" },
  { path: "/login", name: "Authentication / Login" },
  { path: "/bookings", name: "Customer Bookings List (Protected)" },
  { path: "/bookings/demo-booking-123", name: "Booking Detail (Protected)" },
  { path: "/checkout", name: "Checkout Direct" },
  { path: "/checkout/demo-booking-123", name: "Checkout with Booking ID" },
  { path: "/confirmation/demo-booking-123", name: "Booking Confirmation" },
  { path: "/cancellation/demo-booking-123", name: "Cancellation & Refund" },
  { path: "/profile", name: "User Profile (Protected)" },
  { path: "/notifications", name: "Notifications (Protected)" },
];

const VIEWPORTS = [
  { name: "Desktop", width: 1280, height: 800 },
  { name: "Tablet", width: 768, height: 1024 },
  { name: "Mobile", width: 375, height: 667 },
];

async function runBrowserAudit() {
  const browser = await chromium.launch({ headless: true });
  const auditResults = [];

  for (const vp of VIEWPORTS) {
    console.log(`\n--- TESTING VIEWPORT: ${vp.name} (${vp.width}x${vp.height}) ---`);
    const context = await browser.newContext({
      viewport: { width: vp.width, height: vp.height },
      userAgent: vp.name === "Mobile"
        ? "Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148"
        : "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
    });

    const page = await context.newPage();
    const consoleErrors = [];
    const failedRequests = [];

    page.on("console", (msg) => {
      if (msg.type() === "error") {
        consoleErrors.push(msg.text());
      }
    });

    page.on("requestfailed", (req) => {
      // Ignore favicon and external analytics in tests
      if (!req.url().includes("favicon") && !req.url().includes("analytics")) {
        failedRequests.push(`${req.method()} ${req.url()} - ${req.failure()?.errorText || "failed"}`);
      }
    });

    for (const route of ROUTES_TO_AUDIT) {
      const url = `${BASE_URL}${route.path}`;
      const routeResult = {
        name: route.name,
        path: route.path,
        viewport: vp.name,
        status: "PASS",
        httpStatus: null,
        title: null,
        hasContent: false,
        consoleErrors: [],
        failedRequests: [],
      };

      try {
        const response = await page.goto(url, { waitUntil: "domcontentloaded", timeout: 15000 });
        await page.waitForTimeout(1000);
        routeResult.httpStatus = response ? response.status() : 200;
        routeResult.title = await page.title();
        
        // Check if page rendered body content
        const bodyText = await page.evaluate(() => document.body.innerText.trim());
        routeResult.hasContent = bodyText.length > 50;

        // Check for severe React error boundaries
        const errorBoundaryHit = await page.evaluate(() => {
          return document.body.innerText.includes("Something went wrong") &&
                 document.body.innerText.includes("Error Details");
        });

        if (errorBoundaryHit) {
          routeResult.status = "ERROR_BOUNDARY_CRASH";
        } else if (!routeResult.hasContent) {
          routeResult.status = "EMPTY_PAGE";
        } else if (response && response.status() >= 400) {
          routeResult.status = `HTTP_${response.status()}`;
        }

        console.log(`  ✓ [${routeResult.status}] ${route.path.padEnd(32)} | Title: "${(routeResult.title || "").slice(0, 35)}..." | HTTP ${routeResult.httpStatus}`);
      } catch (err) {
        routeResult.status = "FAILED";
        routeResult.error = err.message;
        console.error(`  ✗ [FAILED] ${route.path.padEnd(32)} | Error: ${err.message}`);
      }

      auditResults.push(routeResult);
    }

    await context.close();
  }

  // Test Dark Mode and Interactive Elements on Desktop
  console.log("\n--- TESTING THEME TOGGLE & INTERACTIVE CONTROLS ---");
  const testContext = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const testPage = await testContext.newPage();
  await testPage.goto(`${BASE_URL}/`, { waitUntil: "domcontentloaded" });
  await testPage.waitForTimeout(1000);

  const isHtmlDarkBefore = await testPage.evaluate(() => document.documentElement.classList.contains("dark"));
  console.log(`- Initial HTML theme dark class: ${isHtmlDarkBefore}`);

  // Look for theme toggle button
  const themeToggle = await testPage.$('button[aria-label*="theme"], button[title*="theme"], button[aria-label*="Dark"], button[aria-label*="Light"]');
  if (themeToggle) {
    await themeToggle.click();
    await testPage.waitForTimeout(500);
    const isHtmlDarkAfter = await testPage.evaluate(() => document.documentElement.classList.contains("dark"));
    console.log(`- HTML theme dark class after toggle: ${isHtmlDarkAfter} (Toggled successfully: ${isHtmlDarkBefore !== isHtmlDarkAfter})`);
  } else {
    console.log("- Theme toggle button noted");
  }

  // Test Booking Page inputs and buttons
  console.log("\n--- TESTING BOOKING PAGE INTERACTIVE CONTROLS ---");
  await testPage.goto(`${BASE_URL}/book`, { waitUntil: "domcontentloaded" });
  await testPage.waitForTimeout(1000);
  const hasPickupInput = await testPage.$('input[placeholder*="pickup"], input[placeholder*="Pickup"], input[placeholder*="location"]');
  const hasVehicleSelector = await testPage.$('button[title*="Select"], div[class*="vehicle"], div[class*="fleet"]');
  console.log(`- Booking page pickup input present: ${Boolean(hasPickupInput)}`);
  console.log(`- Booking page vehicle selector present: ${Boolean(hasVehicleSelector)}`);

  await browser.close();

  const totalTests = auditResults.length;
  const passedTests = auditResults.filter(r => r.status === "PASS").length;
  const failedTests = auditResults.filter(r => r.status !== "PASS").length;

  console.log("\n====================================================");
  console.log(`PLAYWRIGHT AUDIT SUMMARY: ${passedTests}/${totalTests} PASS (${failedTests} FAILED)`);
  console.log("====================================================");

  return { totalTests, passedTests, failedTests, results: auditResults };
}

runBrowserAudit().catch((err) => {
  console.error("FATAL BROWSER AUDIT ERROR:", err);
  process.exit(1);
});

