require('dotenv').config();
console.log('🔍 ENV check:', process.env.GOOGLE_CLIENT_EMAIL);
const { google } = require('googleapis');

async function getLeads() {
  const auth = new google.auth.JWT(
    process.env.GOOGLE_CLIENT_EMAIL,
    null,
    process.env.GOOGLE_PRIVATE_KEY.replace(/\\n/g, '\n'),
    ['https://www.googleapis.com/auth/spreadsheets.readonly']
  );

  const sheets = google.sheets({ version: 'v4', auth });

  try {
    const res = await sheets.spreadsheets.values.get({
      spreadsheetId: process.env.GOOGLE_SHEET_ID,
      range: 'Sheet1!A:C'
    });

    console.log('✅ Successfully connected!');
    console.log('📄 First few rows:');
    console.log(res.data.values.slice(0, 5)); // Show first 5 rows

  } catch (err) {
    console.error('❌ Error reading Google Sheet:', err.message);
  }
}

getLeads();
