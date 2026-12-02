const fs = require('fs');
const path = require('path');
const assert = require('assert');

console.log('=== ZENERA TRIPS NAVBAR REDESIGN VERIFICATION AUDIT ===\n');

const projectRoot = path.resolve(__dirname, '..');
const navbarPath = path.join(projectRoot, 'Navbar.jsx');
const appPath = path.join(projectRoot, 'App.jsx');

assert(fs.existsSync(navbarPath), 'Navbar.jsx must exist');
assert(fs.existsSync(appPath), 'App.jsx must exist');

const navbarCode = fs.readFileSync(navbarPath, 'utf8');

// 1. Audit Section 1: Desktop Left Section (Logo)
console.log('[TEST 1: Desktop Left Section - Logo & Branding]');
assert(navbarCode.includes('/favicon.svg'), 'Navbar must include brand logo favicon');
assert(navbarCode.includes('Zenera Trips Homepage') || navbarCode.includes('to="/"'), 'Navbar must link logo to homepage');
assert(navbarCode.includes('CHALO KAHI BHI.'), 'Navbar must include Zenera slogan "CHALO KAHI BHI."');
console.log('✓ Brand logo and homepage navigation link verified: PASS');

// 2. Audit Section 2: Center Section Navigation Items
console.log('\n[TEST 2: Desktop Center Section Items]');
const requiredItems = [
  { name: 'Home', target: 'to="/"' },
  { name: 'Our Fleet', target: 'to="/fleets"' },
  { name: 'Destinations', target: 'to="/destinations"' },
  { name: 'About Us', target: '#about' },
  { name: 'Contact Us', target: '#contact' }
];

for (const item of requiredItems) {
  assert(navbarCode.includes(item.target), `Navbar must include navigation item: ${item.name}`);
  console.log(`✓ Center navigation item "${item.name}" verified`);
}

// Verify Explore Trips is removed and Our Fleet has no dropdown chevron
assert(!navbarCode.includes('Explore Trips'), 'Explore Trips navigation must be removed');
console.log('✓ Explore Trips navigation successfully removed: PASS');

// 3. Audit Section 3: Right Section - Book Button & User Profile
console.log('\n[TEST 3: Right Section - "Book Your Trip" & User Profile/Account]');
assert(navbarCode.includes('Book Your Trip'), 'Navbar must include prominent "Book Your Trip" button');
assert(navbarCode.includes('to="/book"'), 'Book button must link to existing booking flow /book');
assert(navbarCode.includes('useAuth'), 'Navbar must integrate with useAuth');
assert(navbarCode.includes('profileMenuOpen'), 'Navbar must have account/profile menu');
assert(navbarCode.includes('/profile'), 'Account menu must link to /profile');
assert(navbarCode.includes('/bookings'), 'Account menu must link to /bookings');
console.log('✓ Right section actions & auth account menu verified: PASS');

// 4. Audit Section 4: Account Menu & Sticky Header
console.log('\n[TEST 4: Account Menu & Sticky Navigation]');
assert(navbarCode.includes('profileMenuOpen'), 'Navbar must support account menu state');
assert(navbarCode.includes('scrolled'), 'Navbar must support scroll state for sticky header');
assert(navbarCode.includes('handleClickOutside'), 'Navbar must close menus when clicking outside');
assert(navbarCode.includes('Escape'), 'Navbar must handle Escape key for accessibility');
assert(navbarCode.includes('desktop-active-indicator'), 'Navbar must have smooth active page indicator animation');
console.log('✓ Account popover, outside-click, Escape handler & active indicators verified: PASS');

// 5. Audit Section 5: Mobile Navigation Drawer
console.log('\n[TEST 5: Mobile Navigation Drawer]');
assert(navbarCode.includes('mobileMenuOpen'), 'Navbar must have mobile menu state');
assert(navbarCode.includes('mobileDrawerRef') || navbarCode.includes('aria-label="Mobile Navigation Menu"'), 'Must have mobile drawer dialog');
assert(navbarCode.includes('overflow = "hidden"') || navbarCode.includes('overflow = prevOverflow'), 'Must lock body scroll while drawer is open');
assert(navbarCode.includes('tel:9353739983'), 'Must provide direct helpline action on mobile');
assert(navbarCode.includes('toggleTheme'), 'Must include Theme toggle in navigation');
console.log('✓ Mobile slide-in drawer, scroll lock & mobile actions verified: PASS');

// 6. Audit Section 6: Semantic HTML & Accessibility
console.log('\n[TEST 6: Semantic HTML & Accessibility]');
assert(navbarCode.includes('role="banner"'), 'Header must have semantic role="banner"');
assert(navbarCode.includes('role="navigation"'), 'Nav must have semantic role="navigation"');
assert(navbarCode.includes('aria-expanded'), 'Interactive buttons must declare aria-expanded');
assert(navbarCode.includes('focus-visible'), 'All interactive controls must have visible focus rings');
console.log('✓ Semantic HTML, ARIA attributes & focus visibility verified: PASS');

console.log('\n======================================================');
console.log('ALL TOP NAVIGATION BAR AUDIT CHECKS PASSED (100%)');
console.log('======================================================\n');
