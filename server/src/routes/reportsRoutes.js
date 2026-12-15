const express = require('express');
const router = express.Router();
const {
  getWorkspaceOverview,
  getProjectReport,
  exportTasksExcel,
} = require('../controllers/reportsController');
const { protect } = require('../middleware/auth');
const { requireWorkspaceRole } = require('../middleware/rbac');

router.use(protect);
router.use(requireWorkspaceRole());

router.get('/workspace-overview', getWorkspaceOverview);
router.get('/project/:projectId', getProjectReport);
router.get('/export-excel', exportTasksExcel);
router.get('/export-csv', exportTasksExcel); // backward compatible alias

module.exports = router;
