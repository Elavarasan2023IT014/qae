const { prisma } = require('../config/db.js');
const { getInstituteAndYearConfig, validateYears } = require('./submissionController');
const myCache = require('../utils/cache.js');

exports.submitSectionE = async (req, res) => {
  try {
    const userId = req.user.id;
    const { instituteId, yearConfig } = await getInstituteAndYearConfig(userId);

    const { journalPublications, conferenceBooks, patents, researchProjects, researchGrants, consultancies, seedMoneys, incubationCentres, sectionEDriveLink } = req.body;

    // Validate years (if applicable, e.g., for publications with year-specific data)
    validateYears([journalPublications, conferenceBooks, patents, researchProjects], [yearConfig.p, yearConfig.pMinus1, yearConfig.pMinus2]);

    // Create or update submission
    const submission = await prisma.submission.upsert({
      where: {
        instituteId_submissionYear: {
          instituteId,
          submissionYear: yearConfig.currentYear,
        },
      },
      update: {
        sectionECompleted: true,
        status: 'DRAFT',
        sectionEDriveLink,
        updatedAt: new Date(),
      },
      create: {
        instituteId,
        submissionYear: yearConfig.currentYear,
        sectionECompleted: true,
        status: 'DRAFT',
        sectionEDriveLink,
      },
    });

    // Save Section E data
    if (journalPublications && Array.isArray(journalPublications)) {
      await prisma.journalPublication.createMany({
        data: journalPublications.map(jp => ({ ...jp, instituteId })),
      });
    }
    if (conferenceBooks && Array.isArray(conferenceBooks)) {
      await prisma.conferenceBook.createMany({
        data: conferenceBooks.map(cb => ({ ...cb, instituteId })),
      });
    }
    if (patents && Array.isArray(patents)) {
      await prisma.patent.createMany({
        data: patents.map(p => ({ ...p, instituteId })),
      });
    }
    if (researchProjects && Array.isArray(researchProjects)) {
      await prisma.researchProject.createMany({
        data: researchProjects.map(rp => ({ ...rp, instituteId })),
      });
    }
    if (researchGrants && Array.isArray(researchGrants)) {
      await prisma.researchGrant.createMany({
        data: researchGrants.map(rg => ({ ...rg, instituteId })),
      });
    }
    if (consultancies && Array.isArray(consultancies)) {
      await prisma.consultancy.createMany({
        data: consultancies.map(c => ({ ...c, instituteId })),
      });
    }
    if (seedMoneys && Array.isArray(seedMoneys)) {
      await prisma.seedMoney.createMany({
        data: seedMoneys.map(sm => ({ ...sm, instituteId })),
      });
    }
    if (incubationCentres && Array.isArray(incubationCentres)) {
      await prisma.incubationCentre.createMany({
        data: incubationCentres.map(ic => ({ ...ic, instituteId })),
      });
    }

    // Invalidate cache for this user
    const cacheKey = `institute_user_${userId}`;
    myCache.del(cacheKey);
    console.log(`Cache invalidated for key: ${cacheKey}`);

    res.status(200).json({ message: 'Section E data submitted successfully', submissionId: submission.id });
  } catch (error) {
    console.error('Error submitting Section E:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

exports.getSectionE = async (req, res) => {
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
            journalPublications: true,
            conferenceBooks: true,
            patents: true,
            researchProjects: true,
            researchGrants: true,
            consultancies: true,
            seedMoneys: true,
            incubationCentres: true,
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
      sectionECompleted: submission.sectionECompleted,
      sectionEDriveLink: submission.sectionEDriveLink,
      journalPublications: submission.institute.journalPublications,
      conferenceBooks: submission.institute.conferenceBooks,
      patents: submission.institute.patents,
      researchProjects: submission.institute.researchProjects,
      researchGrants: submission.institute.researchGrants,
      consultancies: submission.institute.consultancies,
      seedMoneys: submission.institute.seedMoneys,
      incubationCentres: submission.institute.incubationCentres,
    });
  } catch (error) {
    console.error('Error getting Section E:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

exports.putSectionE = async (req, res) => {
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

    const { journalPublications, conferenceBooks, patents, researchProjects, researchGrants, consultancies, seedMoneys, incubationCentres, sectionEDriveLink } = req.body;

    // Validate years (if applicable, e.g., for publications with year-specific data)
    validateYears([journalPublications, conferenceBooks, patents, researchProjects], [yearConfig.p, yearConfig.pMinus1, yearConfig.pMinus2]);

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
        sectionECompleted: true,
        status: 'DRAFT',
        sectionEDriveLink,
        updatedAt: new Date(),
      },
    });

    // Delete existing Section E data to replace with new data
    await prisma.journalPublication.deleteMany({ where: { instituteId } });
    await prisma.conferenceBook.deleteMany({ where: { instituteId } });
    await prisma.patent.deleteMany({ where: { instituteId } });
    await prisma.researchProject.deleteMany({ where: { instituteId } });
    await prisma.researchGrant.deleteMany({ where: { instituteId } });
    await prisma.consultancy.deleteMany({ where: { instituteId } });
    await prisma.seedMoney.deleteMany({ where: { instituteId } });
    await prisma.incubationCentre.deleteMany({ where: { instituteId } });

    // Save new Section E data
    if (journalPublications && Array.isArray(journalPublications)) {
      await prisma.journalPublication.createMany({
        data: journalPublications.map(jp => ({ ...jp, instituteId })),
      });
    }
    if (conferenceBooks && Array.isArray(conferenceBooks)) {
      await prisma.conferenceBook.createMany({
        data: conferenceBooks.map(cb => ({ ...cb, instituteId })),
      });
    }
    if (patents && Array.isArray(patents)) {
      await prisma.patent.createMany({
        data: patents.map(p => ({ ...p, instituteId })),
      });
    }
    if (researchProjects && Array.isArray(researchProjects)) {
      await prisma.researchProject.createMany({
        data: researchProjects.map(rp => ({ ...rp, instituteId })),
      });
    }
    if (researchGrants && Array.isArray(researchGrants)) {
      await prisma.researchGrant.createMany({
        data: researchGrants.map(rg => ({ ...rg, instituteId })),
      });
    }
    if (consultancies && Array.isArray(consultancies)) {
      await prisma.consultancy.createMany({
        data: consultancies.map(c => ({ ...c, instituteId })),
      });
    }
    if (seedMoneys && Array.isArray(seedMoneys)) {
      await prisma.seedMoney.createMany({
        data: seedMoneys.map(sm => ({ ...sm, instituteId })),
      });
    }
    if (incubationCentres && Array.isArray(incubationCentres)) {
      await prisma.incubationCentre.createMany({
        data: incubationCentres.map(ic => ({ ...ic, instituteId })),
      });
    }

    // Invalidate cache for this user
    const cacheKey = `institute_user_${userId}`;
    myCache.del(cacheKey);
    console.log(`Cache invalidated for key: ${cacheKey}`);

    res.status(200).json({ message: 'Section E data updated successfully', submissionId: submission.id });
  } catch (error) {
    console.error('Error updating Section E:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};