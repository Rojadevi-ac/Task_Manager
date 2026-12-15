const Team = require('../models/Team');
const { logActivity } = require('../utils/activityLogger');

// @route GET /api/teams
const getTeams = async (req, res, next) => {
  try {
    const workspaceId = req.workspaceId;
    const teams = await Team.find({ workspaceId })
      .populate('leadId', 'name email avatar title')
      .populate('members', 'name email avatar title department');

    res.status(200).json({ success: true, data: teams });
  } catch (error) {
    next(error);
  }
};

// @route POST /api/teams
const createTeam = async (req, res, next) => {
  try {
    const workspaceId = req.workspaceId;
    const { name, description, leadId, members = [] } = req.body;

    if (!name) {
      return res.status(400).json({ success: false, message: 'Team name is required' });
    }

    const team = await Team.create({
      name,
      description,
      workspaceId,
      leadId: leadId || req.user._id,
      members: members.length > 0 ? members : [req.user._id],
    });

    const populated = await Team.findById(team._id)
      .populate('leadId', 'name email avatar title')
      .populate('members', 'name email avatar title department');

    res.status(201).json({ success: true, data: populated });
  } catch (error) {
    next(error);
  }
};

// @route PUT /api/teams/:id
const updateTeam = async (req, res, next) => {
  try {
    const { name, description, leadId, members } = req.body;
    const team = await Team.findByIdAndUpdate(
      req.params.id,
      { name, description, leadId, members },
      { new: true, runValidators: true }
    )
      .populate('leadId', 'name email avatar title')
      .populate('members', 'name email avatar title department');

    if (!team) {
      return res.status(404).json({ success: false, message: 'Team not found' });
    }

    res.status(200).json({ success: true, data: team });
  } catch (error) {
    next(error);
  }
};

// @route DELETE /api/teams/:id
const deleteTeam = async (req, res, next) => {
  try {
    const team = await Team.findByIdAndDelete(req.params.id);
    if (!team) {
      return res.status(404).json({ success: false, message: 'Team not found' });
    }
    res.status(200).json({ success: true, message: 'Team deleted successfully' });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getTeams,
  createTeam,
  updateTeam,
  deleteTeam,
};
