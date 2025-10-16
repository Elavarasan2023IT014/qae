const express = require('express');
const { register, verifyOtp, login, forgotPassword, updatePassword, changePassword } = require('../controllers/userController.js');
const { authMiddleware } = require('../middleware/authMiddleware');

const router = express.Router();

// Public routes
router.post('/register', register);
router.post('/verify-otp', verifyOtp);
router.post('/login', login);
router.post('/forgot-password', forgotPassword);
router.post('/update-password', updatePassword);

// Protected route for changing password
router.post('/change-password', authMiddleware, changePassword);

module.exports = router;