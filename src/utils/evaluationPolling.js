const DEFAULT_POLL_INTERVAL_MS = 2000;
const DEFAULT_MAX_WAIT_MS = 10 * 60 * 1000;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export async function waitForEvaluationCompletion(
  statusUrl,
  {
    pollIntervalMs = DEFAULT_POLL_INTERVAL_MS,
    maxWaitMs = DEFAULT_MAX_WAIT_MS,
  } = {},
) {
  const startTime = Date.now();
  let latestData = null;

  while (Date.now() - startTime < maxWaitMs) {
    const statusRes = await fetch(statusUrl, {
      method: 'GET',
      headers: { accept: 'application/json' },
    });

    if (!statusRes.ok) {
      const errorText = await statusRes.text();
      throw new Error(errorText || 'Failed to fetch evaluation status.');
    }

    latestData = await statusRes.json();

    if (latestData.status === 'completed') {
      return {
        status: 'completed',
        data: latestData,
      };
    }

    if (latestData.status === 'failed') {
      throw new Error(latestData.error_message || 'Evaluation run failed.');
    }

    await sleep(pollIntervalMs);
  }

  return {
    status: 'pending',
    data: latestData,
  };
}
