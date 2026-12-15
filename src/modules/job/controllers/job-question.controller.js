import * as jobQuestionService from '../services/job-question.service.js';

async function createQuestion(req, res, next) {
  try {
    const question = await jobQuestionService.createQuestion(
      req.params.id,
      req.body
    );
    res.status(201).json({
      message: 'Job question created successfully',
      question,
    });
  } catch (error) {
    next(error);
  }
}

async function updateQuestion(req, res, next) {
  try {
    const question = await jobQuestionService.updateQuestion(
      req.params.id,
      req.params.questionId,
      req.body
    );
    res.json({
      message: 'Job question updated successfully',
      question,
    });
  } catch (error) {
    next(error);
  }
}

async function deleteQuestion(req, res, next) {
  try {
    const question = await jobQuestionService.deleteQuestion(
      req.params.id,
      req.params.questionId
    );
    res.json({
      message: 'Job question deleted successfully',
      question,
    });
  } catch (error) {
    next(error);
  }
}

export { createQuestion, updateQuestion, deleteQuestion };
