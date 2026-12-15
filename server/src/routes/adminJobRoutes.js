const express = require('express');
const router = express.Router();
const {
  getJobsHealthStatus,
  triggerJobManually,
  triggerAllJobsManually,
} = require('../controllers/adminJobController');
const { protect } = require('../middleware/auth');
const { authorize } = require('../middleware/rbac');

// All admin cron routes require authentication and Super Admin role
router.use(protect);

router.get('/status', authorize('super_admin'), getJobsHealthStatus);
router.post('/run/:jobName', authorize('super_admin'), triggerJobManually);
router.post('/run-all', authorize('super_admin'), triggerAllJobsManually);

module.exports = router;
