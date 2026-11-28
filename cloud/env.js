'use strict';
// Must be loaded before anything in lib/: tells it that it is running on Cloudflare.
globalThis.__EISA_CLOUD = true;
globalThis.__EISA_CONTENT = require('./content-source');
