const mongoose = require('mongoose');
const app = require('./app');

for (const key of ['MONGO_URI', 'JWT_SECRET', 'CLIENT_ORIGIN']) {
  if (!process.env[key]) throw new Error(`Missing env variable ${key}`);
}
mongoose.connect(process.env.MONGO_URI).then(() => app.listen(process.env.PORT || 5000));
