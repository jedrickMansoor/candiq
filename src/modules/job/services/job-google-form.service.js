import mongoose from "mongoose";

import * as jobRepository from "../repositories/job.repository.js";
import * as jobQuestionRepository from "../repositories/job-question.repository.js";

import {
  createGoogleFormForJob,
  publishGoogleForm,
  getGoogleForm,
  ensureApplicantFieldsInGoogleForm,
} from "../../google/services/googleForms.service.js";

function createError(message, statusCode = 400) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

export async function generateJobGoogleForm(jobId, userId) {
  // 1. Validate IDs.
  if (
    !mongoose.isValidObjectId(jobId) ||
    !mongoose.isValidObjectId(userId)
  ) {
    throw createError("Invalid job or user ID");
  }

  // 2. Find job.
  const job = await jobRepository.findById(jobId);

  console.log("EXISTING GOOGLE FORM:", {
    formId: job?.googleForm?.formId,
    isPublished: job?.googleForm?.isPublished,
    applicantFieldMappings: job?.googleForm?.applicantFieldMappings,
    questionMappings: job?.googleForm?.questionMappings,
  });

  if (!job) {
    throw createError("Job not found", 404);
  }

  if (job.googleForm?.formId) {
    const form = await getGoogleForm({
      userId,
      formId: job.googleForm.formId,
    });

    console.log(
      "EXISTING GOOGLE FORM ITEMS:",
      JSON.stringify(form.items, null, 2)
    );
  }

  // 3. Verify job ownership.
  if (job.createdBy.toString() !== userId.toString()) {
    throw createError("You are not authorized to generate this form", 403);
  }

  // 4. Prevent duplicate generation.
  if (job.googleForm?.isPublished) {
    const applicantFieldMappings =
      await ensureApplicantFieldsInGoogleForm({
        userId,
        formId: job.googleForm.formId,
      });

    const updatedJob = await jobRepository.updateById(jobId, {
      googleForm: {
        ...job.googleForm.toObject?.() ?? job.googleForm,
        applicantFieldMappings,
      },
    });

    if (!updatedJob) {
      throw createError(
        "Applicant field mappings could not be saved",
        500
      );
    }

    return {
      formId: updatedJob.googleForm.formId,
      formUrl: updatedJob.googleForm.formUrl,
      applicantFieldMappings:
        updatedJob.googleForm.applicantFieldMappings,
      isCreated: true,
      isPublished: true,
    };
  }

  // 5. Retrieve job questions.
  const questions = await jobQuestionRepository.findByJobId(jobId);

  if (!questions.length) {
    throw createError(
      "Add application questions before generating the form"
    );
  }

  let googleForm = job.googleForm;

  // 6. Create form only if it doesn't already exist.
  if (!googleForm?.formId) {
    const formData = await createGoogleFormForJob({
      userId,
      job,
      questions,
    });

    console.log("GOOGLE FORM DATA:", {
      formId: formData.formId,
      applicantFieldMappings: formData.applicantFieldMappings,
      questionMappings: formData.questionMappings,
    });

    googleForm = {
      formId: formData.formId,
      formUrl: formData.formUrl,
      isCreated: true,
      isPublished: false,
      createdAt: new Date(),
      applicantFieldMappings: formData.applicantFieldMappings,
      questionMappings: formData.questionMappings,
    };

    // Save form information before publishing.
    const savedJob = await jobRepository.updateById(jobId, {
      googleForm,
    });

    console.log(
      "SAVED GOOGLE FORM:",
      savedJob?.googleForm?.applicantFieldMappings
    );

    if (!savedJob) {
      throw createError(
        "Google Form created but its information could not be saved",
        500
      );
    }
  }

  // 7. Publish the existing or newly created form.
  const publishResult = await publishGoogleForm({
    userId,
    formId: googleForm.formId,
  });

  // 8. Verify Google's publishing response.
  const publishState =
    publishResult.publishSettings?.publishState;

  if (
    publishState?.isPublished !== true ||
    publishState?.isAcceptingResponses !== true
  ) {
    throw createError(
      "Google Form was created but publishing could not be confirmed",
      502
    );
  }

  // 9. Update MongoDB publishing status.
  googleForm = {
    ...googleForm,
    isPublished: true,
  };

  const updatedJob = await jobRepository.updateById(jobId, {
    googleForm,
  });

  if (!updatedJob) {
    throw createError(
      "Google Form was published but publishing status could not be saved",
      500
    );
  }

  // 10. Return applicant-facing information.
  return {
    formId: googleForm.formId,
    formUrl: googleForm.formUrl,
    isCreated: true,
    isPublished: true,
  };
}
