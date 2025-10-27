const express = require('express');
const router = express.Router();
const exportController = require('../controllers/exportController');
const { auth } = require('../middleware/auth');

router.get('/participant/:participantNumber/pdf', auth, exportController.exportParticipantSchedulePDF);
router.get('/participant/:participantNumber/excel', auth, exportController.exportParticipantScheduleExcel);
router.get('/event/:eventId/excel', auth, exportController.exportEventResultsExcel);

module.exports = router;
