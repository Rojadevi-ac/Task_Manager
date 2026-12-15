const express = require('express');
const router = express.Router();
const {
  getAiStatus,
  hybridSearch,
  askRag,
  agentChat,
  agentChatStream,
  approveAgentAction,
  parseMeetingNotes,
  checkBugDuplicates,
  getLatestDigest,
  generateDigest,
  getAiObservability,
  runAiEval,
} = require('../controllers/aiController');
const { protect } = require('../middleware/auth');
const { requireWorkspaceMembership, blockViewerMutations } = require('../middleware/rbac');

router.use(protect);
router.use(requireWorkspaceMembership);

// Read / inference endpoints (allowed for all workspace members including viewers)
router.get('/status', getAiStatus);
router.get('/search', hybridSearch);
router.post('/ask', askRag);
router.post('/agent', agentChat);
router.post('/agent/stream', agentChatStream);
router.post('/parse-tasks', parseMeetingNotes);
router.post('/check-duplicates', checkBugDuplicates);
router.get('/digest', getLatestDigest);
router.get('/observability', getAiObservability);

// Mutating AI endpoints (strictly blocked for viewers)
router.post('/agent/approve', blockViewerMutations, approveAgentAction);
router.post('/digest/generate', blockViewerMutations, generateDigest);
router.post('/eval/run', blockViewerMutations, runAiEval);

module.exports = router;
