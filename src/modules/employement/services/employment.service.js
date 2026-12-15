import mongoose from 'mongoose';
import * as employmentRepository from '../repositories/employment.repository.js';

async function createEmployment(employmentData) {
  if (!mongoose.isValidObjectId(employmentData.user)) {
    const error = new Error('Invalid user ID');
    error.statusCode = 400;
    throw error;
  }

  const user = await employmentRepository.findUserById(employmentData.user);
  if (!user) {
    const error = new Error('User not found');
    error.statusCode = 404;
    throw error;
  }

  const existingEmployment = await employmentRepository.findByUserId(
    employmentData.user
  );
  if (existingEmployment) {
    const error = new Error('Employment record already exists for this user');
    error.statusCode = 409;
    throw error;
  }

  return employmentRepository.create(employmentData);
}

async function updateEmployment({ userId, ...employmentChanges }) {
  if (!mongoose.isValidObjectId(userId)) {
    const error = new Error('Invalid user ID');
    error.statusCode = 400;
    throw error;
  }

  const user = await employmentRepository.findUserById(userId);
  if (!user) {
    const error = new Error('User not found');
    error.statusCode = 404;
    throw error;
  }

  const employment = await employmentRepository.updateByUserId(
    userId,
    employmentChanges
  );
  if (!employment) {
    const error = new Error('Employment record not found for this user');
    error.statusCode = 404;
    throw error;
  }

  return employment;
}

export { createEmployment, updateEmployment };
