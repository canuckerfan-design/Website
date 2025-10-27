const express = require('express');
const router = express.Router();
const eventController = require('../controllers/eventController');
const { auth, requireRole } = require('../middleware/auth');

// Categories
router.get('/categories', auth, eventController.listCategories);
router.post('/categories', auth, requireRole('superadmin', 'admin'), eventController.createCategory);
router.put('/categories/:id', auth, requireRole('superadmin', 'admin'), eventController.updateCategory);
router.delete('/categories/:id', auth, requireRole('superadmin', 'admin'), eventController.deleteCategory);

// Events
router.get('/', auth, eventController.listEvents);
router.post('/', auth, requireRole('superadmin', 'admin'), eventController.createEvent);
router.get('/:id', auth, eventController.getEventDetails);
router.put('/:id', auth, requireRole('superadmin', 'admin'), eventController.updateEvent);
router.delete('/:id', auth, requireRole('superadmin', 'admin'), eventController.deleteEvent);

module.exports = router;
