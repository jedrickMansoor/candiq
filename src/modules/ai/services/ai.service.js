import { gemini, GEMINI_MODEL } from '../../../config/gemini.js';

class AIService {
  async generateContent(contents, config = {}) {
    try {
      if (
        !contents ||
        (typeof contents !== 'string' && !Array.isArray(contents)) ||
        (Array.isArray(contents) && contents.length === 0)
      ) {
        throw new Error('Valid content is required');
      }

      const response = await gemini.models.generateContent({
        model: GEMINI_MODEL,
        contents,
        config,
      });

      if (!response.text) {
        throw new Error('Gemini returned an empty response');
      }

      return response.text;
    } catch (error) {
      console.error('Gemini API Error:', error.message);
      throw error;
    }
  }
}

export default new AIService();