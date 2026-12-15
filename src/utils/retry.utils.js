const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function generateWithRetry(generateFunction, maxRetries = 3) {
  for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
    try {
      return await generateFunction();
    } catch (error) {
      const status = Number(error.status);
      const isRetryable = status === 503 || status === 429 || status >= 500;

      if (!isRetryable || attempt === maxRetries) {
        throw error;
      }

      const delay = 1000 * 2 ** attempt;
      console.log(`Retrying in ${delay}ms...`);
      await sleep(delay);
    }
  }
}

export { generateWithRetry };
