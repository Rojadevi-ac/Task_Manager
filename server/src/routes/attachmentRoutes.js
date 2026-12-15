const express = require('express');
const router = express.Router();
const { deleteAttachment } = require('../controllers/attachmentController');
const { protect } = require('../middleware/auth');
const { blockViewerMutations } = require('../middleware/rbac');

router.use(protect);
router.use(blockViewerMutations);

router.delete('/:id', deleteAttachment);

module.exports = router;
