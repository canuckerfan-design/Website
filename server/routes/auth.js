const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const { auth, requireRole } = require('../middleware/auth');

router.post('/login', authController.login);
router.get('/me', auth, authController.getCurrentUser);
router.post('/users', auth, requireRole('superadmin'), authController.createUser);
router.get('/users', auth, requireRole('superadmin', 'admin'), authController.listUsers);
router.put('/users/:id', auth, requireRole('superadmin'), authController.updateUser);

module.exports = router;
