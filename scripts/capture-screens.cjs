/**
 * Loads the built extension in Chromium, clicks through every screen, saves screenshots
 * to docs/screens/, and fails on console errors (including CSP violations).
 * It also switches to English and checks that no Korean text is left on any screen.
 *
 * Needs Playwright with a Chromium build (not a project dependency on purpose).
 * Usage: npm run build && node scripts/capture-screens.cjs
 */
const { chromium } = require('playwright');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const EXT = path.resolve(__dirname, '../.output/chrome-mv3');
const OUT = path.resolve(__dirname, '../docs/screens');
const DEMO_PASSWORD = 'demo1234';
const HANGUL = /[가-힣]/;

const errors = [];
const leftovers = [];
let lang = 'ko';

async function main() {
  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(path.join(OUT, 'ko'), { recursive: true });
  fs.mkdirSync(path.join(OUT, 'en'), { recursive: true });

  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'demo-wallet-'));
  const ctx = await chromium.launchPersistentContext(profile, {
    // Extensions need the full Chromium build ("new" headless), not the headless shell.
    channel: 'chromium',
    headless: true,
    locale: 'ko-KR',
    deviceScaleFactor: 2,
    args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`],
  });
  let [sw] = ctx.serviceWorkers();
  if (!sw) sw = await ctx.waitForEvent('serviceworker');
  const base = `chrome-extension://${new URL(sw.url()).host}`;

  const watch = (page, label) => {
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(`[${label}] ${msg.text()}`);
    });
    page.on('pageerror', (err) => errors.push(`[${label}] ${err.message}`));
  };

  // ------------------------------------------------------------------ onboarding
  const ob = await ctx.newPage();
  watch(ob, 'onboarding');
  await ob.setViewportSize({ width: 960, height: 860 });
  await onboarding(ob, base);

  // ------------------------------------------------------------------ popup
  const pp = await ctx.newPage();
  watch(pp, 'popup');
  await pp.setViewportSize({ width: 360, height: 600 });
  await popup(pp, base);

  // ------------------------------------------------------------------ English pass
  lang = 'en';
  await setLanguageEnglish(pp);
  await englishPass(pp, ob, base);

  await ctx.close();

  console.log(`Screenshots: ${path.relative(process.cwd(), OUT)}`);
  if (leftovers.length) {
    console.error(`✖ Korean text left in English mode:\n  ${leftovers.join('\n  ')}`);
  }
  if (errors.length) {
    console.error(`✖ Console errors:\n  ${errors.join('\n  ')}`);
  }
  if (leftovers.length || errors.length) process.exit(1);
  console.log('✔ All screens visited without console errors; English mode has no Korean text.');
}

// ---------------------------------------------------------------------------- helpers

const FULL_CSS =
  'body.popup{height:auto!important;overflow:visible!important}' +
  'body.popup .h-full{height:auto!important}' +
  'body.popup main{overflow:visible!important;flex:none!important}' +
  'body.popup .sticky{position:static!important}';

async function shot(page, name, { full = false } = {}) {
  await page.waitForTimeout(150);
  let style;
  if (full) style = await page.addStyleTag({ content: FULL_CSS });
  await page.screenshot({ path: path.join(OUT, lang, `${name}.png`), fullPage: full });
  if (style) await style.evaluate((el) => el.remove());
}

async function go(page, base, file, hash) {
  await page.goto(`${base}/${file}#${hash}`);
  await page.waitForLoadState('domcontentloaded');
}

/** In English mode, record any Korean text except the language name itself. */
async function checkNoKorean(page, where) {
  if (lang !== 'en') return;
  const text = await page.evaluate(() => document.body.innerText);
  const cleaned = text.replaceAll('한국어', '');
  if (HANGUL.test(cleaned)) {
    const line = cleaned.split('\n').find((l) => HANGUL.test(l));
    leftovers.push(`${where}: "${line}"`);
  }
}

// ---------------------------------------------------------------------------- flows

async function onboarding(ob, base) {
  await go(ob, base, 'onboarding.html', '/');
  await ob.getByTestId('onboarding-create').waitFor();
  await shot(ob, 'onboarding-01-start');

  await ob.getByTestId('onboarding-create').click();
  await ob.getByTestId('new-password').fill('password123');
  await ob.getByTestId('confirm-password').fill('password12');
  await ob.getByTestId('password-ack').check();
  await ob.getByTestId('password-next').click();
  await shot(ob, 'onboarding-02-password-mismatch');
  await ob.getByTestId('confirm-password').fill('password123');
  await ob.getByTestId('password-next').click();

  await ob.getByTestId('reveal-words').waitFor();
  await shot(ob, 'onboarding-03-phrase-hidden', { full: true });
  await ob.getByTestId('reveal-words').click();
  await shot(ob, 'onboarding-04-phrase-revealed', { full: true });
  await ob.getByTestId('phrase-ack').check();
  await ob.getByTestId('phrase-next').click();

  await ob.getByTestId('verify-submit').waitFor();
  await shot(ob, 'onboarding-05-verify');
  await ob.getByTestId('verify-3-river').click();
  await ob.getByTestId('verify-7-real').click();
  await ob.getByTestId('verify-11-fake').click();
  await ob.getByTestId('verify-submit').click();
  await ob.getByRole('alert').waitFor();
  await shot(ob, 'onboarding-06-verify-wrong');
  await ob.getByTestId('verify-3-phrase').click();
  await ob.getByTestId('verify-7-real').click();
  await ob.getByTestId('verify-11-fake').click();
  await ob.getByTestId('verify-submit').click();
  await ob.getByTestId('onboarding-done').waitFor();
  await shot(ob, 'onboarding-07-created');

  await go(ob, base, 'onboarding.html', '/import');
  await ob.getByTestId('phrase-inputs').waitFor();
  await shot(ob, 'onboarding-08-import-empty', { full: true });
  await ob.getByTestId('fill-demo').click();
  await shot(ob, 'onboarding-09-import-filled-masked', { full: true });
  await ob.getByTestId('phrase-input-next').click();
  await ob.getByTestId('new-password').waitFor();
  await shot(ob, 'onboarding-10-import-password');
  await ob.getByTestId('new-password').fill('password123');
  await ob.getByTestId('confirm-password').fill('password123');
  await ob.getByTestId('password-ack').check();
  await ob.getByTestId('password-next').click();
  await ob.getByTestId('onboarding-done').waitFor();
  await shot(ob, 'onboarding-11-imported');
}

async function unlock(pp) {
  await pp.getByTestId('unlock-password').fill(DEMO_PASSWORD);
  await pp.getByTestId('unlock-submit').click();
}

async function openDevRequest(pp, base, kind) {
  await go(pp, base, 'popup.html', '/dev');
  await pp.getByTestId(`dev-${kind}`).click();
  await pp.locator('[data-testid^="approval-"]').waitFor();
}

async function popup(pp, base) {
  await go(pp, base, 'popup.html', '/');
  await pp.getByTestId('unlock-password').waitFor();
  await shot(pp, 'popup-01-unlock');
  await pp.getByTestId('unlock-password').fill('wrong-password');
  await pp.getByTestId('unlock-submit').click();
  await pp.getByRole('alert').waitFor();
  await shot(pp, 'popup-02-unlock-wrong');
  await unlock(pp);

  await pp.getByTestId('total-balance').waitFor();
  await shot(pp, 'popup-03-home-tokens');
  await pp.getByTestId('tab-activity').click();
  await pp.getByText('0x0f06').first().waitFor();
  await shot(pp, 'popup-04-home-activity');

  await pp.getByTestId('account-switcher').click();
  await shot(pp, 'popup-05-account-switch');
  await pp.getByTestId('account-list').getByText('계정 3').click();
  await pp.getByTestId('tab-tokens').click();
  await pp.getByText('토큰이 없습니다').waitFor();
  await shot(pp, 'popup-06-home-empty');
  await pp.getByTestId('account-switcher').click();
  await pp.getByTestId('account-list').getByText('계정 1').click();

  await pp.getByTestId('network-switcher').click();
  await shot(pp, 'popup-07-network-switch');
  await pp.getByTestId('network-list').getByText('Ethereum').click();
  await pp.getByTestId('total-balance').waitFor();

  await pp.getByTestId('go-receive').click();
  await pp.getByRole('img').waitFor();
  await shot(pp, 'popup-08-receive');

  await go(pp, base, 'popup.html', '/send');
  await pp.getByTestId('send-review').waitFor();
  await shot(pp, 'popup-09-send-form');
  await pp.getByTestId('send-review').click();
  await shot(pp, 'popup-10-send-invalid');
  await pp.getByTestId('send-to').fill('0x0f06a68f5a405cc6e148130baf9a17b8f551c19f');
  await pp.getByTestId('send-amount').fill('0.1');
  await pp.getByTestId('send-review').click();
  await pp.getByTestId('transaction-review').waitFor();
  await shot(pp, 'popup-11-send-confirm', { full: true });
  await pp.getByTestId('approve').click();
  await pp.getByTestId('send-pending').waitFor();
  await shot(pp, 'popup-12-send-pending');
  await pp.getByTestId('send-success').waitFor({ timeout: 10_000 });
  await shot(pp, 'popup-13-send-success');

  await go(pp, base, 'popup.html', '/dev');
  await pp.getByTestId('dev-fail-send').waitFor();
  await shot(pp, 'popup-14-dev', { full: true });
  await pp.getByTestId('dev-fail-send').click();
  await go(pp, base, 'popup.html', '/send');
  await pp.getByTestId('send-to').fill('0x0f06a68f5a405cc6e148130baf9a17b8f551c19f');
  await pp.getByTestId('send-amount').fill('0.1');
  await pp.getByTestId('send-review').click();
  await pp.getByTestId('approve').click();
  await pp.getByTestId('send-failed').waitFor({ timeout: 10_000 });
  await shot(pp, 'popup-15-send-failed');

  // Loading and error states.
  await go(pp, base, 'popup.html', '/dev');
  await pp.getByTestId('dev-latency-3000').click();
  await go(pp, base, 'popup.html', '/home');
  await pp.waitForTimeout(300);
  await shot(pp, 'popup-16-loading');
  await go(pp, base, 'popup.html', '/dev');
  await pp.getByTestId('dev-latency-0').click({ timeout: 10_000 });
  await pp.getByTestId('dev-fail-loads').click();
  await go(pp, base, 'popup.html', '/home');
  await pp.getByRole('alert').first().waitFor();
  await shot(pp, 'popup-17-error');
  await go(pp, base, 'popup.html', '/dev');
  await pp.getByTestId('dev-fail-loads').click();

  // Approval screens.
  const kinds = [
    ['01', 'nativeTransfer'],
    ['02', 'tokenApprovalLimited'],
    ['03', 'tokenApprovalUnlimited'],
    ['04', 'nftApprovalForAll'],
    ['05', 'permit'],
    ['06', 'undecodable'],
    ['07', 'loginMessage'],
    ['08', 'connect'],
    ['09', 'plainMessage'],
    ['10', 'typedDataGeneric'],
    ['11', 'addChain'],
    ['12', 'switchChain'],
  ];
  for (const [n, kind] of kinds) {
    await openDevRequest(pp, base, kind);
    await shot(pp, `approval-${n}-${kind}`, { full: true });
    if (kind === 'tokenApprovalUnlimited' || kind === 'undecodable' || kind === 'permit') {
      await pp.getByTestId('approve').click();
      await pp.getByTestId('warning-confirm').waitFor();
      await shot(pp, `approval-${n}-${kind}-confirm`);
      await pp.getByTestId('warning-ack').check();
      await shot(pp, `approval-${n}-${kind}-confirm-checked`);
      await pp.keyboard.press('Escape');
    }
    await pp.getByTestId('reject').click();
    await pp.getByText('처리할 요청이 없습니다').first().waitFor();
  }
  await shot(pp, 'approval-13-empty');

  await go(pp, base, 'popup.html', '/dev');
  await pp.getByTestId('dev-batch').click();
  await pp.getByTestId('queue-position').waitFor();
  await shot(pp, 'approval-14-queue-1-of-3');
  await pp.getByTestId('approve').click();
  await pp.getByText('3개 중 2번째').waitFor();
  await shot(pp, 'approval-15-queue-2-of-3');
  await pp.getByText('모두 거부').click();
  await pp.getByText('처리할 요청이 없습니다').first().waitFor();

  // Settings.
  await go(pp, base, 'popup.html', '/settings');
  await pp.getByTestId('settings-sites').waitFor();
  await shot(pp, 'settings-01-main');
  await pp.getByTestId('settings-sites').click();
  await pp.getByTestId('site-list').waitFor();
  await shot(pp, 'settings-02-sites', { full: true });
  await pp.getByRole('button', { name: '연결 끊기' }).first().click();
  await shot(pp, 'settings-03-disconnect-confirm');
  await pp.getByRole('dialog').getByRole('button', { name: '연결 끊기' }).click();
  await pp.getByRole('dialog').waitFor({ state: 'detached' });
  await go(pp, base, 'popup.html', '/settings/networks');
  await pp.getByTestId('network-add').waitFor();
  await shot(pp, 'settings-04-networks', { full: true });
  await pp.getByTestId('network-add').click();
  await pp.getByRole('button', { name: '저장' }).click();
  await shot(pp, 'settings-05-add-network-invalid', { full: true });
  await go(pp, base, 'popup.html', '/settings/auto-lock');
  await pp.getByRole('radiogroup').waitFor();
  await shot(pp, 'settings-06-auto-lock');
  await go(pp, base, 'popup.html', '/settings/language');
  await shot(pp, 'settings-07-language');
  await go(pp, base, 'popup.html', '/settings/recovery');
  await pp.getByTestId('reveal-password').waitFor();
  await shot(pp, 'settings-08-recovery-password');
  await pp.getByTestId('reveal-password').fill(DEMO_PASSWORD);
  await pp.getByTestId('reveal-submit').click();
  await pp.getByTestId('reveal-words').click();
  await shot(pp, 'settings-09-recovery-revealed', { full: true });

  // Welcome (no wallet), then restore a wallet.
  await go(pp, base, 'popup.html', '/dev');
  await pp.getByTestId('dev-reset-empty').click();
  await go(pp, base, 'popup.html', '/');
  await pp.getByTestId('welcome-start').waitFor();
  await shot(pp, 'popup-00-welcome');
  await go(pp, base, 'popup.html', '/dev');
  await pp.getByTestId('dev-reset-fresh').click();
  await go(pp, base, 'popup.html', '/');
  await unlock(pp);
  await pp.getByTestId('total-balance').waitFor();
}

async function setLanguageEnglish(pp) {
  await pp.getByTestId('settings-language').waitFor({ state: 'detached' }).catch(() => {});
  await pp.evaluate(() => (window.location.hash = '/settings/language'));
  await pp.getByRole('radio', { name: 'English' }).click();
  await pp.getByText('Changes the language of every screen.').waitFor();
}

async function englishPass(pp, ob, base) {
  const popupRoutes = [
    ['/home', 'popup-03-home-tokens'],
    ['/receive', 'popup-08-receive'],
    ['/send', null],
    ['/settings', 'settings-01-main'],
    ['/settings/sites', null],
    ['/settings/networks', null],
    ['/settings/networks/add', null],
    ['/settings/auto-lock', null],
    ['/settings/language', null],
    ['/settings/recovery', null],
    ['/approval', null],
    ['/dev', null],
  ];
  for (const [route, name] of popupRoutes) {
    await go(pp, base, 'popup.html', route);
    await pp.waitForTimeout(600);
    await checkNoKorean(pp, `popup ${route}`);
    if (name) await shot(pp, name);
  }
  await go(pp, base, 'popup.html', '/home');
  await pp.getByTestId('tab-activity').click();
  await pp.waitForTimeout(400);
  await checkNoKorean(pp, 'popup /home activity');

  const kinds = [
    'nativeTransfer',
    'tokenApprovalLimited',
    'tokenApprovalUnlimited',
    'nftApprovalForAll',
    'permit',
    'undecodable',
    'loginMessage',
    'connect',
    'plainMessage',
    'typedDataGeneric',
    'addChain',
    'switchChain',
  ];
  for (const kind of kinds) {
    await openDevRequest(pp, base, kind);
    await checkNoKorean(pp, `approval ${kind}`);
    if (kind === 'tokenApprovalUnlimited' || kind === 'permit' || kind === 'undecodable') {
      await shot(pp, `approval-${kind}`, { full: true });
      await pp.getByTestId('approve').click();
      await pp.getByTestId('warning-confirm').waitFor();
      await checkNoKorean(pp, `approval ${kind} confirm`);
      await pp.keyboard.press('Escape');
    }
    await pp.getByTestId('reject').click();
    await pp.getByText('No pending requests').first().waitFor();
  }

  // Send flow states.
  await go(pp, base, 'popup.html', '/send');
  await pp.getByTestId('send-review').click();
  await checkNoKorean(pp, 'send invalid');
  await pp.getByTestId('send-to').fill('0x0f06a68f5a405cc6e148130baf9a17b8f551c19f');
  await pp.getByTestId('send-amount').fill('0.1');
  await pp.getByTestId('send-review').click();
  await pp.getByTestId('transaction-review').waitFor();
  await checkNoKorean(pp, 'send confirm');
  await pp.getByTestId('approve').click();
  await pp.getByTestId('send-success').waitFor({ timeout: 10_000 });
  await checkNoKorean(pp, 'send success');

  // Lock + unlock + welcome.
  await go(pp, base, 'popup.html', '/unlock');
  await checkNoKorean(pp, 'unlock');
  await shot(pp, 'popup-01-unlock');

  // Onboarding follows the saved language too (after a reload: it is a separate page).
  await go(ob, base, 'onboarding.html', '/');
  await ob.reload();
  await ob.getByTestId('onboarding-create').waitFor();
  await checkNoKorean(ob, 'onboarding start');
  await shot(ob, 'onboarding-01-start');
  await ob.getByTestId('onboarding-create').click();
  await checkNoKorean(ob, 'onboarding password');
  await go(ob, base, 'onboarding.html', '/import');
  await ob.getByTestId('phrase-inputs').waitFor();
  await checkNoKorean(ob, 'onboarding import');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
