const express = require('express');
const router = express.Router();
const {
  getSprints,
  getSprintById,
  createSprint,
  updateSprint,
  startSprint,
  completeSprint,
  deleteSprint,
} = require('../controllers/sprintController');
const { protect } = require('../middleware/auth');
const { requireWorkspaceRole } = require('../middleware/rbac');

router.use(protect);
router.use(requireWorkspaceRole());

router.get('/', getSprints);
router.post('/', requireWorkspaceRole('workspace_admin', 'project_manager'), createSprint);
router.get('/:id', getSprintById);
router.put('/:id', requireWorkspaceRole('workspace_admin', 'project_manager'), updateSprint);
router.post('/:id/start', requireWorkspaceRole('workspace_admin', 'project_manager'), startSprint);
router.post('/:id/complete', requireWorkspaceRole('workspace_admin', 'project_manager'), completeSprint);
router.delete('/:id', requireWorkspaceRole('workspace_admin', 'project_manager'), deleteSprint);

module.exports = router;
