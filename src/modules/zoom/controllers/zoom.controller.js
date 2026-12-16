import * as zoomService from '../services/zoom.service.js';

function handleError(res, error) {
  const statusCode = error.statusCode || 500;

  if (statusCode === 500) {
    console.error('Zoom Error:', error);
  }

  return res.status(statusCode).json({
    message:
      statusCode === 500 ? 'Internal server error' : error.message,
  });
}

async function connectZoom(req, res) {
  try {
    const authorizationUrl = await zoomService.getZoomAuthorizationUrl(
      req.user.id
    );

    return res.status(200).json({
      message: 'Zoom authorization URL generated',
      authorizationUrl,
    });
  } catch (error) {
    return handleError(res, error);
  }
}

async function zoomCallback(req, res) {
  try {
    const { code, state, error } = req.query;

    if (error) {
      return res.redirect(
        `${process.env.ZOOM_FRONTEND_URL}/settings/integrations?zoom=failed`
      );
    }

    await zoomService.connectZoomAccount(code, state);

    return res.redirect(
      `${process.env.ZOOM_FRONTEND_URL}/settings/integrations?zoom=connected`
    );
  } catch (error) {
    console.error('Zoom callback error:', error.message);

    return res.redirect(
      `${process.env.ZOOM_FRONTEND_URL}/settings/integrations?zoom=failed`
    );
  }
}

async function getConnectionStatus(req, res, next) {
  try {
    const result = await zoomService.getZoomConnectionStatus(req.user.id);

    return res.json({
      message: 'Zoom connection status retrieved successfully',
      ...result,
    });
  } catch (error) {
    return next(error);
  }
}

async function disconnectAccount(req, res, next) {
  try {
    const result = await zoomService.disconnectZoomAccount(req.user.id);
    return res.json(result);
  } catch (error) {
    return next(error);
  }
}

export {
  connectZoom,
  zoomCallback,
  getConnectionStatus,
  disconnectAccount,
};