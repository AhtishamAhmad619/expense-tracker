const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const { errorHandler } = require('./middleware');

const app = express();
app.set('trust proxy', 1); // needed for rate limiting behind Render
app.use(helmet());
app.use(cors({ origin: process.env.CLIENT_ORIGIN || false }));
app.use(express.json({ limit: '10kb' }));
app.use('/api', require('./routes'));
app.use(errorHandler);
module.exports = app;
