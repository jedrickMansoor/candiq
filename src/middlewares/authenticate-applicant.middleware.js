import authenticate from './auth.middleware.js';

function authenticateApplicant(req, res, next) {
  if (req.body.type === 'platform') {
    return authenticate(req, res, next);
  }

  next();
}

export default authenticateApplicant;
