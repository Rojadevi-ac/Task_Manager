const { connectDB, disconnectDB } = require('../config/db');
const { runJobByName, jobRegistry, getJobStatus } = require('./index');

const runManualJobs = async () => {
  console.log('🧪 ========================================================');
  console.log('🧪 Manual / Development Cron Job Execution Runner');
  console.log('🧪 ========================================================\n');

  try {
    await connectDB();

    const targetJob = process.argv[2];

    if (targetJob && jobRegistry[targetJob]) {
      console.log(`Executing target job: ${targetJob}...`);
      const result = await runJobByName(targetJob);
      console.log('\nExecution Result:', JSON.stringify(result, null, 2));
    } else {
      console.log('Executing all registered background jobs in sequence...\n');
      for (const [key, job] of Object.entries(jobRegistry)) {
        console.log(`▶️ Running: ${job.name} (${key})...`);
        const result = await runJobByName(key);
        console.log(`   Result:`, result.success ? '✅ SUCCESS' : '❌ FAILED', result.stats || result.error);
      }
    }

    console.log('\n📊 Final Scheduler Status:');
    console.log(JSON.stringify(getJobStatus(), null, 2));
    console.log('\n🎉 Done executing jobs.');
  } catch (error) {
    console.error('Fatal runner error:', error);
  } finally {
    await disconnectDB();
    process.exit(0);
  }
};

runManualJobs();
