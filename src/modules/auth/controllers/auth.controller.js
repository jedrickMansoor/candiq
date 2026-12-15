import * as authService from '../services/auth.service.js';
import { setTokenCookies } from '../../../utils/auth-cookie.utils.js';

async function register(req, res, next) {
  try {
    const result = await authService.register(req.body);
    setTokenCookies(res, result.tokens);

    res.status(201).json({
      message: 'Registration successful',
      user: {
        id: result.user._id,
        email: result.user.email,
        role: result.user.role,
      },
    });
  } catch (error) {
    next(error);
  }
}

async function createHrUser(req, res, next) {
  try {
    const user = await authService.createHrUser(req.body);
    res.status(201).json({
      message: 'HR user created successfully',
      user: {
        id: user._id,
        email: user.email,
        role: user.role,
        profile: { fullName: req.body.fullName },
      },
    });
  } catch (error) {
    next(error);
  }
}

async function login(req, res, next) {
  try {
    const { email, password } = req.body;
    const result = await authService.login(email, password);
    setTokenCookies(res, result.tokens);

    res.json({
      message: 'Login successful',
      user: {
        id: result.user._id,
        email: result.user.email,
        role: result.user.role,
        profile: result.profile,
        employment: result.employment,
      },
    });
  } catch (error) {
    next(error);
  }
}

async function refresh(req, res, next) {
  try {
    const tokens = await authService.refresh(req.cookies.refreshToken);
    setTokenCookies(res, tokens);
    res.json({ message: 'Tokens refreshed' });
  } catch (error) {
    next(error);
  }
}

async function changePassword(req, res, next) {
  try {
    const { oldPassword, newPassword } = req.body;
    const tokens = await authService.changePassword(
      req.user.id,
      oldPassword,
      newPassword
    );
    setTokenCookies(res, tokens);
    res.json({ message: 'Password changed successfully' });
  } catch (error) {
    next(error);
  }
}

export { register, createHrUser, login, refresh, changePassword };
