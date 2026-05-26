// server/routes.js
const express = require('express');
const router = express.Router();

// Placeholder: in a full implementation we would expose endpoints to upload data,
// download the trained checkpoint, and trigger the Python training service.
router.get('/status', (req, res) => {
  res.json({ status: 'ok' });
});

module.exports = router;
