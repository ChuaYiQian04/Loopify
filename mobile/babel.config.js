const fs = require('node:fs');
const path = require('node:path');
const local = path.join(__dirname, '.env.local');
if (fs.existsSync(local)) process.loadEnvFile(local);

module.exports = {
  presets: ['module:@react-native/babel-preset'],
  plugins: [['transform-inline-environment-variables', { include: ['LOOPIFY_API_URL', 'LOOPIFY_WEB_ORIGIN'] }]],
};
