const { prisma } = require('../config/db.js');
const { getInstituteAndYearConfig, validateYears } = require('./submissionController');

exports.submitSectionB = async (req, res) => {
  try {
    const userId = req.user.id;
    const { instituteId, yearConfig } = await getInstituteAndYearConfig(userId);

    const { genderInfos, diversityInfos, examScores, financeInfos, sectionBDriveLink } = req.body;

    // Validate years
    validateYears([genderInfos, diversityInfos, examScores, financeInfos], [yearConfig.p, yearConfig.pMinus1, yearConfig.pMinus2]);

    // Create or update submission
    const submission = await prisma.submission.upsert({
      where: {
        instituteId_submissionYear: {
          instituteId,
          submissionYear: yearConfig.currentYear,
        },
      },
      update: {
        sectionBCompleted: true,
        status: 'DRAFT',
        sectionBDriveLink,
      },
      create: {
        sectionBCompleted: true,
        instituteId,
        submissionYear: yearConfig.currentYear,
        status: 'DRAFT',
        sectionBDriveLink,
      },
    });

    // Save Section B data
    if (genderInfos && Array.isArray(genderInfos)) {
      await prisma.genderInformation.createMany({
        data: genderInfos.map(g => ({
          ...g,
          instituteId,
          total: (g.male || 0) + (g.female || 0) + (g.transgender || 0),
        })),
      });
    }
    if (diversityInfos && Array.isArray(diversityInfos)) {
      await prisma.diversityInformation.createMany({
        data: diversityInfos.map(d => ({
          ...d,
          instituteId,
          total: (d.interstate || 0) + (d.intrastate || 0) + (d.overseas || 0),
        })),
      });
    }
    if (examScores && Array.isArray(examScores)) {
      await prisma.examScore.createMany({
        data: examScores.map(e => ({ ...e, instituteId })),
      });
    }
    if (financeInfos && Array.isArray(financeInfos)) {
      await prisma.financeInformation.createMany({
        data: financeInfos.map(f => ({ ...f, instituteId })),
      });
    }

    res.status(200).json({ message: 'Section B data submitted successfully', submissionId: submission.id });
  } catch (error) {
    console.error('Error submitting Section B:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

exports.getSectionB = async (req, res) => {
  try {
    const userId = req.user.id;
    const { year } = req.query; // Optional query param to specify year (e.g., ?year=2025)

    // Resolve instituteId from userId
    const institute = await prisma.institute.findUnique({
      where: { userId },
      select: { id: true },
    });

    if (!institute) {
      return res.status(404).json({ error: 'Institute not found for this user' });
    }

    const instituteId = institute.id;
    const yearConfig = await prisma.yearConfiguration.findFirst({
      orderBy: { createdAt: 'desc' },
    });

    if (!yearConfig) {
      return res.status(400).json({ error: 'Year configuration not set' });
    }

    // Use query year if provided, otherwise use current year from config
    const submissionYear = year ? parseInt(year) : yearConfig.currentYear;

    // Fetch submission with nested include through institute
    const submission = await prisma.submission.findUnique({
      where: {
        instituteId_submissionYear: {
          instituteId,
          submissionYear,
        },
      },
      include: {
        institute: {
          include: {
            genderInfos: true,
            diversityInfos: true,
            examScores: true,
            financeInfos: true,
          },
        },
      },
    });

    if (!submission) {
      return res.status(404).json({ error: 'Submission not found for this year' });
    }

    res.status(200).json({
      submissionId: submission.id,
      status: submission.status,
      sectionBDriveLink: submission.sectionBDriveLink,
      genderInfos: submission.institute.genderInfos,
      diversityInfos: submission.institute.diversityInfos,
      examScores: submission.institute.examScores,
      financeInfos: submission.institute.financeInfos,
    });
  } catch (error) {
    console.error('Error getting Section B:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

exports.putSectionB = async (req, res) => {
  try {
    const userId = req.user.id;
    const { year } = req.query; // Optional query param to specify year (e.g., ?year=2025)

    // Resolve instituteId from userId
    const institute = await prisma.institute.findUnique({
      where: { userId },
      select: { id: true },
    });

    if (!institute) {
      return res.status(404).json({ error: 'Institute not found for this user' });
    }

    const instituteId = institute.id;
    const yearConfig = await prisma.yearConfiguration.findFirst({
      orderBy: { createdAt: 'desc' },
    });

    if (!yearConfig) {
      return res.status(400).json({ error: 'Year configuration not set' });
    }

    // Use query year if provided, otherwise use current year from config
    const submissionYear = year ? parseInt(year) : yearConfig.currentYear;

    const { genderInfos, diversityInfos, examScores, financeInfos, sectionBDriveLink } = req.body;

    // Validate years
    validateYears([genderInfos, diversityInfos, examScores, financeInfos], [yearConfig.p, yearConfig.pMinus1, yearConfig.pMinus2]);

    // Fetch existing submission
    const submission = await prisma.submission.findUnique({
      where: {
        instituteId_submissionYear: {
          instituteId,
          submissionYear,
        },
      },
    });

    if (!submission) {
      return res.status(404).json({ error: 'Submission not found for this year' });
    }

    // Update submission
    await prisma.submission.update({
      where: {
        instituteId_submissionYear: {
          instituteId,
          submissionYear,
        },
      },
      data: {
        sectionBCompleted:true,
        status: 'DRAFT', // Reset to DRAFT on update
        sectionBDriveLink,
      },
    });

    // Delete existing Section B data to replace with new data
    await prisma.genderInformation.deleteMany({ where: { instituteId } });
    await prisma.diversityInformation.deleteMany({ where: { instituteId } });
    await prisma.examScore.deleteMany({ where: { instituteId } });
    await prisma.financeInformation.deleteMany({ where: { instituteId } });

    // Save new Section B data
    if (genderInfos && Array.isArray(genderInfos)) {
      await prisma.genderInformation.createMany({
        data: genderInfos.map(g => ({
          ...g,
          instituteId,
          total: (g.male || 0) + (g.female || 0) + (g.transgender || 0),
        })),
      });
    }
    if (diversityInfos && Array.isArray(diversityInfos)) {
      await prisma.diversityInformation.createMany({
        data: diversityInfos.map(d => ({
          ...d,
          instituteId,
          total: (d.interstate || 0) + (d.intrastate || 0) + (d.overseas || 0),
        })),
      });
    }
    if (examScores && Array.isArray(examScores)) {
      await prisma.examScore.createMany({
        data: examScores.map(e => ({ ...e, instituteId })),
      });
    }
    if (financeInfos && Array.isArray(financeInfos)) {
      await prisma.financeInformation.createMany({
        data: financeInfos.map(f => ({ ...f, instituteId })),
      });
    }

    res.status(200).json({ message: 'Section B data updated successfully', submissionId: submission.id });
  } catch (error) {
    console.error('Error updating Section B:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};