const express = require('express');
const router = express.Router();
const { authMiddleware, adminMiddleware } = require('../middleware/authMiddleware');
const { setYearConfiguration, getYearConfiguration } = require('../controllers/yearConfigController');

router.post('/years', authMiddleware, adminMiddleware, setYearConfiguration);
router.get('/year', authMiddleware, getYearConfiguration); // Added GET route

module.exports = router;