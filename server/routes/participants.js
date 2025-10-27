const express = require('express');
const router = express.Router();
const participantController = require('../controllers/participantController');
const { auth, requireRole } = require('../middleware/auth');

// Regions
router.get('/regions', auth, participantController.listRegions);
router.post('/regions', auth, requireRole('superadmin', 'admin'), participantController.createRegion);

// Missions
router.get('/missions', auth, participantController.listMissions);
router.post('/missions', auth, requireRole('superadmin', 'admin'), participantController.createMission);

// Participants
router.get('/', auth, participantController.listParticipants);
router.post('/', auth, requireRole('superadmin', 'admin', 'dataentry'), participantController.createParticipant);
router.put('/:id', auth, requireRole('superadmin', 'admin', 'dataentry'), participantController.updateParticipant);
router.delete('/:id', auth, requireRole('superadmin', 'admin'), participantController.deleteParticipant);
router.get('/:id/schedule', auth, participantController.getParticipantSchedule);

// Event registrations
router.post('/register', auth, requireRole('superadmin', 'admin', 'dataentry'), participantController.registerParticipant);
router.delete('/register/:eventId/:participantId', auth, requireRole('superadmin', 'admin', 'dataentry'), participantController.unregisterParticipant);

module.exports = router;
