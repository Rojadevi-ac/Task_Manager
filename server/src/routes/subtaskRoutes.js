const express = require('express');
const router = express.Router();
const { toggleSubtask, updateSubtask, deleteSubtask } = require('../controllers/subtaskController');
const { protect } = require('../middleware/auth');
const { blockViewerMutations } = require('../middleware/rbac');

router.use(protect);
router.use(blockViewerMutations);

router.put('/:id/toggle', toggleSubtask);
router.put('/:id', updateSubtask);
router.delete('/:id', deleteSubtask);

module.exports = router;
