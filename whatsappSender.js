
require('dotenv').config();
const rawTemplate     = process.env.MESSAGE || '';
const templateMessage = rawTemplate.replace(/\\n/g, '\n');

const { google } = require('googleapis');
const { Client, LocalAuth } = require('whatsapp-web.js');
const qrcode               = require('qrcode-terminal');


function pause(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function getLeads() {
  const auth = new google.auth.JWT({
    email: process.env.GOOGLE_CLIENT_EMAIL,
    key: process.env.GOOGLE_PRIVATE_KEY.replace(/\\n/g, '\n'),
    scopes: ['https://www.googleapis.com/auth/spreadsheets.readonly']
  });
  await auth.authorize();

  const sheets = google.sheets({ version: 'v4', auth });
  const res = await sheets.spreadsheets.values.get({
    spreadsheetId: process.env.GOOGLE_SHEET_ID,
    range: 'Sheet1!A:B'
  });
  return (res.data.values || [])
    .slice(1)
    .map(([name, phone]) => ({ name: name.trim(), phone: phone.trim() }));
}

const client = new Client({
  authStrategy: new LocalAuth({ clientId: 'automation' }),
  puppeteer: {
    executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: false,
    args: ['--no-sandbox','--disable-setuid-sandbox']
  }
});


const inputSel   = 'div[role="textbox"][contenteditable="true"][aria-label="Type a message"]';
const sendBtnSel    = 'button[data-testid="compose-btn-send"]';
const invalidSel = 'div[data-testid="alert-phone-number-invalid"]';
const dismissBtnSel = 'div[data-testid="alert-phone-number-invalid"] button';

/**
 * Simulates a clipboard paste of multi-line text into WhatsApp’s input box.
 */
async function pasteMessage(page, text) {
  // wait for the input box to be visible
  await page.waitForSelector(inputSel, { visible: true });
  await page.focus(inputSel);

  // dispatch a real ClipboardEvent with our text
  await page.evaluate((selector, msg) => {
    const input = document.querySelector(selector);
    const dataTransfer = new DataTransfer();
    dataTransfer.setData('text/plain', msg);

    const pasteEvent = new ClipboardEvent('paste', {
      clipboardData: dataTransfer,
      bubbles: true
    });
    input.dispatchEvent(pasteEvent);
  }, inputSel, text);

  // give WhatsApp a moment to process the paste
  await pause(200);

}
// one‐time QR prompt
client.on('qr', qr => {
  console.log('❗ Scan this QR (one‐time)');
  qrcode.generate(qr, { small: true });
});

// when auth is restored or first scan completes, send the messages
client.on('ready', async () => {
  console.log('✅ WhatsApp session loaded');

const leads = await getLeads();
if (!leads.length) {
  console.error('❌ No leads found');
  process.exit(1);
  }

  for (const { name, phone } of leads) {
    let raw = phone.replace(/\D/g, '');
    if (raw.startsWith('0')) raw = '44' + raw.slice(1);
    else if (!raw.startsWith('44')) raw = '44' + raw;

    const jid = raw + '@c.us';
    const personalized = templateMessage
      .replace('{name}', name)
      .replace('{type}', 'cafe');

    await client.sendMessage(jid, personalized);
    console.log(`✅ Sent to ${name} (${jid})`);

    await pause(3000 + Math.random() * 2000);
  }

});
// ────────────────────────────────────────────────


/**
 * Sends a multi-line message in one bubble by pasting, then clicking Send.
 */
async function sendMessage(page, text) {
  // a) Paste it
  await pasteMessage(page, text);

  // b) Try the button click
  try {
    await page.waitForSelector(sendBtnSel, { visible: true, timeout: 3000 });
    await page.click(sendBtnSel);
  } catch {
    // c) Fallback: hit Enter if the button isn't found
    await page.keyboard.press('Enter');
  }

  // d) Pause briefly
  await pause(300);
}
client.initialize();





