function requireRoles(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ message: 'Authentication is required' });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({ message: 'You do not have permission' });
    }

    next();
  };
}

const isAdmin = requireRoles('admin');
const isManager = requireRoles('manager');
const isHr = requireRoles('hr');
const isUser = requireRoles('user');
const isAdminAndHr = requireRoles('admin', 'hr');

export { isAdmin, isManager, isHr, isUser, isAdminAndHr };
