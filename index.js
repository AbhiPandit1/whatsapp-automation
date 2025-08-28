const { Client, LocalAuth } = require('whatsapp-web.js');
const qrcode = require('qrcode-terminal');

// use LocalAuth to store session in ./session folder
const client = new Client({
  authStrategy: new LocalAuth({ clientId: 'automation' }),
  puppeteer: {
    executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  }
});

client.on('qr', qr => {
  console.log('Scan this QR code:');
  qrcode.generate(qr, { small: true });
});

client.on('ready', () => {
  console.log('WhatsApp ready – no QR needed on future runs');
   client.sendMessage('441234567890@c.us', 'Hey, this is my first automated message!');
});


client.initialize();
