const express = require('express');
const router = express.Router();
const {
  register,
  login,
  refresh,
  logout,
  getMe,
  updateProfile,
  changePassword,
  uploadAvatar,
} = require('../controllers/authController');
const { protect } = require('../middleware/auth');
const { blockViewerMutations } = require('../middleware/rbac');
const upload = require('../middleware/upload');

router.post('/register', register);
router.post('/login', login);
router.post('/refresh', refresh);
router.post('/logout', protect, logout);
router.get('/me', protect, getMe);

// Mutating profile routes protected from viewer modifications
router.put('/profile', protect, blockViewerMutations, updateProfile);
router.put('/password', protect, blockViewerMutations, changePassword);
router.post('/avatar', protect, blockViewerMutations, upload.single('avatar'), uploadAvatar);

module.exports = router;
