// controllers/configController.js (new file for handling config, including start/end dates)
const { prisma } = require('../config/db.js');

// Set submission start and end dates for a specific year (admin only)
// Expects body: { year: 2025, startDate: "2025-01-01T00:00:00Z", endDate: "2025-12-31T23:59:59Z" }
const setSubmissionDates = async (req, res) => {
  try {
    const { year, startDate, endDate } = req.body;

    if (!year || !startDate || !endDate) {
      return res.status(400).json({ error: 'Year, startDate, and endDate are required' });
    }

    // Validate dates
    const start = new Date(startDate);
    const end = new Date(endDate);
    if (isNaN(start.getTime()) || isNaN(end.getTime()) || start >= end) {
      return res.status(400).json({ error: 'Invalid dates provided' });
    }

    // Upsert start date config
    await prisma.config.upsert({
      where: { key: `submission_start_${year}` },
      update: { value: startDate },
      create: { key: `submission_start_${year}`, value: startDate },
    });

    // Upsert end date config
    await prisma.config.upsert({
      where: { key: `submission_end_${year}` },
      update: { value: endDate },
      create: { key: `submission_end_${year}`, value: endDate },
    });

    res.status(200).json({ message: `Submission dates set for year ${year}` });
  } catch (error) {
    console.error('Error setting submission dates:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

// Get submission dates for a specific year (admin only)
const getSubmissionDates = async (req, res) => {
  try {
    const { year } = req.params;

    if (!year) {
      return res.status(400).json({ error: 'Year is required' });
    }

    const startConfig = await prisma.config.findUnique({
      where: { key: `submission_start_${year}` },
    });

    const endConfig = await prisma.config.findUnique({
      where: { key: `submission_end_${year}` },
    });

    res.status(200).json({
      startDate: startConfig?.value || null,
      endDate: endConfig?.value || null,
    });
  } catch (error) {
    console.error('Error getting submission dates:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

// Check if application is open for the current year (public, for frontend)
const isApplicationOpen = async (req, res) => {
  try {
    // Assume current year is fetched from YearConfiguration (latest one)
    const currentConfig = await prisma.yearConfiguration.findFirst({
      orderBy: { currentYear: 'desc' },
    });

    if (!currentConfig) {
      return res.status(404).json({ 
        isOpen: false, 
        message: 'No current year configuration found',
        year: null,
        startDate: null,
        endDate: null 
      });
    }

    const year = currentConfig.currentYear;

    const startConfig = await prisma.config.findUnique({
      where: { key: `submission_start_${year}` },
    });

    const endConfig = await prisma.config.findUnique({
      where: { key: `submission_end_${year}` },
    });

    console.log('Start Config:', startConfig);
    console.log('End Config:', endConfig);

    if (!startConfig || !endConfig) {
      return res.json({ 
        isOpen: false, 
        message: 'Submission dates not set for the current year',
        year,
        startDate: null,
        endDate: null 
      });
    }

    const now = new Date();           // Current date and time
    const start = new Date(startConfig.value);
    const end = new Date(endConfig.value);

    const isOpen = now >= start && now <= end;

    res.json({ 
      isOpen, 
      year,
      startDate: startConfig.value,
      endDate: endConfig.value 
    });
  } catch (error) {
    console.error('Error checking application status:', error);
    res.status(500).json({ 
      isOpen: false, 
      message: 'Internal server error',
      year: null,
      startDate: null,
      endDate: null 
    });
  }
};

module.exports = { setSubmissionDates, getSubmissionDates, isApplicationOpen };