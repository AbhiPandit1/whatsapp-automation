async function scrapeMaps() {
  
  require('dotenv').config();
  const puppeteer = require('puppeteer');
  const fs = require('fs');

  // ◀️ 1) No need for an outer `results` array here – we’ll get it back from `scrape()`.
  //    Remove any `scrapedData` declaration (since it wasn't defined).
  
  // ── Inner scrape function that does the actual Puppeteer work
  async function scrape(category, location) {
    const browser = await puppeteer.launch({ headless: false });
    const page = await browser.newPage();
    const url = `https://www.google.com/maps/search/${encodeURIComponent(category)}+near+${encodeURIComponent(location)}`;
    await page.goto(url, { waitUntil: 'networkidle2' });

    // Auto-accept cookies
    try {
      await page.waitForSelector('button[aria-label="Accept all"]', { timeout: 3000 });
      await page.click('button[aria-label="Accept all"]');
      console.log('✅ Accepted cookies automatically.');
      await new Promise(res => setTimeout(res, 1000));
    } catch {
      console.log('ℹ️ No cookie popup found.');
    }

    // Scroll to load more results
    for (let i = 0; i < 20; i++) {
      await page.keyboard.press('PageDown');
      await new Promise(res => setTimeout(res, 2000));
    }

    // Collect all listing links
    const links = await page.$$eval('.Nv2PK a.hfpxzc', els => els.map(a => a.href));
    console.log(`Found ${links.length} listings to check.`);

    // ◀️ 2) Declare and fill this inner array, then return it
    const results = [];

    for (const link of links) {
      await page.goto(link, { waitUntil: 'networkidle2' });
      await new Promise(res => setTimeout(res, 1500));

      const name = await page.$eval('h1.DUwDvf', el => el.innerText).catch(() => '');
      const phoneRaw = await page.$$eval('a[href^="tel:"]', els =>
        els.length ? els[0].getAttribute('href').replace('tel:', '') : null
      );

      if (phoneRaw) {
        const cleaned = phoneRaw.replace(/\D/g, '');
        if (/^(?:\+447|07)\d{9}$/.test(cleaned)) {
          results.push({ name, phone: cleaned });
          console.log(`✅ Found mobile: ${name} — ${cleaned}`);
        } else {
          console.log(`☎️ Landline or other: ${name} — ${cleaned}`);
        }
      } else {
        console.log(`❌ No phone found for ${name}`);
      }
    }

    await browser.close();

    // ◀️ 3) Return the filled results array so the outer function can use it
    return results;
  }

  // ◀️ 4) Call the inner `scrape()` and capture its returned array
  const scrapedData = await scrape('florist', 'bideford');

  // ◀️ 5) Optionally write out your JSON here (outside the inner function)
  fs.writeFileSync('leads.json', JSON.stringify(scrapedData, null, 2));
  console.log(`🎯 Scraped ${scrapedData.length} mobile leads`);

  // ◀️ 6) Return the array from scrapeMaps(), so index.cjs can receive it
  return scrapedData;
}

// ◀️ 7) Export the outer function
module.exports = scrapeMaps;

// Only run this when you execute `node mapsScraper.js` directly
if (require.main === module) {
  scrapeMaps()
    .then(data => console.log('Test scrape returned', data.length, 'items'))
    .catch(err => console.error(err));
}



