const fs = require('fs');
const path = require('path');
const assert = require('assert');

console.log('=== ZENERA TRIPS FOOTER REVIEW & ACCURACY AUDIT ===\n');

const projectRoot = path.resolve(__dirname, '..');
const footerPath = path.join(projectRoot, 'Footer.jsx');
const appPath = path.join(projectRoot, 'App.jsx');

assert(fs.existsSync(footerPath), 'Footer.jsx must exist');
assert(fs.existsSync(appPath), 'App.jsx must exist');

const footerContent = fs.readFileSync(footerPath, 'utf8');
const appContent = fs.readFileSync(appPath, 'utf8');

// 1. Audit Section A: Brand Information
console.log('[TEST 1: Brand Information & Verified Trust Badges]');
assert(footerContent.includes('Zenera Trips'), 'Footer must contain brand name Zenera Trips');
assert(footerContent.includes('/favicon.svg'), 'Footer must include Zenera Trips logo');
assert(footerContent.includes('outstation cabs'), 'Footer description must mention outstation cabs');
assert(footerContent.includes('tempo travellers'), 'Footer description must mention tempo travellers');
assert(footerContent.includes('holiday tour packages'), 'Footer description must mention tour packages');
assert(footerContent.includes('24/7 Roadside Assistance'), 'Must include 24/7 Roadside Assistance badge');
assert(footerContent.includes('100% Verified Drivers'), 'Must include 100% Verified Drivers badge');
console.log('✓ Brand information & verified trust badges: PASS');

// 2. Audit Section B: Quick Navigation Routes
console.log('\n[TEST 2: Quick Navigation Links]');
const quickLinks = [
  { text: 'Home', to: '/' },
  { text: 'Our Services', to: '/fleets' },
  { text: 'Fleet & Vehicles', to: '/fleets' },
  { text: 'Destinations', to: '/destinations' },
  { text: 'Tour Packages', to: '/packages' },
  { text: 'My Bookings', to: '/bookings' },
];

for (const link of quickLinks) {
  const linkRegex = new RegExp(`to="${link.to.replace('/', '\\/')}"`);
  assert(linkRegex.test(footerContent), `Footer must have navigation Link to ${link.to}`);
  // Check if route exists in App.jsx
  const appRouteRegex = new RegExp(`path="${link.to.replace('/', '\\/')}"`);
  assert(appRouteRegex.test(appContent), `Route ${link.to} must be registered in App.jsx`);
  console.log(`✓ Navigation link to ${link.to} verified in App.jsx`);
}

// 3. Audit Section C: Services Routes
console.log('\n[TEST 3: Services Links]');
const serviceLinks = [
  'Outstation Cab Booking',
  'Tempo Traveller Booking',
  'Curated Tour Packages',
  'Custom Round-Trip Itineraries',
  'Pilgrimage & Weekend Getaways'
];

for (const svc of serviceLinks) {
  assert(footerContent.includes(svc), `Footer must display service: ${svc}`);
  console.log(`✓ Service ${svc} verified`);
}

// 4. Audit Section D: Contact & Support (Official 9353739983 and International WhatsApp)
console.log('\n[TEST 4: Contact Details & Official Support Phone]');
assert(footerContent.includes('tel:9353739983'), 'Must have clickable tel:9353739983');
assert(footerContent.includes('93537 39983') || footerContent.includes('9353739983'), 'Must display official number 9353739983');
assert(footerContent.includes('https://wa.me/919353739983') || footerContent.includes('LINKS.whatsapp'), 'WhatsApp link must use international format');
assert(footerContent.includes('Bangalore, Karnataka, India'), 'Must display verified business location');
console.log('✓ Contact & Support details verified: PASS');

// 5. Audit Legal Information Routes
console.log('\n[TEST 5: Legal Information Links]');
const legalRoutes = [
  '/terms',
  '/privacy',
  '/refund-policy',
  '/cancellation-policy'
];

for (const route of legalRoutes) {
  assert(footerContent.includes(route), `Footer must have Link to ${route}`);
  const appRouteRegex = new RegExp(`path="${route.replace('/', '\\/')}"`);
  assert(appRouteRegex.test(appContent), `App.jsx must declare route for ${route}`);
  console.log(`✓ Legal route ${route} declared in App.jsx`);
}

// Ensure no broken dead hash anchors remain
assert(!footerContent.includes('href="#terms"'), 'No broken #terms anchor allowed');
assert(!footerContent.includes('href="#privacy"'), 'No broken #privacy anchor allowed');
assert(!footerContent.includes('href="#refund"'), 'No broken #refund anchor allowed');
console.log('✓ All dead anchor links removed: PASS');

// 6. Dynamic Year Audit
console.log('\n[TEST 6: Dynamic Copyright Year]');
assert(footerContent.includes('new Date().getFullYear()') || footerContent.includes('currentYear'), 'Footer must dynamically compute current year');
console.log('✓ Dynamic copyright year: PASS');

console.log('\n======================================================');
console.log('ALL FOOTER AUDIT & VERIFICATION CHECKS PASSED (100%)');
console.log('======================================================');

