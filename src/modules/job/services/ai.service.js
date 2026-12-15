import aiService from '../../ai/services/ai.service.js';
import { generateWithRetry } from '../../../utils/retry.utils.js';


export const generateJobSummary = async (job) => {
  try {
    const prompt = `
      Create a short professional summary of this job.

      Job Title: ${job.title}

      Description: ${job.description}

      Responsibilities: ${job.responsibilities.join(', ')}

      Requirements: ${job.requirements.join(', ')}

      Return only the summary.
    `;

    const summary = await generateWithRetry(() =>
      aiService.generateContent(prompt)
    );
    return summary ?? null;
  } catch (error) {
    console.error('Job Summary Generation Failed:', error.message);

    return null;
  }
};