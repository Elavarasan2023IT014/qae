const express = require('express');
const router = express.Router();
const { authMiddleware } = require('../middleware/authMiddleware');
const { isSubmitted,getSubmissions } = require('../controllers/submissionController');
const sectionBController = require('../controllers/sectionBController');
const sectionCController = require('../controllers/sectionCController');
const sectionDController = require('../controllers/sectionDController');
const sectionEController = require('../controllers/sectionEController');

router.get('/is-submitted', authMiddleware, isSubmitted);
router.get('/submissions', authMiddleware, getSubmissions);

router.post('/submissions/section-b', authMiddleware, sectionBController.submitSectionB);
router.get('/submissions/section-b', authMiddleware, sectionBController.getSectionB);
router.put('/submissions/section-b', authMiddleware, sectionBController.putSectionB);


router.post('/submissions/section-c', authMiddleware, sectionCController.submitSectionC);
router.get('/submissions/section-c', authMiddleware, sectionCController.getSectionC);
router.put('/submissions/section-c', authMiddleware, sectionCController.putSectionC);

router.post('/submissions/section-d', authMiddleware, sectionDController.submitSectionD);
router.get('/submissions/section-d', authMiddleware, sectionDController.getSectionD);
router.put('/submissions/section-d', authMiddleware, sectionDController.putSectionD);

router.post('/submissions/section-e', authMiddleware, sectionEController.submitSectionE);
router.get('/submissions/section-e', authMiddleware, sectionEController.getSectionE);
router.put('/submissions/section-e', authMiddleware, sectionEController.putSectionE);

module.exports = router;