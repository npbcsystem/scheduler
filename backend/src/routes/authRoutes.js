import express from "express";
import protect from "../middleware/authMiddleware.js";
import User from "../models/User.js";

import {
  login,
  forgotPassword,
  resetPassword,
} from "../controllers/authController.js";

const router = express.Router();

router.post("/login", login);

router.post("/heartbeat", protect, async (req, res) => {
  try {
    await User.updateOne({ _id: req.user._id }, { $set: { lastSeenAt: new Date() } });
    res.sendStatus(204);
  } catch {
    res.status(500).json({ message: "Unable to update online status." });
  }
});

router.post("/forgot-password", forgotPassword);

router.post("/reset-password/:token", resetPassword);

export default router;
