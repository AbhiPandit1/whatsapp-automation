// index.cjs
const scrapeMaps      = require('./mapsScraper.js');
const uploadToSheet   = require('./sheetUploader.js');
const sendWhatsApp    = require('./whatsappsender.cjs');

async function main() {
  console.log('➡️  1. Scraping Google Maps…');
  const data = await scrapeMaps();
  console.log(`✔️  Scraped ${data.length} entries.`);

  console.log('➡️  2. Uploading to Google Sheets…');
  const sheetResult = await uploadToSheet(data);
  console.log('✔️  Sheet upload complete:', sheetResult);

  console.log('➡️  3. Sending WhatsApp messages…');
  await sendWhatsApp(data);
  console.log('✔️  All messages sent.');
}

main()
  .then(() => process.exit(0))
  .catch(err => {
    console.error('❌ Automation failed:', err);
    process.exit(1);
  });
