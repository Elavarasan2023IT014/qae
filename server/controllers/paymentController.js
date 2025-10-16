// controllers/paymentController.js
const {prisma} = require('../config/db.js');
const QRCode = require('qrcode'); // Install via npm install qrcode


// Admin: Create or update PaymentConfig (UPI ID and amount)
exports.createPaymentConfig = async (req, res) => {
  const { upiId, amount } = req.body;
  const createdBy = req.user.id; // Assuming req.user is set by auth middleware, e.g., admin user ID

  try {
    // Check if config already exists; if yes, update; else create
    const existingConfig = await prisma.paymentConfig.findFirst();
    let config;
    if (existingConfig) {
      config = await prisma.paymentConfig.update({
        where: { id: existingConfig.id },
        data: { upiId, amount, createdBy },
      });
    } else {
      config = await prisma.paymentConfig.create({
        data: { upiId, amount, createdBy },
      });
    }
    res.status(200).json(config);
  } catch (error) {
    res.status(500).json({ message: 'Error creating/updating payment config', error });
  }
};

// Get current PaymentConfig (for displaying in frontend or generating QR)
exports.getPaymentConfig = async (req, res) => {
  try {
    const config = await prisma.paymentConfig.findFirst();
    if (!config) {
      return res.status(404).json({ message: 'Payment config not found' });
    }
    res.status(200).json(config);
  } catch (error) {
    res.status(500).json({ message: 'Error fetching payment config', error });
  }
};

// Generate QR Code for UPI payment (based on current config)
exports.generateQRCode = async (req, res) => {
  try {
    const config = await prisma.paymentConfig.findFirst();
    if (!config) {
      return res.status(404).json({ message: 'Payment config not found' });
    }

    // UPI URI format: upi://pay?pa=upiId&am=amount&cu=INR&tn=Payment for Submission
    const upiUri = `upi://pay?pa=${config.upiId}&am=${config.amount}&cu=INR&tn=Payment for Ranking Submission`;

    // Generate QR code as data URL
    const qrCodeDataUrl = await QRCode.toDataURL(upiUri);

    res.status(200).json({ qrCode: qrCodeDataUrl });
  } catch (error) {
    res.status(500).json({ message: 'Error generating QR code', error });
  }
};

// User: Submit payment details (userUpiId, transactionId) after scanning and paying
exports.submitPayment = async (req, res) => {
  const { submissionId, userUpiId, transactionId } = req.body;
  const userId = req.user.id; // Assuming auth middleware sets req.user

  try {
    // Fetch submission and ensure it belongs to the user
    const submission = await prisma.submission.findUnique({
      where: { id: submissionId },
      include: { institute: true },
    });
    if (!submission || submission.institute.userId !== userId) {
      return res.status(403).json({ message: 'Unauthorized or submission not found' });
    }

    // Get current config for amount
    const config = await prisma.paymentConfig.findFirst();
    if (!config) {
      return res.status(404).json({ message: 'Payment config not found' });
    }

    // Create payment record
    const payment = await prisma.payment.create({
      data: {
        submissionId,
        userUpiId,
        transactionId,
        amount: config.amount,
        status: 'PENDING', // Initially pending, admin can verify later
      },
    });

    // Update submission to mark as paid (if all sections completed)
    const allSectionsCompleted =
      submission.sectionACompleted &&
      submission.sectionBCompleted &&
      submission.sectionCCompleted &&
      submission.sectionDCompleted &&
      submission.sectionECompleted;

    if (allSectionsCompleted) {
      await prisma.submission.update({
        where: { id: submissionId },
        data: {
          isPaid: true,
          paidAt: new Date(),
          status: 'PENDING_REVIEW', // As per workflow: if all sections submitted and paid, set to PENDING_REVIEW
        },
      });
    } else {
      await prisma.submission.update({
        where: { id: submissionId },
        data: {
          isPaid: true,
          paidAt: new Date(),
          status: 'DRAFT', // Otherwise, keep as DRAFT
        },
      });
    }

    res.status(200).json(payment);
  } catch (error) {
    res.status(500).json({ message: 'Error submitting payment', error });
  }
};

// Admin: Verify payment (update status to SUCCESS or FAILED)
exports.verifyPayment = async (req, res) => {
  const { paymentId, status } = req.body; // status: 'SUCCESS' or 'FAILED'

  try {
    const payment = await prisma.payment.update({
      where: { id: paymentId },
      data: { status },
    });

    // If SUCCESS, ensure submission status is updated if needed
    if (status === 'SUCCESS') {
      const submission = await prisma.submission.findUnique({
        where: { id: payment.submissionId },
      });
      if (
        submission.sectionACompleted &&
        submission.sectionBCompleted &&
        submission.sectionCCompleted &&
        submission.sectionDCompleted &&
        submission.sectionECompleted &&
        submission.isPaid
      ) {
        await prisma.submission.update({
          where: { id: payment.submissionId },
          data: { status: 'PENDING_REVIEW' },
        });
      }
    }

    res.status(200).json(payment);
  } catch (error) {
    res.status(500).json({ message: 'Error verifying payment', error });
  }
};