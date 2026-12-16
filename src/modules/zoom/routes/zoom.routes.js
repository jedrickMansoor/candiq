import express from 'express';
import authenticate from '../../../middlewares/auth.middleware.js';
import { allowRoles } from '../../../middlewares/role.middleware.js';
import * as zoomController from '../controllers/zoom.controller.js';

const router = express.Router();

router.get('/callback', zoomController.zoomCallback);
router.get(
  '/connect',
  authenticate,
  allowRoles('admin', 'manager', 'hr'),
  zoomController.connectZoom
);
router.get(
  '/status',
  authenticate,
  allowRoles('admin', 'manager', 'hr'),
  zoomController.getConnectionStatus
);
router.delete(
  '/disconnect',
  authenticate,
  allowRoles('admin', 'manager', 'hr'),
  zoomController.disconnectAccount
);

export default router;