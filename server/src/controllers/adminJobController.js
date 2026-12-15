const { getJobStatus, runJobByName, jobRegistry } = require('../jobs');

// @route   GET /api/admin/jobs/status
const getJobsHealthStatus = async (req, res, next) => {
  try {
    const status = getJobStatus();
    res.status(200).json({
      success: true,
      data: status,
    });
  } catch (error) {
    next(error);
  }
};

// @route   POST /api/admin/jobs/run/:jobName
const triggerJobManually = async (req, res, next) => {
  try {
    const { jobName } = req.params;

    if (!jobRegistry[jobName]) {
      return res.status(400).json({
        success: false,
        message: `Invalid job name '${jobName}'. Valid jobs: ${Object.keys(jobRegistry).join(', ')}`,
      });
    }

    console.log(`⚡ [Admin API] Manual execution requested for job '${jobName}' by user: ${req.user.email}`);
    const result = await runJobByName(jobName);

    res.status(200).json({
      success: true,
      message: `Job '${jobName}' executed successfully`,
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

// @route   POST /api/admin/jobs/run-all
const triggerAllJobsManually = async (req, res, next) => {
  try {
    console.log(`⚡ [Admin API] Manual batch execution requested for ALL jobs by user: ${req.user.email}`);
    const results = {};

    for (const key of Object.keys(jobRegistry)) {
      results[key] = await runJobByName(key);
    }

    res.status(200).json({
      success: true,
      message: 'All background jobs executed',
      data: results,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getJobsHealthStatus,
  triggerJobManually,
  triggerAllJobsManually,
};
