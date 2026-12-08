// pm2 process definition. Start with:  pm2 start deploy/ecosystem.config.js && pm2 save
// `cwd` is the backend folder so dotenv finds backend/.env. `time: true` timestamps every log
// line (the old server's logs had none, which made debugging much harder).
const path = require('path');
module.exports = {
  apps: [{
    name: 'misa-server',
    cwd: path.resolve(__dirname, '..', 'backend'),
    script: 'dist/server.js',
    env: { NODE_ENV: 'production' },
    max_memory_restart: '400M',
    time: true,
  }],
};
