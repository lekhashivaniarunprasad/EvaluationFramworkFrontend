import { useState } from 'react';
import {
  Box,
  Button,
  Card,
  Chip,
  Divider,
  Stack,
  Typography,
} from '@mui/material';
import AutoAwesomeOutlinedIcon from '@mui/icons-material/AutoAwesomeOutlined';
import BarChartOutlinedIcon from '@mui/icons-material/BarChartOutlined';
import ChecklistOutlinedIcon from '@mui/icons-material/ChecklistOutlined';
import HubOutlinedIcon from '@mui/icons-material/HubOutlined';
import InsightsOutlinedIcon from '@mui/icons-material/InsightsOutlined';
import RouteOutlinedIcon from '@mui/icons-material/RouteOutlined';
import ShieldOutlinedIcon from '@mui/icons-material/ShieldOutlined';
import { alpha } from '@mui/material/styles';
import { getMetricCatalog } from '../utils/evaluationMetrics';

const FRAMEWORKS = [
  {
    id: 'deepeval',
    name: 'DeepEval',
    kicker: 'LLM quality and RAG scoring',
    description: 'Explore metrics for factuality, relevance, safety, and agent-style task quality.',
    docsUrl: 'https://deepeval.com/docs/metrics-introduction',
    color: '#2563eb',
    accent: '#dbeafe',
    icon: AutoAwesomeOutlinedIcon,
  },
  {
    id: 'opik',
    name: 'Opik',
    kicker: 'Experiments and scenario review',
    description: 'Review deterministic, semantic, conversational, and workflow-oriented metrics.',
    docsUrl: 'https://www.comet.com/docs/opik/evaluation/metrics/overview',
    color: '#b45309',
    accent: '#fef3c7',
    icon: BarChartOutlinedIcon,
  },
  {
    id: 'trulens',
    name: 'TruLens',
    kicker: 'Feedback-driven evaluation',
    description: 'Learn how feedback metrics inspect context quality, groundedness, utility, and risk.',
    docsUrl: 'https://www.trulens.org/getting_started/core_concepts/feedback_functions/',
    color: '#7c3aed',
    accent: '#ede9fe',
    icon: ChecklistOutlinedIcon,
  },
  {
    id: 'arize_phoenix',
    name: 'Arize Phoenix',
    kicker: 'Tracing and observability metrics',
    description: 'Browse metrics for RAG diagnostics, agent behavior, correctness, and production checks.',
    docsUrl: 'https://arize.com/llm-evaluation/metrics/',
    color: '#0f766e',
    accent: '#ccfbf1',
    icon: InsightsOutlinedIcon,
  },
];

const metricCategory = (metric) => {
  if (metric.family) {
    const family = metric.family.toLowerCase();

    if (/(safety|risk)/.test(family)) {
      return { label: metric.family, icon: ShieldOutlinedIcon };
    }

    if (/(rag|retriever|generator|image)/.test(family)) {
      return { label: metric.family, icon: RouteOutlinedIcon };
    }

    if (/(agent|custom)/.test(family)) {
      return { label: metric.family, icon: HubOutlinedIcon };
    }

    return { label: metric.family, icon: ChecklistOutlinedIcon };
  }

  const value = `${metric.id} ${metric.label} ${metric.description}`.toLowerCase();

  if (/(security|toxicity|bias|risk|moderation|refusal|hallucination)/.test(value)) {
    return { label: 'Risk', icon: ShieldOutlinedIcon };
  }

  if (/(context|retriev|document|rag|ground|recall|precision)/.test(value)) {
    return { label: 'Retrieval', icon: RouteOutlinedIcon };
  }

  if (/(tool|agent|plan|task|trajectory|function|path|sql)/.test(value)) {
    return { label: 'Workflow', icon: HubOutlinedIcon };
  }

  return { label: 'Quality', icon: ChecklistOutlinedIcon };
};

const buildMetricExplanation = (frameworkName, metric) => {
  const category = metricCategory(metric).label.toLowerCase();

  if (metric.useCase) {
    return `${metric.label} is a ${category} metric in the ${frameworkName} set. Use it for ${metric.useCase.toLowerCase()} In practice, compare its scores and reasoning across runs to identify weak spots in prompts, retrieval, safety controls, or agent workflows.`;
  }

  return `${metric.label} is a ${category} metric in the ${frameworkName} set. It helps reviewers understand whether a response is dependable for the evaluation goal. In practice, use it to compare runs, identify weak spots, and decide whether a prompt, retrieval setup, or agent workflow needs refinement.`;
};

export default function MetricsGuide() {
  const [selectedFrameworkId, setSelectedFrameworkId] = useState(FRAMEWORKS[0].id);
  const selectedFramework = FRAMEWORKS.find((framework) => framework.id === selectedFrameworkId) || FRAMEWORKS[0];
  const metrics = getMetricCatalog(selectedFramework.id);
  const [selectedMetricId, setSelectedMetricId] = useState(metrics[0]?.id || '');

  const selectedMetric = metrics.find((metric) => metric.id === selectedMetricId) || metrics[0];

  const selectFramework = (frameworkId) => {
    const frameworkMetrics = getMetricCatalog(frameworkId);
    setSelectedFrameworkId(frameworkId);
    setSelectedMetricId(frameworkMetrics[0]?.id || '');
  };

  const FrameworkIcon = selectedFramework.icon;
  const SelectedCategoryIcon = selectedMetric ? metricCategory(selectedMetric).icon : ChecklistOutlinedIcon;

  return (
    <Box sx={{ maxWidth: 1180, mx: 'auto' }}>
      <Box
        sx={{
          mb: 3,
          p: { xs: 2.5, md: 3.5 },
          borderRadius: 3,
          border: '1px solid #dbe3ef',
          bgcolor: '#ffffff',
          boxShadow: '0 18px 45px rgba(15, 23, 42, 0.07)',
        }}
      >
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={2.5} justifyContent="space-between" alignItems={{ xs: 'flex-start', md: 'center' }}>
          <Box sx={{ maxWidth: 720 }}>
            <Typography variant="overline" sx={{ color: '#64748b', fontWeight: 800, letterSpacing: 1 }}>
              Metrics Library
            </Typography>
            <Typography variant="h4" sx={{ fontWeight: 800, color: '#0f172a', mt: 0.5 }}>
              Learn how each framework evaluates LLM behavior
            </Typography>
            <Typography color="text.secondary" sx={{ mt: 1, lineHeight: 1.7 }}>
              Choose a framework, then select a metric to review its purpose, scoring method, inputs, and where it fits in an evaluation workflow.
            </Typography>
          </Box>
          <Chip
            icon={<FrameworkIcon />}
            label={`${metrics.length} metrics in ${selectedFramework.name}`}
            sx={{
              px: 1,
              height: 38,
              fontWeight: 800,
              color: selectedFramework.color,
              bgcolor: selectedFramework.accent,
            }}
          />
        </Stack>
      </Box>

      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', md: 'repeat(4, minmax(0, 1fr))' },
          gap: 1.5,
          mb: 3,
        }}
      >
        {FRAMEWORKS.map((framework) => {
          const Icon = framework.icon;
          const selected = framework.id === selectedFramework.id;

          return (
            <Card
              key={framework.id}
              component="button"
              onClick={() => selectFramework(framework.id)}
              sx={{
                p: 2,
                textAlign: 'left',
                cursor: 'pointer',
                borderRadius: 2,
                border: `1px solid ${selected ? framework.color : '#dbe3ef'}`,
                bgcolor: selected ? alpha(framework.color, 0.06) : '#fff',
                boxShadow: selected ? `0 14px 30px ${alpha(framework.color, 0.14)}` : 'none',
                transition: '180ms ease',
                '&:hover': {
                  borderColor: framework.color,
                  transform: 'translateY(-2px)',
                  boxShadow: `0 14px 30px ${alpha(framework.color, 0.12)}`,
                },
              }}
            >
              <Stack spacing={1.4}>
                <Box
                  sx={{
                    width: 42,
                    height: 42,
                    borderRadius: 2,
                    display: 'grid',
                    placeItems: 'center',
                    bgcolor: framework.accent,
                    color: framework.color,
                  }}
                >
                  <Icon fontSize="small" />
                </Box>
                <Box>
                  <Typography sx={{ fontWeight: 800, color: '#0f172a' }}>
                    {framework.name}
                  </Typography>
                  <Typography variant="caption" sx={{ color: framework.color, fontWeight: 800 }}>
                    {framework.kicker}
                  </Typography>
                </Box>
                <Typography variant="body2" color="text.secondary" sx={{ lineHeight: 1.55 }}>
                  {framework.description}
                </Typography>
              </Stack>
            </Card>
          );
        })}
      </Box>

      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', lg: 'minmax(0, 1.1fr) minmax(340px, 0.9fr)' },
          gap: 2,
          alignItems: 'start',
        }}
      >
        <Card sx={{ p: 2, borderRadius: 2, border: '1px solid #dbe3ef', boxShadow: 'none' }}>
          <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" spacing={1.5} sx={{ mb: 2 }}>
            <Box>
              <Typography variant="h6" sx={{ fontWeight: 800 }}>
                {selectedFramework.name} Metrics
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Select a metric to view its evaluation details.
              </Typography>
            </Box>
            <Chip label={`${metrics.length} available`} variant="outlined" sx={{ fontWeight: 700, alignSelf: { xs: 'flex-start', sm: 'center' } }} />
          </Stack>

          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))' }, gap: 1 }}>
            {metrics.map((metric) => {
              const category = metricCategory(metric);
              const CategoryIcon = category.icon;
              const selected = metric.id === selectedMetric?.id;

              return (
                <Button
                  key={metric.id}
                  onClick={() => setSelectedMetricId(metric.id)}
                  variant={selected ? 'contained' : 'outlined'}
                  startIcon={<CategoryIcon />}
                  sx={{
                    justifyContent: 'flex-start',
                    minHeight: 48,
                    px: 1.4,
                    borderRadius: 1.5,
                    textTransform: 'none',
                    fontWeight: 750,
                    color: selected ? '#fff' : '#334155',
                    borderColor: selected ? selectedFramework.color : '#dbe3ef',
                    bgcolor: selected ? selectedFramework.color : '#fff',
                    '&:hover': {
                      borderColor: selectedFramework.color,
                      bgcolor: selected ? selectedFramework.color : alpha(selectedFramework.color, 0.06),
                    },
                    '& .MuiButton-startIcon': {
                      color: selected ? '#fff' : selectedFramework.color,
                    },
                  }}
                >
                  {metric.label}
                </Button>
              );
            })}
          </Box>
        </Card>

        <Card
          sx={{
            p: 2.5,
            borderRadius: 2,
            border: `1px solid ${alpha(selectedFramework.color, 0.28)}`,
            boxShadow: `0 18px 45px ${alpha(selectedFramework.color, 0.12)}`,
            position: { lg: 'sticky' },
            top: { lg: 104 },
          }}
        >
          {selectedMetric && (
            <Stack spacing={2}>
              <Stack direction="row" spacing={1.5} alignItems="center">
                <Box
                  sx={{
                    width: 48,
                    height: 48,
                    borderRadius: 2,
                    display: 'grid',
                    placeItems: 'center',
                    bgcolor: selectedFramework.accent,
                    color: selectedFramework.color,
                  }}
                >
                  <SelectedCategoryIcon />
                </Box>
                <Box>
                  <Typography variant="overline" sx={{ color: selectedFramework.color, fontWeight: 900, letterSpacing: 1 }}>
                    {selectedFramework.name}
                  </Typography>
                  <Typography variant="h5" sx={{ fontWeight: 850, color: '#0f172a' }}>
                    {selectedMetric.label}
                  </Typography>
                </Box>
              </Stack>

              <Divider />

              <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap">
                <Chip label={metricCategory(selectedMetric).label} sx={{ fontWeight: 800, bgcolor: selectedFramework.accent, color: selectedFramework.color }} />
                {selectedMetric.method && (
                  <Chip label={selectedMetric.method} variant="outlined" sx={{ fontWeight: 700 }} />
                )}
              </Stack>

              <Box>
                <Typography sx={{ fontWeight: 800, mb: 0.75 }}>
                  What it measures
                </Typography>
                <Typography color="text.secondary" sx={{ lineHeight: 1.75 }}>
                  {selectedMetric.description}
                </Typography>
              </Box>

              {(selectedMetric.useCase || selectedMetric.testCase) && (
                <Box
                  sx={{
                    display: 'grid',
                    gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))' },
                    gap: 1.25,
                  }}
                >
                  {selectedMetric.useCase && (
                    <Box sx={{ p: 1.5, borderRadius: 1.5, border: '1px solid #e2e8f0', bgcolor: '#f8fafc' }}>
                      <Typography variant="caption" sx={{ color: selectedFramework.color, fontWeight: 900, textTransform: 'uppercase' }}>
                        Best for
                      </Typography>
                      <Typography variant="body2" color="text.secondary" sx={{ mt: 0.75, lineHeight: 1.65 }}>
                        {selectedMetric.useCase}
                      </Typography>
                    </Box>
                  )}

                  {selectedMetric.testCase && (
                    <Box sx={{ p: 1.5, borderRadius: 1.5, border: '1px solid #e2e8f0', bgcolor: '#f8fafc' }}>
                      <Typography variant="caption" sx={{ color: selectedFramework.color, fontWeight: 900, textTransform: 'uppercase' }}>
                        Input shape
                      </Typography>
                      <Typography variant="body2" color="text.secondary" sx={{ mt: 0.75, lineHeight: 1.65 }}>
                        {selectedMetric.testCase}
                      </Typography>
                    </Box>
                  )}
                </Box>
              )}

              {selectedMetric.signals?.length > 0 && (
                <Box>
                  <Typography sx={{ fontWeight: 800, mb: 0.75 }}>
                    Signals reviewed
                  </Typography>
                  <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap">
                    {selectedMetric.signals.map((signal) => (
                      <Chip key={signal} label={signal} size="small" variant="outlined" sx={{ fontWeight: 700 }} />
                    ))}
                  </Stack>
                </Box>
              )}

              <Box>
                <Typography sx={{ fontWeight: 800, mb: 0.75 }}>
                  Practical explanation
                </Typography>
                <Typography color="text.secondary" sx={{ lineHeight: 1.75 }}>
                  {buildMetricExplanation(selectedFramework.name, selectedMetric)}
                </Typography>
              </Box>

              {selectedFramework.docsUrl && (
                <Button
                  component="a"
                  href={selectedFramework.docsUrl}
                  target="_blank"
                  rel="noreferrer"
                  variant="outlined"
                  sx={{
                    alignSelf: 'flex-start',
                    borderColor: alpha(selectedFramework.color, 0.35),
                    color: selectedFramework.color,
                    fontWeight: 800,
                    textTransform: 'none',
                  }}
                >
                  {selectedFramework.name} metrics docs
                </Button>
              )}
            </Stack>
          )}
        </Card>
      </Box>
    </Box>
  );
}
