function getZoomConfig() {
  const { ZOOM_CLIENT_ID, ZOOM_CLIENT_SECRET, ZOOM_REDIRECT_URI } =
    process.env;

  if (!ZOOM_CLIENT_ID || !ZOOM_CLIENT_SECRET || !ZOOM_REDIRECT_URI) {
    const error = new Error('Zoom OAuth is not configured');
    error.statusCode = 500;
    throw error;
  }

  return {
    clientId: ZOOM_CLIENT_ID,
    clientSecret: ZOOM_CLIENT_SECRET,
    redirectUri: ZOOM_REDIRECT_URI,
    authorizationUrl: 'https://zoom.us/oauth/authorize',
    tokenUrl: 'https://zoom.us/oauth/token',
    apiUrl: 'https://api.zoom.us/v2',
  };
}

export default getZoomConfig;
