import mongoose from 'mongoose';
import * as jobRepository from '../repositories/job.repository.js';
import * as jobQuestionRepository from '../repositories/job-question.repository.js';

function validateId(id, label) {
  if (!mongoose.isValidObjectId(id)) {
    const error = new Error(`Invalid ${label} id`);
    error.statusCode = 400;
    throw error;
  }
}

async function ensureJobExists(jobId) {
  const job = await jobRepository.findById(jobId);
  if (!job) {
    const error = new Error('Job not found');
    error.statusCode = 404;
    throw error;
  }
}

async function createQuestion(jobId, questionData) {
  validateId(jobId, 'job');
  await ensureJobExists(jobId);

  return jobQuestionRepository.create({
    ...questionData,
    job: jobId,
  });
}

async function updateQuestion(jobId, questionId, changes) {
  validateId(jobId, 'job');
  validateId(questionId, 'question');

  if (Object.prototype.hasOwnProperty.call(changes, 'order')) {
    const error = new Error('Question order cannot be changed after creation');
    error.statusCode = 400;
    throw error;
  }

  await ensureJobExists(jobId);

  const question = await jobQuestionRepository.updateByJobAndId(
    jobId,
    questionId,
    changes
  );
  if (!question) {
    const error = new Error('Question not found for this job');
    error.statusCode = 404;
    throw error;
  }

  return question;
}

async function deleteQuestion(jobId, questionId) {
  validateId(jobId, 'job');
  validateId(questionId, 'question');
  await ensureJobExists(jobId);

  const question = await jobQuestionRepository.deleteByJobAndId(
    jobId,
    questionId
  );
  if (!question) {
    const error = new Error('Question not found for this job');
    error.statusCode = 404;
    throw error;
  }

  return question;
}

export { createQuestion, updateQuestion, deleteQuestion };
