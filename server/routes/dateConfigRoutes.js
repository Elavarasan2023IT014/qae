// routes/configRoutes.js (update existing file)
const express = require('express');
const router = express.Router();
const { authMiddleware, adminMiddleware } = require('../middleware/authMiddleware');
const { setSubmissionDates, getSubmissionDates, isApplicationOpen } = require('../controllers/dateConfigController');

// Admin route to set submission dates
router.post('/set-dates', authMiddleware, adminMiddleware, setSubmissionDates);

// Admin route to get submission dates for a year
router.get('/dates/:year', authMiddleware, adminMiddleware, getSubmissionDates);

// Public route to check if application is open
router.get('/is-open', isApplicationOpen);

module.exports = router;