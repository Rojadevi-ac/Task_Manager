const express = require('express');
const router = express.Router();
const {
  getProjects,
  getProject,
  createProject,
  updateProject,
  deleteProject,
  getProjectMembers,
  addProjectMember,
  removeProjectMember,
} = require('../controllers/projectController');
const { protect } = require('../middleware/auth');
const { requireWorkspaceRole } = require('../middleware/rbac');

router.use(protect);
router.use(requireWorkspaceRole());

router.get('/', getProjects);
router.post('/', requireWorkspaceRole('workspace_admin', 'project_manager'), createProject);
router.get('/:id', getProject);
router.put('/:id', requireWorkspaceRole('workspace_admin', 'project_manager'), updateProject);
router.delete('/:id', requireWorkspaceRole('workspace_admin', 'project_manager'), deleteProject);

// Members
router.get('/:id/members', getProjectMembers);
router.post('/:id/members', requireWorkspaceRole('workspace_admin', 'project_manager'), addProjectMember);
router.delete('/:id/members/:memberId', requireWorkspaceRole('workspace_admin', 'project_manager'), removeProjectMember);

module.exports = router;
