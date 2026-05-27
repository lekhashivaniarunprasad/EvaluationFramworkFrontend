export function createQuestionEntry(question = '', expectedOutput = '') {
  return {
    user_input: question,
    expected_output: expectedOutput,
  };
}

export function createQuestionSetFromSingle(question, expectedOutput) {
  return [createQuestionEntry(question, expectedOutput)];
}

export function normalizeQuestionSet(entries = []) {
  const cleaned = entries.map((entry) => ({
    user_input: String(entry?.user_input || ''),
    expected_output: String(entry?.expected_output || ''),
  }));

  return cleaned.length > 0 ? cleaned : [createQuestionEntry()];
}

export function extractSingleQuestion(entries = []) {
  const first = normalizeQuestionSet(entries)[0];
  return {
    question: first.user_input,
    expectedOutput: first.expected_output,
  };
}
