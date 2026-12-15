const express = require('express');
const router = express.Router();
const {
  getWorkspaces,
  getWorkspace,
  createWorkspace,
  updateWorkspace,
  deleteWorkspace,
  getWorkspaceMembers,
  inviteWorkspaceMember,
  updateMemberRole,
  removeWorkspaceMember,
} = require('../controllers/workspaceController');
const { protect } = require('../middleware/auth');
const { requireWorkspaceRole, blockViewerMutations } = require('../middleware/rbac');

router.use(protect);

router.get('/', getWorkspaces);
router.post('/', blockViewerMutations, createWorkspace);
// Active Workspace Members Shortcut
router.get('/members', getWorkspaceMembers);

router.get('/:id', getWorkspace);
router.put('/:id', requireWorkspaceRole('workspace_admin'), updateWorkspace);
router.delete('/:id', requireWorkspaceRole('workspace_admin'), deleteWorkspace);

// Members
router.get('/:id/members', getWorkspaceMembers);
router.post('/:id/members', requireWorkspaceRole('workspace_admin', 'project_manager'), inviteWorkspaceMember);
router.put('/:id/members/:memberId', requireWorkspaceRole('workspace_admin'), updateMemberRole);
router.delete('/:id/members/:memberId', requireWorkspaceRole('workspace_admin'), removeWorkspaceMember);

module.exports = router;
