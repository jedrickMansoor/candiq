import express from "express";
import cookieParser from "cookie-parser";
import cors from "cors";
import userRoutes from "./modules/users/routes/user.routes.js";
import authRoutes from "./modules/auth/routes/auth.routes.js";
import jobRoutes from "./modules/job/routes/job.routes.js";
import applicantRoutes from "./modules/applicant/routes/applicant.routes.js";
import interviewRoutes from "./modules/interview/routes/interview.routes.js";
import analyticsRoutes from "./modules/analytics/analytics.routes.js";
import employmentRoutes from "./modules/employement/routes/employment.routes.js";
import notificationRoutes from "./modules/notification/routes/notification.routes.js";
import activityRoutes from "./modules/activity/routes/activity.routes.js";
import zoomRoutes from "./modules/zoom/routes/zoom.routes.js";
import googleRoutes from "./modules/google/routes/google.routes.js";
import chatRoutes from "./modules/chat/routes/chat.routes.js";

const app = express();

const allowedOrigins = (process.env.CLIENT_URLS || "")
  .split(",")
  .map((url) => url.trim())
  .filter(Boolean);

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(new Error("Not allowed by CORS"));
      }
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
    allowedHeaders: ["Content-Type", "Authorization"],
  }),
);

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use("/api/users", userRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/jobs", jobRoutes);
app.use("/api/applicants", applicantRoutes);
app.use("/api/interviews", interviewRoutes);
app.use("/api/analytics", analyticsRoutes);
app.use("/api/employement", employmentRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/activities", activityRoutes);
app.use("/api/zoom", zoomRoutes);
app.use("/api/google", googleRoutes);
app.use("/api/chat", chatRoutes);

app.get("/test", (req, res) => {
  res.json({ message: "Server is running" });
});

app.use((req, res) => {
  res.status(404).json({ message: "Route not found" });
});

app.use((error, req, res, next) => {
  const statusCode = error.statusCode || 500;

  if (statusCode === 500) {
    console.error(error);
  }

  res.status(statusCode).json({
    message: statusCode === 500 ? "Internal server error" : error.message,
  });
});

// APP
export default app;
