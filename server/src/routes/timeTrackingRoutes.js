const express = require('express');
const router = express.Router();
const {
  getTimeEntries,
  getActiveTimer,
  startTimer,
  stopTimer,
  logManualTime,
  deleteTimeEntry,
  getTimeSummary,
} = require('../controllers/timeTrackingController');
const { protect } = require('../middleware/auth');
const { requireWorkspaceRole } = require('../middleware/rbac');

router.use(protect);
router.use(requireWorkspaceRole());

router.get('/', getTimeEntries);
router.get('/active', getActiveTimer);
router.get('/summary', getTimeSummary);
router.post('/start', startTimer);
router.post('/stop', stopTimer);
router.post('/manual', logManualTime);
router.delete('/:id', deleteTimeEntry);

module.exports = router;
