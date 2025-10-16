const { prisma } = require('../config/db.js');
const { getInstituteAndYearConfig, validateYears } = require('./submissionController');

exports.submitSectionC = async (req, res) => {
  try {
    const userId = req.user.id;
    const { instituteId, yearConfig } = await getInstituteAndYearConfig(userId);

    const {
      admissions,
      facultyDetails,
      phdInfos,
      placements,
      studentCounts,
      placementSalaries,
      studentContacts,
      activeMoUs,
      moUForeignUniversities,
      sectionCDriveLink,
      // Static data for Institute model
      averageTeachingExperience,
      noOfCreditsEarned,
      noOfContactHours,
      noOfFacultyBelowThreshold,
      implementingNEP,
      implementingMEME,
      interCollegeCompetitions,
      intraCollegeCompetitions,
      noOfClubs,
      mentorMenteeSystem,
      studentCounsellor,
      noOfProgramsConducted,
      foreignLanguageTraining,
    } = req.body;

    // Validate years for dynamic data
    validateYears(
      [admissions, facultyDetails, phdInfos, placements, studentCounts, placementSalaries, activeMoUs],
      [yearConfig.p, yearConfig.pMinus1, yearConfig.pMinus2]
    );

    // Create or update submission
    const submission = await prisma.submission.upsert({
      where: {
        instituteId_submissionYear: {
          instituteId,
          submissionYear: yearConfig.currentYear,
        },
      },
      update: {
        status: 'DRAFT',
        sectionCDriveLink,
      },
      create: {
        instituteId,
        submissionYear: yearConfig.currentYear,
        status: 'DRAFT',
        sectionCDriveLink,
      },
    });

    // Update static data in Institute model
    await prisma.institute.update({
      where: { id: instituteId },
      data: {
        averageTeachingExperience: averageTeachingExperience ? parseFloat(averageTeachingExperience) : null,
        noOfCreditsEarned: noOfCreditsEarned ? parseInt(noOfCreditsEarned) : null,
        noOfContactHours: noOfContactHours ? parseInt(noOfContactHours) : null,
        noOfFacultyBelowThreshold: noOfFacultyBelowThreshold ? parseInt(noOfFacultyBelowThreshold) : null,
        implementingNEP: implementingNEP !== undefined ? implementingNEP : null,
        implementingMEME: implementingMEME !== undefined ? implementingMEME : null,
        interCollegeCompetitions: interCollegeCompetitions ? parseInt(interCollegeCompetitions) : null,
        intraCollegeCompetitions: intraCollegeCompetitions ? parseInt(intraCollegeCompetitions) : null,
        noOfClubs: noOfClubs ? parseInt(noOfClubs) : null,
        mentorMenteeSystem: mentorMenteeSystem || null,
        studentCounsellor: studentCounsellor !== undefined ? studentCounsellor : null,
        noOfProgramsConducted: noOfProgramsConducted ? parseInt(noOfProgramsConducted) : null,
        foreignLanguageTraining: foreignLanguageTraining || null,
      },
    });

    // Save Section C dynamic data
    if (admissions && Array.isArray(admissions)) {
      await prisma.admission.createMany({
        data: admissions.map(a => ({
          ...a,
          instituteId,
          percentage: a.filled && a.intake ? (a.filled / a.intake) * 100 : 0,
        })),
      });
    }

    // Handle FacultyDetail and YearlyFacultySummary
    if (facultyDetails && Array.isArray(facultyDetails)) {
      // Save FacultyDetail with computed total
      const facultyDetailData = facultyDetails.map(fd => ({
        ...fd,
        instituteId,
        total: (fd.professors || 0) + (fd.associateProfessors || 0) + (fd.assistantProfessors || 0),
      }));

      await prisma.facultyDetail.createMany({
        data: facultyDetailData,
      });

      // Aggregate FacultyDetail by year for YearlyFacultySummary
      const yearSummaries = {};
      facultyDetailData.forEach(fd => {
        if (!yearSummaries[fd.year]) {
          yearSummaries[fd.year] = {
            totalProfessors: 0,
            totalAssociateProfessors: 0,
            totalAssistantProfessors: 0,
            totalFaculty: 0,
          };
        }
        yearSummaries[fd.year].totalProfessors += fd.professors || 0;
        yearSummaries[fd.year].totalAssociateProfessors += fd.associateProfessors || 0;
        yearSummaries[fd.year].totalAssistantProfessors += fd.assistantProfessors || 0;
        yearSummaries[fd.year].totalFaculty += fd.total;
      });

      // Save or update YearlyFacultySummary
      const yearlyFacultySummaryData = Object.entries(yearSummaries).map(([year, summary]) => ({
        instituteId,
        year,
        totalProfessors: summary.totalProfessors,
        totalAssociateProfessors: summary.totalAssociateProfessors,
        totalAssistantProfessors: summary.totalAssistantProfessors,
        totalFaculty: summary.totalFaculty,
        V: (3 * summary.totalProfessors + 2 * summary.totalAssociateProfessors + 1 * summary.totalAssistantProfessors) / 2.5,
      }));

      await prisma.yearlyFacultySummary.createMany({
        data: yearlyFacultySummaryData,
      });
    }

    if (phdInfos && Array.isArray(phdInfos)) {
      await prisma.phDInformation.createMany({
        data: phdInfos.map(p => ({
          ...p,
          instituteId,
          percentage: p.totalFaculties ? (p.phdHolders / p.totalFaculties) * 100 : 0,
        })),
      });
    }
    if (placements && Array.isArray(placements)) {
      await prisma.placement.createMany({
        data: placements.map(pl => ({
          ...pl,
          instituteId,
          total: (pl.placements || 0) + (pl.higherEducation || 0) + (pl.entrepreneurship || 0),
        })),
      });
    }
    if (studentCounts && Array.isArray(studentCounts)) {
      await prisma.studentCount.createMany({
        data: studentCounts.map(sc => ({
          ...sc,
          instituteId,
          percentageY: sc.x && sc.n ? (sc.x / sc.n) * 100 : 0,
        })),
      });
    }
    if (placementSalaries && Array.isArray(placementSalaries)) {
      await prisma.placementSalary.createMany({
        data: placementSalaries.map(ps => ({ ...ps, instituteId })),
      });
    }
    if (studentContacts && Array.isArray(studentContacts)) {
      await prisma.studentContact.createMany({
        data: studentContacts.map(st => ({ ...st, instituteId })),
      });
    }
    if (activeMoUs && Array.isArray(activeMoUs)) {
      await prisma.activeMoU.createMany({
        data: activeMoUs.map(amu => ({ ...amu, instituteId })),
      });
    }
    if (moUForeignUniversities && Array.isArray(moUForeignUniversities)) {
      await prisma.moUForeignUniversity.createMany({
        data: moUForeignUniversities.map(mou => ({
          universityName: mou.university,
          country: mou.country,
          validUpto: mou.validUpto ? new Date(mou.validUpto) : null,
          link: mou.link,
          instituteId,
        })),
      });
    }

    res.status(200).json({ message: 'Section C data submitted successfully', submissionId: submission.id });
  } catch (error) {
    console.error('Error submitting Section C:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

exports.getSectionC = async (req, res) => {
  try {
    const userId = req.user.id;
    const { year } = req.query;

    const institute = await prisma.institute.findUnique({
      where: { userId },
      select: {
        id: true,
        averageTeachingExperience: true,
        noOfCreditsEarned: true,
        noOfContactHours: true,
        noOfFacultyBelowThreshold: true,
        implementingNEP: true,
        implementingMEME: true,
        interCollegeCompetitions: true,
        intraCollegeCompetitions: true,
        noOfClubs: true,
        mentorMenteeSystem: true,
        studentCounsellor: true,
        noOfProgramsConducted: true,
        foreignLanguageTraining: true,
      },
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

    const submissionYear = year ? parseInt(year) : yearConfig.currentYear;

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
            admissions: true,
            facultyDetails: true,
            yearlyFacultySummaries: true,
            phdInfos: true,
            placements: true,
            studentCounts: true,
            placementSalaries: true,
            studentContacts: true,
            activeMoUs: true,
            moUForeignUniversities: true,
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
      sectionCDriveLink: submission.sectionCDriveLink,
      averageTeachingExperience: institute.averageTeachingExperience,
      noOfCreditsEarned: institute.noOfCreditsEarned,
      noOfContactHours: institute.noOfContactHours,
      noOfFacultyBelowThreshold: institute.noOfFacultyBelowThreshold,
      implementingNEP: institute.implementingNEP,
      implementingMEME: institute.implementingMEME,
      interCollegeCompetitions: institute.interCollegeCompetitions,
      intraCollegeCompetitions: institute.intraCollegeCompetitions,
      noOfClubs: institute.noOfClubs,
      mentorMenteeSystem: institute.mentorMenteeSystem,
      studentCounsellor: institute.studentCounsellor,
      noOfProgramsConducted: institute.noOfProgramsConducted,
      foreignLanguageTraining: institute.foreignLanguageTraining,
      admissions: submission.institute.admissions,
      facultyDetails: submission.institute.facultyDetails,
      yearlyFacultySummaries: submission.institute.yearlyFacultySummaries,
      phdInfos: submission.institute.phdInfos,
      placements: submission.institute.placements,
      studentCounts: submission.institute.studentCounts,
      placementSalaries: submission.institute.placementSalaries,
      studentContacts: submission.institute.studentContacts,
      activeMoUs: submission.institute.activeMoUs,
      moUForeignUniversities: submission.institute.moUForeignUniversities,
    });
  } catch (error) {
    console.error('Error getting Section C:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

exports.putSectionC = async (req, res) => {
  try {
    const userId = req.user.id;
    const { year } = req.query;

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

    const submissionYear = year ? parseInt(year) : yearConfig.currentYear;

    const {
      admissions,
      facultyDetails,
      phdInfos,
      placements,
      studentCounts,
      placementSalaries,
      studentContacts,
      activeMoUs,
      moUForeignUniversities,
      sectionCDriveLink,
      averageTeachingExperience,
      noOfCreditsEarned,
      noOfContactHours,
      noOfFacultyBelowThreshold,
      implementingNEP,
      implementingMEME,
      interCollegeCompetitions,
      intraCollegeCompetitions,
      noOfClubs,
      mentorMenteeSystem,
      studentCounsellor,
      noOfProgramsConducted,
      foreignLanguageTraining,
    } = req.body;

    validateYears(
      [admissions, facultyDetails, phdInfos, placements, studentCounts, placementSalaries, activeMoUs],
      [yearConfig.p, yearConfig.pMinus1, yearConfig.pMinus2]
    );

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

    await prisma.submission.update({
      where: {
        instituteId_submissionYear: {
          instituteId,
          submissionYear,
        },
      },
      data: {
        status: 'DRAFT',
        sectionCDriveLink,
      },
    });

    await prisma.institute.update({
      where: { id: instituteId },
      data: {
        averageTeachingExperience: averageTeachingExperience ? parseFloat(averageTeachingExperience) : null,
        noOfCreditsEarned: noOfCreditsEarned ? parseInt(noOfCreditsEarned) : null,
        noOfContactHours: noOfContactHours ? parseInt(noOfContactHours) : null,
        noOfFacultyBelowThreshold: noOfFacultyBelowThreshold ? parseInt(noOfFacultyBelowThreshold) : null,
        implementingNEP: implementingNEP !== undefined ? implementingNEP : null,
        implementingMEME: implementingMEME !== undefined ? implementingMEME : null,
        interCollegeCompetitions: interCollegeCompetitions ? parseInt(interCollegeCompetitions) : null,
        intraCollegeCompetitions: intraCollegeCompetitions ? parseInt(intraCollegeCompetitions) : null,
        noOfClubs: noOfClubs ? parseInt(noOfClubs) : null,
        mentorMenteeSystem: mentorMenteeSystem || null,
        studentCounsellor: studentCounsellor !== undefined ? studentCounsellor : null,
        noOfProgramsConducted: noOfProgramsConducted ? parseInt(noOfProgramsConducted) : null,
        foreignLanguageTraining: foreignLanguageTraining || null,
      },
    });

    // Delete existing Section C dynamic data
    await prisma.admission.deleteMany({ where: { instituteId } });
    await prisma.facultyDetail.deleteMany({ where: { instituteId } });
    await prisma.yearlyFacultySummary.deleteMany({ where: { instituteId } });
    await prisma.phDInformation.deleteMany({ where: { instituteId } });
    await prisma.placement.deleteMany({ where: { instituteId } });
    await prisma.studentCount.deleteMany({ where: { instituteId } });
    await prisma.placementSalary.deleteMany({ where: { instituteId } });
    await prisma.studentContact.deleteMany({ where: { instituteId } });
    await prisma.activeMoU.deleteMany({ where: { instituteId } });
    await prisma.moUForeignUniversity.deleteMany({ where: { instituteId } });

    // Save new Section C dynamic data
    if (admissions && Array.isArray(admissions)) {
      await prisma.admission.createMany({
        data: admissions.map(a => ({
          ...a,
          instituteId,
          percentage: a.filled && a.intake ? (a.filled / a.intake) * 100 : 0,
        })),
      });
    }

    // Handle FacultyDetail and YearlyFacultySummary
    if (facultyDetails && Array.isArray(facultyDetails)) {
      // Save FacultyDetail with computed total
      const facultyDetailData = facultyDetails.map(fd => ({
        ...fd,
        instituteId,
        total: (fd.professors || 0) + (fd.associateProfessors || 0) + (fd.assistantProfessors || 0),
      }));

      await prisma.facultyDetail.createMany({
        data: facultyDetailData,
      });

      // Aggregate FacultyDetail by year for YearlyFacultySummary
      const yearSummaries = {};
      facultyDetailData.forEach(fd => {
        if (!yearSummaries[fd.year]) {
          yearSummaries[fd.year] = {
            totalProfessors: 0,
            totalAssociateProfessors: 0,
            totalAssistantProfessors: 0,
            totalFaculty: 0,
          };
        }
        yearSummaries[fd.year].totalProfessors += fd.professors || 0;
        yearSummaries[fd.year].totalAssociateProfessors += fd.associateProfessors || 0;
        yearSummaries[fd.year].totalAssistantProfessors += fd.assistantProfessors || 0;
        yearSummaries[fd.year].totalFaculty += fd.total;
      });

      // Save YearlyFacultySummary
      const yearlyFacultySummaryData = Object.entries(yearSummaries).map(([year, summary]) => ({
        instituteId,
        year,
        totalProfessors: summary.totalProfessors,
        totalAssociateProfessors: summary.totalAssociateProfessors,
        totalAssistantProfessors: summary.totalAssistantProfessors,
        totalFaculty: summary.totalFaculty,
        V: (3 * summary.totalProfessors + 2 * summary.totalAssociateProfessors + 1 * summary.totalAssistantProfessors) / 2.5,
      }));

      await prisma.yearlyFacultySummary.createMany({
        data: yearlyFacultySummaryData,
      });
    }

    if (phdInfos && Array.isArray(phdInfos)) {
      await prisma.phDInformation.createMany({
        data: phdInfos.map(p => ({
          ...p,
          instituteId,
          percentage: p.totalFaculties ? (p.phdHolders / p.totalFaculties) * 100 : 0,
        })),
      });
    }
    if (placements && Array.isArray(placements)) {
      await prisma.placement.createMany({
        data: placements.map(pl => ({
          ...pl,
          instituteId,
          total: (pl.placements || 0) + (pl.higherEducation || 0) + (pl.entrepreneurship || 0),
        })),
      });
    }
    if (studentCounts && Array.isArray(studentCounts)) {
      await prisma.studentCount.createMany({
        data: studentCounts.map(sc => ({
          ...sc,
          instituteId,
          percentageY: sc.x && sc.n ? (sc.x / sc.n) * 100 : 0,
        })),
      });
    }
    if (placementSalaries && Array.isArray(placementSalaries)) {
      await prisma.placementSalary.createMany({
        data: placementSalaries.map(ps => ({ ...ps, instituteId })),
      });
    }
    if (studentContacts && Array.isArray(studentContacts)) {
      await prisma.studentContact.createMany({
        data: studentContacts.map(st => ({ ...st, instituteId })),
      });
    }
    if (activeMoUs && Array.isArray(activeMoUs)) {
      await prisma.activeMoU.createMany({
        data: activeMoUs.map(amu => ({ ...amu, instituteId })),
      });
    }
    if (moUForeignUniversities && Array.isArray(moUForeignUniversities)) {
      await prisma.moUForeignUniversity.createMany({
        data: moUForeignUniversities.map(mou => ({
          universityName: mou.university,
          country: mou.country,
          validUpto: mou.validUpto ? new Date(mou.validUpto) : null,
          link: mou.link,
          instituteId,
        })),
      });
    }

    res.status(200).json({ message: 'Section C data updated successfully', submissionId: submission.id });
  } catch (error) {
    console.error('Error updating Section C:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};