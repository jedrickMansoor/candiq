import { google } from "googleapis";

export function createGoogleFormsService(auth) {
  if (!auth) {
    throw new Error("Google OAuth client is required");
  }

  const forms = google.forms({
    version: "v1",
    auth,
  });

  const drive = google.drive({
    version: "v3",
    auth,
  });

  return {
    // Get form details
    async getForm(formId) {
      const { data } = await forms.forms.get({ formId });
      return data;
    },

    // Create an empty form
    async createForm({ title }) {
      if (!title?.trim()) {
        throw new Error("Form title is required");
      }

      const { data } = await forms.forms.create({
        requestBody: {
          info: { title: title.trim() },
        },
      });

      return data;
    },

    // Add questions or update form content
    async batchUpdateForm(formId, requests) {
      const { data } = await forms.forms.batchUpdate({
        formId,
        requestBody: { requests },
      });

      return data;
    },

    // Publish form and enable responses
    async publishForm(formId) {
      const { data } = await forms.forms.setPublishSettings({
        formId,
        requestBody: {
          publishSettings: {
            publishState: {
              isPublished: true,
              isAcceptingResponses: true,
            },
          },
          updateMask: "publishState",
        },
      });

      return data;
    },

    // Delete form through Google Drive API
    async deleteForm(formId) {
      await drive.files.delete({
        fileId: formId,
      });
    },
  };
}
