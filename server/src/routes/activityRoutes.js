const express = require('express');
const router = express.Router();
const { getActivities } = require('../controllers/activityController');
const { protect } = require('../middleware/auth');
const { requireWorkspaceRole } = require('../middleware/rbac');

router.use(protect);
router.use(requireWorkspaceRole());

router.get('/', getActivities);

module.exports = router;
