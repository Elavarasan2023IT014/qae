// controllers/submissionController.js
const { prisma } = require('../config/db.js');

// Utility functions from the provided code
const getInstituteAndYearConfig = async (userId) => {
  const institute = await prisma.institute.findUnique({
    where: { userId },
    select: { id: true },
  });

  if (!institute) {
    throw new Error('Institute not found for this user');
  }

  const yearConfig = await prisma.yearConfiguration.findFirst({
    orderBy: { createdAt: 'desc' },
  });

  if (!yearConfig) {
    throw new Error('Year configuration not set');
  }

  return { instituteId: institute.id, yearConfig };
};

const validateYears = (dataArrays, validYears) => {
  const invalidYears = [];
  dataArrays.forEach((data) => {
    if (data && Array.isArray(data)) {
      data.forEach((item) => {
        if (item.year && !validYears.includes(item.year)) {
          invalidYears.push(item.year);
        }
      });
    }
  });
  if (invalidYears.length > 0) {
    throw new Error(`Invalid years: ${invalidYears.join(', ')}`);
  }
};

const isSubmitted = async (req, res) => {
  try {
    const userId = req.user.id;

    // Fetch the current year
    const currentConfig = await prisma.yearConfiguration.findFirst({
      orderBy: { currentYear: 'desc' },
    });

    if (!currentConfig) {
      return res.status(404).json({ isSubmitted: false, message: 'No current year configuration found' });
    }

    const year = currentConfig.currentYear;

    // Find institute for user
    const institute = await prisma.institute.findUnique({
      where: { userId },
    });

    if (!institute) {
      return res.json({ isSubmitted: false });
    }

    // Check if there's a submission for this year with status SUBMITTED or later
    const submission = await prisma.submission.findUnique({
      where: { instituteId_submissionYear: { instituteId: institute.id, submissionYear: year } },
    });

    const isSubmitted = submission && submission.status !== 'DRAFT';

    res.json({ isSubmitted });
  } catch (error) {
    console.error('Error checking submission status:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

// New endpoint: GET /api/submissions
const getSubmissions = async (req, res) => {
  try {
    const userId = req.user.id;

    // Get institute and year configuration
    const { instituteId, yearConfig } = await getInstituteAndYearConfig(userId);

    // Fetch submission for the current year
    const submission = await prisma.submission.findUnique({
      where: {
        instituteId_submissionYear: {
          instituteId,
          submissionYear: yearConfig.currentYear,
        },
      },
      select: {
        id: true,
        submissionYear: true,
        status: true,
        sectionACompleted: true,
        sectionBCompleted: true,
        sectionCCompleted: true,
        sectionDCompleted: true,
        sectionECompleted: true,
        isPaid: true,
        paidAt: true,
        submittedAt: true,
      },
    });

    if (!submission) {
      return res.status(404).json({ message: 'No submission found for the current year' });
    }

    res.status(200).json(submission);
  } catch (error) {
    console.error('Error fetching submission:', error);
    res.status(500).json({ message: 'Error fetching submission', error: error.message });
  }
};

module.exports = { getInstituteAndYearConfig, validateYears, isSubmitted, getSubmissions };