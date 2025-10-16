const { prisma } = require('../config/db.js');
const myCache = require('../utils/cache.js');

// Helper function to format dates if provided
const formatDate = (dateStr) => {
  if (!dateStr) return null;
  const date = new Date(dateStr);
  if (isNaN(date.getTime())) {
    throw new Error(`Invalid date format: ${dateStr}`);
  }
  return date;
};

const createInstitute = async (req, res) => {
  try {
    const userId = req.user.id; // Extracted from auth middleware

    // Destructure required fields from the request body
    const {
      name, yearEstablished, address, pinCode, state, website, headName,
      ownership, category, affiliatedUniversity, aicteApproval, nbaAccredited,
      naacScore, naacValidity, otherAccreditations, applicantName,
      applicantDesignation, applicantContact, applicantEmail, field
    } = req.body;

    // Validate required fields
    const requiredFields = [
      'name', 'yearEstablished', 'address', 'pinCode', 'state', 'headName',
      'ownership', 'category', 'applicantName', 'applicantDesignation',
      'applicantContact', 'applicantEmail', 'field'
    ];
    const missingFields = requiredFields.filter(field => !req.body[field] && req.body[field] !== null);
    if (missingFields.length > 0) {
      return res.status(400).json({ error: `Missing required fields: ${missingFields.join(', ')}` });
    }

    // Validate ownership enum
    const validOwnerships = ['GOVERNMENT', 'PRIVATE_AIDED', 'PRIVATE_UNAIDED', 'OTHER'];
    if (!validOwnerships.includes(ownership)) {
      return res.status(400).json({ error: `Invalid ownership value. Must be one of: ${validOwnerships.join(', ')}` });
    }

    // Validate category enum
    const validCategories = ['CENTRAL_UNIVERSITY', 'STATE_UNIVERSITY', 'DEEMED_TO_BE_UNIVERSITY', 'OTHER'];
    if (!validCategories.includes(category)) {
      return res.status(400).json({ error: `Invalid category value. Must be one of: ${validCategories.join(', ')}` });
    }

    // Validate field
    const validFields = ['ENGINEERING', 'ARTS_SCIENCE'];
    if (!validFields.includes(field)) {
      return res.status(400).json({ error: `Invalid field value. Must be one of: ${validFields.join(', ')}` });
    }

    // Check if the user already has an institute
    const existingInstitute = await prisma.institute.findUnique({ where: { userId } });
    if (existingInstitute) {
      return res.status(400).json({ error: 'Institute already registered for this user' });
    }

    // Create the institute record
    const institute = await prisma.institute.create({
      data: {
        userId,
        name,
        yearEstablished: parseInt(yearEstablished),
        address,
        pinCode,
        state,
        website,
        headName,
        ownership,
        category,
        affiliatedUniversity,
        aicteApproval,
        nbaAccredited: formatDate(nbaAccredited),
        naacScore: naacScore ? parseFloat(naacScore) : null,
        naacValidity: formatDate(naacValidity),
        otherAccreditations,
        applicantName,
        applicantDesignation,
        applicantContact,
        applicantEmail,
        field,
      },
    });

    // Create or update submission record for the current year
    const currentYear = new Date().getFullYear();
    await prisma.submission.upsert({
      where: { instituteId_submissionYear: { instituteId: institute.id, submissionYear: currentYear } },
      update: {
        sectionACompleted: true,
        status: 'DRAFT',
        updatedAt: new Date(),
      },
      create: {
        instituteId: institute.id,
        submissionYear: currentYear,
        sectionACompleted: true,
        status: 'DRAFT',
      },
    });

    // Invalidate cache for this user
    const cacheKey = `institute_user_${userId}`;
    myCache.del(cacheKey);
    console.log(`Cache invalidated for key: ${cacheKey}`);

    res.status(201).json({ message: 'Institute registered successfully and Section A marked as completed', institute });
  } catch (error) {
    console.error('Error creating institute:', error);
    res.status(400).json({ error: error.message || 'Failed to create institute' });
  }
};

const getInstitute = async (req, res) => {
  try {
    const userId = req.user.id;
    const cacheKey = `institute_user_${userId}`;
    console.log('Fetching institute for userId:', userId); // Debug log

    // Measure cache hit/miss time
    const startTime = performance.now();

    // Check cache first
    const cachedInstitute = myCache.get(cacheKey);
    if (cachedInstitute) {
      const endTime = performance.now();
      console.log(`Cache HIT for key: ${cacheKey}, time taken: ${(endTime - startTime).toFixed(3)} ms`);
      return res.status(200).json(cachedInstitute);
    }

    // Cache miss: query the database
    console.log(`Cache MISS for key: ${cacheKey}`);
    const dbStartTime = performance.now();
    const institute = await prisma.institute.findUnique({
      where: { userId },
      include: { user: { select: { id: true, username: true, institutionType: true } } },
    });

    const dbEndTime = performance.now();
    console.log(`Database query time: ${(dbEndTime - dbStartTime).toFixed(3)} ms`);

    if (!institute) {
      console.log('No institute found for userId:', userId); // Debug log
      return res.status(404).json({ error: 'Institute not found' });
    }

    // Store in cache
    myCache.set(cacheKey, institute);
    console.log(`Cached institute data for key: ${cacheKey}`);

    const endTime = performance.now();
    console.log(`Cache MISS total time (including DB): ${(endTime - startTime).toFixed(3)} ms`);

    res.status(200).json(institute);
  } catch (error) {
    console.error('Error retrieving institute:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

const updateInstitute = async (req, res) => {
  try {
    const userId = req.user.id;
    const {
      name, yearEstablished, address, pinCode, state, website, headName,
      ownership, category, affiliatedUniversity, aicteApproval, nbaAccredited,
      naacScore, naacValidity, otherAccreditations, applicantName,
      applicantDesignation, applicantContact, applicantEmail, field
    } = req.body;

    // Validate required fields
    const requiredFields = [
      'name', 'yearEstablished', 'address', 'pinCode', 'state', 'headName',
      'ownership', 'category', 'applicantName', 'applicantDesignation',
      'applicantContact', 'applicantEmail', 'field'
    ];
    const missingFields = requiredFields.filter(field => !req.body[field] && req.body[field] !== null);
    if (missingFields.length > 0) {
      return res.status(400).json({ error: `Missing required fields: ${missingFields.join(', ')}` });
    }

    // Validate ownership enum
    const validOwnerships = ['GOVERNMENT', 'PRIVATE_AIDED', 'PRIVATE_UNAIDED', 'OTHER'];
    if (!validOwnerships.includes(ownership)) {
      return res.status(400).json({ error: `Invalid ownership value. Must be one of: ${validOwnerships.join(', ')}` });
    }

    // Validate category enum
    const validCategories = ['CENTRAL_UNIVERSITY', 'STATE_UNIVERSITY', 'DEEMED_TO_BE_UNIVERSITY', 'OTHER'];
    if (!validCategories.includes(category)) {
      return res.status(400).json({ error: `Invalid category value. Must be one of: ${validCategories.join(', ')}` });
    }

    // Validate field
    const validFields = ['ENGINEERING', 'ARTS_SCIENCE'];
    if (!validFields.includes(field)) {
      return res.status(400).json({ error: `Invalid field value. Must be one of: ${validFields.join(', ')}` });
    }

    const institute = await prisma.institute.findUnique({ where: { userId } });
    if (!institute) {
      return res.status(404).json({ error: 'Institute not found' });
    }

    const updatedInstitute = await prisma.institute.update({
      where: { userId },
      data: {
        name,
        yearEstablished: yearEstablished ? parseInt(yearEstablished) : undefined,
        address,
        pinCode,
        state,
        website,
        headName,
        ownership,
        category,
        affiliatedUniversity,
        aicteApproval,
        nbaAccredited: formatDate(nbaAccredited),
        naacScore: naacScore ? parseFloat(naacScore) : undefined,
        naacValidity: formatDate(naacValidity),
        otherAccreditations,
        applicantName,
        applicantDesignation,
        applicantContact,
        applicantEmail,
        field,
      },
    });

    // Update submission record for the current year
    const currentYear = new Date().getFullYear();
    await prisma.submission.upsert({
      where: { instituteId_submissionYear: { instituteId: institute.id, submissionYear: currentYear } },
      update: {
        sectionACompleted: true,
        status: 'DRAFT',
        updatedAt: new Date(),
      },
      create: {
        instituteId: institute.id,
        submissionYear: currentYear,
        sectionACompleted: true,
        status: 'DRAFT',
      },
    });

    // Invalidate cache for this user
    const cacheKey = `institute_user_${userId}`;
    myCache.del(cacheKey);
    console.log(`Cache invalidated for key: ${cacheKey}`);

    res.status(200).json({ message: 'Institute updated successfully and Section A marked as completed', institute: updatedInstitute });
  } catch (error) {
    console.error('Error updating institute:', error);
    res.status(400).json({ error: error.message || 'Failed to update institute' });
  }
};

const getInstituteById = async (req, res) => {
  try {
    const instituteId = req.params.id;
    if (!instituteId) {
      return res.status(400).json({ error: 'Institute ID is required' });
    }

    if (req.user.role !== 'ADMIN' && req.user.institute?.id !== instituteId) {
      return res.status(403).json({ error: 'Unauthorized access' });
    }

    const cacheKey = `institute_id_${instituteId}`;
    // Measure cache hit/miss time
    const startTime = performance.now();

    // Check cache first
    const cachedInstitute = myCache.get(cacheKey);
    if (cachedInstitute) {
      const endTime = performance.now();
      console.log(`Cache HIT for key: ${cacheKey}, time taken: ${(endTime - startTime).toFixed(3)} ms`);
      return res.status(200).json(cachedInstitute);
    }

    // Cache miss: query the database
    console.log(`Cache MISS for key: ${cacheKey}`);
    const dbStartTime = performance.now();
    const institute = await prisma.institute.findUnique({
      where: { id: instituteId },
      include: { user: { select: { id: true, username: true, institutionType: true } } },
    });

    const dbEndTime = performance.now();
    console.log(`Database query time: ${(dbEndTime - dbStartTime).toFixed(3)} ms`);

    if (!institute) {
      return res.status(404).json({ error: 'Institute not found' });
    }

    // Store in cache
    myCache.set(cacheKey, institute);
    console.log(`Cached institute data for key: ${cacheKey}`);

    const endTime = performance.now();
    console.log(`Cache MISS total time (including DB): ${(endTime - startTime).toFixed(3)} ms`);

    res.status(200).json(institute);
  } catch (error) {
    console.error('Error retrieving institute by ID:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

const getCurrentUser = async (req, res) => {
  try {
    const userId = req.user.id;
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        username: true,
        email: true,
        institutionType: true,
        isVerified: true,
        createdAt: true,
        lastLogin: true,
        institute: {
          select: {
            name: true,
            address: true,
            applicantContact: true,
            applicantDesignation: true,
            applicantEmail: true,
          },
        },
      },
    });

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    res.status(200).json(user);
  } catch (error) {
    console.error('Error retrieving user:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

module.exports = { createInstitute, getInstitute, updateInstitute, getInstituteById, getCurrentUser };