import * as applicantService from '../services/applicant.service.js';
import * as notificationService from '../../notification/services/notification.service.js';
import * as userService from '../../users/services/user.service.js';

async function createApplicant(req, res, next) {
  try {
    const applicant = await applicantService.createApplicant(
      req.body,
      req.user?.id
    );
    res.status(201).json({
      message: 'Application submitted successfully',
      applicant,
    });
  } catch (error) {
    next(error);
  }
}

async function importApplicant(req, res, next) {
  try {
    if (!req.file) {
      const error = new Error('A PDF file must be provided in the cv field');
      error.statusCode = 400;
      throw error;
    }
    const applicant = await applicantService.importApplicant(
      req.body,
      req.file
    );
    res.status(201).json({
      message: 'Applicant imported successfully',
      applicant,
    });
  } catch (error) {
    next(error);
  }
}

async function getAllApplicants(req, res, next) {
  try {
    const applicants = await applicantService.getAllApplicants(
      res.locals.validatedQuery,
      req.user
    );
    res.json(applicants);
  } catch (error) {
    next(error);
  }
}

async function getApplicantById(req, res, next) {
  try {
    const applicant = await applicantService.getApplicantById(req.params.id);
    res.json({ applicant });
  } catch (error) {
    next(error);
  }
}

async function updateApplicantStatus(req, res, next) {
  try {
    const applicant = await applicantService.updateApplicantStatus(
      req.params.id,
      req.body.status,
      req.user.id
    );
    const currentUser = await userService.getUser(req.user.id);
    const updaterName =
      currentUser.profile?.fullName?.trim() || currentUser.email;
    const applicantName = applicant.applicantName?.trim() || 'Applicant';

    await notificationService.notifyAdminsAndHr({
      sender: req.user.id,
      title: 'Application Modified',
      message: `${updaterName} has changed the status for ${applicantName}`,
      type: 'application',
      priority: 'normal',
      source: {
        id: applicant._id,
        type: 'applicant',
      },
    });

    res.json({
      message: 'Applicant status updated successfully',
      applicant,
    });
  } catch (error) {
    next(error);
  }
}

export {
  createApplicant,
  importApplicant,
  getAllApplicants,
  getApplicantById,
  updateApplicantStatus,
};
