import { verifyAccessToken } from '../utils/jwt/jwt.utils.js';

function authenticate(req, res, next) {
  try {
    const token = req.cookies.accessToken;
    if (!token) {
      return res.status(401).json({ message: 'Access token is required' });
    }

    req.user = verifyAccessToken(token);
    next();
  } catch {
    res.status(401).json({ message: 'Invalid or expired access token' });
  }
}

export default authenticate;
