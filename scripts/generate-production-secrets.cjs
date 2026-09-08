const crypto = require('node:crypto');

function secret(bytes = 32) {
  return crypto.randomBytes(bytes).toString('base64url');
}

console.log('');
console.log('ANVIVV production secrets');
console.log('=========================');
console.log('Copy these directly into your hosting secret manager.');
console.log('Do not paste them into chat, screenshots, source files, or GitHub.');
console.log('');
console.log(`JWT_SECRET=${secret(48)}`);
console.log(`COUPLE_INVITE_CODE=ANVIVV-${secret(18)}`);
console.log(`PINTEREST_TOKEN_ENCRYPTION_KEY=${secret(48)}`);
console.log('');
console.log('Generate the MongoDB Atlas database-user password inside Atlas itself.');
console.log('');
