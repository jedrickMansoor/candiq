import * as analyticsService from './analytics.service.js';

async function getAnalytics(req, res, next) {
  try {
    const { dateRange } = res.locals.validatedQuery;
    const analytics = await analyticsService.getAnalytics(
      dateRange || 'this Month',
      req.user
    );
    res.json(analytics);
  } catch (error) {
    next(error);
  }
}

export { getAnalytics };
