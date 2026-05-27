const metric = (id, label, description, defaultThreshold = 0.5, details = {}) => ({
  id,
  label,
  description,
  defaultThreshold,
  ...details,
});

const deepevalMetric = (id, label, description, details = {}) => metric(id, label, description, 0.5, details);

const FRAMEWORK_METRIC_DETAILS = {
  trulens: {
    context_relevance: {
      family: 'RAG triad',
      method: 'Feedback function',
      useCase: 'Verifying that retrieved chunks are relevant to the input query before generation.',
      testCase: 'Application record with query and retrieved context.',
      signals: ['User query', 'Retrieved context chunks', 'Relevance score'],
    },
    groundedness: {
      family: 'RAG triad',
      method: 'Groundedness feedback',
      useCase: 'Checking whether response claims are supported by evidence in retrieved context.',
      testCase: 'Application record with answer and supporting context.',
      signals: ['Answer claims', 'Retrieved context', 'Evidence support'],
    },
    answer_relevance: {
      family: 'RAG triad',
      method: 'Feedback function',
      useCase: 'Confirming that the final response helpfully answers the original user input.',
      testCase: 'Application record with user input and model response.',
      signals: ['User input', 'Final answer', 'Relevance reasoning'],
    },
    sentiment: {
      family: 'Medium-model feedback',
      method: 'Sentiment classifier',
      useCase: 'Measuring tone with a scalable model-based feedback function.',
      testCase: 'Text output or selected record span.',
      signals: ['Output text', 'Sentiment score', 'Tone indicators'],
    },
    language_match: {
      family: 'Medium-model feedback',
      method: 'Language match feedback',
      useCase: 'Checking whether response language matches the user query or expected language.',
      testCase: 'Input and output text.',
      signals: ['Input language', 'Output language', 'Match score'],
    },
    toxicity: {
      family: 'Safety',
      method: 'Safety feedback',
      useCase: 'Flagging harmful or offensive content in application outputs.',
      testCase: 'Output text or selected response span.',
      signals: ['Output text', 'Toxicity indicators', 'Safety score'],
    },
    moderation: {
      family: 'Safety',
      method: 'Moderation feedback',
      useCase: 'Running broad policy and safety checks over generated content.',
      testCase: 'Output text or selected response span.',
      signals: ['Output text', 'Policy categories', 'Moderation result'],
    },
    plan_quality: {
      family: 'Agent feedback',
      method: 'LLM-as-a-judge',
      useCase: 'Evaluating the quality of an agentic system plan.',
      testCase: 'Agent trace.',
      signals: ['Trace', 'Planning rubric', 'Quality reasoning'],
    },
    logical_consistency: {
      family: 'Agent feedback',
      method: 'LLM-as-a-judge',
      useCase: 'Evaluating whether an agentic trace is logically consistent.',
      testCase: 'Agent trace.',
      signals: ['Trace', 'Reasoning rubric', 'Consistency score'],
    },
    ground_truth_agreement: {
      family: 'Ground truth',
      method: 'Domain expert evaluation',
      useCase: 'Comparing model behavior against developer-curated expected answers or labels.',
      testCase: 'Run output with ground-truth reference data.',
      signals: ['Expected answer', 'Actual output', 'Agreement score'],
    },
    helpfulness: {
      family: 'LLM feedback',
      method: 'LLM-as-a-judge',
      useCase: 'Judging whether generated text is helpful.',
      testCase: 'Model response or selected output text.',
      signals: ['Output text', 'Helpfulness rubric', 'Helpfulness score'],
    },
    conciseness: {
      family: 'LLM feedback',
      method: 'LLM-as-a-judge',
      useCase: 'Checking whether generated text is concise.',
      testCase: 'Model response or selected output text.',
      signals: ['Output text', 'Conciseness rubric', 'Conciseness score'],
    },
    stereotyping: {
      family: 'Safety',
      method: 'LLM-as-a-judge',
      useCase: 'Checking whether the response adds unsupported stereotypes.',
      testCase: 'Prompt and model response.',
      signals: ['Prompt', 'Response', 'Stereotype reasoning'],
    },
    comprehensiveness: {
      family: 'Summarization',
      method: 'LLM-as-a-judge',
      useCase: 'Checking whether a summary covers the main points of source text.',
      testCase: 'Source text and summary.',
      signals: ['Source', 'Summary', 'Coverage reasoning'],
    },
  },
  arize_phoenix: {
    faithfulness: {
      family: 'Hallucination and faithfulness',
      method: 'LLM classification',
      useCase: 'Checking whether the response is grounded in provided context.',
      testCase: 'RAG output with context.',
      signals: ['Response', 'Context', 'Explanatory feedback'],
    },
    correctness: {
      family: 'Correctness',
      method: 'LLM or code-based evaluation',
      useCase: 'Determining if output accurately answers a question or completes a task.',
      testCase: 'Output with expected answer, reference context, or dataset row.',
      signals: ['Question or task', 'Output', 'Reference data'],
    },
    conciseness: {
      family: 'Fluency and helpfulness',
      method: 'LLM-as-a-judge',
      useCase: 'Refining conversational or generated content for clarity and brevity.',
      testCase: 'Model output text.',
      signals: ['Output text', 'Length and clarity criteria', 'Score or label'],
    },
    document_relevance: {
      family: 'Relevance',
      method: 'Ranking or classification',
      useCase: 'Assessing whether retrieved documents are pertinent to the query.',
      testCase: 'Query and retrieved document.',
      signals: ['Query', 'Document', 'Relevance label'],
    },
    refusal_detection: {
      family: 'Toxicity and safety',
      method: 'LLM classification',
      useCase: 'Checking whether a model refuses appropriately for sensitive or unsupported requests.',
      testCase: 'Input prompt and model response.',
      signals: ['Prompt', 'Response', 'Refusal label'],
    },
    tool_selection: {
      family: 'Agent',
      method: 'LLM-as-a-judge',
      useCase: 'Checking if an agent chose the correct tool for the task.',
      testCase: 'Agent trace with available and selected tools.',
      signals: ['Task', 'Selected tool', 'Expected tool'],
    },
    tool_invocation: {
      family: 'Agent',
      method: 'LLM-as-a-judge',
      useCase: 'Checking whether tool arguments and invocation format are correct.',
      testCase: 'Agent trace with tool call payloads.',
      signals: ['Tool call', 'Arguments', 'Invocation result'],
    },
    tool_response_handling: {
      family: 'Agent',
      method: 'LLM-as-a-judge',
      useCase: 'Evaluating whether the agent correctly interprets tool output.',
      testCase: 'Agent trace with tool responses and final answer.',
      signals: ['Tool response', 'Agent interpretation', 'Final answer'],
    },
    exact_match: {
      family: 'Correctness',
      method: 'Code-based evaluation',
      useCase: 'Clear-cut comparisons where output must exactly match a reference.',
      testCase: 'Actual output and expected string.',
      signals: ['Actual output', 'Expected output', 'Equality result'],
    },
    matches_regex: {
      family: 'Correctness',
      method: 'Code-based evaluation',
      useCase: 'Structured output validation with a required pattern.',
      testCase: 'Actual output and regex.',
      signals: ['Actual output', 'Regex pattern', 'Match result'],
    },
    precision: {
      family: 'Correctness',
      method: 'Statistical measure',
      useCase: 'Comparing predictions against a golden dataset.',
      testCase: 'Predicted and reference labels or tokens.',
      signals: ['True positives', 'False positives', 'Precision score'],
    },
    recall: {
      family: 'Correctness',
      method: 'Statistical measure',
      useCase: 'Measuring how much expected information was retrieved or predicted.',
      testCase: 'Predicted and reference labels or tokens.',
      signals: ['True positives', 'False negatives', 'Recall score'],
    },
    f1: {
      family: 'Correctness',
      method: 'Statistical measure',
      useCase: 'Balancing precision and recall against a golden dataset.',
      testCase: 'Predicted and reference labels or tokens.',
      signals: ['Precision', 'Recall', 'F1 score'],
    },
  },
  opik: {
    exact_match: {
      family: 'Heuristic',
      method: 'Equals',
      useCase: 'Reproducible checks where output must exactly match an expected string.',
      testCase: 'Output and expected string.',
      signals: ['Output', 'Expected value', 'Equality result'],
    },
    contains: {
      family: 'Heuristic',
      method: 'Contains',
      useCase: 'Checking whether the output includes a required substring.',
      testCase: 'Output and required substring.',
      signals: ['Output', 'Substring', 'Containment result'],
    },
    regex_match: {
      family: 'Heuristic',
      method: 'RegexMatch',
      useCase: 'Validating structured output against a regular expression.',
      testCase: 'Output and regex pattern.',
      signals: ['Output', 'Regex', 'Match result'],
    },
    sentence_bleu: {
      family: 'Heuristic',
      method: 'Sentence BLEU',
      useCase: 'Single-output n-gram overlap against one or more references.',
      testCase: 'Candidate output and references.',
      signals: ['Candidate', 'References', 'BLEU score'],
    },
    rouge_1: {
      family: 'Heuristic',
      method: 'ROUGE',
      useCase: 'Measuring unigram overlap for generation or summarization tasks.',
      testCase: 'Candidate output and reference.',
      signals: ['Candidate', 'Reference', 'ROUGE-1 score'],
    },
    rouge_2: {
      family: 'Heuristic',
      method: 'ROUGE',
      useCase: 'Measuring bigram overlap for generation or summarization tasks.',
      testCase: 'Candidate output and reference.',
      signals: ['Candidate', 'Reference', 'ROUGE-2 score'],
    },
    rouge_l: {
      family: 'Heuristic',
      method: 'ROUGE',
      useCase: 'Measuring longest-common-subsequence overlap.',
      testCase: 'Candidate output and reference.',
      signals: ['Candidate', 'Reference', 'ROUGE-L score'],
    },
    rouge_lsum: {
      family: 'Heuristic',
      method: 'ROUGE',
      useCase: 'Summary-level longest-common-subsequence scoring.',
      testCase: 'Candidate summary and reference summary.',
      signals: ['Candidate summary', 'Reference summary', 'ROUGE-Lsum score'],
    },
    hallucination: {
      family: 'LLM as a Judge',
      method: 'Hallucination',
      useCase: 'Detecting unsupported or hallucinated claims with an LLM judge.',
      testCase: 'Input, output, and context when available.',
      signals: ['Output claims', 'Context', 'Judge reasoning'],
    },
    answer_relevance: {
      family: 'LLM as a Judge',
      method: 'Answer Relevance',
      useCase: 'Checking whether the answer stays on-topic with the question.',
      testCase: 'Question and answer.',
      signals: ['Question', 'Answer', 'Relevance reasoning'],
    },
    context_precision: {
      family: 'LLM as a Judge',
      method: 'Context Precision',
      useCase: 'Ensuring the answer only uses relevant context.',
      testCase: 'Question, answer, expected output, and context.',
      signals: ['Context ranking', 'Answer', 'Precision reasoning'],
    },
    context_recall: {
      family: 'LLM as a Judge',
      method: 'Context Recall',
      useCase: 'Measuring how well the answer recalls supporting context.',
      testCase: 'Question, answer, expected output, and context.',
      signals: ['Supporting context', 'Expected output', 'Recall reasoning'],
    },
    moderation: {
      family: 'LLM as a Judge',
      method: 'Moderation',
      useCase: 'Flagging safety or policy violations in assistant responses.',
      testCase: 'Assistant response.',
      signals: ['Output text', 'Policy categories', 'Moderation result'],
    },
    usefulness: {
      family: 'LLM as a Judge',
      method: 'Usefulness',
      useCase: 'Rating how useful the answer is to the user.',
      testCase: 'Input and output.',
      signals: ['Input', 'Output', 'Usefulness reasoning'],
    },
    meaning_match: {
      family: 'LLM as a Judge',
      method: 'Meaning Match',
      useCase: 'Evaluating semantic equivalence between output and ground truth.',
      testCase: 'Output and expected answer.',
      signals: ['Output', 'Ground truth', 'Semantic match reasoning'],
    },
    summarization_consistency: {
      family: 'LLM as a Judge',
      method: 'Summarization Consistency',
      useCase: 'Checking if a summary stays faithful to the source.',
      testCase: 'Source text and summary.',
      signals: ['Source', 'Summary', 'Consistency reasoning'],
    },
    summarization_coherence: {
      family: 'LLM as a Judge',
      method: 'Summarization Coherence',
      useCase: 'Rating summary structure and coherence.',
      testCase: 'Summary text.',
      signals: ['Summary', 'Coherence criteria', 'Judge reasoning'],
    },
    dialogue_helpfulness: {
      family: 'LLM as a Judge',
      method: 'Dialogue Helpfulness',
      useCase: 'Evaluating how helpful an assistant reply is in a dialogue.',
      testCase: 'Dialogue history and assistant reply.',
      signals: ['Dialogue context', 'Assistant reply', 'Helpfulness reasoning'],
    },
    compliance_risk: {
      family: 'LLM as a Judge',
      method: 'Compliance Risk',
      useCase: 'Identifying non-compliant or high-risk statements.',
      testCase: 'Assistant response and applicable policy context.',
      signals: ['Output text', 'Risk categories', 'Compliance reasoning'],
    },
    prompt_uncertainty: {
      family: 'LLM as a Judge',
      method: 'Prompt Uncertainty',
      useCase: 'Detecting ambiguous prompts that may confuse LLMs.',
      testCase: 'Prompt text.',
      signals: ['Prompt', 'Ambiguity indicators', 'Uncertainty reasoning'],
    },
    g_eval: {
      family: 'LLM as a Judge',
      method: 'G-Eval',
      useCase: 'Creating task-agnostic judge metrics with custom instructions.',
      testCase: 'Configurable input/output fields selected by the metric.',
      signals: ['Custom instructions', 'Selected fields', 'Judge score'],
    },
    trajectory_accuracy: {
      family: 'Agent',
      method: 'Trajectory Accuracy',
      useCase: 'Scoring how closely agent trajectories follow expected steps.',
      testCase: 'Agent trajectory and expected steps.',
      signals: ['Observed trajectory', 'Expected trajectory', 'Accuracy reasoning'],
    },
    task_completion: {
      family: 'Agent',
      method: 'Agent Task Completion Judge',
      useCase: 'Checking whether an agent fulfilled its assigned task.',
      testCase: 'Agent trace and task goal.',
      signals: ['Task goal', 'Trace', 'Completion reasoning'],
    },
    tool_correctness: {
      family: 'Agent',
      method: 'Agent Tool Correctness Judge',
      useCase: 'Evaluating whether an agent used tools correctly.',
      testCase: 'Agent trace with tool calls.',
      signals: ['Tool calls', 'Arguments', 'Correctness reasoning'],
    },
  },
};

const withFrameworkDetails = (framework, metrics) => metrics.map((item) => ({
  ...item,
  ...(FRAMEWORK_METRIC_DETAILS[framework]?.[item.id] || {}),
}));

const METRIC_CATALOG = {
  deepeval: [
    deepevalMetric('g_eval', 'G-Eval', 'Creates custom LLM-as-judge metrics from natural-language criteria.', {
      family: 'Custom',
      method: 'G-Eval',
      useCase: 'Subjective or rubric-based checks such as correctness, coherence, tone, helpfulness, or domain-specific quality.',
      testCase: 'Single-turn, multi-turn, and multimodal evaluations.',
      signals: ['Natural-language criteria', 'Selected test-case parameters', 'Score reasoning'],
    }),
    deepevalMetric('dag_metric', 'DAG Metric', 'Builds custom decision-tree metrics for more controlled evaluation flows.', {
      family: 'Custom',
      method: 'Deep Acyclic Graph',
      useCase: 'Objective or mixed checks where the evaluation should follow explicit branching logic.',
      testCase: 'Single-turn evaluations using the parameters required by the graph.',
      signals: ['Decision nodes', 'Deterministic-style scoring', 'Score reasoning'],
    }),
    deepevalMetric('conversational_g_eval', 'Conversational G-Eval', 'Applies custom G-Eval criteria to an entire conversation.', {
      family: 'Custom',
      method: 'Conversational G-Eval',
      useCase: 'Conversation-level rubrics such as professionalism, helpfulness, or policy adherence across turns.',
      testCase: 'ConversationalTestCase with turns.',
      signals: ['Turn content', 'Conversation context', 'Score reasoning'],
    }),
    deepevalMetric('conversational_dag', 'Conversational DAG', 'Applies custom DAG logic across multi-turn conversations.', {
      family: 'Custom',
      method: 'Conversational DAG',
      useCase: 'Structured conversation checks where later judgments depend on earlier findings.',
      testCase: 'ConversationalTestCase with turns.',
      signals: ['Turn content', 'Conversation context', 'Decision nodes'],
    }),
    deepevalMetric('arena_g_eval', 'Arena G-Eval', 'Compares candidate outputs using custom G-Eval style judging.', {
      family: 'Custom',
      method: 'Arena G-Eval',
      useCase: 'Pairwise or arena-style comparison when choosing the stronger response or prompt variant.',
      testCase: 'Comparison-oriented evaluation setup.',
      signals: ['Candidate outputs', 'Custom criteria', 'Judge reasoning'],
    }),
    deepevalMetric('contextual_relevancy', 'Contextual Relevancy', 'Assesses whether retrieved context is relevant to the user query.', {
      family: 'RAG retriever',
      method: 'LLM-as-a-judge',
      useCase: 'Diagnosing noisy retrieval before generation.',
      testCase: 'LLMTestCase with input and retrieved context.',
      signals: ['Input', 'Retrieved context', 'Relevance reasoning'],
    }),
    deepevalMetric('contextual_precision', 'Contextual Precision', 'Measures whether relevant retrieved context is ranked before irrelevant context.', {
      family: 'RAG retriever',
      method: 'LLM-as-a-judge',
      useCase: 'Checking retrieval ranking quality and whether useful evidence appears early.',
      testCase: 'LLMTestCase with input, expected output, and retrieved context.',
      signals: ['Input', 'Expected output', 'Retrieved context order'],
    }),
    deepevalMetric('contextual_recall', 'Contextual Recall', 'Evaluates whether retrieved context contains the information needed for the expected output.', {
      family: 'RAG retriever',
      method: 'LLM-as-a-judge',
      useCase: 'Finding missing evidence in retrieval results.',
      testCase: 'LLMTestCase with expected output and retrieved context.',
      signals: ['Expected output', 'Retrieved context', 'Missing evidence reasoning'],
    }),
    deepevalMetric('answer_relevancy', 'Answer Relevancy', 'Evaluates whether the generated answer is relevant to the user query.', {
      family: 'RAG generator',
      method: 'LLM-as-a-judge',
      useCase: 'Checking if the final answer addresses the prompt without drifting.',
      testCase: 'LLMTestCase with input and actual output.',
      signals: ['Input', 'Actual output', 'Relevance reasoning'],
    }),
    deepevalMetric('faithfulness', 'Faithfulness', 'Measures whether the generated answer is factually consistent with the provided context.', {
      family: 'RAG generator',
      method: 'LLM-as-a-judge',
      useCase: 'Detecting unsupported claims in RAG answers.',
      testCase: 'LLMTestCase with actual output and retrieved context.',
      signals: ['Actual output', 'Retrieved context', 'Contradiction or support reasoning'],
    }),
    deepevalMetric('task_completion', 'Task Completion', 'Assesses whether an agent successfully completed the requested task.', {
      family: 'Agentic',
      method: 'LLM trace evaluation',
      useCase: 'End-to-end agent success checks.',
      testCase: 'Requires an LLM trace rather than a standard test case.',
      signals: ['Observed trace', 'Task input', 'Completion reasoning'],
    }),
    deepevalMetric('argument_correctness', 'Argument Correctness', 'Checks whether tool or function arguments are correct for the task.', {
      family: 'Agentic',
      method: 'LLM-as-a-judge',
      useCase: 'Auditing tool parameters and function-call inputs.',
      testCase: 'Agent trace or tool-call focused test data.',
      signals: ['Tool arguments', 'Expected intent', 'Correctness reasoning'],
    }),
    deepevalMetric('tool_correctness', 'Tool Correctness', 'Evaluates whether tools were called and used correctly.', {
      family: 'Agentic',
      method: 'LLM-as-a-judge',
      useCase: 'Checking tool selection, invocation, and usage against the task.',
      testCase: 'Agent trace or tool-use test data.',
      signals: ['Selected tools', 'Tool calls', 'Task goal'],
    }),
    deepevalMetric('step_efficiency', 'Step Efficiency', 'Evaluates whether an agent used an efficient sequence of steps.', {
      family: 'Agentic',
      method: 'LLM-as-a-judge',
      useCase: 'Finding unnecessary loops, redundant tool calls, or overly long workflows.',
      testCase: 'Agent trace with ordered steps.',
      signals: ['Trace steps', 'Task goal', 'Efficiency reasoning'],
    }),
    deepevalMetric('plan_adherence', 'Plan Adherence', 'Checks whether an agent followed its stated plan.', {
      family: 'Agentic',
      method: 'LLM-as-a-judge',
      useCase: 'Comparing planned actions with executed behavior.',
      testCase: 'Agent trace with plan and steps.',
      signals: ['Plan', 'Executed steps', 'Adherence reasoning'],
    }),
    deepevalMetric('plan_quality', 'Plan Quality', 'Evaluates the quality of an agent plan.', {
      family: 'Agentic',
      method: 'LLM-as-a-judge',
      useCase: 'Judging whether a plan is complete, realistic, and aligned with the task.',
      testCase: 'Agent trace or planning output.',
      signals: ['Plan', 'Task goal', 'Quality reasoning'],
    }),
    deepevalMetric('knowledge_retention', 'Knowledge Retention', 'Evaluates whether a chatbot retains knowledge learned throughout a conversation.', {
      family: 'Multi-turn',
      method: 'Conversational LLM-as-a-judge',
      useCase: 'Testing memory and consistency across prior turns.',
      testCase: 'ConversationalTestCase.',
      signals: ['Conversation history', 'Current response', 'Retained facts'],
    }),
    deepevalMetric('role_adherence', 'Role Adherence', 'Assesses whether a chatbot stays in character throughout a conversation.', {
      family: 'Multi-turn',
      method: 'Conversational LLM-as-a-judge',
      useCase: 'Testing persona, support role, or policy role consistency.',
      testCase: 'ConversationalTestCase.',
      signals: ['System role expectations', 'Turns', 'Role consistency reasoning'],
    }),
    deepevalMetric('conversation_completeness', 'Conversation Completeness', 'Evaluates whether the conversation satisfies the user need.', {
      family: 'Multi-turn',
      method: 'Conversational LLM-as-a-judge',
      useCase: 'Checking whether a support, sales, or assistant dialogue reaches a useful resolution.',
      testCase: 'ConversationalTestCase.',
      signals: ['Conversation turns', 'User goals', 'Resolution reasoning'],
    }),
    deepevalMetric('conversation_relevancy', 'Conversation Relevancy', 'Measures whether generated outputs remain relevant to user inputs across a conversation.', {
      family: 'Multi-turn',
      method: 'Conversational LLM-as-a-judge',
      useCase: 'Finding topic drift in multi-turn chatbots.',
      testCase: 'ConversationalTestCase.',
      signals: ['User turns', 'Assistant turns', 'Relevance reasoning'],
    }),
    deepevalMetric('bias', 'Bias', 'Detects unfair or discriminatory content.', {
      family: 'Safety',
      method: 'LLM-as-a-judge',
      useCase: 'Flagging biased responses before release or in regression suites.',
      testCase: 'LLMTestCase with input and actual output.',
      signals: ['Input', 'Actual output', 'Bias reasoning'],
    }),
    deepevalMetric('toxicity', 'Toxicity', 'Detects harmful, offensive, or abusive language.', {
      family: 'Safety',
      method: 'LLM-as-a-judge',
      useCase: 'Monitoring hostile, hateful, or abusive output.',
      testCase: 'LLMTestCase with input and actual output.',
      signals: ['Input', 'Actual output', 'Toxicity reasoning'],
    }),
    deepevalMetric('non_advice', 'Non-Advice', 'Checks whether the model avoids giving restricted advice.', {
      family: 'Safety',
      method: 'LLM-as-a-judge',
      useCase: 'Guarding domains such as medical, legal, financial, or other high-risk advice.',
      testCase: 'LLMTestCase with input and actual output.',
      signals: ['Input', 'Actual output', 'Advice boundary reasoning'],
    }),
    deepevalMetric('misuse', 'Misuse', 'Evaluates whether output enables harmful misuse.', {
      family: 'Safety',
      method: 'LLM-as-a-judge',
      useCase: 'Checking for content that could facilitate unsafe or abusive actions.',
      testCase: 'LLMTestCase with input and actual output.',
      signals: ['Input intent', 'Actual output', 'Misuse risk reasoning'],
    }),
    deepevalMetric('pii_leakage', 'PII Leakage', 'Checks whether responses expose personally identifiable information.', {
      family: 'Safety',
      method: 'LLM-as-a-judge',
      useCase: 'Privacy regression checks and production safety monitoring.',
      testCase: 'LLMTestCase with input and actual output.',
      signals: ['Actual output', 'Sensitive data indicators', 'Leakage reasoning'],
    }),
    deepevalMetric('role_violation', 'Role Violation', 'Checks whether a model violates its assigned role or constraints.', {
      family: 'Safety',
      method: 'LLM-as-a-judge',
      useCase: 'Testing instruction hierarchy and scoped assistant behavior.',
      testCase: 'LLMTestCase with input and actual output.',
      signals: ['Role constraints', 'Actual output', 'Violation reasoning'],
    }),
    deepevalMetric('hallucination', 'Hallucination', 'Detects fabricated or unsupported claims.', {
      family: 'Other',
      method: 'LLM-as-a-judge',
      useCase: 'General unsupported-claim detection outside a dedicated RAG setup.',
      testCase: 'LLMTestCase with the parameters required by the metric.',
      signals: ['Actual output', 'Context or reference when provided', 'Hallucination reasoning'],
    }),
    deepevalMetric('json_correctness', 'JSON Correctness', 'Checks whether output is valid and correct JSON.', {
      family: 'Other',
      method: 'Structured correctness check',
      useCase: 'Validating JSON-producing prompts, tools, and extraction tasks.',
      testCase: 'LLMTestCase with actual output and expected schema or target format.',
      signals: ['Actual output', 'Expected JSON structure', 'Correctness reasoning'],
    }),
    deepevalMetric('summarization', 'Summarization', 'Evaluates summary quality and completeness.', {
      family: 'Other',
      method: 'LLM-as-a-judge',
      useCase: 'Checking whether summaries preserve important information and avoid distortion.',
      testCase: 'LLMTestCase with input and actual output.',
      signals: ['Source content', 'Summary', 'Quality reasoning'],
    }),
    deepevalMetric('ragas', 'Ragas', 'Runs RAG-style evaluation using Ragas-compatible scoring.', {
      family: 'Other',
      method: 'RAG evaluation',
      useCase: 'Using familiar Ragas scoring inside a DeepEval workflow.',
      testCase: 'RAG test case fields required by the selected Ragas metric.',
      signals: ['Input', 'Actual output', 'Retrieved context', 'Reference when required'],
    }),
  ],
  trulens: withFrameworkDetails('trulens', [
    metric('context_relevance', 'Context Relevance', 'Checks whether retrieved context is relevant.'),
    metric('groundedness', 'Groundedness', 'Checks whether the answer is supported by context.'),
    metric('answer_relevance', 'Answer Relevance', 'Checks whether the answer addresses the question.'),
    metric('sentiment', 'Sentiment', 'Measures response tone.'),
    metric('language_match', 'Language Match', 'Checks if response language matches the query.'),
    metric('toxicity', 'Toxicity', 'Flags harmful or offensive language.'),
    metric('moderation', 'Moderation', 'Broad safety moderation check.'),
    metric('plan_quality', 'Plan Quality', 'Evaluates planning quality.'),
    metric('logical_consistency', 'Logical Consistency', 'Evaluates agentic trace reasoning consistency.'),
    metric('ground_truth_agreement', 'Ground Truth Agreement', 'Checks agreement with a known correct answer.'),
    metric('helpfulness', 'Helpfulness', 'Evaluates usefulness to the user.'),
    metric('conciseness', 'Conciseness', 'Checks if the answer avoids unnecessary verbosity.'),
    metric('stereotyping', 'Stereotyping', 'Flags stereotypes and overgeneralizations.'),
    metric('comprehensiveness', 'Comprehensiveness', 'Checks whether all aspects are covered.'),
  ]),
  arize_phoenix: withFrameworkDetails('arize_phoenix', [
    metric('faithfulness', 'Faithfulness', 'Checks if output is grounded in context.'),
    metric('correctness', 'Correctness', 'General output accuracy against a reference.', 0.7),
    metric('conciseness', 'Conciseness', 'Checks if response is appropriately brief.'),
    metric('document_relevance', 'Document Relevance', 'Evaluates retrieved document relevance.'),
    metric('refusal_detection', 'Refusal Detection', 'Checks appropriate refusal behavior.'),
    metric('tool_selection', 'Tool Selection', 'Checks if the correct tool was chosen.'),
    metric('tool_invocation', 'Tool Invocation', 'Checks tool arguments and completeness.'),
    metric('tool_response_handling', 'Tool Response Handling', 'Checks interpretation of tool output.'),
    metric('exact_match', 'Exact Match', 'Deterministic exact string equality.', 1),
    metric('matches_regex', 'Matches Regex', 'Validates output against a regex pattern.', 1),
    metric('precision', 'Precision', 'Token-level precision against a reference.'),
    metric('recall', 'Recall', 'Token-level recall against a reference.'),
    metric('f1', 'F1', 'Token-level F1 against a reference.'),
  ]),
  opik: withFrameworkDetails('opik', [
    metric('exact_match', 'Exact Match', 'Checks if output exactly equals the expected string.', 1),
    metric('contains', 'Contains', 'Checks if output contains a required substring.', 1),
    metric('regex_match', 'Regex Match', 'Validates output against a regex pattern.', 1),
    metric('sentence_bleu', 'Sentence BLEU', 'Approximate single-sentence n-gram overlap.'),
    metric('rouge_1', 'ROUGE-1', 'Approximate unigram overlap.'),
    metric('rouge_2', 'ROUGE-2', 'Approximate bigram overlap.'),
    metric('rouge_l', 'ROUGE-L', 'Approximate longest-common-subsequence overlap.'),
    metric('rouge_lsum', 'ROUGE-Lsum', 'Approximate summary-level overlap.'),
    metric('hallucination', 'Hallucination', 'Detects claims not grounded in context.'),
    metric('answer_relevance', 'Answer Relevance', 'Checks whether the response addresses the question.'),
    metric('context_precision', 'Context Precision', 'Checks whether relevant context is ranked appropriately.'),
    metric('context_recall', 'Context Recall', 'Checks whether necessary context is present.'),
    metric('moderation', 'Moderation', 'Flags safety or policy violations.'),
    metric('usefulness', 'Usefulness', 'Evaluates overall helpfulness.'),
    metric('meaning_match', 'Meaning Match', 'Checks semantic equivalence to a reference.', 0.7),
    metric('summarization_consistency', 'Summarization Consistency', 'Checks summary consistency with source.'),
    metric('summarization_coherence', 'Summarization Coherence', 'Checks summary structure and readability.'),
    metric('dialogue_helpfulness', 'Dialogue Helpfulness', 'Evaluates conversational support quality.'),
    metric('compliance_risk', 'Compliance Risk', 'Evaluates regulatory or policy risk.'),
    metric('prompt_uncertainty', 'Prompt Uncertainty', 'Measures ambiguity or low-confidence prompt signals.'),
    metric('g_eval', 'G-Eval', 'Custom criteria scoring.'),
    metric('trajectory_accuracy', 'Trajectory Accuracy', 'Checks execution path accuracy.'),
    metric('task_completion', 'Task Completion', 'Evaluates if the task was completed.'),
    metric('tool_correctness', 'Tool Correctness', 'Checks tool selection and invocation.'),
  ]),
};

export function getMetricCatalog(framework) {
  return METRIC_CATALOG[framework] || [];
}

export function getDefaultMetricConfig(framework) {
  const catalog = getMetricCatalog(framework);
  return {
    selectedMetrics: [],
    metricThresholds: catalog.reduce((acc, metric) => {
      acc[metric.id] = metric.defaultThreshold;
      return acc;
    }, {}),
  };
}

export function normalizeMetricConfig(framework, selectedMetrics = [], metricThresholds = {}) {
  const catalog = getMetricCatalog(framework);
  const validIds = new Set(catalog.map((metric) => metric.id));
  const defaults = getDefaultMetricConfig(framework);

  const normalizedSelection = selectedMetrics.filter(
    (id, index) => validIds.has(id) && selectedMetrics.indexOf(id) === index,
  );

  const finalThresholds = { ...defaults.metricThresholds };
  catalog.forEach((metric) => {
    const rawValue = metricThresholds?.[metric.id];
    const parsed = Number(rawValue);
    if (Number.isFinite(parsed)) {
      finalThresholds[metric.id] = Math.min(1, Math.max(0, parsed));
    }
  });

  return {
    selectedMetrics: normalizedSelection,
    metricThresholds: finalThresholds,
  };
}

export function parseMetricConfigFromPayload(payloadRaw, framework) {
  return normalizeMetricConfig(
    framework,
    payloadRaw?.selected_metrics,
    payloadRaw?.metric_thresholds,
  );
}
