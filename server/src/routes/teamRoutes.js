const express = require('express');
const router = express.Router();
const { getTeams, createTeam, updateTeam, deleteTeam } = require('../controllers/teamController');
const { protect } = require('../middleware/auth');
const { requireWorkspaceRole } = require('../middleware/rbac');

router.use(protect);
router.use(requireWorkspaceRole());

router.get('/', getTeams);
router.post('/', requireWorkspaceRole('workspace_admin', 'project_manager'), createTeam);
router.put('/:id', requireWorkspaceRole('workspace_admin', 'project_manager'), updateTeam);
router.delete('/:id', requireWorkspaceRole('workspace_admin'), deleteTeam);

module.exports = router;
