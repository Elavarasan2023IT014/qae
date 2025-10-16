const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { prisma } = require('../config/db.js');
const nodemailer = require('nodemailer');
const myCache = require('../utils/cache.js');

const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.NODEMAILER_USER,
    pass: process.env.NODEMAILER_PASS,
  },
});

const sendEmail = async ({ to, subject, html }) => {
  try {
    await transporter.sendMail({ from: process.env.NODEMAILER_USER, to, subject, html });
  } catch (error) {
    throw new Error('Failed to send email');
  }
};

const otpEmailTemplate = (otp) => `
  <h1>College Ranking System</h1>
  <p>Your OTP for password reset is: <strong>${otp}</strong></p>
  <p>This OTP is valid for 15 minutes.</p>
`;

const generateOTP = () => Math.floor(100000 + Math.random() * 900000).toString();

const register = async (req, res) => {
  try {
    const { username, email, password, institutionType } = req.body;

    if (!username || !email || !password) {
      return res.status(400).json({ status: 'error', message: 'Username, email, and password are required' });
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return res.status(400).json({ status: 'error', message: 'Invalid email format' });
    }
    if (password.length < 6) {
      return res.status(400).json({ status: 'error', message: 'Password must be at least 6 characters' });
    }
    if (institutionType && !['ENGINEERING', 'ARTS_SCIENCE'].includes(institutionType)) {
      return res.status(400).json({ status: 'error', message: 'Institution type must be ENGINEERING or ARTS_SCIENCE' });
    }

    // Check cache for existing user by email
    const cacheKeyEmail = `user:${email}`;
    let existingUser = myCache.get(cacheKeyEmail);
    if (existingUser) {
      console.log(`Cache Hit for email: ${email} at ${new Date().toISOString()}`);
      return res.status(400).json({ status: 'error', message: 'Email already registered' });
    } else {
      console.log(`Cache Miss for email: ${email} at ${new Date().toISOString()}`);
      existingUser = await prisma.user.findUnique({ where: { email } });
      if (existingUser) {
        myCache.set(cacheKeyEmail, existingUser);
        return res.status(400).json({ status: 'error', message: 'Email already registered' });
      }
    }

    // Check cache for existing username
    const cacheKeyUsername = `user:username:${username}`;
    let existingUsername = myCache.get(cacheKeyUsername);
    if (existingUsername) {
      console.log(`Cache Hit for username: ${username} at ${new Date().toISOString()}`);
      return res.status(400).json({ status: 'error', message: 'Username already taken' });
    } else {
      console.log(`Cache Miss for username: ${username} at ${new Date().toISOString()}`);
      existingUsername = await prisma.user.findUnique({ where: { username } });
      if (existingUsername) {
        myCache.set(cacheKeyUsername, existingUsername);
        return res.status(400).json({ status: 'error', message: 'Username already taken' });
      }
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const user = await prisma.user.create({
      data: {
        username,
        email,
        password: hashedPassword,
        institutionType,
        isVerified: false,
      },
    });

    const otp = generateOTP();
    await prisma.user.update({
      where: { id: user.id },
      data: { otp: otp, otpExpiry: new Date(Date.now() + 15 * 60 * 1000) },
    });

    // Cache the new user data
    const userData = {
      id: user.id,
      email: user.email,
      username: user.username,
      institutionType: user.institutionType,
      isVerified: user.isVerified,
      otp,
      otpExpiry: new Date(Date.now() + 15 * 60 * 1000),
    };
    myCache.set(cacheKeyEmail, userData);
    myCache.set(cacheKeyUsername, userData);
    console.log(`Cached new user for email: ${email} and username: ${username} at ${new Date().toISOString()}`);

    const emailContent = otpEmailTemplate(otp);
    await sendEmail({
      to: email,
      subject: 'College Ranking System - OTP Verification',
      html: emailContent,
    });

    res.status(201).json({
      status: 'success',
      message: 'OTP sent to email. Please verify to complete registration.',
      userId: user.id,
    });
  } catch (error) {
    res.status(500).json({ status: 'error', message: error.message || 'Internal server error' });
  }
};

const verifyOtp = async (req, res) => {
  try {
    const { email, otp } = req.body;

    if (!email || !otp) {
      return res.status(400).json({ status: 'error', message: 'Email and OTP are required' });
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return res.status(400).json({ status: 'error', message: 'Invalid email format' });
    }
    if (!/^\d{6}$/.test(otp)) {
      return res.status(400).json({ status: 'error', message: 'OTP must be a 6-digit number' });
    }

    const cacheKey = `user:${email}`;
    let user = myCache.get(cacheKey);
    if (user) {
      console.log(`Cache Hit for email: ${email} at ${new Date().toISOString()}`);
    } else {
      console.log(`Cache Miss for email: ${email} at ${new Date().toISOString()}`);
      user = await prisma.user.findUnique({ where: { email } });
      if (user) {
        myCache.set(cacheKey, user);
      }
    }

    if (!user || user.otp !== otp || new Date() > user.otpExpiry) {
      return res.status(400).json({ status: 'error', message: 'Invalid or expired OTP' });
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { isVerified: true, otp: null, otpExpiry: null },
    });

    // Update cache after verification
    const updatedUser = {
      ...user,
      isVerified: true,
      otp: null,
      otpExpiry: null,
    };
    myCache.set(cacheKey, updatedUser);
    console.log(`Updated cache for email: ${email} after OTP verification at ${new Date().toISOString()}`);

    res.status(200).json({
      status: 'success',
      message: 'Email verified successfully. You can now log in.',
    });
  } catch (error) {
    res.status(500).json({ status: 'error', message: error.message || 'Internal server error' });
  }
};

const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    // Validate input
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    // Find user
    const user = await prisma.user.findUnique({
      where: { email },
    });

    if (!user) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    // Verify password
    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    // Update lastLogin
    await prisma.user.update({
      where: { id: user.id },
      data: { lastLogin: new Date() },
    });

    // Generate JWT
    const token = jwt.sign(
      { id: user.id, role: user.role, email: user.email },
      process.env.JWT_SECRET,
      { expiresIn: '1d' }
    );

    res.status(200).json({ message: 'Login successful', token });
  } catch (error) {
    console.error('Error during login:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

const forgotPassword = async (req, res) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({ status: 'error', message: 'Email is required' });
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return res.status(400).json({ status: 'error', message: 'Invalid email format' });
    }

    const cacheKey = `user:${email}`;
    let user = myCache.get(cacheKey);
    if (user) {
      console.log(`Cache Hit for email: ${email} at ${new Date().toISOString()}`);
    } else {
      console.log(`Cache Miss for email: ${email} at ${new Date().toISOString()}`);
      user = await prisma.user.findUnique({ where: { email } });
      if (user) {
        myCache.set(cacheKey, user);
      }
    }

    if (!user) {
      return res.status(404).json({ status: 'error', message: 'User not found' });
    }

    const otp = generateOTP();
    await prisma.user.update({
      where: { id: user.id },
      data: { otp: otp, otpExpiry: new Date(Date.now() + 15 * 60 * 1000) },
    });

    // Update cache with new OTP
    const updatedUser = {
      ...user,
      otp,
      otpExpiry: new Date(Date.now() + 15 * 60 * 1000),
    };
    myCache.set(cacheKey, updatedUser);
    console.log(`Updated cache for email: ${email} with new OTP at ${new Date().toISOString()}`);

    const emailContent = otpEmailTemplate(otp);
    await sendEmail({
      to: email,
      subject: 'College Ranking System - Password Reset OTP',
      html: emailContent,
    });

    res.status(200).json({
      status: 'success',
      message: 'OTP sent to email for password reset.',
    });
  } catch (error) {
    res.status(500).json({ status: 'error', message: error.message || 'Internal server error' });
  }
};

const updatePassword = async (req, res) => {
  try {
    const { email, otp, newPassword } = req.body;

    if (!email || !otp || !newPassword) {
      return res.status(400).json({ status: 'error', message: 'Email, OTP, and new password are required' });
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return res.status(400).json({ status: 'error', message: 'Invalid email format' });
    }
    if (!/^\d{6}$/.test(otp)) {
      return res.status(400).json({ status: 'error', message: 'OTP must be a 6-digit number' });
    }
    if (newPassword.length < 6) {
      return res.status(400).json({ status: 'error', message: 'New password must be at least 6 characters' });
    }

    const cacheKey = `user:${email}`;
    let user = myCache.get(cacheKey);
    if (user) {
      console.log(`Cache Hit for email: ${email} at ${new Date().toISOString()}`);
    } else {
      console.log(`Cache Miss for email: ${email} at ${new Date().toISOString()}`);
      user = await prisma.user.findUnique({ where: { email } });
      if (user) {
        myCache.set(cacheKey, user);
      }
    }

    if (!user || user.otp !== otp || new Date() > user.otpExpiry) {
      return res.status(400).json({ status: 'error', message: 'Invalid or expired OTP' });
    }

    const hashedPassword = await bcrypt.hash(newPassword, 10);
    await prisma.user.update({
      where: { id: user.id },
      data: { password: hashedPassword, otp: null, otpExpiry: null },
    });

    // Update cache with new password and cleared OTP
    const updatedUser = {
      ...user,
      password: hashedPassword,
      otp: null,
      otpExpiry: null,
    };
    myCache.set(cacheKey, updatedUser);
    console.log(`Updated cache for email: ${email} after password update at ${new Date().toISOString()}`);

    res.status(200).json({
      status: 'success',
      message: 'Password updated successfully.',
    });
  } catch (error) {
    res.status(500).json({ status: 'error', message: error.message || 'Internal server error' });
  }
};
// New function for changing password from settings
const changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword, confirmPassword } = req.body;
    const userId = req.user.id; // From authMiddleware

    // Validate input
    if (!currentPassword || !newPassword || !confirmPassword) {
      return res.status(400).json({ status: 'error', message: 'Current password, new password, and confirm password are required' });
    }

    if (newPassword.length < 8) {
      return res.status(400).json({ status: 'error', message: 'New password must be at least 8 characters' });
    }

    if (newPassword !== confirmPassword) {
      return res.status(400).json({ status: 'error', message: 'New passwords do not match' });
    }

    if (currentPassword === newPassword) {
      return res.status(400).json({ status: 'error', message: 'New password must be different from current password' });
    }

    // Fetch user
    const cacheKey = `user:${req.user.email}`;
    let user = myCache.get(cacheKey);
    if (user) {
      console.log(`Cache Hit for email: ${req.user.email} at ${new Date().toISOString()}`);
    } else {
      console.log(`Cache Miss for email: ${req.user.email} at ${new Date().toISOString()}`);
      user = await prisma.user.findUnique({ where: { id: userId } });
      if (user) {
        myCache.set(cacheKey, user);
      }
    }

    if (!user) {
      return res.status(404).json({ status: 'error', message: 'User not found' });
    }

    // Verify current password
    const isPasswordValid = await bcrypt.compare(currentPassword, user.password);
    if (!isPasswordValid) {
      return res.status(401).json({ status: 'error', message: 'Current password is incorrect' });
    }

    // Hash new password
    const hashedPassword = await bcrypt.hash(newPassword, 10);

    // Update password
    await prisma.user.update({
      where: { id: userId },
      data: { password: hashedPassword },
    });

    // Update cache
    const updatedUser = {
      ...user,
      password: hashedPassword,
    };
    myCache.set(cacheKey, updatedUser);
    console.log(`Updated cache for email: ${req.user.email} after password change at ${new Date().toISOString()}`);

    res.status(200).json({
      status: 'success',
      message: 'Password updated successfully',
    });
  } catch (error) {
    console.error('Error changing password:', error);
    res.status(500).json({ status: 'error', message: 'Internal server error' });
  }
};

module.exports = { register, verifyOtp, login, forgotPassword, updatePassword, changePassword };