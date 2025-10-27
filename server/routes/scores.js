const express = require('express');
const router = express.Router();
const scoreController = require('../controllers/scoreController');
const { auth, requireRole } = require('../middleware/auth');

// Judges
router.get('/judges', auth, scoreController.listJudges);
router.post('/judges', auth, requireRole('superadmin', 'admin'), scoreController.createJudge);

// Score entry
router.post('/', auth, requireRole('superadmin', 'admin', 'dataentry'), scoreController.enterScores);
router.get('/event/:eventId', auth, scoreController.getEventScores);

// Results
router.post('/calculate/:eventId', auth, requireRole('superadmin', 'admin', 'dataentry'), scoreController.calculateResults);
router.get('/results/:eventId', auth, scoreController.getEventResults);
router.post('/verify/:eventId', auth, requireRole('superadmin', 'admin', 'verifier'), scoreController.verifyResults);
router.post('/publish/:eventId', auth, requireRole('superadmin', 'admin'), scoreController.publishResults);

// Championship
router.get('/championship', auth, scoreController.getChampionshipStandings);
router.post('/championship/visibility', auth, requireRole('superadmin', 'admin'), scoreController.toggleChampionshipVisibility);

module.exports = router;
