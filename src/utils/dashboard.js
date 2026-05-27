const FRAMEWORK_META = {
  deepeval: {
    id: 'deepeval',
    name: 'DeepEval',
    color: '#2563eb',
    accent: '#dbeafe',
    description: 'Metric-heavy evaluation coverage with regression-ready scoring and prompt quality checks.',
    features: ['Research-backed metrics', 'Regression view', 'CI-friendly benchmarking'],
  },
  arize_phoenix: {
    id: 'arize_phoenix',
    name: 'Arize Phoenix',
    color: '#0f766e',
    accent: '#ccfbf1',
    description: 'Trace-first observability with runtime health, evaluation overlays, and RAG diagnostics.',
    features: ['Trace exploration', 'Latency and token signals', 'Eval overlays'],
  },
  trulens: {
    id: 'trulens',
    name: 'TruLens',
    color: '#7c3aed',
    accent: '#ede9fe',
    description: 'Leaderboard-oriented feedback review with record-level inspection and quality comparisons.',
    features: ['Leaderboard view', 'Feedback scores', 'Per-run review'],
  },
  opik: {
    id: 'opik',
    name: 'Opik',
    color: '#b45309',
    accent: '#fef3c7',
    description: 'Experiment monitoring and project insights focused on operational signals and scenario coverage.',
    features: ['Experiment comparison', 'Operational widgets', 'Scenario monitoring'],
  },
};

export function normalizeFrameworkId(value) {
  if (!value) return 'deepeval';
  return String(value).toLowerCase().replace(/\s+/g, '_');
}

export function getFrameworkMeta(value) {
  const id = normalizeFrameworkId(value);
  return FRAMEWORK_META[id] || {
    id,
    name: value || 'Unknown Framework',
    color: '#475569',
    accent: '#e2e8f0',
    description: 'Evaluation dashboard summary.',
    features: ['Run monitoring', 'Metric review', 'Project insights'],
  };
}

export function getFrameworkCatalog() {
  return Object.values(FRAMEWORK_META);
}

export function getRunScore(run) {
  if (typeof run?.score === 'number') {
    return run.score;
  }

  const turnScores = (run?.turns || [])
    .map((turn) => Number(turn?.overall_score))
    .filter((score) => Number.isFinite(score));

  if (turnScores.length > 0) {
    return average(turnScores);
  }

  return null;
}

export function getRunPassRate(run) {
  const turns = run?.turns || [];

  if (turns.length > 0) {
    const passedTurns = turns.filter((turn) => turn?.overall_passed).length;
    return (passedTurns / turns.length) * 100;
  }

  if (run?.status === 'completed') return 100;
  if (run?.status === 'failed') return 0;
  return null;
}

export function getMetricCount(run) {
  return (run?.turns || []).reduce((sum, turn) => sum + (turn?.metrics?.length || 0), 0);
}

export function getPassedMetricCount(run) {
  return (run?.turns || []).reduce(
    (sum, turn) => sum + (turn?.metrics || []).filter((metric) => metric?.passed).length,
    0
  );
}

export function buildLeaderboardRows(runs) {
  return runs.map((run, index) => ({
    rank: index + 1,
    id: run.id,
    label: run.run_label || `Run ${index + 1}`,
    framework: getFrameworkMeta(run.framework),
    status: run.status || 'unknown',
    score: getRunScore(run),
    passRate: getRunPassRate(run),
    metrics: getMetricCount(run),
    createdAt: run.created_at,
  })).sort((a, b) => {
    const aScore = a.score ?? -1;
    const bScore = b.score ?? -1;
    return bScore - aScore;
  }).map((row, index) => ({ ...row, rank: index + 1 }));
}

export function buildMetricCategorySummary(runs) {
  const buckets = {
    quality: { label: 'Quality', scoreTotal: 0, scoreCount: 0, passed: 0, total: 0 },
    retrieval: { label: 'Retrieval', scoreTotal: 0, scoreCount: 0, passed: 0, total: 0 },
    safety: { label: 'Safety', scoreTotal: 0, scoreCount: 0, passed: 0, total: 0 },
    operations: { label: 'Operations', scoreTotal: 0, scoreCount: 0, passed: 0, total: 0 },
  };

  runs.forEach((run) => {
    (run?.turns || []).forEach((turn) => {
      (turn?.metrics || []).forEach((metric) => {
        const bucket = buckets[categorizeMetric(metric?.name || metric?.metric)];
        const score = Number(metric?.score);

        bucket.total += 1;
        if (metric?.passed) bucket.passed += 1;
        if (Number.isFinite(score)) {
          bucket.scoreTotal += score;
          bucket.scoreCount += 1;
        }
      });
    });
  });

  return Object.entries(buckets).map(([key, value]) => ({
    key,
    label: value.label,
    averageScore: value.scoreCount > 0 ? averageFromTotals(value.scoreTotal, value.scoreCount) : null,
    passRate: value.total > 0 ? (value.passed / value.total) * 100 : null,
    total: value.total,
  }));
}

export function buildProjectSnapshot(project, runs) {
  const scores = runs.map(getRunScore).filter((score) => score !== null);
  const passRates = runs.map(getRunPassRate).filter((rate) => rate !== null);
  const totalMetrics = runs.reduce((sum, run) => sum + getMetricCount(run), 0);
  const passedMetrics = runs.reduce((sum, run) => sum + getPassedMetricCount(run), 0);

  return {
    framework: getFrameworkMeta(project?.framework),
    totalRuns: runs.length,
    averageScore: scores.length > 0 ? average(scores) : null,
    averagePassRate: passRates.length > 0 ? average(passRates) : null,
    totalMetrics,
    passedMetrics,
    latestRun: runs[0] || null,
  };
}

export function formatPercent(value) {
  if (value === null || value === undefined || Number.isNaN(value)) return 'N/A';
  return `${Math.round(value)}%`;
}

export function formatScore(value) {
  if (value === null || value === undefined || Number.isNaN(value)) return 'N/A';
  return Number(value).toFixed(value > 10 ? 0 : 2);
}

function categorizeMetric(name) {
  const value = String(name || '').toLowerCase();

  if (/(retriev|context|ground|rag|document|chunk)/.test(value)) return 'retrieval';
  if (/(tox|bias|safety|harm|jailbreak|halluc|risk)/.test(value)) return 'safety';
  if (/(latency|cost|token|duration|time|error|tool|span|trace)/.test(value)) return 'operations';
  return 'quality';
}

function average(values) {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function averageFromTotals(total, count) {
  return count > 0 ? total / count : null;
}
