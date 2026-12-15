import * as employmentService from '../services/employment.service.js';

async function createEmployment(req, res, next) {
  try {
    const employment = await employmentService.createEmployment(req.body);
    res.status(201).json({
      message: 'Employment record created successfully',
      employment,
    });
  } catch (error) {
    next(error);
  }
}

async function updateEmployment(req, res, next) {
  try {
    const employment = await employmentService.updateEmployment(req.body);
    res.status(200).json({
      message: 'Employment record updated successfully',
      employment,
    });
  } catch (error) {
    next(error);
  }
}

export { createEmployment, updateEmployment };
