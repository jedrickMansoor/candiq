import 'dotenv/config';
import { createServer } from 'node:http';

import app from './app.js';
import dbConnect from './config/dbConnect.js';
import initializeSocket from './socket/index.js';

import {
  startGoogleFormsScheduler,
} from './modules/google/services/googleForms.scheduler.js';

const port = process.env.PORT || 3000;
const httpServer = createServer(app);

async function startServer() {
  await dbConnect();

  // Start Google Forms background synchronization ....
  startGoogleFormsScheduler();

  initializeSocket(httpServer);

  httpServer.listen(port, () => {
    console.log(`Server listening on port ${port}`);
  });
}

startServer().catch((error) => {
  console.error('Failed to start server:', error);
  process.exitCode = 1;
});
