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

const allowRoles = requireRoles;
const isAdmin = allowRoles('admin');
const isManager = allowRoles('manager');
const isHr = allowRoles('hr');
const isUser = allowRoles('user');
const isAdminAndHr = allowRoles('admin', 'hr');

export { allowRoles, isAdmin, isManager, isHr, isUser, isAdminAndHr };
