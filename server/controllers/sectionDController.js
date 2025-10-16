const { prisma } = require('../config/db.js');
const { getInstituteAndYearConfig } = require('./submissionController');
const myCache = require('../utils/cache.js');

exports.submitSectionD = async (req, res) => {
  try {
    const userId = req.user.id;
    const { instituteId, yearConfig } = await getInstituteAndYearConfig(userId);

    const {
      campusArea,
      totalBuiltUpArea,
      noClassrooms,
      noLaboratories,
      noFacultyCabins,
      noConferenceHalls,
      noAuditoriums,
      studentComputerRatio,
      hasSTP,
      stpDetails,
      moUWasteDisposal,
      hasNSS,
      hasNCC,
      cellsCommittees,
      hasATM,
      hasWiFi,
      wifiDetails,
      hasIQAC,
      iqacEstablishmentDate,
      centralLibraryArea,
      noVolumes,
      noBooksAddedLast3,
      noPrintedJournals,
      noOnlineJournals,
      avgFacultyVisitsPerMonth,
      avgStudentVisitsPerMonth,
      hasDigitalLibrary,
      hasSolar,
      solarDetails,
      hasSustainability,
      sustainabilityDetails,
      hasHostel,
      hostels,
      hasFacultyQuarters,
      facultyQuarters,
      guestRooms,
      medicalFacilities,
      hasSportsFacilities,
      sportsFacilities,
      hasDeptLibrary,
      departmentLibraries,
      sectionDDriveLink
    } = req.body;

    // Create or update submission
    const submission = await prisma.submission.upsert({
      where: {
        instituteId_submissionYear: {
          instituteId,
          submissionYear: yearConfig.currentYear,
        },
      },
      update: {
        sectionDCompleted: true,
        status: 'DRAFT',
        sectionDDriveLink,
        updatedAt: new Date(),
      },
      create: {
        instituteId,
        submissionYear: yearConfig.currentYear,
        sectionDCompleted: true,
        status: 'DRAFT',
        sectionDDriveLink,
      },
    });

    // Update Institute with static fields
    await prisma.institute.update({
      where: { id: instituteId },
      data: {
        campusArea: campusArea ? parseFloat(campusArea) : null,
        totalBuiltUpArea: totalBuiltUpArea ? parseFloat(totalBuiltUpArea) : null,
        noClassrooms: noClassrooms ? parseInt(noClassrooms) : null,
        noLaboratories: noLaboratories ? parseInt(noLaboratories) : null,
        noFacultyCabins: noFacultyCabins ? parseInt(noFacultyCabins) : null,
        noConferenceHalls: noConferenceHalls ? parseInt(noConferenceHalls) : null,
        noAuditoriums: noAuditoriums ? parseInt(noAuditoriums) : null,
        studentComputerRatio: studentComputerRatio ? parseFloat(studentComputerRatio) : null,
        stpPlant: hasSTP === 'yes' ? stpDetails || 'Yes' : 'No',
        moUWasteDisposal: moUWasteDisposal === 'yes',
        hasNSS: hasNSS === 'yes',
        hasNCC: hasNCC === 'yes',
        cellsCommittees: cellsCommittees || null,
        hasATM: hasATM === 'yes',
        hasWifi: hasWiFi === 'yes' ? wifiDetails || 'Yes' : 'No',
        hasIQAC: hasIQAC === 'yes' ? new Date(iqacEstablishmentDate) : null,
        centralLibraryArea: centralLibraryArea ? parseFloat(centralLibraryArea) : null,
        noVolumes: noVolumes ? parseInt(noVolumes) : null,
        noBooksAddedLast3: noBooksAddedLast3 ? parseInt(noBooksAddedLast3) : null,
        noPrintedJournals: noPrintedJournals ? parseInt(noPrintedJournals) : null,
        noOnlineJournals: noOnlineJournals ? parseInt(noOnlineJournals) : null,
        avgFacultyVisitsPerMonth: avgFacultyVisitsPerMonth ? parseInt(avgFacultyVisitsPerMonth) : null,
        avgStudentVisitsPerMonth: avgStudentVisitsPerMonth ? parseInt(avgStudentVisitsPerMonth) : null,
        digitalLibrary: hasDigitalLibrary === 'yes',
        solarPower: hasSolar === 'yes' ? solarDetails || 'Yes' : 'No',
        sustainableDevelopment: hasSustainability === 'yes' ? sustainabilityDetails || 'Yes' : 'No',
      },
    });

    // Delete existing Section D table-based data
    await prisma.hostel.deleteMany({ where: { instituteId } });
    await prisma.facultyQuarters.deleteMany({ where: { instituteId } });
    await prisma.guestRooms.deleteMany({ where: { instituteId } });
    await prisma.medicalFacilities.deleteMany({ where: { instituteId } });
    await prisma.sportsFacility.deleteMany({ where: { instituteId } });
    await prisma.departmentLibrary.deleteMany({ where: { instituteId } });

    // Save Section D table-based data
    if (hasHostel === 'yes' && hostels && typeof hostels === 'object') {
      await prisma.hostel.createMany({
        data: [
          {
            instituteId,
            type: 'Boys',
            noRooms: parseInt(hostels.boys.noRooms) || 0,
            capacity: parseInt(hostels.boys.capacity) || 0,
            occupied: parseInt(hostels.boys.occupied) || 0,
          },
          {
            instituteId,
            type: 'Girls',
            noRooms: parseInt(hostels.girls.noRooms) || 0,
            capacity: parseInt(hostels.girls.capacity) || 0,
            occupied: parseInt(hostels.girls.occupied) || 0,
          },
          {
            instituteId,
            type: 'Total',
            noRooms: (parseInt(hostels.boys.noRooms) || 0) + (parseInt(hostels.girls.noRooms) || 0),
            capacity: (parseInt(hostels.boys.capacity) || 0) + (parseInt(hostels.girls.capacity) || 0),
            occupied: (parseInt(hostels.boys.occupied) || 0) + (parseInt(hostels.girls.occupied) || 0),
          },
        ],
      });
    }

    if (hasFacultyQuarters === 'yes' && facultyQuarters && typeof facultyQuarters === 'object') {
      await prisma.facultyQuarters.upsert({
        where: { instituteId },
        update: {
          noQuarters: parseInt(facultyQuarters.noQuarters) || 0,
          occupied: parseInt(facultyQuarters.occupied) || 0,
        },
        create: {
          instituteId,
          noQuarters: parseInt(facultyQuarters.noQuarters) || 0,
          occupied: parseInt(facultyQuarters.occupied) || 0,
        },
      });
    }

    if (guestRooms && typeof guestRooms === 'object') {
      await prisma.guestRooms.upsert({
        where: { instituteId },
        update: {
          guestRooms: parseInt(guestRooms.guestRooms) || 0,
          commonBoys: parseInt(guestRooms.commonBoys) || 0,
          commonGirls: parseInt(guestRooms.commonGirls) || 0,
        },
        create: {
          instituteId,
          guestRooms: parseInt(guestRooms.guestRooms) || 0,
          commonBoys: parseInt(guestRooms.commonBoys) || 0,
          commonGirls: parseInt(guestRooms.commonGirls) || 0,
        },
      });
    }

    if (medicalFacilities && typeof medicalFacilities === 'object') {
      await prisma.medicalFacilities.upsert({
        where: { instituteId },
        update: {
          registeredPractitioner: medicalFacilities.registeredPractitioner === 'yes',
          nursingAssistant: medicalFacilities.nursingAssistant === 'yes',
          emergencyMedicines: medicalFacilities.emergencyMedicines === 'yes',
        },
        create: {
          instituteId,
          registeredPractitioner: medicalFacilities.registeredPractitioner === 'yes',
          nursingAssistant: medicalFacilities.nursingAssistant === 'yes',
          emergencyMedicines: medicalFacilities.emergencyMedicines === 'yes',
        },
      });
    }

    if (hasSportsFacilities === 'yes' && sportsFacilities && Array.isArray(sportsFacilities)) {
      await prisma.sportsFacility.createMany({
        data: sportsFacilities.map(sf => ({
          instituteId,
          particular: sf.particular,
          area: sf.area ? parseFloat(sf.area) : null,
        })),
      });
    }

    if (hasDeptLibrary === 'yes' && departmentLibraries && Array.isArray(departmentLibraries)) {
      await prisma.departmentLibrary.createMany({
        data: departmentLibraries.map(dl => ({
          instituteId,
          departmentName: dl.department,
          noVolumes: dl.volumes ? parseInt(dl.volumes) : null,
        })),
      });
    }

    // Invalidate cache for this user
    const cacheKey = `institute_user_${userId}`;
    myCache.del(cacheKey);
    console.log(`Cache invalidated for key: ${cacheKey}`);

    res.status(200).json({ message: 'Section D data submitted successfully', submissionId: submission.id });
  } catch (error) {
    console.error('Error submitting Section D:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

exports.getSectionD = async (req, res) => {
  try {
    const userId = req.user.id;
    const { year } = req.query;

    const institute = await prisma.institute.findUnique({
      where: { userId },
      select: {
        id: true,
        campusArea: true,
        totalBuiltUpArea: true,
        noClassrooms: true,
        noLaboratories: true,
        noFacultyCabins: true,
        noConferenceHalls: true,
        noAuditoriums: true,
        studentComputerRatio: true,
        stpPlant: true,
        moUWasteDisposal: true,
        hasNSS: true,
        hasNCC: true,
        cellsCommittees: true,
        hasATM: true,
        hasWifi: true,
        hasIQAC: true,
        centralLibraryArea: true,
        noVolumes: true,
        noBooksAddedLast3: true,
        noPrintedJournals: true,
        noOnlineJournals: true,
        avgFacultyVisitsPerMonth: true,
        avgStudentVisitsPerMonth: true,
        digitalLibrary: true,
        solarPower: true,
        sustainableDevelopment: true,
        hostels: true,
        facultyQuarters: true,
        guestRooms: true,
        medicalFacilities: true,
        sportsFacilities: true,
        departmentLibraries: true,
      },
    });

    if (!institute) {
      return res.status(404).json({ error: 'Institute not found for this user' });
    }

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
          instituteId: institute.id,
          submissionYear,
        },
      },
      select: { id: true, status: true, sectionDCompleted: true, sectionDDriveLink: true },
    });

    if (!submission) {
      return res.status(404).json({ error: 'Submission not found for this year' });
    }

    // Format response to match frontend expectations
    const response = {
      submissionId: submission.id,
      status: submission.status,
      sectionDCompleted: submission.sectionDCompleted,
      sectionDDriveLink: submission.sectionDDriveLink,
      campusArea: institute.campusArea,
      totalBuiltUpArea: institute.totalBuiltUpArea,
      noClassrooms: institute.noClassrooms,
      noLaboratories: institute.noLaboratories,
      noFacultyCabins: institute.noFacultyCabins,
      noConferenceHalls: institute.noConferenceHalls,
      noAuditoriums: institute.noAuditoriums,
      studentComputerRatio: institute.studentComputerRatio,
      hasSTP: institute.stpPlant && institute.stpPlant !== 'No' ? 'yes' : 'no',
      stpDetails: institute.stpPlant && institute.stpPlant !== 'No' ? institute.stpPlant : null,
      moUWasteDisposal: institute.moUWasteDisposal ? 'yes' : 'no',
      hasNSS: institute.hasNSS ? 'yes' : 'no',
      hasNCC: institute.hasNCC ? 'yes' : 'no',
      cellsCommittees: institute.cellsCommittees,
      hasATM: institute.hasATM ? 'yes' : 'no',
      hasWiFi: institute.hasWifi && institute.hasWifi !== 'No' ? 'yes' : 'no',
      wifiDetails: institute.hasWifi && institute.hasWifi !== 'No' ? institute.hasWifi : null,
      hasIQAC: institute.hasIQAC ? 'yes' : 'no',
      iqacEstablishmentDate: institute.hasIQAC ? institute.hasIQAC.toISOString() : null,
      centralLibraryArea: institute.centralLibraryArea,
      noVolumes: institute.noVolumes,
      noBooksAddedLast3: institute.noBooksAddedLast3,
      noPrintedJournals: institute.noPrintedJournals,
      noOnlineJournals: institute.noOnlineJournals,
      avgFacultyVisitsPerMonth: institute.avgFacultyVisitsPerMonth,
      avgStudentVisitsPerMonth: institute.avgStudentVisitsPerMonth,
      hasDigitalLibrary: institute.digitalLibrary ? 'yes' : 'no',
      hasSolar: institute.solarPower && institute.solarPower !== 'No' ? 'yes' : 'no',
      solarDetails: institute.solarPower && institute.solarPower !== 'No' ? institute.solarPower : null,
      hasSustainability: institute.sustainableDevelopment && institute.sustainableDevelopment !== 'No' ? 'yes' : 'no',
      sustainabilityDetails: institute.sustainableDevelopment && institute.sustainableDevelopment !== 'No' ? institute.sustainableDevelopment : null,
      hasHostel: institute.hostels.length > 0 ? 'yes' : 'no',
      hostels: institute.hostels.reduce(
        (acc, hostel) => {
          if (hostel.type === 'Boys') acc.boys = { noRooms: hostel.noRooms, capacity: hostel.capacity, occupied: hostel.occupied };
          if (hostel.type === 'Girls') acc.girls = { noRooms: hostel.noRooms, capacity: hostel.capacity, occupied: hostel.occupied };
          if (hostel.type === 'Total') acc.total = { noRooms: hostel.noRooms, capacity: hostel.capacity, occupied: hostel.occupied };
          return acc;
        },
        { boys: {}, girls: {}, total: {} }
      ),
      hasFacultyQuarters: institute.facultyQuarters ? 'yes' : 'no',
      facultyQuarters: institute.facultyQuarters ? {
        noQuarters: institute.facultyQuarters.noQuarters,
        occupied: institute.facultyQuarters.occupied,
      } : {},
      guestRooms: institute.guestRooms ? {
        guestRooms: institute.guestRooms.guestRooms,
        commonBoys: institute.guestRooms.commonBoys,
        commonGirls: institute.guestRooms.commonGirls,
      } : {},
      medicalFacilities: institute.medicalFacilities ? {
        registeredPractitioner: institute.medicalFacilities.registeredPractitioner ? 'yes' : 'no',
        nursingAssistant: institute.medicalFacilities.nursingAssistant ? 'yes' : 'no',
        emergencyMedicines: institute.medicalFacilities.emergencyMedicines ? 'yes' : 'no',
      } : {},
      hasSportsFacilities: institute.sportsFacilities.length > 0 ? 'yes' : 'no',
      sportsFacilities: institute.sportsFacilities.map(sf => ({
        id: sf.id,
        particular: sf.particular,
        area: sf.area,
      })),
      hasDeptLibrary: institute.departmentLibraries.length > 0 ? 'yes' : 'no',
      departmentLibraries: institute.departmentLibraries.map(dl => ({
        id: dl.id,
        department: dl.departmentName,
        volumes: dl.noVolumes,
      })),
    };

    res.status(200).json(response);
  } catch (error) {
    console.error('Error getting Section D:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

exports.putSectionD = async (req, res) => {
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
      campusArea,
      totalBuiltUpArea,
      noClassrooms,
      noLaboratories,
      noFacultyCabins,
      noConferenceHalls,
      noAuditoriums,
      studentComputerRatio,
      hasSTP,
      stpDetails,
      moUWasteDisposal,
      hasNSS,
      hasNCC,
      cellsCommittees,
      hasATM,
      hasWiFi,
      wifiDetails,
      hasIQAC,
      iqacEstablishmentDate,
      centralLibraryArea,
      noVolumes,
      noBooksAddedLast3,
      noPrintedJournals,
      noOnlineJournals,
      avgFacultyVisitsPerMonth,
      avgStudentVisitsPerMonth,
      hasDigitalLibrary,
      hasSolar,
      solarDetails,
      hasSustainability,
      sustainabilityDetails,
      hasHostel,
      hostels,
      hasFacultyQuarters,
      facultyQuarters,
      guestRooms,
      medicalFacilities,
      hasSportsFacilities,
      sportsFacilities,
      hasDeptLibrary,
      departmentLibraries,
      sectionDDriveLink
    } = req.body;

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
        sectionDCompleted: true,
        status: 'DRAFT',
        sectionDDriveLink,
        updatedAt: new Date(),
      },
    });

    // Update Institute with static fields
    await prisma.institute.update({
      where: { id: instituteId },
      data: {
        campusArea: campusArea ? parseFloat(campusArea) : null,
        totalBuiltUpArea: totalBuiltUpArea ? parseFloat(totalBuiltUpArea) : null,
        noClassrooms: noClassrooms ? parseInt(noClassrooms) : null,
        noLaboratories: noLaboratories ? parseInt(noLaboratories) : null,
        noFacultyCabins: noFacultyCabins ? parseInt(noFacultyCabins) : null,
        noConferenceHalls: noConferenceHalls ? parseInt(noConferenceHalls) : null,
        noAuditoriums: noAuditoriums ? parseInt(noAuditoriums) : null,
        studentComputerRatio: studentComputerRatio ? parseFloat(studentComputerRatio) : null,
        stpPlant: hasSTP === 'yes' ? stpDetails || 'Yes' : 'No',
        moUWasteDisposal: moUWasteDisposal === 'yes',
        hasNSS: hasNSS === 'yes',
        hasNCC: hasNCC === 'yes',
        cellsCommittees: cellsCommittees || null,
        hasATM: hasATM === 'yes',
        hasWifi: hasWiFi === 'yes' ? wifiDetails || 'Yes' : 'No',
        hasIQAC: hasIQAC === 'yes' ? new Date(iqacEstablishmentDate) : null,
        centralLibraryArea: centralLibraryArea ? parseFloat(centralLibraryArea) : null,
        noVolumes: noVolumes ? parseInt(noVolumes) : null,
        noBooksAddedLast3: noBooksAddedLast3 ? parseInt(noBooksAddedLast3) : null,
        noPrintedJournals: noPrintedJournals ? parseInt(noPrintedJournals) : null,
        noOnlineJournals: noOnlineJournals ? parseInt(noOnlineJournals) : null,
        avgFacultyVisitsPerMonth: avgFacultyVisitsPerMonth ? parseInt(avgFacultyVisitsPerMonth) : null,
        avgStudentVisitsPerMonth: avgStudentVisitsPerMonth ? parseInt(avgStudentVisitsPerMonth) : null,
        digitalLibrary: hasDigitalLibrary === 'yes',
        solarPower: hasSolar === 'yes' ? solarDetails || 'Yes' : 'No',
        sustainableDevelopment: hasSustainability === 'yes' ? sustainabilityDetails || 'Yes' : 'No',
      },
    });

    // Delete existing Section D table-based data
    await prisma.hostel.deleteMany({ where: { instituteId } });
    await prisma.facultyQuarters.deleteMany({ where: { instituteId } });
    await prisma.guestRooms.deleteMany({ where: { instituteId } });
    await prisma.medicalFacilities.deleteMany({ where: { instituteId } });
    await prisma.sportsFacility.deleteMany({ where: { instituteId } });
    await prisma.departmentLibrary.deleteMany({ where: { instituteId } });

    // Save new Section D table-based data
    if (hasHostel === 'yes' && hostels && typeof hostels === 'object') {
      await prisma.hostel.createMany({
        data: [
          {
            instituteId,
            type: 'Boys',
            noRooms: parseInt(hostels.boys.noRooms) || 0,
            capacity: parseInt(hostels.boys.capacity) || 0,
            occupied: parseInt(hostels.boys.occupied) || 0,
          },
          {
            instituteId,
            type: 'Girls',
            noRooms: parseInt(hostels.girls.noRooms) || 0,
            capacity: parseInt(hostels.girls.capacity) || 0,
            occupied: parseInt(hostels.girls.occupied) || 0,
          },
          {
            instituteId,
            type: 'Total',
            noRooms: (parseInt(hostels.boys.noRooms) || 0) + (parseInt(hostels.girls.noRooms) || 0),
            capacity: (parseInt(hostels.boys.capacity) || 0) + (parseInt(hostels.girls.capacity) || 0),
            occupied: (parseInt(hostels.boys.occupied) || 0) + (parseInt(hostels.girls.occupied) || 0),
          },
        ],
      });
    }

    if (hasFacultyQuarters === 'yes' && facultyQuarters && typeof facultyQuarters === 'object') {
      await prisma.facultyQuarters.upsert({
        where: { instituteId },
        update: {
          noQuarters: parseInt(facultyQuarters.noQuarters) || 0,
          occupied: parseInt(facultyQuarters.occupied) || 0,
        },
        create: {
          instituteId,
          noQuarters: parseInt(facultyQuarters.noQuarters) || 0,
          occupied: parseInt(facultyQuarters.occupied) || 0,
        },
      });
    }

    if (guestRooms && typeof guestRooms === 'object') {
      await prisma.guestRooms.upsert({
        where: { instituteId },
        update: {
          guestRooms: parseInt(guestRooms.guestRooms) || 0,
          commonBoys: parseInt(guestRooms.commonBoys) || 0,
          commonGirls: parseInt(guestRooms.commonGirls) || 0,
        },
        create: {
          instituteId,
          guestRooms: parseInt(guestRooms.guestRooms) || 0,
          commonBoys: parseInt(guestRooms.commonBoys) || 0,
          commonGirls: parseInt(guestRooms.commonGirls) || 0,
        },
      });
    }

    if (medicalFacilities && typeof medicalFacilities === 'object') {
      await prisma.medicalFacilities.upsert({
        where: { instituteId },
        update: {
          registeredPractitioner: medicalFacilities.registeredPractitioner === 'yes',
          nursingAssistant: medicalFacilities.nursingAssistant === 'yes',
          emergencyMedicines: medicalFacilities.emergencyMedicines === 'yes',
        },
        create: {
          instituteId,
          registeredPractitioner: medicalFacilities.registeredPractitioner === 'yes',
          nursingAssistant: medicalFacilities.nursingAssistant === 'yes',
          emergencyMedicines: medicalFacilities.emergencyMedicines === 'yes',
        },
      });
    }

    if (hasSportsFacilities === 'yes' && sportsFacilities && Array.isArray(sportsFacilities)) {
      await prisma.sportsFacility.createMany({
        data: sportsFacilities.map(sf => ({
          instituteId,
          particular: sf.particular,
          area: sf.area ? parseFloat(sf.area) : null,
        })),
      });
    }

    if (hasDeptLibrary === 'yes' && departmentLibraries && Array.isArray(departmentLibraries)) {
      await prisma.departmentLibrary.createMany({
        data: departmentLibraries.map(dl => ({
          instituteId,
          departmentName: dl.department,
          noVolumes: dl.volumes ? parseInt(dl.volumes) : null,
        })),
      });
    }

    // Invalidate cache for this user
    const cacheKey = `institute_user_${userId}`;
    myCache.del(cacheKey);
    console.log(`Cache invalidated for key: ${cacheKey}`);

    res.status(200).json({ message: 'Section D data updated successfully', submissionId: submission.id });
  } catch (error) {
    console.error('Error updating Section D:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};