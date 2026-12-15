const WorkspaceMember = require('../models/WorkspaceMember');
const ProjectMember = require('../models/ProjectMember');
const Project = require('../models/Project');

// Global middleware to block any CRUD mutations (POST, PUT, PATCH, DELETE) for viewer mode
const blockViewerMutations = (req, res, next) => {
  if (!req.user) return next();

  const isViewer =
    req.user.role === 'viewer' ||
    req.workspaceRole === 'viewer' ||
    req.workspaceRole === 'guest';

  const isMutating = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method);

  // Exempt auth logout and refresh
  const isAuthExempt =
    req.originalUrl?.includes('/api/auth/logout') ||
    req.originalUrl?.includes('/api/auth/refresh');

  if (isViewer && isMutating && !isAuthExempt) {
    return res.status(403).json({
      success: false,
      code: 'READ_ONLY_ACCESS',
      message: 'Read-only mode: Viewers cannot create, edit, or delete items.',
    });
  }

  next();
};

// Authorize system platform roles
const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'Unauthorized' });
    }

    const isViewer = req.user.role === 'viewer';

    if (isViewer && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
      return res.status(403).json({
        success: false,
        code: 'READ_ONLY_ACCESS',
        message: 'Read-only mode: Viewers cannot create, edit, or delete items.',
      });
    }

    if (req.user.role === 'super_admin' || roles.includes(req.user.role)) {
      return next();
    }

    return res.status(403).json({
      success: false,
      message: `Access denied. Requires one of: ${roles.join(', ')}`,
    });
  };
};

// Check workspace membership without HTTP-method mutation block (for read-only inference POST routes)
const requireWorkspaceMembership = async (req, res, next) => {
  try {
    const workspaceId =
      req.headers['x-workspace-id'] ||
      req.params.workspaceId ||
      req.body.workspaceId ||
      req.query.workspaceId;

    if (!workspaceId) {
      return res.status(400).json({
        success: false,
        message: 'Workspace context (X-Workspace-ID header or parameter) is required',
      });
    }

    if (req.user.role === 'super_admin') {
      req.workspaceRole = 'workspace_admin';
      req.workspaceId = workspaceId;
      return next();
    }

    const membership = await WorkspaceMember.findOne({
      workspaceId,
      userId: req.user._id,
    });

    if (!membership) {
      return res.status(403).json({
        success: false,
        message: 'You are not a member of this workspace',
      });
    }

    req.workspaceRole = membership.role;
    req.workspaceId = workspaceId;
    next();
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

// Check workspace membership and role
const requireWorkspaceRole = (...allowedRoles) => {
  return async (req, res, next) => {
    try {
      const workspaceId =
        req.headers['x-workspace-id'] ||
        req.params.workspaceId ||
        req.body.workspaceId ||
        req.query.workspaceId;

      if (!workspaceId) {
        return res.status(400).json({
          success: false,
          message: 'Workspace context (X-Workspace-ID header or parameter) is required',
        });
      }

      if (req.user.role === 'super_admin') {
        req.workspaceRole = 'workspace_admin';
        req.workspaceId = workspaceId;
        return next();
      }

      const membership = await WorkspaceMember.findOne({
        workspaceId,
        userId: req.user._id,
      });

      if (!membership) {
        return res.status(403).json({
          success: false,
          message: 'You are not a member of this workspace',
        });
      }

      const isViewer =
        req.user.role === 'viewer' ||
        membership.role === 'viewer' ||
        membership.role === 'guest';

      // Strictly disallow all CRUD write operations for viewers
      if (isViewer && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
        return res.status(403).json({
          success: false,
          code: 'READ_ONLY_ACCESS',
          message: 'Read-only mode: Viewers cannot create, edit, or delete items.',
        });
      }

      if (
        allowedRoles.length > 0 &&
        !allowedRoles.includes(membership.role) &&
        membership.role !== 'workspace_admin'
      ) {
        return res.status(403).json({
          success: false,
          message: `Insufficient workspace permissions. Requires: ${allowedRoles.join(', ')}`,
        });
      }

      req.workspaceRole = membership.role;
      req.workspaceId = workspaceId;
      next();
    } catch (err) {
      return res.status(500).json({ success: false, message: err.message });
    }
  };
};

module.exports = {
  blockViewerMutations,
  authorize,
  requireWorkspaceRole,
  requireWorkspaceMembership,
};
