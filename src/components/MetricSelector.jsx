import {
  Alert,
  Box,
  Card,
  Chip,
  IconButton,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import HelpOutlineIcon from '@mui/icons-material/HelpOutline';
import { useEffect, useMemo } from 'react';
import { getMetricCatalog } from '../utils/evaluationMetrics';

const MAX_SELECTED_METRICS = 2;

export default function MetricSelector({
  framework,
  selectedMetrics,
  metricThresholds,
  onSelectedMetricsChange,
  onMetricThresholdChange,
  disabled = false,
}) {
  const metrics = getMetricCatalog(framework);
  const selectedMetricIds = useMemo(
    () => {
      const metricIds = new Set(metrics.map((metric) => metric.id));
      return selectedMetrics.filter(
        (id, index) => metricIds.has(id) && selectedMetrics.indexOf(id) === index,
      ).slice(0, MAX_SELECTED_METRICS);
    },
    [metrics, selectedMetrics],
  );

  useEffect(() => {
    if (
      selectedMetricIds.length !== selectedMetrics.length ||
      selectedMetricIds.some((id, index) => id !== selectedMetrics[index])
    ) {
      onSelectedMetricsChange(selectedMetricIds);
    }
  }, [onSelectedMetricsChange, selectedMetricIds, selectedMetrics]);

  if (metrics.length === 0) {
    return null;
  }

  return (
    <Box sx={{ mt: 1 }}>
      <Stack
        direction={{ xs: 'column', md: 'row' }}
        spacing={1.5}
        justifyContent="space-between"
        alignItems={{ xs: 'flex-start', md: 'center' }}
        sx={{ mb: 2 }}
      >
        <Box>
          <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 0.5 }}>
            Metrics And Thresholds
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Choose which metrics to run and set the minimum score each one must reach to pass.
          </Typography>
        </Box>

        <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap">
          <Chip
            label={`${selectedMetricIds.length}/${MAX_SELECTED_METRICS} selected`}
            size="small"
            sx={{ fontWeight: 700, bgcolor: '#e2e8f0' }}
          />
          <Chip
            label={`${metrics.length} available`}
            size="small"
            variant="outlined"
            sx={{ fontWeight: 700 }}
          />
        </Stack>
      </Stack>

      <Alert severity="warning" sx={{ mb: 2, borderRadius: 2 }}>
        Select only up to 2 metrics for a single run.
      </Alert>

      <Card
        sx={{
          p: 1.5,
          mb: 2,
          borderRadius: 2.5,
          boxShadow: 'none',
          border: '1px solid #dbe3ef',
          bgcolor: '#fbfdff',
        }}
      >
        <Stack spacing={1}>
          <Stack direction="row" spacing={0.75} alignItems="center">
            <Typography variant="caption" sx={{ fontWeight: 800, color: '#475569', letterSpacing: 0.3 }}>
              AVAILABLE METRICS
            </Typography>
            <Tooltip title="Refer to the Metrics page for more details about what each metric measures.">
              <IconButton size="small" aria-label="metrics details help" sx={{ p: 0.25, color: '#64748b' }}>
                <HelpOutlineIcon sx={{ fontSize: 16 }} />
              </IconButton>
            </Tooltip>
          </Stack>
          <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap">
            {metrics.map((metric) => {
              const selected = selectedMetricIds.includes(metric.id);
              const selectionLimitReached = selectedMetricIds.length >= MAX_SELECTED_METRICS;

              return (
                <Chip
                  key={metric.id}
                  clickable={!disabled && (selected || !selectionLimitReached)}
                  disabled={disabled || (!selected && selectionLimitReached)}
                  onClick={() => {
                    if (disabled || (!selected && selectionLimitReached)) return;

                    if (selected) {
                      onSelectedMetricsChange(selectedMetricIds.filter((id) => id !== metric.id));
                    } else {
                      onSelectedMetricsChange([...selectedMetricIds, metric.id]);
                    }
                  }}
                  label={metric.label}
                  color={selected ? 'primary' : 'default'}
                  variant={selected ? 'filled' : 'outlined'}
                  sx={{
                    fontWeight: 700,
                    px: 0.5,
                    '& .MuiChip-label': {
                      px: 1.25,
                    },
                  }}
                />
              );
            })}
          </Stack>
        </Stack>
      </Card>

      {selectedMetricIds.length > 0 ? (
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', lg: 'repeat(2, minmax(0, 1fr))' },
            gap: 1.5,
          }}
        >
          {metrics
            .filter((metric) => selectedMetricIds.includes(metric.id))
            .map((metric) => (
              <Card
                key={metric.id}
                sx={{
                  p: 1.75,
                  borderRadius: 2.5,
                  boxShadow: 'none',
                  border: '1px solid #bfdbfe',
                  bgcolor: '#f8fbff',
                }}
              >
                <Stack spacing={1.25}>
                  <Stack direction="row" spacing={1} justifyContent="space-between" alignItems="flex-start">
                    <Box sx={{ minWidth: 0, flex: 1 }}>
                      <Typography sx={{ fontWeight: 700 }}>
                        {metric.label}
                      </Typography>
                      <Typography variant="body2" color="text.secondary">
                        {metric.description}
                      </Typography>
                    </Box>
                    <IconButton
                      size="small"
                      disabled={disabled}
                      aria-label={`remove ${metric.label}`}
                      onClick={() => onSelectedMetricsChange(selectedMetricIds.filter((id) => id !== metric.id))}
                    >
                      <CloseIcon fontSize="small" />
                    </IconButton>
                  </Stack>

                  <Stack
                    direction={{ xs: 'column', sm: 'row' }}
                    spacing={1.25}
                    alignItems={{ xs: 'stretch', sm: 'center' }}
                    justifyContent="space-between"
                  >
                    <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap">
                      <Chip
                        label={`Default ${metric.defaultThreshold}`}
                        size="small"
                        variant="outlined"
                        sx={{ fontWeight: 700 }}
                      />
                    </Stack>

                    <TextField
                      label="Pass Threshold"
                      type="number"
                      size="small"
                      disabled={disabled}
                      value={metricThresholds[metric.id] ?? metric.defaultThreshold}
                      onChange={(event) => onMetricThresholdChange(metric.id, event.target.value)}
                      inputProps={{ min: 0, max: 1, step: 0.05 }}
                      sx={{ width: { xs: '100%', sm: 160 } }}
                    />
                  </Stack>
                </Stack>
              </Card>
            ))}
        </Box>
      ) : (
        <Card
          sx={{
            p: 2.5,
            borderRadius: 2.5,
            boxShadow: 'none',
            border: '1px dashed #cbd5e1',
            bgcolor: '#f8fafc',
          }}
        >
          <Stack spacing={0.75} alignItems="flex-start">
            <Typography sx={{ fontWeight: 700 }}>
              No metrics selected yet
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Pick one or more chips above to configure their thresholds here.
            </Typography>
          </Stack>
        </Card>
      )}
    </Box>
  );
}
