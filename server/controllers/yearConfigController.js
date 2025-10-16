// controllers/yearConfigController.js
const { prisma } = require('../config/db.js');
const { AppError } = require('../utils/errorHandler.js');
const { v4: uuidv4 } = require('uuid');

exports.setYearConfiguration = async (req, res, next) => {
  try {
    if (req.user.role !== 'ADMIN') {
      throw new AppError('Admin access required', 403);
    }
    const { currentYear } = req.body;
    if (!currentYear || !Number.isInteger(currentYear)) {
      throw new AppError('Current year is required and must be an integer', 400);
    }
    const currentYearNum = new Date().getFullYear();
    if (currentYear < currentYearNum - 10 || currentYear > currentYearNum + 10) {
      throw new AppError('Year must be within 10 years of the current year', 400);
    }
    const p = `${currentYear}-${(currentYear + 1) % 100}`.padStart(5, '0');
    const pMinus1 = `${currentYear - 1}-${currentYear % 100}`.padStart(5, '0');
    const pMinus2 = `${currentYear - 2}-${(currentYear - 1) % 100}`.padStart(5, '0');
    const yearConfig = await prisma.yearConfiguration.upsert({
      where: { currentYear },
      create: {
        id: uuidv4(),
        currentYear,
        p,
        pMinus1,
        pMinus2,
        createdBy: req.user.id,
        createdAt: new Date(),
      },
      update: {
        p,
        pMinus1,
        pMinus2,
        createdBy: req.user.id,
        updatedAt: new Date(),
      },
    });
    res.status(200).json({
      message: 'Year configuration set successfully',
      yearConfig,
    });
  } catch (error) {
    next(error);
  }
};

exports.getYearConfiguration = async (req, res, next) => {
  try {
    const yearConfig = await prisma.yearConfiguration.findFirst({
      orderBy: { createdAt: 'desc' },
    });
    if (!yearConfig) {
      throw new AppError('No year configuration found', 404);
    }
    res.status(200).json(yearConfig);
  } catch (error) {
    next(error);
  }
};