// routes/paymentRoutes.js
const express = require('express');
const paymentController = require('../controllers/paymentController');
const {authMiddleware,adminMiddleware}= require('../middleware/authMiddleware'); // Assume you have auth middleware for user/admin checks

const router = express.Router();

// Admin: Create/Update Payment Config
router.post('/config', authMiddleware,adminMiddleware, paymentController.createPaymentConfig);

// Get Payment Config (for frontend)
router.get('/config', authMiddleware, paymentController.getPaymentConfig);

// Generate QR Code
router.get('/qr', authMiddleware, paymentController.generateQRCode);

// User: Submit Payment Details
router.post('/submit', authMiddleware, paymentController.submitPayment);

// Admin: Verify Payment
router.put('/verify', authMiddleware,adminMiddleware, paymentController.verifyPayment);

module.exports = router;