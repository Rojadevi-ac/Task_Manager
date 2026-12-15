const express = require('express');
const router = express.Router();
const { updateComment, deleteComment } = require('../controllers/commentController');
const { protect } = require('../middleware/auth');
const { blockViewerMutations } = require('../middleware/rbac');

router.use(protect);
router.use(blockViewerMutations);

router.put('/:id', updateComment);
router.delete('/:id', deleteComment);

module.exports = router;
