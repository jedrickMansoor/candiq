import Applicant from '../applicant/models/applicant.model.js';
import Interview from '../interview/models/interview.model.js';
import Job from '../job/models/job.model.js';
import User from '../users/models/user.model.js';

const applicantStatuses = [
  'pending',
  'under_review',
  'shortlisted',
  'interview_scheduled',
  'interviewed',
  'selected',
  'rejected',
  'withdrawn',
];

function getRange(dateRange, now = new Date()) {
  const end = new Date(now);
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));

  if (dateRange === 'last 4 years') {
    start.setUTCFullYear(start.getUTCFullYear() - 3, 0, 1);
  } else if (dateRange === 'last 6 Months') {
    start.setUTCDate(1);
    start.setUTCMonth(start.getUTCMonth() - 5);
  } else if (dateRange === 'this Month') {
    start.setUTCDate(1);
  } else {
    start.setUTCDate(start.getUTCDate() - 6);
  }

  const previousEnd = new Date(start.getTime() - 1);
  const currentDuration = end.getTime() - start.getTime() + 1;
  const previousStart = new Date(previousEnd.getTime() - currentDuration + 1);

  return {
    current: { start, end },
    previous: { start: previousStart, end: previousEnd },
  };
}

function getBucketExpression(dateRange) {
  if (dateRange === 'last 4 years') {
    return { $year: '$createdAt' };
  }

  if (dateRange === 'last 6 Months') {
    return {
      $dateToString: {
        format: '%Y-%m',
        date: '$createdAt',
        timezone: 'UTC',
      },
    };
  }

  if (dateRange === 'this Month' || dateRange === 'this week') {
    return {
      $dateToString: {
        format: '%Y-%m-%d',
        date: '$createdAt',
        timezone: 'UTC',
      },
    };
  }

  throw new Error('Unsupported analytics date range');
}

function formatBucketLabel(dateRange, key) {
  if (dateRange === 'last 4 years') {
    return String(key);
  }

  const date = new Date(
    dateRange === 'last 6 Months' ? `${key}-01T00:00:00.000Z` : `${key}T00:00:00.000Z`
  );

  if (dateRange === 'last 6 Months') {
    return date.toLocaleString('en-US', { month: 'short', timeZone: 'UTC' });
  }

  if (dateRange === 'this Month') {
    return `${date.getUTCDate()} ${date.toLocaleString('en-US', {
      month: 'short',
      timeZone: 'UTC',
    })}`;
  }

  return date.toLocaleString('en-US', {
    weekday: 'short',
    timeZone: 'UTC',
  }).toLowerCase();
}

function getBucketKeys(dateRange, start, end) {
  const keys = [];
  const cursor = new Date(start);

  if (dateRange === 'last 4 years') {
    while (cursor.getUTCFullYear() <= end.getUTCFullYear()) {
      keys.push(String(cursor.getUTCFullYear()));
      cursor.setUTCFullYear(cursor.getUTCFullYear() + 1);
    }
    return keys;
  }

  if (dateRange === 'last 6 Months') {
    while (cursor <= end) {
      keys.push(
        `${cursor.getUTCFullYear()}-${String(cursor.getUTCMonth() + 1).padStart(2, '0')}`
      );
      cursor.setUTCMonth(cursor.getUTCMonth() + 1);
    }
    return keys;
  }

  while (cursor <= end) {
    keys.push(cursor.toISOString().slice(0, 10));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }

  return keys;
}

async function getHrAnalytics(dateRange, user) {
  const { current, previous } = getRange(dateRange);
  const todayStart = new Date(
    Date.UTC(
      current.end.getUTCFullYear(),
      current.end.getUTCMonth(),
      current.end.getUTCDate()
    )
  );
  const tomorrowStart = new Date(todayStart);
  tomorrowStart.setUTCDate(tomorrowStart.getUTCDate() + 1);

  const jobIds = await Job.find({ createdBy: user.id }).select('_id').lean()
    .then((jobs) => jobs.map(({ _id }) => _id));
  const applicantJobFilter = { job: { $in: jobIds } };
  const interviewJobFilter = { jobId: { $in: jobIds } };
  const currentDateFilter = {
    createdAt: { $gte: current.start, $lte: current.end },
  };
  const previousDateFilter = {
    createdAt: { $gte: previous.start, $lte: previous.end },
  };

  const [
    totalJobs,
    previousJobs,
    draftJobCount,
    totalApplicants,
    previousApplicants,
    totalInterviews,
    previousInterviews,
    todayInterviewsCount,
    [applicantStats],
  ] = await Promise.all([
    Job.countDocuments({ ...currentDateFilter, createdBy: user.id }),
    Job.countDocuments({ ...previousDateFilter, createdBy: user.id }),
    Job.countDocuments({
      ...currentDateFilter,
      createdBy: user.id,
      status: 'draft',
    }),
    Applicant.countDocuments({ ...currentDateFilter, ...applicantJobFilter }),
    Applicant.countDocuments({ ...previousDateFilter, ...applicantJobFilter }),
    Interview.countDocuments({ ...currentDateFilter, ...interviewJobFilter }),
    Interview.countDocuments({ ...previousDateFilter, ...interviewJobFilter }),
    Interview.countDocuments({
      ...interviewJobFilter,
      'interview.scheduledAt': { $gte: todayStart, $lt: tomorrowStart },
    }),
    Applicant.aggregate([
      { $match: { ...currentDateFilter, ...applicantJobFilter } },
      {
        $facet: {
          overview: [
            {
              $group: {
                _id: getBucketExpression(dateRange),
                count: { $sum: 1 },
              },
            },
          ],
          statuses: [
            {
              $group: {
                _id: '$status',
                count: { $sum: 1 },
              },
            },
          ],
          total: [{ $count: 'count' }],
        },
      },
    ]),
  ]);

  const overviewByBucket = new Map(
    (applicantStats?.overview ?? []).map(({ _id, count }) => [
      String(_id),
      count,
    ])
  );
  const applicantOverview = Object.fromEntries(
    getBucketKeys(dateRange, current.start, current.end).map((key) => [
      formatBucketLabel(dateRange, key),
      overviewByBucket.get(key) ?? 0,
    ])
  );

  const statusCounts = new Map(
    (applicantStats?.statuses ?? []).map(({ _id, count }) => [_id, count])
  );
  const applicantStatusReview = Object.fromEntries(
    applicantStatuses.map((status) => [
      status,
      totalApplicants
        ? Number(((statusCounts.get(status) ?? 0) * 100 / totalApplicants).toFixed(2))
        : 0,
    ])
  );

  const calculatePercentage = (currentValue, previousValue) => {
    if (previousValue === 0) {
      return 0;
    }

    return Number(
      (((currentValue - previousValue) / previousValue) * 100).toFixed(1)
    );
  };

  const withIncrease = (value, previousValue) => ({
    value,
    increase: calculatePercentage(value, previousValue),
  });

  return {
    totalJobs: withIncrease(totalJobs, previousJobs),
    draftJobCount,
    totalApplicants: withIncrease(totalApplicants, previousApplicants),
    totalInterviews: withIncrease(totalInterviews, previousInterviews),
    todayInterviewsCount,
    applicantOverview,
    applicantStatusReview,
  };
}

async function getAnalytics(dateRange, user) {
  if (user?.role === 'hr') {
    return getHrAnalytics(dateRange, user);
  }

  const { current, previous } = getRange(dateRange);
  const todayStart = new Date(
    Date.UTC(
      current.end.getUTCFullYear(),
      current.end.getUTCMonth(),
      current.end.getUTCDate()
    )
  );
  const tomorrowStart = new Date(todayStart);
  tomorrowStart.setUTCDate(tomorrowStart.getUTCDate() + 1);

  const currentDateFilter = {
    createdAt: { $gte: current.start, $lte: current.end },
  };
  const previousDateFilter = {
    createdAt: { $gte: previous.start, $lte: previous.end },
  };

  const [
    totalJobs,
    previousJobs,
    draftJobCount,
    totalInterviews,
    previousInterviews,
    todayInterviewsCount,
    totalHrEmployees,
    previousHrEmployees,
    [applicantStats],
    previousApplicants,
  ] = await Promise.all([
      Job.countDocuments(currentDateFilter),
      Job.countDocuments(previousDateFilter),
      Job.countDocuments({ ...currentDateFilter, status: 'draft' }),
      Interview.countDocuments(currentDateFilter),
      Interview.countDocuments(previousDateFilter),
      Interview.countDocuments({
        'interview.scheduledAt': { $gte: todayStart, $lt: tomorrowStart },
      }),
      User.countDocuments({ ...currentDateFilter, role: 'hr' }),
      User.countDocuments({ ...previousDateFilter, role: 'hr' }),
      Applicant.aggregate([
        { $match: currentDateFilter },
        {
          $facet: {
            overview: [
              {
                $group: {
                  _id: getBucketExpression(dateRange),
                  count: { $sum: 1 },
                },
              },
            ],
            statuses: [
              {
                $group: {
                  _id: '$status',
                  count: { $sum: 1 },
                },
              },
            ],
            total: [{ $count: 'count' }],
          },
        },
      ]),
      Applicant.countDocuments(previousDateFilter),
    ]);

  const totalApplicants = applicantStats?.total[0]?.count ?? 0;
  const overviewByBucket = new Map(
    (applicantStats?.overview ?? []).map(({ _id, count }) => [
      String(_id),
      count,
    ])
  );
  const applicantOverview = Object.fromEntries(
    getBucketKeys(dateRange, current.start, current.end).map((key) => [
      formatBucketLabel(dateRange, key),
      overviewByBucket.get(key) ?? 0,
    ])
  );

  const statusCounts = new Map(
    (applicantStats?.statuses ?? []).map(({ _id, count }) => [_id, count])
  );
  const applicantStatusReview = Object.fromEntries(
    applicantStatuses.map((status) => [
      status,
      totalApplicants
        ? Number(((statusCounts.get(status) ?? 0) * 100 / totalApplicants).toFixed(2))
        : 0,
    ])
  );

  const calculatePercentage = (currentValue, previousValue) => {
    if (previousValue === 0) {
      return 0;
    }

    return Number(
      (((currentValue - previousValue) / previousValue) * 100).toFixed(1)
    );
  };

  const withIncrease = (value, previousValue) => ({
    value,
    increase: calculatePercentage(value, previousValue),
  });

  return {
    totalJobs: withIncrease(totalJobs, previousJobs),
    draftJobCount,
    totalApplicants: withIncrease(totalApplicants, previousApplicants),
    totalInterviews: withIncrease(totalInterviews, previousInterviews),
    todayInterviewsCount,
    totalHrEmployees: withIncrease(totalHrEmployees, previousHrEmployees),
    applicantOverview,
    applicantStatusReview,
  };
}

export { getAnalytics };
