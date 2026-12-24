
import express from "express";

import {
  getCurrentAndNextSchedules,
  getIntegrationLecturers,
  getScheduleHistory,
} from "../controllers/integrationController.js";
import protect from "../middleware/authMiddleware.js";

const router = express.Router();

router.get("/lecturers", protect, getIntegrationLecturers);
router.get("/lecturers/integration", getIntegrationLecturers);
router.get("/lecturers/public", getIntegrationLecturers);
router.get("/schedules/history", getScheduleHistory);

router.get(
  "/schedules/current-and-next",
  getCurrentAndNextSchedules
);

export default router;
