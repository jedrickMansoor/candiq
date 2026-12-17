import { google } from "googleapis";

export function createGoogleFormsResponseService(auth) {
  if (!auth) {
    throw new Error("Google OAuth client is required");
  }

  const forms = google.forms({
    version: "v1",
    auth,
  });

  return {
    // Get all responses
    async getFormResponses(formId) {
      const { data } = await forms.forms.responses.list({
        formId,
        pageSize: 500,
      });

      return data;
    },

    // Get a specific response
    async getFormResponse(formId, responseId) {
      const { data } = await forms.forms.responses.get({
        formId,
        responseId,
      });

      return data;
    },

    // Get responses with pagination
    async getFormResponsesPaginated(
      formId,
      { pageSize = 100, pageToken } = {}
    ) {
      const { data } = await forms.forms.responses.list({
        formId,
        pageSize,
        ...(pageToken && { pageToken }),
      });

      return data;
    },
  };
}
