import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  Alert,
  Box,
  Button,
  Card,
  Chip,
  CircularProgress,
  Divider,
  LinearProgress,
  Stack,
  Typography,
} from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import AutoGraphIcon from '@mui/icons-material/AutoGraph';
import HubOutlinedIcon from '@mui/icons-material/HubOutlined';
import InsightsOutlinedIcon from '@mui/icons-material/InsightsOutlined';
import LayersOutlinedIcon from '@mui/icons-material/LayersOutlined';
import PlaylistAddCheckCircleOutlinedIcon from '@mui/icons-material/PlaylistAddCheckCircleOutlined';
import RadarOutlinedIcon from '@mui/icons-material/RadarOutlined';
import RouteOutlinedIcon from '@mui/icons-material/RouteOutlined';
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined';
import {
  buildLeaderboardRows,
  buildMetricCategorySummary,
  buildProjectSnapshot,
  formatPercent,
  formatScore,
  getFrameworkCatalog,
  getFrameworkMeta,
} from '../utils/dashboard';

export default function FrameworkDashboard() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const focusRunId = searchParams.get('run');
  const runRefs = useRef({});

  const [project, setProject] = useState(null);
  const [runs, setRuns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchDashboardData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const projectRes = await fetch(`https://etlab-projects.pwc.in/evalforge-be/projects/${id}`, {
        method: 'GET',
        headers: {
          accept: 'application/json',
          Cookie: document.cookie,
        },
        credentials: 'include',
      });

      if (!projectRes.ok) {
        throw new Error('Failed to fetch project dashboard data.');
      }

      const projectData = await projectRes.json();
      setProject(projectData);

      const recentRuns = Array.isArray(projectData?.recent_runs) ? projectData.recent_runs : [];

      const enrichedRuns = await Promise.all(
        recentRuns.map(async (run) => {
          if (run?.turns?.length) return run;

          try {
            const detailRes = await fetch(`https://etlab-projects.pwc.in/evalforge-be/evaluate/run/${run.id}/status`, {
              method: 'GET',
              headers: { accept: 'application/json' },
            });

            if (!detailRes.ok) return run;

            const detailData = await detailRes.json();
            return { ...run, ...detailData };
          } catch {
            return run;
          }
        })
      );

      const sortedRuns = enrichedRuns.sort((a, b) => {
        const aTime = a?.created_at ? new Date(a.created_at).getTime() : 0;
        const bTime = b?.created_at ? new Date(b.created_at).getTime() : 0;
        return bTime - aTime;
      });

      setRuns(sortedRuns);
    } catch (err) {
      console.error(err);
      setError(err.message || 'Unable to load the local dashboard.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchDashboardData();
  }, [fetchDashboardData]);

  useEffect(() => {
    if (!focusRunId || !runRefs.current[focusRunId]) return;

    const target = runRefs.current[focusRunId];
    const timer = window.setTimeout(() => {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 120);

    return () => window.clearTimeout(timer);
  }, [focusRunId, runs]);

  const snapshot = useMemo(() => buildProjectSnapshot(project, runs), [project, runs]);
  const leaderboard = useMemo(() => buildLeaderboardRows(runs), [runs]);
  const metricSummary = useMemo(() => buildMetricCategorySummary(runs), [runs]);
  const operationalSummary = useMemo(() => {
    const completedRuns = runs.filter((run) => run.status === 'completed').length;
    const failedRuns = runs.filter((run) => run.status === 'failed').length;
    const totalTurns = runs.reduce((sum, run) => sum + (run.total_turns || run.turns?.length || 0), 0);
    const activeFrameworks = new Set(runs.map((run) => getFrameworkMeta(run.framework).id)).size;

    return [
      { label: 'Completed Runs', value: completedRuns, tone: '#dcfce7', color: '#166534' },
      { label: 'Failed Runs', value: failedRuns, tone: '#fee2e2', color: '#991b1b' },
      { label: 'Turns Audited', value: totalTurns, tone: '#dbeafe', color: '#1d4ed8' },
      { label: 'Frameworks Used', value: activeFrameworks, tone: '#fef3c7', color: '#92400e' },
    ];
  }, [runs]);
  const frameworkCards = useMemo(() => {
    const activeFramework = snapshot.framework?.id;

    return getFrameworkCatalog().map((framework) => {
      const matchingRuns = runs.filter((run) => getFrameworkMeta(run.framework).id === framework.id);
      const focusScore = matchingRuns.length > 0
        ? buildProjectSnapshot(project, matchingRuns).averageScore
        : null;

      return {
        ...framework,
        isActive: framework.id === activeFramework,
        runCount: matchingRuns.length,
        focusScore,
      };
    });
  }, [project, runs, snapshot.framework]);

  const formatDate = (value) => {
    if (!value) return 'N/A';
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(value));
  };


  if (loading) {
    return (
      <Box sx={{ minHeight: '60vh', display: 'grid', placeItems: 'center' }}>
        <Stack spacing={2} alignItems="center">
          <CircularProgress size={52} thickness={4} />
          <Typography color="text.secondary">Building your local framework dashboard...</Typography>
        </Stack>
      </Box>
    );
  }

  if (error) {
    return (
      <Box sx={{ maxWidth: 1240, mx: 'auto' }}>
        <Button startIcon={<ArrowBackIcon />} onClick={() => navigate(`/project/${id}`)} sx={{ mb: 2 }}>
          Back to Project
        </Button>
        <Alert severity="error" sx={{ borderRadius: 3 }}>{error}</Alert>
      </Box>
    );
  }

  return (
    <Box sx={{ maxWidth: 1240, mx: 'auto', pb: 5 }}>
      <Stack spacing={2.5} sx={{ mb: 3 }}>
        <Box>
          <Button startIcon={<ArrowBackIcon />} onClick={() => navigate(`/project/${id}`)} sx={{ mb: 1 }}>
            Back to Project
          </Button>
          <Typography variant="h4" sx={{ fontWeight: 800, mb: 0.8 }}>
            {project?.name} Local Dashboard
          </Typography>
          <Typography color="text.secondary" sx={{ maxWidth: 760 }}>
            A unified workspace that pulls in the strongest patterns from DeepEval, TruLens, Arize Phoenix, and Opik: experiments, feedback review, traces, and project operations in one local dashboard.
          </Typography>
        </Box>
      </Stack>

      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))', xl: 'repeat(4, minmax(0, 1fr))' },
          gap: 2,
          mb: 3,
        }}
      >
        {[
          {
            label: 'Average Quality Score',
            value: formatScore(snapshot.averageScore),
            subtitle: 'Quality Benchmark',
            icon: <AutoGraphIcon fontSize="small" />,
            color: '#2563eb',
            tone: '#dbeafe',
          },
          {
            label: 'Pass Rate',
            value: formatPercent(snapshot.averagePassRate),
            subtitle: 'Readiness',
            icon: <PlaylistAddCheckCircleOutlinedIcon fontSize="small" />,
            color: '#7c3aed',
            tone: '#ede9fe',
          },
          {
            label: 'Runs Indexed',
            value: snapshot.totalRuns,
            subtitle: 'Experiment History',
            icon: <LayersOutlinedIcon fontSize="small" />,
            color: '#b45309',
            tone: '#fef3c7',
          },
          {
            label: 'Metrics Audited',
            value: snapshot.totalMetrics,
            subtitle: 'Trace Coverage',
            icon: <HubOutlinedIcon fontSize="small" />,
            color: '#0f766e',
            tone: '#ccfbf1',
          },
        ].map((item) => (
          <Card key={item.label} sx={{ p: 2.5, borderRadius: 4 }}>
            <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1.5 }}>
              <Box sx={{ width: 38, height: 38, borderRadius: 3, display: 'grid', placeItems: 'center', bgcolor: item.tone, color: item.color }}>
                {item.icon}
              </Box>
              <Chip label={item.subtitle} size="small" sx={{ bgcolor: '#f8fafc', border: '1px solid #e2e8f0' }} />
            </Stack>
            <Typography variant="body2" color="text.secondary">{item.label}</Typography>
            <Typography variant="h4" sx={{ fontWeight: 800, mt: 0.5 }}>{item.value}</Typography>
          </Card>
        ))}
      </Box>

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', xl: '1.35fr 0.95fr' }, gap: 2.2, mb: 3 }}>
        <Card sx={{ p: 3, borderRadius: 4 }}>
          <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1.6 }}>
            <VisibilityOutlinedIcon color="primary" />
            <Typography variant="h6" sx={{ fontWeight: 800 }}>Framework Hub</Typography>
          </Stack>
          <Typography color="text.secondary" sx={{ mb: 2.2 }}>
            Each card reflects the strongest emphasis of one original dashboard so you can jump between benchmarking, traces, feedback review, and project operations.
          </Typography>

          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'repeat(2, minmax(0, 1fr))' }, gap: 2 }}>
            {frameworkCards.map((framework) => (
              <Card
                key={framework.id}
                sx={{
                  p: 2.2,
                  borderRadius: 3.5,
                  border: `1px solid ${framework.isActive ? framework.color : '#e2e8f0'}`,
                  background: framework.isActive
                    ? `linear-gradient(145deg, ${framework.accent} 0%, #ffffff 80%)`
                    : 'linear-gradient(180deg, #ffffff 0%, #fbfdff 100%)',
                }}
              >
                <Stack direction="row" justifyContent="space-between" spacing={1.2}>
                  <Box>
                    <Typography sx={{ fontWeight: 800, color: framework.color }}>{framework.name}</Typography>
                    <Typography variant="body2" color="text.secondary" sx={{ mt: 0.6 }}>
                      {framework.description}
                    </Typography>
                  </Box>
                  {framework.isActive && (
                    <Chip label="Active" size="small" sx={{ bgcolor: '#ffffffd9', color: framework.color, fontWeight: 700 }} />
                  )}
                </Stack>
                <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap" sx={{ mt: 1.6 }}>
                  {framework.features.map((feature) => (
                    <Chip key={feature} label={feature} size="small" sx={{ bgcolor: '#fff', border: '1px solid #e2e8f0' }} />
                  ))}
                </Stack>
                <Divider sx={{ my: 1.8 }} />
                <Stack direction="row" spacing={2.5}>
                  <Box>
                    <Typography variant="caption" color="text.secondary">Runs</Typography>
                    <Typography sx={{ fontWeight: 800 }}>{framework.runCount}</Typography>
                  </Box>
                  <Box>
                    <Typography variant="caption" color="text.secondary">Score</Typography>
                    <Typography sx={{ fontWeight: 800 }}>{formatScore(framework.focusScore)}</Typography>
                  </Box>
                </Stack>
              </Card>
            ))}
          </Box>
        </Card>

        <Card sx={{ p: 3, borderRadius: 4 }}>
          <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1.6 }}>
            <RadarOutlinedIcon color="secondary" />
            <Typography variant="h6" sx={{ fontWeight: 800 }}>Metrics Lab</Typography>
          </Stack>
          <Typography color="text.secondary" sx={{ mb: 2.2 }}>
            Benchmark-style metric buckets inspired by DeepEval and Confident AI, with pass-rate summaries across the most common evaluation categories.
          </Typography>

          <Stack spacing={2}>
            {metricSummary.map((item) => (
              <Box key={item.key}>
                <Stack direction="row" justifyContent="space-between" sx={{ mb: 0.8 }}>
                  <Typography sx={{ fontWeight: 700 }}>{item.label}</Typography>
                  <Typography variant="body2" color="text.secondary">
                    {item.total} metrics • {formatPercent(item.passRate)}
                  </Typography>
                </Stack>
                <LinearProgress
                  variant="determinate"
                  value={Math.max(0, Math.min(item.passRate || 0, 100))}
                  sx={{
                    height: 10,
                    borderRadius: 999,
                    bgcolor: '#e2e8f0',
                    '& .MuiLinearProgress-bar': { borderRadius: 999 },
                  }}
                />
                <Typography variant="caption" color="text.secondary" sx={{ mt: 0.6, display: 'block' }}>
                  Average score: {formatScore(item.averageScore)}
                </Typography>
              </Box>
            ))}
          </Stack>
        </Card>
      </Box>

      <Card sx={{ p: 3, borderRadius: 4, mb: 3 }}>
        <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1.6 }}>
          <LayersOutlinedIcon color="secondary" />
          <Typography variant="h6" sx={{ fontWeight: 800 }}>Project Insights</Typography>
        </Stack>
        <Typography color="text.secondary" sx={{ mb: 2.2 }}>
          Operations-style run monitoring inspired by Opik dashboards, showing project throughput and execution health at a glance.
        </Typography>

        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))', xl: 'repeat(4, minmax(0, 1fr))' },
            gap: 2,
          }}
        >
          {operationalSummary.map((item) => (
            <Card key={item.label} sx={{ p: 2.2, borderRadius: 3.5, boxShadow: 'none' }}>
              <Box sx={{ width: 38, height: 38, borderRadius: 3, display: 'grid', placeItems: 'center', bgcolor: item.tone, color: item.color, mb: 1.2 }}>
                <LayersOutlinedIcon fontSize="small" />
              </Box>
              <Typography variant="body2" color="text.secondary">{item.label}</Typography>
              <Typography variant="h4" sx={{ fontWeight: 800 }}>{item.value}</Typography>
            </Card>
          ))}
        </Box>
      </Card>

      <Card sx={{ p: 3, borderRadius: 4, mb: 3 }}>
        <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1.6 }}>
          <InsightsOutlinedIcon color="primary" />
          <Typography variant="h6" sx={{ fontWeight: 800 }}>Review Board</Typography>
        </Stack>
        <Typography color="text.secondary" sx={{ mb: 2.2 }}>
          A leaderboard and record-review view inspired by TruLens, with side-by-side run ranking for comparing feedback quality and evaluation outcomes.
        </Typography>

        {leaderboard.length === 0 ? (
          <Typography color="text.secondary">No evaluation runs are available yet.</Typography>
        ) : (
          <Box sx={{ overflowX: 'auto' }}>
            <Box sx={{ minWidth: 860 }}>
              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: '0.7fr 1.6fr 1.1fr 0.9fr 0.9fr 0.9fr 1.2fr',
                  gap: 1.2,
                  px: 1,
                  py: 1.3,
                  borderBottom: '1px solid #e2e8f0',
                  color: 'text.secondary',
                }}
              >
                <Typography variant="caption">Rank</Typography>
                <Typography variant="caption">Run</Typography>
                <Typography variant="caption">Framework</Typography>
                <Typography variant="caption">Status</Typography>
                <Typography variant="caption">Score</Typography>
                <Typography variant="caption">Pass Rate</Typography>
                <Typography variant="caption">Created</Typography>
              </Box>

              {leaderboard.map((row) => (
                <Box
                  key={row.id}
                  sx={{
                    display: 'grid',
                    gridTemplateColumns: '0.7fr 1.6fr 1.1fr 0.9fr 0.9fr 0.9fr 1.2fr',
                    gap: 1.2,
                    px: 1,
                    py: 1.6,
                    alignItems: 'center',
                    borderBottom: '1px solid #eef2f7',
                    bgcolor: focusRunId === String(row.id) ? '#eff6ff' : 'transparent',
                  }}
                >
                  <Typography sx={{ fontWeight: 800 }}>#{row.rank}</Typography>
                  <Box>
                    <Typography sx={{ fontWeight: 700 }}>{row.label}</Typography>
                    <Typography variant="body2" color="text.secondary">
                      {row.metrics} metrics reviewed
                    </Typography>
                  </Box>
                  <Chip
                    label={row.framework.name}
                    size="small"
                    sx={{ width: 'fit-content', bgcolor: row.framework.accent, color: row.framework.color, fontWeight: 700 }}
                  />
                  <Chip
                    label={row.status}
                    size="small"
                    color={row.status === 'completed' ? 'success' : row.status === 'failed' ? 'error' : 'warning'}
                    sx={{ width: 'fit-content', textTransform: 'capitalize', fontWeight: 700 }}
                  />
                  <Typography sx={{ fontWeight: 700 }}>{formatScore(row.score)}</Typography>
                  <Typography sx={{ fontWeight: 700 }}>{formatPercent(row.passRate)}</Typography>
                  <Typography color="text.secondary">{formatDate(row.createdAt)}</Typography>
                </Box>
              ))}
            </Box>
          </Box>
        )}
      </Card>

      <Card sx={{ p: 3, borderRadius: 4 }}>
        <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1.6 }}>
          <RouteOutlinedIcon color="secondary" />
          <Typography variant="h6" sx={{ fontWeight: 800 }}>Trace Explorer</Typography>
        </Stack>
        <Typography color="text.secondary" sx={{ mb: 2.2 }}>
          Trace-first inspection inspired by Arize Phoenix, showing turn-level evidence, metric reasons, and retrieval-focused diagnostics for every run.
        </Typography>

        {runs.length === 0 ? (
          <Typography color="text.secondary">Run traces will appear here after the first evaluation.</Typography>
        ) : (
          <Stack spacing={2.2}>
            {runs.map((run) => {
              const framework = getFrameworkMeta(run.framework);
              const turns = run.turns || [];

              return (
                <Card
                  key={run.id}
                  ref={(node) => {
                    if (node) {
                      runRefs.current[run.id] = node;
                    }
                  }}
                  sx={{ p: 2.5, borderRadius: 3.5, border: focusRunId === String(run.id) ? '1px solid #93c5fd' : '1px solid #e2e8f0' }}
                >
                  <Stack direction={{ xs: 'column', lg: 'row' }} justifyContent="space-between" spacing={2}>
                    <Box>
                      <Stack direction="row" spacing={1} alignItems="center" useFlexGap flexWrap="wrap">
                        <Typography variant="h6" sx={{ fontWeight: 800 }}>
                          {run.run_label || `Run ${run.id}`}
                        </Typography>
                        <Chip label={framework.name} size="small" sx={{ bgcolor: framework.accent, color: framework.color, fontWeight: 700 }} />
                        <Chip
                          label={run.status || 'unknown'}
                          size="small"
                          color={run.status === 'completed' ? 'success' : run.status === 'failed' ? 'error' : 'warning'}
                          sx={{ textTransform: 'capitalize', fontWeight: 700 }}
                        />
                      </Stack>
                      <Typography variant="body2" color="text.secondary" sx={{ mt: 0.8 }}>
                        Created {formatDate(run.created_at)} • Score {formatScore(buildProjectSnapshot(project, [run]).averageScore)} • Pass rate {formatPercent(buildProjectSnapshot(project, [run]).averagePassRate)}
                      </Typography>
                    </Box>
                    <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap">
                      <Chip label={`${turns.length} turns`} variant="outlined" />
                      <Chip label={`${run.total_turns || turns.length || 0} total turns`} variant="outlined" />
                      <Chip label={`${(run.turns || []).reduce((sum, turn) => sum + (turn.metrics?.length || 0), 0)} metrics`} variant="outlined" />
                    </Stack>
                  </Stack>

                  <Divider sx={{ my: 2 }} />

                  {turns.length === 0 ? (
                    <Typography color="text.secondary">
                      Detailed turn data was not returned for this run, but the summary has still been indexed locally.
                    </Typography>
                  ) : (
                    <Stack spacing={2}>
                      {turns.map((turn, index) => (
                        <Card key={turn.id || `${run.id}-${index}`} sx={{ p: 2, borderRadius: 3, bgcolor: '#fbfdff', boxShadow: 'none' }}>
                          <Stack direction={{ xs: 'column', md: 'row' }} justifyContent="space-between" spacing={1.5} sx={{ mb: 1.5 }}>
                            <Box>
                              <Typography sx={{ fontWeight: 800 }}>Turn {index + 1}</Typography>
                              <Typography variant="body2" color="text.secondary">
                                Score {formatScore(turn.overall_score)} • {turn.metrics_passed || 0} passed • {turn.metrics_failed || 0} failed
                              </Typography>
                            </Box>
                            <Chip
                              label={turn.overall_passed ? 'Passed' : 'Needs review'}
                              color={turn.overall_passed ? 'success' : 'error'}
                              variant="outlined"
                              sx={{ fontWeight: 700, width: 'fit-content' }}
                            />
                          </Stack>

                          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', xl: 'repeat(2, minmax(0, 1fr))' }, gap: 1.5 }}>
                            {(turn.metrics || []).map((metric, metricIndex) => (
                              <Card
                                key={`${run.id}-${index}-${metricIndex}`}
                                sx={{
                                  p: 1.8,
                                  borderRadius: 2.8,
                                  boxShadow: 'none',
                                  border: `1px solid ${metric.passed ? '#bbf7d0' : '#fecaca'}`,
                                  bgcolor: metric.passed ? '#f0fdf4' : '#fff5f5',
                                }}
                              >
                                <Stack direction="row" justifyContent="space-between" spacing={1.2} sx={{ mb: 1 }}>
                                  <Typography sx={{ fontWeight: 700 }}>
                                    {metric.name || metric.metric || 'Metric'}
                                  </Typography>
                                  <Chip
                                    label={formatScore(metric.score)}
                                    size="small"
                                    sx={{
                                      bgcolor: metric.passed ? '#dcfce7' : '#fee2e2',
                                      color: metric.passed ? '#166534' : '#991b1b',
                                      fontWeight: 700,
                                    }}
                                  />
                                </Stack>
                                <Typography variant="body2" color="text.secondary">
                                  {metric.reason || metric.error || 'No explanation was provided for this metric.'}
                                </Typography>
                              </Card>
                            ))}
                          </Box>
                        </Card>
                      ))}
                    </Stack>
                  )}
                </Card>
              );
            })}
          </Stack>
        )}
      </Card>
    </Box>
  );
}
