const express = require('express');
const router = express.Router();
const appealController = require('../controllers/appealController');
const { auth, requireRole } = require('../middleware/auth');

router.post('/', auth, appealController.submitAppeal);
router.get('/', auth, requireRole('superadmin', 'admin', 'verifier'), appealController.listAppeals);
router.put('/:id', auth, requireRole('superadmin', 'admin', 'verifier'), appealController.updateAppeal);

module.exports = router;
