import cron from 'node-cron';
import { randomUUID } from 'node:crypto';

import Job from '../../job/models/job.model.js';
import GoogleAccount from '../models/googleAccount.model.js';
import SchedulerLock from '../models/schedulerLock.model.js';

import {
  syncJobGoogleFormApplicants,
} from '../../job/services/job.service.js';

const LOCK_NAME = 'google-forms-sync';
const LOCK_DURATION = 15 * 60 * 1000;
const LOCK_RENEW_INTERVAL = 60 * 1000;

async function acquireSchedulerLock(ownerId) {
  const now = new Date();

  try {
    const lock = await SchedulerLock.findOneAndUpdate(
      {
        _id: LOCK_NAME,
        $or: [
          { lockedUntil: { $lte: now } },
          { lockedUntil: null },
          { lockedUntil: { $exists: false } },
        ],
      },
      {
        $set: {
          ownerId,
          lockedUntil: new Date(now.getTime() + LOCK_DURATION),
        },
      },
      {
        upsert: true,
        returnDocument: "after",
        setDefaultsOnInsert: true,
      }
    );

    return lock?.ownerId === ownerId;
  } catch (error) {
    // Another server instance already owns the lock.
    if (error.code === 11000) {
      return false;
    }

    throw error;
  }
}

async function renewSchedulerLock(ownerId) {
  const result = await SchedulerLock.updateOne(
    {
      _id: LOCK_NAME,
      ownerId,
    },
    {
      $set: {
        lockedUntil: new Date(Date.now() + LOCK_DURATION),
      },
    }
  );

  return result.modifiedCount > 0;
}

async function releaseSchedulerLock(ownerId) {
  await SchedulerLock.deleteOne({
    _id: LOCK_NAME,
    ownerId,
  });
}

async function syncEligibleGoogleForms() {
  const jobs = await Job.find({
    status: 'published',
    'googleForm.isCreated': true,
    'googleForm.isPublished': true,
    'googleForm.formId': { $exists: true, $ne: null },
  })
    .select('_id createdBy')
    .lean();

  if (jobs.length === 0) {
    console.log('[Google Forms Scheduler] No eligible jobs found.');
    return;
  }

  const creatorIds = [
    ...new Set(jobs.map((job) => job.createdBy.toString())),
  ];

  const connectedAccounts = await GoogleAccount.find({
    userId: { $in: creatorIds },
    isConnected: true,
  })
    .select('userId')
    .lean();

  const connectedUserIds = new Set(
    connectedAccounts.map((account) => account.userId.toString())
  );

  const eligibleJobs = jobs.filter((job) =>
    connectedUserIds.has(job.createdBy.toString())
  );

  console.log(
    `[Google Forms Scheduler] Found ${eligibleJobs.length} eligible jobs.`
  );

  for (const job of eligibleJobs) {
    try {
      const result = await syncJobGoogleFormApplicants(
        job._id,
        job.createdBy
      );

      console.log(
        `[Google Forms Scheduler] Job ${job._id} synced successfully.`,
        result
      );
    } catch (error) {
      console.error(
        `[Google Forms Scheduler] Failed to sync job ${job._id}:`,
        error.message
      );
    }
  }
}

export async function runGoogleFormsSync() {
  const ownerId = randomUUID();

  const acquired = await acquireSchedulerLock(ownerId);

  if (!acquired) {
    console.log(
      '[Google Forms Scheduler] Another instance is running. Skipping.'
    );
    return;
  }

  console.log('[Google Forms Scheduler] Sync started.');

  const heartbeat = setInterval(async () => {
    try {
      const renewed = await renewSchedulerLock(ownerId);

      if (!renewed) {
        console.error(
          '[Google Forms Scheduler] Could not renew scheduler lock.'
        );
      }
    } catch (error) {
      console.error(
        '[Google Forms Scheduler] Lock renewal failed:',
        error.message
      );
    }
  }, LOCK_RENEW_INTERVAL);

  heartbeat.unref?.();

  try {
    await syncEligibleGoogleForms();
  } catch (error) {
    console.error(
      '[Google Forms Scheduler] Sync process failed:',
      error
    );
  } finally {
    clearInterval(heartbeat);

    try {
      await releaseSchedulerLock(ownerId);
      console.log('[Google Forms Scheduler] Sync finished.');
    } catch (error) {
      console.error(
        '[Google Forms Scheduler] Failed to release lock:',
        error.message
      );
    }
  }
}

// CRON SCHEDULER
export function startGoogleFormsScheduler() {
  cron.schedule('*/5 * * * *', () => {
    runGoogleFormsSync().catch((error) => {
      console.error(
        '[Google Forms Scheduler] Unexpected error:',
        error
      );
    });
  });
  // console.log(
  //   '[Google Forms Scheduler] Scheduled to run every 5 minutes.'
  // );
}
