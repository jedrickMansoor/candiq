import { getValidGoogleAccessToken } from "./googleOAuth.service.js";

const GOOGLE_FORMS_API = "https://forms.googleapis.com/v1/forms";

function createError(message, statusCode = 400) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

async function googleFormsRequest(url, accessToken, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
      ...options.headers,
    },
  });

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    console.error("Google Forms API Error:", {
      status: response.status,
      message: data?.error?.message,
    });

    throw createError(
      data?.error?.message || "Google Forms API request failed",
      response.status >= 500 ? 502 : response.status
    );
  }

  return data;
}

function mapQuestionToGoogleFormat(question) {
  const baseQuestion = {
    required: question.required,
  };

  switch (question.type) {
    case "text":
      return {
        title: question.question,
        questionItem: {
          question: {
            ...baseQuestion,
            textQuestion: {
              paragraph: false,
            },
          },
        },
      };

    case "textarea":
      return {
        title: question.question,
        questionItem: {
          question: {
            ...baseQuestion,
            textQuestion: {
              paragraph: true,
            },
          },
        },
      };

    case "number":
      // Google Forms API represents this as a text question.
      // Numeric validation is not added in this first version.
      return {
        title: question.question,
        questionItem: {
          question: {
            ...baseQuestion,
            textQuestion: {
              paragraph: false,
            },
          },
        },
      };

    case "select": {
      const options = (question.options || [])
        .map((option) => String(option).trim())
        .filter(Boolean);

      if (options.length < 2) {
        throw createError(
          `Question "${question.question}" needs at least two options`
        );
      }

      return {
        title: question.question,
        questionItem: {
          question: {
            ...baseQuestion,
            choiceQuestion: {
              type: "DROP_DOWN",
              options: options.map((value) => ({ value })),
              shuffle: false,
            },
          },
        },
      };
    }

    case "boolean":
      return {
        title: question.question,
        questionItem: {
          question: {
            ...baseQuestion,
            choiceQuestion: {
              type: "RADIO",
              options: [
                { value: "Yes" },
                { value: "No" },
              ],
              shuffle: false,
            },
          },
        },
      };

    default:
      throw createError(
        `Unsupported question type: ${question.type}`
      );
  }
}

export async function createGoogleFormForJob({
  userId,
  job,
  questions,
}) {
  if (!userId || !job?._id || !job?.title) {
    throw createError("Valid user and job information are required");
  }

  if (!Array.isArray(questions) || questions.length === 0) {
    throw createError(
      "Add at least one application question before creating the Google Form"
    );
  }

  // 1. Get HR employee's Google access token.
  const accessToken = await getValidGoogleAccessToken(userId);

  // 2. Create empty Google Form.
  const createdForm = await googleFormsRequest(
    GOOGLE_FORMS_API,
    accessToken,
    {
      method: "POST",
      body: JSON.stringify({
        info: {
          title: `Application - ${job.title}`,
        },
      }),
    }
  );

  if (!createdForm.formId) {
    throw createError("Google did not return a Form ID", 502);
  }

  // 3. Applicant information questions.
  const applicantFields = [
    {
      key: "name",
      title: "Full Name",
    },
    {
      key: "email",
      title: "Email Address",
    },
    {
      key: "phone",
      title: "Phone Number",
    },
  ];

  // 4. Prepare Google Forms requests.
  const requests = [
    {
      updateFormInfo: {
        info: {
          description:
            job.summary ||
            job.description ||
            `Application form for ${job.title}`,
        },
        updateMask: "description",
      },
    },

    // Applicant information questions first.
    ...applicantFields.map((field, index) => ({
      createItem: {
        item: {
          title: field.title,
          questionItem: {
            question: {
              required: true,
              textQuestion: {
                paragraph: false,
              },
            },
          },
        },
        location: {
          index,
        },
      },
    })),

    // Job-specific questions afterward.
    ...questions.map((question, index) => ({
      createItem: {
        item: mapQuestionToGoogleFormat(question),
        location: {
          index: index + applicantFields.length,
        },
      },
    })),
  ];

  // 5. Create questions.
  const batchResponse = await googleFormsRequest(
    `${GOOGLE_FORMS_API}/${createdForm.formId}:batchUpdate`,
    accessToken,
    {
      method: "POST",
      body: JSON.stringify({
        requests,
      }),
    }
  );

  // 6. Extract applicant field question IDs.
  const applicantFieldMappings = {};

  applicantFields.forEach((field, index) => {
    const googleQuestionId =
      batchResponse.replies?.[index + 1]?.createItem?.questionId?.[0];

    if (!googleQuestionId) {
      throw createError(
        `Google question ID missing for ${field.title}`,
        502
      );
    }

    applicantFieldMappings[field.key] = googleQuestionId;
  });

  // 7. Map job-specific questions.
  const questionMappings = questions.map((question, index) => {
    const googleQuestionId =
      batchResponse.replies?.[
        index + applicantFields.length + 1
      ]?.createItem?.questionId?.[0];

    if (!googleQuestionId) {
      throw createError(
        `Google question ID missing for: ${question.question}`,
        502
      );
    }

    return {
      googleQuestionId,
      jobQuestionId: question._id,
    };
  });

  // 8. Return form information.
  return {
    formId: createdForm.formId,
    formUrl: createdForm.responderUri,
    applicantFieldMappings,
    questionMappings,
  };
}

export async function ensureApplicantFieldsInGoogleForm({
  userId,
  formId,
}) {
  if (!userId || !formId) {
    throw createError("User ID and Form ID are required");
  }

  const accessToken = await getValidGoogleAccessToken(userId);

  // 1. Fetch existing form.
  let form = await googleFormsRequest(
    `${GOOGLE_FORMS_API}/${formId}`,
    accessToken,
    { method: "GET" }
  );

  const applicantFields = [
    { key: "name", title: "Full Name" },
    { key: "email", title: "Email Address" },
    { key: "phone", title: "Phone Number" },
  ];

  // 2. Find fields that are missing.
  const existingTitles = new Set(
    (form.items || []).map((item) =>
      item.title?.trim().toLowerCase()
    )
  );

  const missingFields = applicantFields.filter(
    (field) =>
      !existingTitles.has(field.title.toLowerCase())
  );

  // 3. Add only missing fields.
  if (missingFields.length > 0) {
    const requests = missingFields.map((field, index) => ({
      createItem: {
        item: {
          title: field.title,
          questionItem: {
            question: {
              required: true,
              textQuestion: {
                paragraph: false,
              },
            },
          },
        },
        location: {
          index: (form.items || []).length + index,
        },
      },
    }));

    await googleFormsRequest(
      `${GOOGLE_FORMS_API}/${formId}:batchUpdate`,
      accessToken,
      {
        method: "POST",
        body: JSON.stringify({ requests }),
      }
    );
  }

  // 4. Fetch updated form to get actual question IDs.
  form = await googleFormsRequest(
    `${GOOGLE_FORMS_API}/${formId}`,
    accessToken,
    { method: "GET" }
  );

  // 5. Build applicant field mappings.
  const applicantFieldMappings = {};

  for (const field of applicantFields) {
    const item = (form.items || []).find(
      (item) =>
        item.title?.trim().toLowerCase() ===
        field.title.toLowerCase()
    );

    const questionId =
      item?.questionItem?.question?.questionId;

    if (!questionId) {
      throw createError(
        `Could not find Google question ID for ${field.title}`,
        502
      );
    }

    applicantFieldMappings[field.key] = questionId;
  }

  return applicantFieldMappings;
}

export async function getGoogleForm({ userId, formId }) {
  if (!userId || !formId) {
    throw createError("User ID and Form ID are required");
  }

  const accessToken = await getValidGoogleAccessToken(userId);

  const form = await googleFormsRequest(
    `${GOOGLE_FORMS_API}/${formId}`,
    accessToken,
    { method: "GET" }
  );

  return form;
}

export async function publishGoogleForm({ userId, formId }) {
  if (!userId || !formId) {
    throw createError("User ID and Form ID are required");
  }

  const accessToken = await getValidGoogleAccessToken(userId);

  const response = await googleFormsRequest(
    `${GOOGLE_FORMS_API}/${formId}:setPublishSettings`,
    accessToken,
    {
      method: "POST",
      body: JSON.stringify({
        publishSettings: {
          publishState: {
            isPublished: true,
            isAcceptingResponses: true,
          },
        },
        updateMask: "publishState",
      }),
    }
  );

  return response;
}

export async function getGoogleFormResponses({ userId, formId }) {
  if (!userId || !formId) {
    throw createError("Valid user and form information are required");
  }

  const accessToken = await getValidGoogleAccessToken(userId);

  const data = await googleFormsRequest(
    `${GOOGLE_FORMS_API}/${formId}/responses`,
    accessToken,
    { method: "GET" }
  );

  return data.responses || [];
}

async function googleDriveRequest(url, accessToken) {
  const response = await fetch(url, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));

    throw createError(
      errorData.error?.message || "Google Drive request failed",
      response.status
    );
  }

  return response;
}

export async function downloadGoogleDriveFile({ userId, fileId }) {
  if (!userId || !fileId) {
    throw createError("User ID and File ID are required");
  }

  const accessToken = await getValidGoogleAccessToken(userId);

  const url = new URL(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}`
  );

  url.searchParams.set("alt", "media");

  const response = await googleDriveRequest(
    url.toString(),
    accessToken
  );

  const arrayBuffer = await response.arrayBuffer();

  return {
    buffer: Buffer.from(arrayBuffer),
    mimeType: response.headers.get("content-type"),
    size: arrayBuffer.byteLength,
  };
}
