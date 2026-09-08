const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const root = path.resolve(__dirname, '..');
const target = path.join(root, 'server', '.env');
if (fs.existsSync(target)) process.exit(0);

const jwt = crypto.randomBytes(32).toString('hex');
const invite = `ANVIVV-${crypto.randomBytes(9).toString('base64url')}`;
const content = `NODE_ENV=development\nPORT=5000\nCLIENT_ORIGIN=http://localhost:5173\n\nMONGODB_URI=mongodb://127.0.0.1:27017/our-little-world\nJWT_SECRET=${jwt}\nJWT_EXPIRES_IN=7d\nJWT_ISSUER=our-little-world-api\nJWT_AUDIENCE=our-little-world-client\nCOUPLE_INVITE_CODE=${invite}\nBCRYPT_SALT_ROUNDS=12\nMEDIA_STORAGE_DRIVER=local\nMEDIA_GRIDFS_BUCKET=anvivv_media\n`;
fs.writeFileSync(target, content, { mode: 0o600 });
console.log('Created server/.env with fresh local-only secrets.');
console.log('Private invite code:', invite);
console.log('Keep this invite code private. It is also stored in server/.env.');
