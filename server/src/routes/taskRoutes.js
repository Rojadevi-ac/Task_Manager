const express = require('express');
const router = express.Router();
const {
  getTasks,
  getTaskById,
  createTask,
  updateTask,
  moveTask,
  deleteTask,
  bulkUpdateTasks,
} = require('../controllers/taskController');
const {
  getSubtasks,
  createSubtask,
} = require('../controllers/subtaskController');
const {
  getComments,
  createComment,
} = require('../controllers/commentController');
const {
  getAttachments,
  uploadAttachment,
} = require('../controllers/attachmentController');

const { protect } = require('../middleware/auth');
const { requireWorkspaceRole } = require('../middleware/rbac');
const upload = require('../middleware/upload');

router.use(protect);
router.use(requireWorkspaceRole());

router.get('/', getTasks);
router.post('/', createTask);
router.post('/bulk', bulkUpdateTasks);
router.get('/:id', getTaskById);
router.put('/:id', updateTask);
router.put('/:id/move', moveTask);
router.delete('/:id', deleteTask);

// Subtasks
router.get('/:taskId/subtasks', getSubtasks);
router.post('/:taskId/subtasks', createSubtask);

// Comments
router.get('/:taskId/comments', getComments);
router.post('/:taskId/comments', createComment);

// Attachments
router.get('/:taskId/attachments', getAttachments);
router.post('/:taskId/attachments', upload.single('file'), uploadAttachment);

module.exports = router;
