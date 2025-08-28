// sheetUploader.js

require('dotenv').config();
const { google } = require('googleapis');

async function uploadToSheet(data) {
  // 1. Authorize
  const auth = new google.auth.JWT({
    email: process.env.GOOGLE_CLIENT_EMAIL,
    key: process.env.GOOGLE_PRIVATE_KEY.replace(/\\n/g, '\n'),
    scopes: ['https://www.googleapis.com/auth/spreadsheets']
  });
  await auth.authorize();
  const sheets = google.sheets({ version: 'v4', auth });

  // 2. Ensure headers on both sheets (row 1)
  const headers = [['Business Name', 'Number', 'Email']];
  await sheets.spreadsheets.values.update({
    spreadsheetId: process.env.ARCHIVE_SHEET_ID,
    range: 'Sheet1!A1:C1',
    valueInputOption: 'RAW',
    resource: { values: headers }
  });
  await sheets.spreadsheets.values.update({
    spreadsheetId: process.env.BATCH_SHEET_ID,
    range: 'Sheet1!A1:C1',
    valueInputOption: 'RAW',
    resource: { values: headers }
  });

  // 3. Build row arrays from incoming data
  const values = data.map(entry => [
    entry.name,
    entry.phone || entry.number,
    entry.email || ''
  ]);

  // 4. Append to archive (below its header)
  await sheets.spreadsheets.values.append({
    spreadsheetId: process.env.ARCHIVE_SHEET_ID,
    range: 'Sheet1!A:C',
    valueInputOption: 'RAW',
    insertDataOption: 'INSERT_ROWS',
    resource: { values }
  });

  // 5. Clear only rows 2+ of the batch sheet
  await sheets.spreadsheets.values.clear({
    spreadsheetId: process.env.BATCH_SHEET_ID,
    range: 'Sheet1!A2:C'
  });

  // 6. Append fresh data to batch (starts at row 2)
  const response = await sheets.spreadsheets.values.append({
    spreadsheetId: process.env.BATCH_SHEET_ID,
    range: 'Sheet1!A:C',
    valueInputOption: 'RAW',
    insertDataOption: 'INSERT_ROWS',
    resource: { values }
  });

  // 7. Return summary
  const updates = response.data.updates || {};
  return {
    archivedRows: data.length,
    batchRows: updates.updatedRows || 0
  };
}

module.exports = uploadToSheet;

