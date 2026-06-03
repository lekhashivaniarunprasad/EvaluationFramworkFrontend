import { useCallback, useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Box,
  Card,
  Typography,
  Button,
  Checkbox,
  Chip,
  Stack,
  CircularProgress,
  Alert,
  Divider,
  Grid,
  FormControl,
  InputLabel,
  MenuItem,
  Select,
  TextField,
  Collapse,
  FormControlLabel,
  IconButton,
} from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import CodeIcon from '@mui/icons-material/Code';
import PrecisionManufacturingIcon from '@mui/icons-material/PrecisionManufacturing';
import TimelineIcon from '@mui/icons-material/Timeline';
import CompareArrowsIcon from '@mui/icons-material/CompareArrows';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import HistoryIcon from '@mui/icons-material/History';
import LaunchIcon from '@mui/icons-material/Launch';
import AddCircleOutlineIcon from '@mui/icons-material/AddCircleOutline';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import UploadFileIcon from '@mui/icons-material/UploadFile';
import PictureAsPdfIcon from '@mui/icons-material/PictureAsPdf';
import MetricSelector from '../components/MetricSelector';
import { getFrameworkCatalog, getFrameworkMeta } from '../utils/dashboard';
import {
  getDefaultMetricConfig,
  normalizeMetricConfig,
  parseMetricConfigFromPayload,
} from '../utils/evaluationMetrics';
import {
  createQuestionEntry,
  createQuestionSetFromSingle,
  extractSingleQuestion,
  normalizeQuestionSet,
} from '../utils/evaluationQuestions';
import {
  PDF_ACCEPT,
  buildChatRequestBody,
  createDocumentMetadata,
  formatFileSize,
  getPdfFiles,
  mergePdfFiles,
} from '../utils/documentUploads';
import { waitForEvaluationCompletion } from '../utils/evaluationPolling';
import { showTopNotice } from '../utils/notifications';

const DEFAULT_CHATBOT_API_URL = 'https://etlab-projects.pwc.in/evalforge-cb/chat';
const DEFAULT_TEST_MESSAGE = 'What is retrieval-augmented generation?';
const DEFAULT_EXPECTED_OUTPUT = 'RAG retrieves documents to ground LLM answers.';

const parsePayloadRaw = (value) => {
  if (!value) return null;
  if (typeof value === 'string') {
    try {
      return JSON.parse(value);
    } catch {
      return null;
    }
  }
  return value;
};

const getFirstFiniteNumber = (...values) => {
  for (const value of values) {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
};

const getFirstBoolean = (...values) => {
  for (const value of values) {
    if (typeof value === 'boolean') return value;
  }
  return null;
};

const getFirstNonEmptyString = (...values) => {
  for (const value of values) {
    if (typeof value === 'string' && value.trim()) return value;
  }
  return null;
};

const buildResultsSummary = (run, detail) => {
  const results = parsePayloadRaw(detail?.results ?? run?.results);

  if (!results || typeof results !== 'object') {
    return {
      chips: run?.score !== null && run?.score !== undefined
        ? [{ label: `Score ${run.score}`, color: 'default' }]
        : [],
      dashboardUrl: detail?.dashboard_url || run?.dashboard_url || null,
    };
  }

  const score = getFirstFiniteNumber(
    run?.score,
    results.overall_average_score,
    results.average_score,
    results.score,
  );
  const overallPassed = getFirstBoolean(results.overall_passed, results.passed);
  const totalCount = getFirstFiniteNumber(results.total_turns, results.total_records, results.total_tests);
  const passedCount = getFirstFiniteNumber(results.turns_passed, results.records_passed, results.tests_passed);
  const failedCount = getFirstFiniteNumber(results.turns_failed, results.records_failed, results.tests_failed);
  const frameworkId = getFrameworkMeta(detail?.framework || run?.framework).id;
  const countLabel = results.total_records ? 'Records' : 'Turns';
  const dashboardUrl = getFirstNonEmptyString(
    detail?.dashboard_url,
    run?.dashboard_url,
    results.dashboard_url,
    results.confident_dashboard_url,
    results.trulens_dashboard_url,
  );

  const chips = [];

  if (score !== null) {
    chips.push({ label: `Score ${score.toFixed(score > 10 ? 0 : 2)}`, color: 'default' });
  }

  if (overallPassed !== null) {
    chips.push({
      label: overallPassed ? 'Passed' : 'Needs review',
      color: overallPassed ? 'success' : 'error',
    });
  }

  if (totalCount !== null) {
    chips.push({ label: `${countLabel} ${totalCount}`, color: 'default' });
  }

  if (passedCount !== null) {
    chips.push({ label: `${passedCount} passed`, color: 'success' });
  }

  if (failedCount !== null) {
    chips.push({ label: `${failedCount} failed`, color: failedCount > 0 ? 'error' : 'default' });
  }

  if (frameworkId === 'trulens') {
    const feedbackCount = getFirstFiniteNumber(results.feedback_count, results.total_feedbacks);
    if (feedbackCount !== null) {
      chips.push({ label: `Feedback ${feedbackCount}`, color: 'default' });
    }
  }

  return { chips, dashboardUrl };
};

const summarizeRunMetrics = (detail) => {
  const turns = Array.isArray(detail?.turns) ? detail.turns : [];
  const metrics = turns.flatMap((turn) => turn.metrics || []);
  const passed = metrics.filter((metric) => metric.passed).length;
  const failed = metrics.filter((metric) => metric.passed === false).length;
  const scored = metrics
    .map((metric) => Number(metric.score))
    .filter((score) => Number.isFinite(score));

  return {
    total: metrics.length,
    passed,
    failed,
    averageScore: scored.length > 0
      ? (scored.reduce((sum, score) => sum + score, 0) / scored.length).toFixed(2)
      : 'N/A',
  };
};

const buildAveragedMetricScores = (detail) => {
  const turns = Array.isArray(detail?.turns) ? detail.turns : [];

  if (turns.length < 2) {
    return [];
  }

  const metricTotals = new Map();

  turns.forEach((turn) => {
    (turn.metrics || []).forEach((metric) => {
      const score = Number(metric.score);

      if (!Number.isFinite(score)) {
        return;
      }

      const metricName = metric.name || metric.metric || 'Metric';
      const current = metricTotals.get(metricName) || { total: 0, count: 0 };
      metricTotals.set(metricName, {
        total: current.total + score,
        count: current.count + 1,
      });
    });
  });

  return Array.from(metricTotals, ([name, value]) => ({
    name,
    averageScore: (value.total / value.count).toFixed(2),
  }));
};

export default function ProjectDetails() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [project, setProject] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [frameworkChoice, setFrameworkChoice] = useState('');
  const [chatbotApiUrl, setChatbotApiUrl] = useState(DEFAULT_CHATBOT_API_URL);
  const [sessionLabel, setSessionLabel] = useState('Test Run');
  const [testMessage, setTestMessage] = useState(DEFAULT_TEST_MESSAGE);
  const [expectedOutput, setExpectedOutput] = useState(DEFAULT_EXPECTED_OUTPUT);
  const [useMultipleQuestions, setUseMultipleQuestions] = useState(false);
  const [questionSet, setQuestionSet] = useState(createQuestionSetFromSingle(DEFAULT_TEST_MESSAGE, DEFAULT_EXPECTED_OUTPUT));
  const [pdfFiles, setPdfFiles] = useState([]);
  const [selectedMetrics, setSelectedMetrics] = useState([]);
  const [metricThresholds, setMetricThresholds] = useState({});
  const [isEvaluating, setIsEvaluating] = useState(false);
  const [latestRun, setLatestRun] = useState(null);
  const [showHistory, setShowHistory] = useState(false);
  const [expandedRunId, setExpandedRunId] = useState(null);
  const [historyRunDetails, setHistoryRunDetails] = useState({});
  const [historyLoadingId, setHistoryLoadingId] = useState(null);

  const fetchProjectDetails = useCallback(async () => {
    try {
      setLoading(true);

      const res = await fetch(`https://etlab-projects.pwc.in/evalforge-be/projects/${id}`, {
        method: 'GET',
        headers: {
          accept: 'application/json',
          Cookie: document.cookie,
        },
        credentials: 'include',
      });

      if (!res.ok) {
        throw new Error('Failed to fetch project details');
      }

      const data = await res.json();
      const baseFramework = data.framework || 'deepeval';
      setProject(data);
      setFrameworkChoice((prev) => prev || baseFramework);
      setSelectedMetrics((prev) => {
        if (prev.length > 0) return prev;
        return getDefaultMetricConfig(baseFramework).selectedMetrics;
      });
      setMetricThresholds((prev) => {
        if (Object.keys(prev).length > 0) return prev;
        return getDefaultMetricConfig(baseFramework).metricThresholds;
      });
    } catch (err) {
      console.error(err);
      setError('Unable to load project details.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchProjectDetails();
  }, [fetchProjectDetails]);

  const fetchRunDetails = useCallback(async (runId) => {
    if (historyRunDetails[runId]) {
      return historyRunDetails[runId];
    }

    setHistoryLoadingId(runId);

    try {
      const res = await fetch(`https://etlab-projects.pwc.in/evalforge-be/evaluate/run/${runId}/status`, {
        method: 'GET',
        headers: { accept: 'application/json' },
      });

      if (!res.ok) {
        throw new Error('Failed to load run details.');
      }

      const data = await res.json();
      setHistoryRunDetails((prev) => ({ ...prev, [runId]: data }));
      return data;
    } finally {
      setHistoryLoadingId((current) => (current === runId ? null : current));
    }
  }, [historyRunDetails]);

  const extractRunFormValues = (run, detail) => {
    const payloadRaw = parsePayloadRaw(detail?.payload_raw);
    const payloadConversation = payloadRaw?.conversation;
    const firstPayloadTurn = Array.isArray(payloadConversation) ? payloadConversation[0] : null;
    const firstResultTurn = Array.isArray(detail?.turns) ? detail.turns[0] : null;

    const questionSet = Array.isArray(payloadConversation) && payloadConversation.length > 0
      ? normalizeQuestionSet(payloadConversation)
      : createQuestionSetFromSingle(
        firstPayloadTurn?.user_input || firstResultTurn?.user_input || DEFAULT_TEST_MESSAGE,
        firstPayloadTurn?.expected_output || firstResultTurn?.expected_output || '',
      );
    const singleQuestion = extractSingleQuestion(questionSet);

    return {
      framework: detail?.framework || run.framework || project?.framework || 'deepeval',
      runLabel: detail?.run_label || run.run_label || 'Test Run',
      question: singleQuestion.question,
      expected: singleQuestion.expectedOutput,
      useMultipleQuestions: questionSet.length > 1,
      questionSet,
      ...parseMetricConfigFromPayload(
        payloadRaw,
        detail?.framework || run.framework || project?.framework || 'deepeval',
      ),
    };
  };

  const handleToggleRunHistory = async (run) => {
    if (expandedRunId === run.id) {
      setExpandedRunId(null);
      return;
    }

    try {
      await fetchRunDetails(run.id);
      setExpandedRunId(run.id);
    } catch (err) {
      console.error(err);
      showTopNotice(err.message || 'Failed to load run details');
    }
  };

  const handleReuseRun = async (run) => {
    try {
      const detail = await fetchRunDetails(run.id);
      const values = extractRunFormValues(run, detail);

      setFrameworkChoice(values.framework);
      setSessionLabel(values.runLabel);
      setTestMessage(values.question);
      setExpectedOutput(values.expected);
      setUseMultipleQuestions(values.useMultipleQuestions);
      setQuestionSet(values.questionSet);
      setSelectedMetrics(values.selectedMetrics);
      setMetricThresholds(values.metricThresholds);

      window.scrollTo({ top: 0, behavior: 'smooth' });
      showTopNotice('Run details loaded into the form');
    } catch (err) {
      console.error(err);
      showTopNotice(err.message || 'Failed to reuse run');
    }
  };

  const handleRunEvaluation = async () => {
    const normalizedQuestions = useMultipleQuestions
      ? normalizeQuestionSet(questionSet).filter((item) => item.user_input.trim())
      : createQuestionSetFromSingle(testMessage, expectedOutput).filter((item) => item.user_input.trim());

    if (!frameworkChoice || !chatbotApiUrl.trim() || normalizedQuestions.length === 0) {
      showTopNotice('Framework, chatbot URL, and question are required');
      return;
    }
    if (!selectedMetrics.length) {
      showTopNotice('Choose at least one metric');
      return;
    }

    try {
      setIsEvaluating(true);

      const frameworkRes = await fetch(`https://etlab-projects.pwc.in/evalforge-be/projects/${id}/select-framework`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ framework: frameworkChoice }),
      });

      const frameworkData = await frameworkRes.json();

      if (!frameworkRes.ok) {
        throw new Error(frameworkData?.message || 'Failed to prepare framework.');
      }

      const endpointUrl = frameworkData.full_url;

      const conversations = [];

      for (const item of normalizedQuestions) {
        const chatRequest = buildChatRequestBody(item.user_input, pdfFiles);
        const chatRes = await fetch(chatbotApiUrl, {
          method: 'POST',
          headers: chatRequest.headers,
          body: chatRequest.body,
        });

        if (!chatRes.ok) {
          const errorText = await chatRes.text();
          throw new Error(errorText || 'Failed to fetch chatbot response.');
        }

        const chatData = await chatRes.json();
        const llmOutput = chatData?.response;
        const retrievedContext = Array.isArray(chatData?.context) ? chatData.context : [];
        console.log('[Evaluation] Chatbot response payload', chatData);
        console.log(`[Evaluation] Retrieved context for: ${item.user_input}`);
        if (retrievedContext.length) {
          retrievedContext.forEach((chunk, index) => {
            console.log(`Context chunk ${index + 1}`, chunk);
          });
        } else {
          console.log('No context returned by chatbot.');
        }

        if (!llmOutput || typeof llmOutput !== 'string') {
          throw new Error('Chatbot response did not include an answer to evaluate.');
        }

        conversations.push({
          user_input: item.user_input,
          llm_output: llmOutput,
          expected_output: item.expected_output || null,
          context: retrievedContext,
        });
      }

      const metricConfig = normalizeMetricConfig(
        frameworkChoice,
        selectedMetrics,
        metricThresholds,
      );
      const documentMetadata = createDocumentMetadata(pdfFiles);

      const evalStartRes = await fetch(endpointUrl, {
        method: 'POST',
        headers: {
          accept: 'application/json',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          session_label: sessionLabel || null,
          selected_metrics: metricConfig.selectedMetrics,
          metric_thresholds: metricConfig.metricThresholds,
          conversation: conversations,
          documents: documentMetadata,
        }),
      });

      if (!evalStartRes.ok) {
        const errorText = await evalStartRes.text();
        throw new Error(errorText || 'Failed to start evaluation.');
      }

      const runMeta = await evalStartRes.json();
      const runId = runMeta?.run_id;

      if (!runId) {
        throw new Error('No evaluation run_id returned from evaluation API.');
      }

      const statusUrl = `https://etlab-projects.pwc.in/evalforge-be/evaluate/run/${runId}/status`;
      const evaluationResult = await waitForEvaluationCompletion(statusUrl);

      if (evaluationResult.status === 'completed' && evaluationResult.data) {
        setLatestRun(evaluationResult.data);
        showTopNotice('Evaluation completed');
      } else {
        showTopNotice('Evaluation is still running. Refresh the run history in a few minutes.');
      }
      setShowHistory(true);
      await fetchProjectDetails();
    } catch (err) {
      console.error(err);
      showTopNotice(err.message || 'Evaluation failed');
    } finally {
      setIsEvaluating(false);
    }
  };

  const formatDate = (value) => {
    if (!value) return 'N/A';
    return new Date(value).toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  if (loading) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '60vh' }}>
        <CircularProgress size={48} thickness={4} />
        <Typography sx={{ mt: 2, color: 'text.secondary' }}>Loading project...</Typography>
      </Box>
    );
  }

  if (error) {
    return (
      <Box sx={{ maxWidth: 980, mx: 'auto', mt: 4 }}>
        <Button startIcon={<ArrowBackIcon />} onClick={() => navigate('/dashboard')} sx={{ mb: 2 }}>
          Back to Dashboard
        </Button>
        <Alert severity="error" sx={{ borderRadius: 2 }}>{error}</Alert>
      </Box>
    );
  }

  if (!project) return null;

  const activeFramework = getFrameworkMeta(project.framework);
  const frameworkOptions = getFrameworkCatalog();
  const handleQuestionModeChange = (checked) => {
    setUseMultipleQuestions(checked);

    if (checked) {
      setQuestionSet(createQuestionSetFromSingle(testMessage, expectedOutput));
      return;
    }

    const singleQuestion = extractSingleQuestion(questionSet);
    setTestMessage(singleQuestion.question || DEFAULT_TEST_MESSAGE);
    setExpectedOutput(singleQuestion.expectedOutput);
  };
  const updateQuestionEntry = (index, field, value) => {
    setQuestionSet((prev) => prev.map((item, itemIndex) => (
      itemIndex === index ? { ...item, [field]: value } : item
    )));
  };
  const addQuestionEntry = () => {
    setQuestionSet((prev) => [...normalizeQuestionSet(prev), createQuestionEntry()]);
  };
  const removeQuestionEntry = (index) => {
    setQuestionSet((prev) => {
      const next = prev.filter((_, itemIndex) => itemIndex !== index);
      return next.length > 0 ? next : [createQuestionEntry()];
    });
  };
  const handlePdfUpload = (event) => {
    const selectedFiles = Array.from(event.target.files || []);
    const validPdfFiles = getPdfFiles(selectedFiles);

    if (selectedFiles.length !== validPdfFiles.length) {
      showTopNotice('Only PDF files can be uploaded', 'warning');
    }

    setPdfFiles((prev) => mergePdfFiles(prev, validPdfFiles));
    event.target.value = '';
  };
  const removePdfFile = (index) => {
    setPdfFiles((prev) => prev.filter((_, itemIndex) => itemIndex !== index));
  };
  const handleFrameworkChoiceChange = (framework) => {
    setFrameworkChoice(framework);
    const defaults = getDefaultMetricConfig(framework);
    setSelectedMetrics(defaults.selectedMetrics);
    setMetricThresholds(defaults.metricThresholds);
  };
  const hasQuestionToEvaluate = useMultipleQuestions
    ? normalizeQuestionSet(questionSet).some((item) => item.user_input.trim())
    : testMessage.trim().length > 0;

  return (
    <Box sx={{ maxWidth: 1080, mx: 'auto', mt: 2, mb: 6 }}>
      <Button
        startIcon={<ArrowBackIcon />}
        onClick={() => navigate('/dashboard')}
        sx={{ mb: 3, color: 'text.secondary' }}
      >
        Back to Dashboard
      </Button>

      <Card sx={{ p: { xs: 3, md: 4 }, borderRadius: 3, mb: 4, boxShadow: '0 4px 20px rgba(15, 23, 42, 0.05)' }}>
        <Stack direction={{ xs: 'column', md: 'row' }} justifyContent="space-between" alignItems={{ xs: 'flex-start', md: 'center' }} spacing={2} sx={{ mb: 3 }}>
          <Box>
            <Typography variant="h4" sx={{ fontWeight: 700, mb: 0.5 }}>
              {project.name}
            </Typography>
            <Typography variant="body1" color="text.secondary">
              {project.description || 'No description provided.'}
            </Typography>
          </Box>
          <Chip
            label={activeFramework.name}
            sx={{ fontWeight: 700, px: 1, bgcolor: activeFramework.accent, color: activeFramework.color }}
          />
        </Stack>

        <Divider sx={{ mb: 3 }} />

        <Grid container spacing={3}>
          <Grid item xs={12} sm={4}>
            <Stack direction="row" spacing={1.5} alignItems="center">
              <Box sx={{ p: 1, bgcolor: '#f1f5f9', borderRadius: 2, color: '#475569' }}>
                <CodeIcon />
              </Box>
              <Box>
                <Typography variant="caption" color="text.secondary" display="block">Language</Typography>
                <Typography variant="body1" sx={{ fontWeight: 600, textTransform: 'capitalize' }}>
                  {project.language || 'N/A'}
                </Typography>
              </Box>
            </Stack>
          </Grid>
          <Grid item xs={12} sm={4}>
            <Stack direction="row" spacing={1.5} alignItems="center">
              <Box sx={{ p: 1, bgcolor: '#f1f5f9', borderRadius: 2, color: '#475569' }}>
                <PrecisionManufacturingIcon />
              </Box>
              <Box>
                <Typography variant="caption" color="text.secondary" display="block">LLM Provider</Typography>
                <Typography variant="body1" sx={{ fontWeight: 600, textTransform: 'capitalize' }}>
                  {project.llm_provider || 'N/A'}
                </Typography>
              </Box>
            </Stack>
          </Grid>
          <Grid item xs={12} sm={4}>
            <Stack direction="row" spacing={1.5} alignItems="center">
              <Box sx={{ p: 1, bgcolor: '#f1f5f9', borderRadius: 2, color: '#475569' }}>
                <TimelineIcon />
              </Box>
              <Box>
                <Typography variant="caption" color="text.secondary" display="block">Model</Typography>
                <Typography variant="body1" sx={{ fontWeight: 600, textTransform: 'capitalize' }}>
                  {project.llm_model || 'N/A'}
                </Typography>
              </Box>
            </Stack>
          </Grid>
        </Grid>
      </Card>

      <Card sx={{ p: { xs: 3, md: 4 }, borderRadius: 3, mb: 4 }}>
        <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1 }}>
          <CompareArrowsIcon color="primary" />
          <Typography variant="h5" sx={{ fontWeight: 700 }}>
            Re-evaluate Project
          </Typography>
        </Stack>
        <Typography color="text.secondary" sx={{ mb: 3 }}>
          This project can be evaluated again with the same framework or a different one. The question, expected answer, context, and run label all stay editable here.
        </Typography>

        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', md: 'repeat(2, minmax(0, 1fr))' },
            gap: 2,
          }}
        >
          <FormControl fullWidth>
            <InputLabel id="evaluation-framework-label">Framework</InputLabel>
            <Select
              labelId="evaluation-framework-label"
              value={frameworkChoice}
              label="Framework"
              onChange={(e) => handleFrameworkChoiceChange(e.target.value)}
              disabled={isEvaluating}
            >
              {frameworkOptions.map((framework) => (
                <MenuItem key={framework.id} value={framework.id}>
                  {framework.name}
                </MenuItem>
              ))}
            </Select>
          </FormControl>

          <TextField
            fullWidth
            label="Chatbot API URL"
            value={chatbotApiUrl}
            onChange={(e) => setChatbotApiUrl(e.target.value)}
            disabled={isEvaluating}
          />

          <TextField
            fullWidth
            label="Run Label"
            value={sessionLabel}
            onChange={(e) => setSessionLabel(e.target.value)}
            disabled={isEvaluating}
          />

          <Box
            sx={{
              gridColumn: { xs: 'span 1', md: 'span 2' },
              p: 2,
              border: '1px dashed #cbd5e1',
              borderRadius: 2,
              bgcolor: '#f8fafc',
            }}
          >
            <Stack
              direction={{ xs: 'column', sm: 'row' }}
              spacing={1.5}
              justifyContent="space-between"
              alignItems={{ xs: 'stretch', sm: 'center' }}
            >
              <Box>
                <Typography sx={{ fontWeight: 700 }}>Reference PDFs</Typography>
                <Typography variant="body2" color="text.secondary">
                  Attach one or more PDFs to send with each chatbot message in this evaluation.
                </Typography>
              </Box>
              <Button component="label" variant="outlined" startIcon={<UploadFileIcon />} disabled={isEvaluating}>
                Upload PDFs
                <input
                  hidden
                  type="file"
                  accept={PDF_ACCEPT}
                  multiple
                  onChange={handlePdfUpload}
                />
              </Button>
            </Stack>

            {pdfFiles.length > 0 && (
              <Stack spacing={1} sx={{ mt: 2 }}>
                {pdfFiles.map((file, index) => (
                  <Stack
                    key={`${file.name}-${file.size}-${file.lastModified}`}
                    direction="row"
                    spacing={1}
                    alignItems="center"
                    justifyContent="space-between"
                    sx={{ p: 1, borderRadius: 1.5, bgcolor: 'background.paper', border: '1px solid #e2e8f0' }}
                  >
                    <Stack direction="row" spacing={1} alignItems="center" sx={{ minWidth: 0 }}>
                      <PictureAsPdfIcon color="error" fontSize="small" />
                      <Box sx={{ minWidth: 0 }}>
                        <Typography noWrap variant="body2" sx={{ fontWeight: 600 }}>
                          {file.name}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          {formatFileSize(file.size)}
                        </Typography>
                      </Box>
                    </Stack>
                    <IconButton
                      aria-label={`remove ${file.name}`}
                      size="small"
                      onClick={() => removePdfFile(index)}
                      disabled={isEvaluating}
                    >
                      <DeleteOutlineIcon fontSize="small" />
                    </IconButton>
                  </Stack>
                ))}
              </Stack>
            )}
          </Box>

          <TextField
            fullWidth
            label="Expected Answer"
            value={expectedOutput}
            onChange={(e) => setExpectedOutput(e.target.value)}
            disabled={isEvaluating}
          />

          <Box sx={{ gridColumn: { xs: 'span 1', md: 'span 2' } }}>
            <FormControlLabel
              control={(
                <Checkbox
                  checked={useMultipleQuestions}
                  onChange={(event) => handleQuestionModeChange(event.target.checked)}
                  disabled={isEvaluating}
                />
              )}
              label="Test multiple questions in one run"
              sx={{ m: 0 }}
            />
            <Typography variant="body2" color="text.secondary">
              Optional: switch this on to evaluate several questions in a single run.
            </Typography>
          </Box>

          {useMultipleQuestions ? (
            <Box sx={{ gridColumn: { xs: 'span 1', md: 'span 2' } }}>
              <Stack spacing={1.5}>
                {questionSet.map((entry, index) => (
                  <Card key={`question-${index}`} sx={{ p: 2, borderRadius: 2.5, boxShadow: 'none', border: '1px solid #e2e8f0' }}>
                    <Stack spacing={1.5}>
                      <Stack direction="row" justifyContent="space-between" alignItems="center">
                        <Typography sx={{ fontWeight: 700 }}>
                          Question {index + 1}
                        </Typography>
                        <IconButton
                          onClick={() => removeQuestionEntry(index)}
                          disabled={isEvaluating || questionSet.length === 1}
                          size="small"
                        >
                          <DeleteOutlineIcon fontSize="small" />
                        </IconButton>
                      </Stack>

                      <TextField
                        fullWidth
                        multiline
                        rows={3}
                        label="Question"
                        value={entry.user_input}
                        onChange={(e) => updateQuestionEntry(index, 'user_input', e.target.value)}
                        disabled={isEvaluating}
                      />

                      <TextField
                        fullWidth
                        label="Expected Answer"
                        value={entry.expected_output}
                        onChange={(e) => updateQuestionEntry(index, 'expected_output', e.target.value)}
                        disabled={isEvaluating}
                      />
                    </Stack>
                  </Card>
                ))}

                <Box>
                  <Button
                    variant="outlined"
                    startIcon={<AddCircleOutlineIcon />}
                    onClick={addQuestionEntry}
                    disabled={isEvaluating}
                  >
                    Add Another Question
                  </Button>
                </Box>
              </Stack>
            </Box>
          ) : (
            <TextField
              fullWidth
              multiline
              rows={4}
              label="Question"
              value={testMessage}
              onChange={(e) => setTestMessage(e.target.value)}
              disabled={isEvaluating}
              sx={{ gridColumn: { xs: 'span 1', md: 'span 2' } }}
            />
          )}

        </Box>

        <MetricSelector
          framework={frameworkChoice}
          selectedMetrics={selectedMetrics}
          metricThresholds={metricThresholds}
          onSelectedMetricsChange={setSelectedMetrics}
          onMetricThresholdChange={(metricId, value) => {
            setMetricThresholds((prev) => ({
              ...prev,
              [metricId]: value,
            }));
          }}
          disabled={isEvaluating}
        />

        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.2} sx={{ mt: 3 }} alignItems={{ xs: 'stretch', sm: 'center' }}>
          <Button
            variant="contained"
            onClick={handleRunEvaluation}
            disabled={isEvaluating || !frameworkChoice || !chatbotApiUrl.trim() || !hasQuestionToEvaluate || selectedMetrics.length === 0}
          >
            {isEvaluating ? 'Running Evaluation...' : 'Run Evaluation'}
          </Button>
          <Button
            variant="outlined"
            startIcon={<HistoryIcon />}
            onClick={() => setShowHistory((prev) => !prev)}
          >
            {showHistory ? 'Hide History' : 'View History'}
          </Button>
        </Stack>

        {latestRun && (
          <Card sx={{ p: 2.5, mt: 3, borderRadius: 3, bgcolor: '#f8fafc', boxShadow: 'none' }}>
            <Stack direction={{ xs: 'column', md: 'row' }} justifyContent="space-between" spacing={2}>
              <Box>
                <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 0.8 }}>
                  <CheckCircleIcon color="success" />
                  <Typography sx={{ fontWeight: 700 }}>
                    Latest evaluation completed
                  </Typography>
                </Stack>
                <Typography variant="body2" color="text.secondary">
                  {latestRun.run_label || 'Unnamed Run'} • {getFrameworkMeta(latestRun.framework || frameworkChoice).name} • Status: {latestRun.status}
                </Typography>
              </Box>
              <Button variant="outlined" onClick={() => setShowHistory(true)}>
                View History
              </Button>
            </Stack>
          </Card>
        )}
      </Card>

      {showHistory && (
        <>
          <Typography variant="h5" sx={{ mb: 2, fontWeight: 600 }}>
            Evaluation History
          </Typography>

          {(!project.recent_runs || project.recent_runs.length === 0) ? (
            <Card sx={{ p: 5, textAlign: 'center', borderRadius: 3, bgcolor: '#f8fafc', border: '1px dashed #cbd5e1', boxShadow: 'none' }}>
              <Typography sx={{ fontWeight: 600, color: 'text.secondary' }}>No runs executed yet.</Typography>
            </Card>
          ) : (
            <Stack spacing={2.5}>
              {project.recent_runs.map((run) => (
                <Card key={run.id} sx={{ p: 3, borderRadius: 3, transition: 'box-shadow 0.2s', '&:hover': { boxShadow: '0 8px 24px rgba(15, 23, 42, 0.08)' } }}>
                  {(() => {
                    const resultSummary = buildResultsSummary(run);

                    return (
                      <>
                  <Stack direction={{ xs: 'column', md: 'row' }} justifyContent="space-between" alignItems={{ xs: 'flex-start', md: 'center' }} spacing={2}>
                    <Box>
                      <Stack direction="row" alignItems="center" spacing={1.5} sx={{ mb: 1 }}>
                        <Typography variant="h6" sx={{ fontWeight: 700 }}>
                          {run.run_label || 'Unnamed Run'}
                        </Typography>
                        <Chip
                          label={run.status}
                          size="small"
                          color={run.status === 'completed' ? 'success' : run.status === 'failed' ? 'error' : 'warning'}
                          sx={{ textTransform: 'capitalize', fontWeight: 600 }}
                        />
                      </Stack>
                      <Typography variant="body2" color="text.secondary" sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <Box component="span" sx={{ display: 'inline-block', width: 6, height: 6, borderRadius: '50%', bgcolor: '#94a3b8' }} />
                        Created: {formatDate(run.created_at)}
                        <Box component="span" sx={{ display: 'inline-block', width: 6, height: 6, borderRadius: '50%', bgcolor: '#94a3b8' }} />
                        Framework: {getFrameworkMeta(run.framework).name}
                      </Typography>

                      {resultSummary.chips.length > 0 && (
                        <Stack direction="row" spacing={1} sx={{ mt: 2 }} useFlexGap flexWrap="wrap">
                          {resultSummary.chips.map((chip) => (
                            <Chip
                              key={`${run.id}-${chip.label}`}
                              label={chip.label}
                              size="small"
                              color={chip.color}
                              variant="outlined"
                            />
                          ))}
                        </Stack>
                      )}
                    </Box>

                    <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} sx={{ width: { xs: '100%', md: 'auto' } }}>
                      <Button
                        variant="outlined"
                        onClick={() => handleToggleRunHistory(run)}
                        sx={{ borderRadius: 2, whiteSpace: 'nowrap' }}
                      >
                        {expandedRunId === run.id ? 'Hide Details' : 'View Details'}
                      </Button>
                      <Button
                        variant="contained"
                        onClick={() => handleReuseRun(run)}
                        disabled={historyLoadingId === run.id}
                        sx={{ borderRadius: 2, whiteSpace: 'nowrap' }}
                      >
                        {historyLoadingId === run.id ? 'Loading...' : 'Reuse This Run'}
                      </Button>
                      {resultSummary.dashboardUrl && (
                        <Button
                          variant="text"
                          href={resultSummary.dashboardUrl}
                          target="_blank"
                          rel="noreferrer"
                          sx={{ whiteSpace: 'nowrap' }}
                        >
                          Original Dashboard
                        </Button>
                      )}
                    </Stack>
                  </Stack>

                  <Collapse in={expandedRunId === run.id}>
                    <Divider sx={{ my: 2 }} />
                    {historyLoadingId === run.id && !historyRunDetails[run.id] ? (
                      <Box sx={{ display: 'flex', justifyContent: 'center', py: 2 }}>
                        <CircularProgress size={24} />
                      </Box>
                    ) : (
                      <Box>
                        {(() => {
                          const detail = historyRunDetails[run.id];
                          const values = extractRunFormValues(run, detail);
                          const firstTurn = detail?.turns?.[0];
                          const resultSummary = buildResultsSummary(run, detail);
                          const averagedMetricScores = buildAveragedMetricScores(detail);

                          return (
                            <Stack spacing={2}>
                              <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap">
                                <Chip
                                  label={`${summarizeRunMetrics(detail).total} metrics`}
                                  variant="outlined"
                                />
                                <Chip
                                  label={`${summarizeRunMetrics(detail).passed} passed`}
                                  color="success"
                                  variant="outlined"
                                />
                                <Chip
                                  label={`${summarizeRunMetrics(detail).failed} failed`}
                                  color={summarizeRunMetrics(detail).failed > 0 ? 'error' : 'default'}
                                  variant="outlined"
                                />
                                <Chip
                                  label={`Avg score ${summarizeRunMetrics(detail).averageScore}`}
                                  variant="outlined"
                                />
                              </Stack>

                              <Box>
                                <Typography variant="caption" color="text.secondary" display="block">
                                  Framework
                                </Typography>
                                <Typography sx={{ fontWeight: 600 }}>
                                  {getFrameworkMeta(values.framework).name}
                                </Typography>
                              </Box>

                              <Box>
                                <Typography variant="caption" color="text.secondary" display="block">
                                  Question
                                </Typography>
                                <Typography>
                                  {values.question || 'No question saved for this run.'}
                                </Typography>
                              </Box>

                              <Box>
                                <Typography variant="caption" color="text.secondary" display="block">
                                  Expected Answer
                                </Typography>
                                <Typography>
                                  {values.expected || 'No expected answer saved.'}
                                </Typography>
                              </Box>

                              {firstTurn?.llm_output && (
                                <Box>
                                  <Typography variant="caption" color="text.secondary" display="block">
                                    Model Output
                                  </Typography>
                                  <Typography sx={{ whiteSpace: 'pre-wrap' }}>
                                    {firstTurn.llm_output}
                                  </Typography>
                                </Box>
                              )}

                              {Array.isArray(detail?.turns) && detail.turns.length > 0 && (
                                <Box>
                                  <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 1 }}>
                                    Metrics
                                  </Typography>
                                  {averagedMetricScores.length > 0 && (
                                    <Box
                                      sx={{
                                        p: 1.8,
                                        mb: 1.5,
                                        borderRadius: 2.5,
                                        bgcolor: '#eef6ff',
                                        border: '1px solid #bfdbfe',
                                      }}
                                    >
                                      <Typography sx={{ fontWeight: 700, mb: 1 }}>
                                        Average metric scores across questions
                                      </Typography>
                                      <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap">
                                        {averagedMetricScores.map((metric) => (
                                          <Chip
                                            key={`${run.id}-average-${metric.name}`}
                                            label={`${metric.name}: ${metric.averageScore}`}
                                            variant="outlined"
                                            sx={{ bgcolor: 'background.paper', fontWeight: 700 }}
                                          />
                                        ))}
                                      </Stack>
                                    </Box>
                                  )}
                                  <Stack spacing={1.2}>
                                    {detail.turns.map((turn, turnIndex) => (
                                      <Card key={turn.id || `${run.id}-${turnIndex}`} sx={{ p: 1.8, borderRadius: 2.5, boxShadow: 'none', bgcolor: '#fbfdff' }}>
                                        <Typography sx={{ fontWeight: 700, mb: 1 }}>
                                          Turn {turnIndex + 1}
                                        </Typography>
                                        <Stack spacing={1}>
                                          {(turn.metrics || []).map((metric, metricIndex) => (
                                            <Box
                                              key={`${run.id}-${turnIndex}-${metricIndex}`}
                                              sx={{
                                                p: 1.4,
                                                borderRadius: 2,
                                                border: '1px solid',
                                                borderColor: metric.passed ? '#bbf7d0' : '#fecaca',
                                                bgcolor: metric.passed ? '#f0fdf4' : '#fff5f5',
                                              }}
                                            >
                                              <Stack direction="row" justifyContent="space-between" spacing={1} sx={{ mb: 0.6 }}>
                                                <Typography sx={{ fontWeight: 700 }}>
                                                  {metric.name || metric.metric || 'Metric'}
                                                </Typography>
                                                <Chip
                                                  label={`Score ${metric.score ?? 'N/A'}`}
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
                                            </Box>
                                          ))}
                                        </Stack>
                                      </Card>
                                    ))}
                                  </Stack>
                                </Box>
                              )}

                              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
                                <Button
                                  variant="contained"
                                  endIcon={<LaunchIcon />}
                                  onClick={() => navigate(`/project/${id}/dashboard?run=${run.id}`)}
                                >
                                  Open Run Dashboard
                                </Button>
                                {resultSummary.dashboardUrl && (
                                  <Button
                                    variant="outlined"
                                    href={resultSummary.dashboardUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                  >
                                    Open Original Dashboard
                                  </Button>
                                )}
                              </Stack>
                            </Stack>
                          );
                        })()}
                      </Box>
                    )}
                  </Collapse>
                      </>
                    );
                  })()}
                </Card>
              ))}
            </Stack>
          )}
        </>
      )}
    </Box>
  );
}
