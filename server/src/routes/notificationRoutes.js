const express = require('express');
const router = express.Router();
const {
  getNotifications,
  markAsRead,
  markAllAsRead,
  sendDirectNotification,
} = require('../controllers/notificationController');
const { protect } = require('../middleware/auth');
const { blockViewerMutations } = require('../middleware/rbac');

router.use(protect);

router.get('/', getNotifications);
router.post('/direct', blockViewerMutations, sendDirectNotification);
router.put('/read-all', markAllAsRead);
router.put('/:id/read', markAsRead);

module.exports = router;

