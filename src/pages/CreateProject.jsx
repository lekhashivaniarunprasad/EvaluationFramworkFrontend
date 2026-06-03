import { useState } from 'react';
import {
  Box,
  Card,
  Typography,
  TextField,
  Button,
  Checkbox,
  Stepper,
  Step,
  StepLabel,
  CircularProgress,
  Chip,
  Divider,
  Stack,
  FormControlLabel,
  IconButton,
  Tooltip,
} from '@mui/material';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import CancelIcon from '@mui/icons-material/Cancel';
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome';
import InsightsIcon from '@mui/icons-material/Insights';
import BugReportIcon from '@mui/icons-material/BugReport';
import MonitorHeartIcon from '@mui/icons-material/MonitorHeart';
import TuneIcon from '@mui/icons-material/Tune';
import CompareArrowsIcon from '@mui/icons-material/CompareArrows';
import RestartAltIcon from '@mui/icons-material/RestartAlt';
import LaunchIcon from '@mui/icons-material/Launch';
import AssessmentIcon from '@mui/icons-material/Assessment';
import AddCircleOutlineIcon from '@mui/icons-material/AddCircleOutline';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import UploadFileIcon from '@mui/icons-material/UploadFile';
import PictureAsPdfIcon from '@mui/icons-material/PictureAsPdf';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import DownloadIcon from '@mui/icons-material/Download';
import { useNavigate } from 'react-router-dom';
import MetricSelector from '../components/MetricSelector';
import {
  getDefaultMetricConfig,
  normalizeMetricConfig,
} from '../utils/evaluationMetrics';
import {
  createQuestionEntry,
  createQuestionSetFromSingle,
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
const EXCEL_ACCEPT = '.xlsx,.xls,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,text/csv';
const REQUIRED_PROJECT_FIELDS = [
  ['project name', (values) => values.projectName],
  ['language', (values) => values.language],
  ['description', (values) => values.projectDescription],
  ['LLM provider', (values) => values.llmProvider],
  ['LLM model', (values) => values.llmModel],
];

const FRAMEWORKS = [
  {
    id: 'deepeval',
    name: 'DeepEval',
    color: '#2563eb',
    icon: AutoAwesomeIcon,
    desc: 'Benchmark-style evaluation focused on quality metrics and prompt regressions.',
    specialties: ['Faithfulness metrics', 'CI-friendly checks', 'Prompt regression tracking'],
  },
  {
    id: 'arize_phoenix',
    name: 'Arize Phoenix',
    color: '#0f766e',
    icon: InsightsIcon,
    desc: 'Observability-first framework for tracing LLM behavior and retrieval quality.',
    specialties: ['Trace inspection', 'RAG diagnostics', 'Production telemetry'],
  },
  {
    id: 'trulens',
    name: 'TruLens',
    color: '#7c3aed',
    icon: BugReportIcon,
    desc: 'Feedback-driven scoring for quality, risk, and hallucination detection.',
    specialties: ['Hallucination checks', 'Custom feedback', 'RAG auditing'],
  },
  {
    id: 'opik',
    name: 'Opik',
    color: '#b45309',
    icon: MonitorHeartIcon,
    desc: 'Scenario-based evaluation and execution monitoring for production readiness.',
    specialties: ['Eval orchestration', 'Execution dashboards', 'Scenario testing'],
  },
];

const buildAveragedMetricScores = (result) => {
  const turns = Array.isArray(result?.turns) ? result.turns : [];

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

export default function CreateProject() {

  const navigate = useNavigate();

  const [activeStep, setActiveStep] = useState(0);
  const [selectedTools, setSelectedTools] = useState([]);

  const [projectId, setProjectId] = useState(null);
  const [endpointUrl, setEndpointUrl] = useState('');

  const [projectName, setProjectName] = useState('');
  const [projectDescription, setProjectDescription] = useState('');
  const [language, setLanguage] = useState('');
  const [llmProvider, setLlmProvider] = useState('');
  const [llmModel, setLlmModel] = useState('');

  const [chatbotApiUrl, setChatbotApiUrl] = useState(DEFAULT_CHATBOT_API_URL);
  const [sessionLabel, setSessionLabel] = useState('Test Run 1');
  const [testMessage, setTestMessage] = useState('');
  const [expectedOutput, setExpectedOutput] = useState('');
  const [useMultipleQuestions, setUseMultipleQuestions] = useState(false);
  const [questionSet, setQuestionSet] = useState([createQuestionEntry()]);
  const [questionUploadFileName, setQuestionUploadFileName] = useState('');
  const [pdfFiles, setPdfFiles] = useState([]);
  const [selectedMetrics, setSelectedMetrics] = useState([]);
  const [metricThresholds, setMetricThresholds] = useState({});
  const [isEvaluating, setIsEvaluating] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [runCount, setRunCount] = useState(0);
  const [evaluationResults, setEvaluationResults] = useState([]);
  const [latestChatResponse, setLatestChatResponse] = useState(null);
  const [latestEvaluationMeta, setLatestEvaluationMeta] = useState(null);
  const projectFieldValues = {
    projectName,
    projectDescription,
    language,
    llmProvider,
    llmModel,
  };
  const missingProjectFields = REQUIRED_PROJECT_FIELDS
    .filter(([, getValue]) => getValue(projectFieldValues).trim().length === 0)
    .map(([label]) => label);
  const hasMissingProjectFields = missingProjectFields.length > 0;

  const toggleTool = (id) => {
    setSelectedTools((prev) =>
      prev.includes(id) ? prev.filter((t) => t !== id) : [id]
    );
  };

  const applyFrameworkMetricDefaults = (frameworkId) => {
    const defaults = getDefaultMetricConfig(frameworkId);
    setSelectedMetrics(defaults.selectedMetrics);
    setMetricThresholds(defaults.metricThresholds);
  };

  const getUploadedQuestionEntries = () => normalizeQuestionSet(questionSet).filter((item) => (
    item.user_input.trim() && item.expected_output.trim()
  ));
  const uploadedQuestionEntries = getUploadedQuestionEntries();

  const getQuestionsForEvaluation = () => {
    const normalizedSet = normalizeQuestionSet(questionSet);
    const importedQuestions = getUploadedQuestionEntries();

    if (questionUploadFileName && importedQuestions.length) {
      return importedQuestions;
    }

    if (useMultipleQuestions) {
      return normalizedSet.filter((item) => item.user_input.trim());
    }

    return createQuestionSetFromSingle(testMessage, expectedOutput).filter((item) => item.user_input.trim());
  };

  const handleQuestionModeChange = (checked) => {
    setUseMultipleQuestions(checked);

    if (checked) {
      setQuestionSet((prev) => {
        const normalized = normalizeQuestionSet(prev);
        return normalized.length
          ? normalized
          : [createQuestionEntry(testMessage, expectedOutput)];
      });
      return;
    }

    const [firstQuestion] = normalizeQuestionSet(questionSet);
    if (firstQuestion) {
      setTestMessage(firstQuestion.user_input);
      setExpectedOutput(firstQuestion.expected_output);
    }
  };

  const updateQuestionEntry = (index, field, value) => {
    setQuestionSet((prev) => prev.map((item, itemIndex) => (
      itemIndex === index ? { ...item, [field]: value } : item
    )));
  };

  const addQuestionEntry = () => {
    setQuestionSet((prev) => [...prev, createQuestionEntry()]);
  };

  const removeQuestionEntry = (index) => {
    setQuestionSet((prev) => prev.filter((_, itemIndex) => itemIndex !== index));
  };

  const clearUploadedQuestionFile = () => {
    setQuestionUploadFileName('');
    setQuestionSet([createQuestionEntry()]);
  };

  const downloadEvaluationResults = async (result) => {
    const turns = Array.isArray(result?.turns) ? result.turns : [];

    if (!turns.length) {
      showTopNotice('No evaluation results available to export', 'warning');
      return;
    }

    try {
      const { utils, writeFile } = await import('xlsx');
      const metricNames = [];
      const seenMetrics = new Set();

      turns.forEach((turn) => {
        (turn.metrics || []).forEach((metric) => {
          const metricName = metric.name || metric.metric || 'Metric';
          if (!seenMetrics.has(metricName)) {
            seenMetrics.add(metricName);
            metricNames.push(metricName);
          }
        });
      });

      const rows = turns.map((turn, index) => {
        const row = {
          'Question #': index + 1,
          Question: turn.user_input || '',
          'Expected Answer': turn.expected_output || '',
          'Chatbot Answer': turn.llm_output || '',
        };

        metricNames.forEach((metricName) => {
          const metric = (turn.metrics || []).find((item) => (item.name || item.metric || 'Metric') === metricName);
          row[metricName] = metric?.score ?? '';
        });

        return row;
      });

      const worksheet = utils.json_to_sheet(rows);
      worksheet['!cols'] = [
        { wch: 12 },
        { wch: 40 },
        { wch: 40 },
        { wch: 48 },
        ...metricNames.map(() => ({ wch: 18 })),
      ];

      const workbook = utils.book_new();
      utils.book_append_sheet(workbook, worksheet, 'Evaluation Results');

      const baseFileName = String(result.run_label || 'evaluation_results')
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '') || 'evaluation_results';

      writeFile(workbook, `${baseFileName}.xlsx`);
    } catch (err) {
      console.error(err);
      showTopNotice('Failed to download evaluation results', 'error');
    }
  };

  const downloadSampleQuestionFile = async () => {
    try {
      const { utils, writeFile } = await import('xlsx');
      const worksheet = utils.aoa_to_sheet([
        ['question', 'expected answer'],
        [
          'What is retrieval-augmented generation?',
          'RAG retrieves relevant documents and uses them to ground the generated answer.',
        ],
      ]);

      worksheet['!cols'] = [
        { wch: 42 },
        { wch: 72 },
      ];

      const workbook = utils.book_new();
      utils.book_append_sheet(workbook, worksheet, 'Questions');
      writeFile(workbook, 'sample_questions.xlsx');
    } catch (err) {
      console.error(err);
      showTopNotice('Failed to download the sample Excel file', 'error');
    }
  };

  const handleQuestionFileUpload = async (event) => {
    const [file] = Array.from(event.target.files || []);
    event.target.value = '';

    if (!file) {
      return;
    }

    try {
      const { read, utils } = await import('xlsx');
      const workbook = read(await file.arrayBuffer(), { type: 'array' });
      const [firstSheetName] = workbook.SheetNames;

      if (!firstSheetName) {
        showTopNotice('No worksheet found in the uploaded file', 'warning');
        return;
      }

      const worksheet = workbook.Sheets[firstSheetName];
      const sheetRange = worksheet['!ref'];

      if (!sheetRange) {
        showTopNotice('No questions found in the uploaded file', 'warning');
        return;
      }

      const range = utils.decode_range(sheetRange);
      const getCellValue = (rowIndex, columnIndex) => {
        const cell = worksheet[utils.encode_cell({ r: rowIndex, c: columnIndex })];
        if (!cell) {
          return '';
        }
        return String(cell.w ?? cell.v ?? '').trim();
      };

      const firstRow = Array.from(
        { length: range.e.c - range.s.c + 1 },
        (_, columnOffset) => getCellValue(range.s.r, range.s.c + columnOffset).toLowerCase(),
      );
      const questionColumnIndex = firstRow.findIndex((cell) => (
        cell === 'question' ||
        cell === 'user message' ||
        cell === 'user input' ||
        cell === 'user_input'
      ));
      const expectedColumnIndex = firstRow.findIndex((cell) => (
        cell === 'expected answer' ||
        cell === 'expected output' ||
        cell === 'expected_output' ||
        cell === 'answer'
      ));
      const hasHeaderRow = questionColumnIndex !== -1 || expectedColumnIndex !== -1;
      const firstDataRowIndex = hasHeaderRow ? range.s.r + 1 : range.s.r;
      const questionColumn = range.s.c + (questionColumnIndex === -1 ? 0 : questionColumnIndex);
      const expectedColumn = range.s.c + (expectedColumnIndex === -1 ? 1 : expectedColumnIndex);
      const parsedQuestions = [];

      for (let rowIndex = firstDataRowIndex; rowIndex <= range.e.r; rowIndex += 1) {
        const questionValue = getCellValue(rowIndex, questionColumn);
        const expectedValue = getCellValue(rowIndex, expectedColumn);

        if (!questionValue && !expectedValue) {
          continue;
        }

        parsedQuestions.push(createQuestionEntry(questionValue, expectedValue));
      }
      const importedQuestions = parsedQuestions.filter((item) => (
        item.user_input && item.expected_output
      ));
      const skippedRows = parsedQuestions.filter((item) => (
        item.user_input && !item.expected_output
      )).length;

      if (!importedQuestions.length) {
        showTopNotice('No valid question and expected answer rows found in the uploaded file', 'warning');
        return;
      }

      setQuestionSet(importedQuestions);
      setUseMultipleQuestions(true);
      setTestMessage('');
      setExpectedOutput('');
      setQuestionUploadFileName(file.name);
      showTopNotice(
        `Imported ${importedQuestions.length} question-answer pair${importedQuestions.length === 1 ? '' : 's'} from ${file.name}${skippedRows ? `; skipped ${skippedRows} row${skippedRows === 1 ? '' : 's'} without an expected answer` : ''}`,
      );
    } catch (err) {
      console.error(err);
      showTopNotice('Failed to read the uploaded Excel file', 'error');
    }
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

  const createProject = async () => {
    setIsLoading(true);
    try {
      const res = await fetch("https://etlab-projects.pwc.in/evalforge-be/projects/", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: projectName.trim(),
          description: projectDescription.trim(),
          language: language.trim(),
          llm_provider: llmProvider.trim(),
          llm_model: llmModel.trim()
        })
      });

      const data = await res.json();

      setProjectId(data.project_id);
      showTopNotice(data.message || 'Project created');
      setActiveStep(1);
    } catch (err) {
      console.error(err);
      showTopNotice('Failed to create project');
    } finally {
      setIsLoading(false);
    }
  };

  const selectFramework = async () => {
    setIsLoading(true);
    try {
      const res = await fetch(
        `https://etlab-projects.pwc.in/evalforge-be/projects/${projectId}/select-framework`,
        {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            framework: selectedTools[0]
          })
        }
      );

      const data = await res.json();

      setEndpointUrl(data.full_url);
      showTopNotice(data.message || 'Framework selected');
      setActiveStep(2);
    } catch (err) {
      console.error(err);
      showTopNotice('Failed to select framework');
    } finally {
      setIsLoading(false);
    }
  };

  const runEvaluation = async () => {
    try {
      const normalizedQuestions = getQuestionsForEvaluation();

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
        selectedTools[0],
        selectedMetrics,
        metricThresholds,
      );
      const documentMetadata = createDocumentMetadata(pdfFiles);

      const evalStartRes = await fetch(endpointUrl, {
        method: 'POST',
        headers: {
          accept: 'application/json',
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          session_label: sessionLabel || null,
          selected_metrics: metricConfig.selectedMetrics,
          metric_thresholds: metricConfig.metricThresholds,
          conversation: conversations,
          documents: documentMetadata,
        })
      });

      if (!evalStartRes.ok) {
        const errorText = await evalStartRes.text();
        throw new Error(errorText || 'Failed to start evaluation.');
      }

      const runMeta = await evalStartRes.json();
      const runId = runMeta?.run_id;

      if (!runId) {
        throw new Error("No evaluation run_id returned from evaluation API.");
      }

      setLatestChatResponse({ responses: conversations });
      setLatestEvaluationMeta({
        ...runMeta,
        status_url: `https://etlab-projects.pwc.in/evalforge-be/evaluate/run/${runId}/status`,
      });

      const statusUrl = `https://etlab-projects.pwc.in/evalforge-be/evaluate/run/${runId}/status`;
      const evaluationResult = await waitForEvaluationCompletion(statusUrl);

      setLatestEvaluationMeta((prev) => ({
        ...(prev || runMeta),
        status_url: statusUrl,
        status: evaluationResult.data?.status || evaluationResult.status,
      }));

      if (evaluationResult.status === 'completed' && evaluationResult.data) {
        setEvaluationResults((prev) => [evaluationResult.data, ...prev]);
        setRunCount((prev) => prev + 1);
      }

      return evaluationResult.status;

    } catch (err) {
      console.error(err);
      throw err;
    }
  };

  const handleNext = async () => {

    if (activeStep === 0) {
      if (hasMissingProjectFields) {
        showTopNotice(`Complete required fields: ${missingProjectFields.join(', ')}`);
        return;
      }
      createProject();
      return;
    }

    if (activeStep === 1) {
      if (!selectedTools[0]) {
        showTopNotice('Select a framework first');
        return;
      }
      applyFrameworkMetricDefaults(selectedTools[0]);
      selectFramework();
      return;
    }

    if (activeStep === 2) {
      if (!selectedMetrics.length) {
        showTopNotice('Choose at least one metric');
        return;
      }

      const normalizedQuestions = getQuestionsForEvaluation();

      if (!normalizedQuestions.length) {
        showTopNotice('Add at least one question to evaluate');
        return;
      }

      setIsEvaluating(true);
      try {
        const evaluationStatus = await runEvaluation();
        if (evaluationStatus === 'pending') {
          showTopNotice('Evaluation is still running. You can track it with the run ID in Results.');
        } else {
          showTopNotice('Evaluation completed');
        }
        setActiveStep(3);
      } catch (err) {
        showTopNotice(err.message || 'Evaluation failed');
      } finally {
        setIsEvaluating(false);
      }
      return;
    }
  };

  return (
    <Box sx={{ maxWidth: 980, mx: 'auto', mt: 2 }}>

      <Stepper activeStep={activeStep} alternativeLabel sx={{ mb: 6 }}>
        {['Project Details', 'Select Frameworks', 'Configuration', 'Results'].map((label) => (
          <Step key={label}><StepLabel>{label}</StepLabel></Step>
        ))}
      </Stepper>

      <Card sx={{ p: { xs: 3, md: 5 }, minHeight: 500, display: 'flex', flexDirection: 'column', borderRadius: 3 }}>

        {activeStep === 0 && (
          <Box sx={{ flexGrow: 1 }}>
            <Typography variant="h6" gutterBottom>Project Details</Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 4 }}>
              Define the project context and the model metadata needed by the connected APIs.
            </Typography>

            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: { xs: '1fr', md: 'repeat(2, 1fr)' },
                gap: 3,
              }}
            >
              <TextField
                fullWidth
                label="Project Name"
                value={projectName}
                onChange={(e) => setProjectName(e.target.value)}
                disabled={isLoading}
                required
              />

              <TextField
                fullWidth
                label="Language"
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                disabled={isLoading}
                required
              />

              <TextField
                fullWidth
                multiline
                rows={4}
                label="Description"
                value={projectDescription}
                onChange={(e) => setProjectDescription(e.target.value)}
                sx={{ gridColumn: { xs: 'span 1', md: 'span 2' } }}
                disabled={isLoading}
                required
              />

              <TextField
                fullWidth
                label="LLM Provider"
                value={llmProvider}
                onChange={(e) => setLlmProvider(e.target.value)}
                disabled={isLoading}
                required
              />

              <TextField
                fullWidth
                label="LLM Model"
                value={llmModel}
                onChange={(e) => setLlmModel(e.target.value)}
                disabled={isLoading}
                required
              />
            </Box>
          </Box>
        )}

        {activeStep === 1 && (
          <Box sx={{ flexGrow: 1 }}>
            <Typography variant="h6" gutterBottom>Select Evaluation Framework</Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
              Choose the evaluation stack that best matches how you want to inspect model quality.
            </Typography>

            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'repeat(2, minmax(0, 1fr))' }, gap: 2 }}>
              {FRAMEWORKS.map((fw) => {

                const isSelected = selectedTools.includes(fw.id);
                const FrameworkIcon = fw.icon;

                return (
                  <Card
                    key={fw.id}
                    onClick={() => !isLoading && toggleTool(fw.id)}
                    sx={{
                      p: 2.4,
                      cursor: isLoading ? 'default' : 'pointer',
                      opacity: isLoading && !isSelected ? 0.6 : 1,
                      borderRadius: 3,
                      border: isSelected ? `2px solid ${fw.color}` : '1px solid #dbe3ef',
                      bgcolor: isSelected ? `${fw.color}10` : 'background.paper',
                      transition: 'all 0.25s ease',
                      transform: isSelected ? 'translateY(-2px)' : 'none',
                      boxShadow: isSelected ? '0 14px 30px rgba(15, 23, 42, 0.12)' : 'none',
                      '&:hover': { transform: isLoading ? 'none' : 'translateY(-2px)', boxShadow: isLoading ? 'none' : '0 10px 24px rgba(15, 23, 42, 0.1)' },
                    }}
                  >
                    <Stack direction="row" justifyContent="space-between" alignItems="flex-start" sx={{ mb: 1.2 }}>
                      <Stack direction="row" spacing={1.2} alignItems="center">
                        <Box sx={{ width: 36, height: 36, borderRadius: 2, display: 'grid', placeItems: 'center', bgcolor: `${fw.color}20`, color: fw.color }}>
                          <FrameworkIcon sx={{ fontSize: 20 }} />
                        </Box>
                        <Typography sx={{ fontWeight: 700, color: isSelected ? fw.color : 'text.primary' }}>
                          {fw.name}
                        </Typography>
                      </Stack>
                      {isSelected && <CheckCircleIcon sx={{ color: fw.color, fontSize: 20 }} />}
                    </Stack>

                    <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
                      {fw.desc}
                    </Typography>

                    <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap">
                      {fw.specialties.map((speciality) => (
                        <Chip key={speciality} label={speciality} size="small" sx={{ bgcolor: isSelected ? '#ffffffde' : '#f8fafc', border: '1px solid #e2e8f0' }} />
                      ))}
                    </Stack>
                  </Card>
                );
              })}
            </Box>
          </Box>
        )}

        {activeStep === 2 && !isEvaluating && (
          <Box sx={{ flexGrow: 1 }}>
            <Typography variant="h6" gutterBottom>Evaluation Test Setup</Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 4 }}>
              This runs one or more real chatbot turns, sends the generated answers for evaluation, and then polls the framework results for display.
            </Typography>

            <Box
              sx={{
                display: 'flex',
                flexDirection: 'column',
                gap: 3,
              }}
            >
              <TextField
                fullWidth
                label="Chatbot API URL"
                value={chatbotApiUrl}
                onChange={(e) => setChatbotApiUrl(e.target.value)}
              />

              <TextField
                fullWidth
                label="Evaluation Endpoint URL"
                value={endpointUrl}
                InputProps={{ readOnly: true }}
              />

              <TextField
                fullWidth
                label="Evaluation Run Label"
                value={sessionLabel}
                onChange={(e) => setSessionLabel(e.target.value)}
              />

              <Box
                sx={{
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
                  <Button component="label" variant="outlined" startIcon={<UploadFileIcon />}>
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
                        <IconButton aria-label={`remove ${file.name}`} size="small" onClick={() => removePdfFile(index)}>
                          <DeleteOutlineIcon fontSize="small" />
                        </IconButton>
                      </Stack>
                    ))}
                  </Stack>
                )}
              </Box>

              <Box
                sx={{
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
                    <Stack direction="row" spacing={0.5} alignItems="center">
                      <Typography sx={{ fontWeight: 700 }}>Question Excel</Typography>
                      <Tooltip title="Download sample Excel">
                        <IconButton
                          aria-label="Download sample question Excel file"
                          size="small"
                          onClick={downloadSampleQuestionFile}
                        >
                          <InfoOutlinedIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    </Stack>
                    <Typography variant="body2" color="text.secondary">
                      Upload a sheet with questions and expected answers, or use the manual fields below.
                    </Typography>
                  </Box>
                  <Button component="label" variant="outlined" startIcon={<UploadFileIcon />}>
                    Upload Excel
                    <input
                      hidden
                      type="file"
                      accept={EXCEL_ACCEPT}
                      onChange={handleQuestionFileUpload}
                    />
                  </Button>
                </Stack>

                {questionUploadFileName && (
                  <Stack direction="row" spacing={1} sx={{ mt: 2 }} useFlexGap flexWrap="wrap">
                    <Chip
                      icon={<UploadFileIcon />}
                      label={questionUploadFileName}
                      onDelete={clearUploadedQuestionFile}
                    />
                    <Chip
                      label={`${uploadedQuestionEntries.length} question${uploadedQuestionEntries.length === 1 ? '' : 's'} ready`}
                      variant="outlined"
                    />
                  </Stack>
                )}
              </Box>

              {questionUploadFileName ? (
                <Stack spacing={2}>
                  <Typography variant="body2" color="text.secondary">
                    Uploaded Excel questions will be used for evaluation. The manual question fields are skipped while this file is attached.
                  </Typography>
                  {uploadedQuestionEntries.length > 5 ? (
                    <Card
                      sx={{ p: 2.5, borderRadius: 3, border: '1px solid #dbe3ef', boxShadow: 'none' }}
                    >
                      <Stack spacing={1}>
                        <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                          Excel Questions Detected
                        </Typography>
                        <Typography variant="body2" color="text.secondary">
                          {uploadedQuestionEntries.length} questions with expected answers were detected in the uploaded file.
                        </Typography>
                      </Stack>
                    </Card>
                  ) : uploadedQuestionEntries.map((questionEntry, index) => (
                    <Card
                      key={`question-${index}`}
                      sx={{ p: 2.5, borderRadius: 3, border: '1px solid #dbe3ef', boxShadow: 'none' }}
                    >
                      <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
                        <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                          Question {index + 1}
                        </Typography>
                        <IconButton
                          aria-label={`remove question ${index + 1}`}
                          onClick={() => removeQuestionEntry(index)}
                          disabled={questionSet.length === 1}
                          size="small"
                        >
                          <DeleteOutlineIcon fontSize="small" />
                        </IconButton>
                      </Stack>

                      <Stack spacing={2}>
                        <TextField
                          fullWidth
                          multiline
                          minRows={3}
                          label="User Message"
                          value={questionEntry.user_input}
                          InputProps={{ readOnly: true }}
                        />

                        <TextField
                          fullWidth
                          label="Expected Output"
                          value={questionEntry.expected_output}
                          InputProps={{ readOnly: true }}
                        />
                      </Stack>
                    </Card>
                  ))}
                </Stack>
              ) : (
                <>
                  <FormControlLabel
                    control={(
                      <Checkbox
                        checked={useMultipleQuestions}
                        onChange={(event) => handleQuestionModeChange(event.target.checked)}
                      />
                    )}
                    label="Test multiple questions in one run"
                  />

                  <Typography variant="body2" color="text.secondary" sx={{ mt: -1 }}>
                    Leave this off for a single prompt, or turn it on to evaluate a small batch of questions together.
                  </Typography>

                  {useMultipleQuestions ? (
                    <Stack spacing={2}>
                      {questionSet.map((questionEntry, index) => (
                        <Card
                          key={`question-${index}`}
                          sx={{ p: 2.5, borderRadius: 3, border: '1px solid #dbe3ef', boxShadow: 'none' }}
                        >
                          <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
                            <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                              Question {index + 1}
                            </Typography>
                            <IconButton
                              aria-label={`remove question ${index + 1}`}
                              onClick={() => removeQuestionEntry(index)}
                              disabled={questionSet.length === 1}
                              size="small"
                            >
                              <DeleteOutlineIcon fontSize="small" />
                            </IconButton>
                          </Stack>

                          <Stack spacing={2}>
                            <TextField
                              fullWidth
                              multiline
                              minRows={3}
                              label="User Message"
                              value={questionEntry.user_input}
                              onChange={(e) => updateQuestionEntry(index, 'user_input', e.target.value)}
                            />

                            <TextField
                              fullWidth
                              label="Expected Output"
                              value={questionEntry.expected_output}
                              onChange={(e) => updateQuestionEntry(index, 'expected_output', e.target.value)}
                            />
                          </Stack>
                        </Card>
                      ))}

                      <Box>
                        <Button startIcon={<AddCircleOutlineIcon />} onClick={addQuestionEntry}>
                          Add Another Question
                        </Button>
                      </Box>
                    </Stack>
                  ) : (
                    <>
                      <TextField
                        fullWidth
                        multiline
                        rows={4}
                        label="User Message"
                        value={testMessage}
                        onChange={(e) => setTestMessage(e.target.value)}
                      />

                      <TextField
                        fullWidth
                        label="Expected Output"
                        value={expectedOutput}
                        onChange={(e) => setExpectedOutput(e.target.value)}
                      />
                    </>
                  )}
                </>
              )}
            </Box>

            <MetricSelector
              framework={selectedTools[0]}
              selectedMetrics={selectedMetrics}
              metricThresholds={metricThresholds}
              onSelectedMetricsChange={setSelectedMetrics}
              onMetricThresholdChange={(metricId, value) => {
                setMetricThresholds((prev) => ({
                  ...prev,
                  [metricId]: value,
                }));
              }}
            />

            <Stack direction="row" spacing={1} sx={{ mt: 2 }} useFlexGap flexWrap="wrap">
              <Chip icon={<TuneIcon />} label="Factuality checks" />
              <Chip icon={<CompareArrowsIcon />} label="Cross-framework comparison" />
              <Chip icon={<RestartAltIcon />} label="Supports re-evaluation flow" />
            </Stack>
          </Box>
        )}

        {isEvaluating && (
          <Box sx={{ flexGrow: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', py: 6 }}>
            <CircularProgress size={56} thickness={4} />
            <Typography variant="h6" sx={{ mt: 3, fontWeight: 500 }}>Running Evaluation...</Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
              Connecting to the framework and tracing execution. This may take a few moments.
            </Typography>
          </Box>
        )}

        {activeStep === 3 && (
          <Box sx={{ flexGrow: 1 }}>
            <Stack direction="row" spacing={1.2} alignItems="center" sx={{ mb: 1.2 }}>
              <CheckCircleIcon color="success" fontSize="large" />
              <Typography variant="h5" fontWeight="700">Evaluation Complete</Typography>
            </Stack>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 4 }}>
              Run #{runCount} finished successfully. Review the detailed metrics below.
            </Typography>

            {latestChatResponse && (
              <Card sx={{ p: 3, mb: 4, borderRadius: 3, border: '1px solid #dbe3ef', boxShadow: 'none' }}>
                <Stack spacing={1.5}>
                  <Typography variant="overline" sx={{ color: '#64748b', fontWeight: 700 }}>
                    Chatbot Response
                  </Typography>
                  {Array.isArray(latestChatResponse.responses) ? (
                    <>
                      <Chip
                        label={`Questions evaluated: ${latestChatResponse.responses.length}`}
                        size="small"
                        sx={{ alignSelf: 'flex-start', fontWeight: 700 }}
                      />
                      <Stack spacing={2}>
                        {latestChatResponse.responses.map((item, index) => (
                          <Card
                            key={`response-${index}`}
                            sx={{ p: 2, borderRadius: 2.5, border: '1px solid #e2e8f0', boxShadow: 'none' }}
                          >
                            <Stack spacing={1}>
                              <Typography variant="body2" color="text.secondary">
                                Question {index + 1}
                              </Typography>
                              <Typography variant="body1" sx={{ fontWeight: 600 }}>
                                {item.user_input}
                              </Typography>
                              <Typography variant="body2" color="text.secondary">
                                Answer
                              </Typography>
                              <Typography variant="body1">
                                {item.llm_output || 'No response returned.'}
                              </Typography>
                            </Stack>
                          </Card>
                        ))}
                      </Stack>
                    </>
                  ) : (
                    <>
                      <Typography variant="body2" color="text.secondary">
                        Message
                      </Typography>
                      <Typography variant="body1" sx={{ fontWeight: 600 }}>
                        {testMessage}
                      </Typography>
                      <Typography variant="body2" color="text.secondary">
                        Answer
                      </Typography>
                      <Typography variant="body1">
                        {latestChatResponse.response || 'No response returned.'}
                      </Typography>
                    </>
                  )}
                  {latestEvaluationMeta?.status_url && (
                    <Chip
                      label={`Run ID: ${latestEvaluationMeta.run_id}`}
                      size="small"
                      sx={{ alignSelf: 'flex-start', fontWeight: 700 }}
                    />
                  )}
                </Stack>
              </Card>
            )}

            <Box sx={{ mt: 2 }}>
              {evaluationResults.map((result) => (
                <Box key={result.id}>
                  {(() => {
                    const averagedMetricScores = buildAveragedMetricScores(result);

                    return (
                      <>
                        {/* Summary Header */}
                        <Card sx={{ p: 3, mb: 4, borderRadius: 3, bgcolor: '#f8fafc', border: '1px solid #e2e8f0', boxShadow: 'none' }}>
                          <Stack direction={{ xs: 'column', md: 'row' }} justifyContent="space-between" alignItems={{ xs: 'flex-start', md: 'center' }} spacing={2}>
                            <Box>
                              <Stack direction="row" alignItems="center" spacing={1.5} sx={{ mb: 0.5 }}>
                                <Typography variant="h6" sx={{ fontWeight: 700 }}>
                                  {result.run_label}
                                </Typography>
                                <Chip
                                  label={result.status}
                                  color={result.status === 'completed' ? 'success' : 'warning'}
                                  size="small"
                                  sx={{ textTransform: 'capitalize', fontWeight: 600 }}
                                />
                              </Stack>
                              <Typography variant="body2" color="text.secondary" sx={{ textTransform: 'capitalize' }}>
                                Framework: <strong>{result.framework}</strong> • Total Turns: {result.total_turns}
                              </Typography>
                            </Box>
                            <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap">
                              <Chip
                                label={`${FRAMEWORKS.find((fw) => fw.id === result.framework)?.name || result.framework} insights`}
                                size="small"
                                sx={{
                                  bgcolor: `${FRAMEWORKS.find((fw) => fw.id === result.framework)?.color || '#475569'}20`,
                                  color: FRAMEWORKS.find((fw) => fw.id === result.framework)?.color || '#475569',
                                  fontWeight: 700,
                                }}
                              />
                              <Button
                                variant="outlined"
                                startIcon={<DownloadIcon />}
                                onClick={() => downloadEvaluationResults(result)}
                                sx={{ borderRadius: 2 }}
                              >
                                Download Excel
                              </Button>
                              <Button
                                variant="contained"
                                endIcon={<LaunchIcon />}
                                onClick={() => navigate(`/project/${projectId}`)}
                                disableElevation
                                sx={{ borderRadius: 2 }}
                              >
                                Open Project
                              </Button>
                            </Stack>
                          </Stack>
                        </Card>

                        {averagedMetricScores.length > 0 && (
                          <Card sx={{ p: 2.5, mb: 4, borderRadius: 3, bgcolor: '#eef6ff', border: '1px solid #bfdbfe', boxShadow: 'none' }}>
                            <Typography sx={{ fontWeight: 700, mb: 1 }}>
                              Average metric scores across questions
                            </Typography>
                            <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap">
                              {averagedMetricScores.map((metric) => (
                                <Chip
                                  key={`${result.id}-average-${metric.name}`}
                                  label={`${metric.name}: ${metric.averageScore}`}
                                  variant="outlined"
                                  sx={{ bgcolor: 'background.paper', fontWeight: 700 }}
                                />
                              ))}
                            </Stack>
                          </Card>
                        )}

                        {/* Turns and Metrics */}
                        {result.turns && result.turns.map((turn, index) => (
                          <Box key={turn.id} sx={{ mb: 4 }}>
                            <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 2 }}>
                              <AssessmentIcon color="primary" />
                              <Typography variant="h6" sx={{ fontWeight: 600 }}>
                                Turn {index + 1} Analysis
                              </Typography>
                            </Stack>

                      {/* Turn Aggregated Stats */}
                      <Stack direction="row" spacing={2} useFlexGap flexWrap="wrap" sx={{ mb: 3 }}>
                        <Chip 
                          icon={turn.overall_passed ? <CheckCircleIcon /> : <CancelIcon />}
                          label={`Overall Status: ${turn.overall_passed ? 'Passed' : 'Failed'}`} 
                          color={turn.overall_passed ? 'success' : 'error'} 
                          variant="outlined"
                        />
                        <Chip label={`Overall Score: ${turn.overall_score}`} variant="outlined" />
                        <Chip label={`Metrics Passed: ${turn.metrics_passed}`} color="success" variant="outlined" />
                        <Chip label={`Metrics Failed: ${turn.metrics_failed}`} color={turn.metrics_failed > 0 ? 'error' : 'default'} variant="outlined" />
                      </Stack>

                      {/* Metrics Grid */}
                      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'repeat(2, minmax(0, 1fr))' }, gap: 2 }}>
                        {turn.metrics && turn.metrics.map((metric, mIndex) => (
                          <Card 
                            key={mIndex} 
                            sx={{ 
                              p: 2.5, 
                              borderRadius: 3,
                              border: '1px solid',
                              borderColor: metric.passed ? '#bbf7d0' : '#fecaca',
                              bgcolor: metric.passed ? '#f0fdf4' : '#fef2f2',
                              boxShadow: 'none',
                              display: 'flex',
                              flexDirection: 'column'
                            }}
                          >
                            <Stack direction="row" justifyContent="space-between" alignItems="flex-start" sx={{ mb: 1.5 }}>
                              <Stack direction="row" spacing={1} alignItems="center">
                                {metric.passed ? (
                                  <CheckCircleIcon sx={{ color: '#16a34a' }} />
                                ) : (
                                  <CancelIcon sx={{ color: '#dc2626' }} />
                                )}
                                <Typography sx={{ fontWeight: 700, color: '#0f172a' }}>
                                  {metric.name || metric.metric}
                                </Typography>
                              </Stack>
                              <Chip 
                                label={`Score: ${metric.score}`} 
                                size="small" 
                                sx={{ 
                                  bgcolor: metric.passed ? '#dcfce7' : '#fee2e2',
                                  color: metric.passed ? '#166534' : '#991b1b',
                                  fontWeight: 600
                                }} 
                              />
                            </Stack>
                            <Typography variant="body2" sx={{ color: '#334155', lineHeight: 1.5 }}>
                              {metric.reason || metric.error || 'No reason provided.'}
                            </Typography>
                          </Card>
                        ))}
                      </Box>
                          </Box>
                        ))}
                      </>
                    );
                  })()}
                </Box>
              ))}
            </Box>
          </Box>
        )}

        <Divider sx={{ my: 3 }} />

        {!isEvaluating && (
          <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 1.2 }}>
            <Button
              variant="outlined"
              disabled={isLoading}
              onClick={() => (activeStep === 0 ? navigate('/dashboard') : setActiveStep((prev) => prev - 1))}
            >
              {activeStep === 0 ? 'Cancel' : 'Back'}
            </Button>

            {activeStep < 3 && (
              <Button
                variant="contained"
                onClick={handleNext}
                disabled={
                  isLoading ||
                  (activeStep === 0 && hasMissingProjectFields) ||
                  (activeStep === 1 && selectedTools.length === 0) ||
                  (activeStep === 2 && (
                    !chatbotApiUrl.trim() ||
                    !endpointUrl.trim() ||
                    !getQuestionsForEvaluation().length
                  ))
                }
              >
                {isLoading ? <CircularProgress size={24} color="inherit" /> : activeStep === 0 ? 'Create Project' : activeStep === 2 ? 'Run Evaluation' : 'Continue'}
              </Button>
            )}

            {activeStep === 3 && (
              <Stack direction="row" spacing={1}>
                <Button variant="outlined" startIcon={<RestartAltIcon />} onClick={() => setActiveStep(2)}>
                  Edit & Re-evaluate
                </Button>
                <Button variant="outlined" onClick={() => navigate(`/project/${projectId}`)}>
                  Open Project
                </Button>
                <Button variant="contained" onClick={() => navigate('/dashboard')}>
                  Return to Dashboard
                </Button>
              </Stack>
            )}
          </Box>
        )}
      </Card>
    </Box>
  );
}
