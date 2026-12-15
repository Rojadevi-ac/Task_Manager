const { connectInMemory, disconnectDB } = require('../config/db');
const { seedData } = require('../seeds/seed');
const Workspace = require('../models/Workspace');
const { runAiEvaluationSuite } = require('./evalSuite');

const runEvalCli = async () => {
  console.log('📊 ========================================================');
  console.log('📊 TeamFlow Gen AI Evaluation & Benchmark Suite');
  console.log('📊 ========================================================\n');

  try {
    await connectInMemory();
    await seedData();

    const workspace = await Workspace.findOne({ slug: 'product-dev' }).lean();
    if (!workspace) {
      throw new Error('Seeded product-dev workspace not found');
    }

    const report = await runAiEvaluationSuite({ workspaceId: workspace._id });

    console.log(`\nProvider: ${report.provider} | Model: ${report.model} | Embeddings: ${report.embeddingModel}`);
    console.log(`Total Eval Duration: ${report.totalDurationMs}ms\n`);
    console.log('1. Retrieval Benchmark (12 Golden Queries):');
    console.log(
      `   - Keyword ($regex) Baseline : Recall@5 = ${report.retrieval.regexBaseline.recallAt5}% | MRR@5 = ${report.retrieval.regexBaseline.mrrAt5}`
    );
    console.log(
      `   - Hybrid RRF (BM25 + Vector): Recall@5 = ${report.retrieval.hybridRrf.recallAt5}% | MRR@5 = ${report.retrieval.hybridRrf.mrrAt5} (+${report.retrieval.recallGainPct}% Recall@5)`
    );
    console.log(`   - Avg Hybrid Search Latency : ${report.retrieval.avgSearchLatencyMs}ms\n`);
    console.log('2. Guardrails, Structured Output & Tool-Calling:');
    console.log(`   - Tenant Isolation          : ${report.guardrails.tenantIsolationPassed ? 'PASS' : 'FAIL'}`);
    console.log(`   - Prompt-Injection Defense  : ${report.guardrails.injectionResisted ? 'PASS' : 'FAIL'}`);
    console.log(`   - Citation Groundedness     : ${report.guardrails.citationGroundednessPct}%`);
    console.log(`   - Tool & RBAC Accuracy      : ${report.guardrails.toolAndRbacAccuracyPct}%`);
    console.log(`   - Zod Schema Compliance     : ${report.guardrails.structuredSchemaCompliancePct}%\n`);

    console.log('JSON_REPORT_START');
    console.log(JSON.stringify(report, null, 2));
    console.log('JSON_REPORT_END');
  } catch (err) {
    console.error('❌ AI Eval Suite failed:', err);
    process.exit(1);
  } finally {
    await disconnectDB();
    process.exit(0);
  }
};

runEvalCli();
