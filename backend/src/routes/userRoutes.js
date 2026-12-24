import express from "express";
import bcrypt from "bcryptjs";
import User from "../models/User.js";
import protect from "../middleware/authMiddleware.js";
import mongoose from "mongoose";

const router = express.Router();
const publicFields = "name email role active createdAt lastLoginAt lastSeenAt";
router.use(protect);
router.use((req, res, next) => {
  if (req.user.email !== "ictservices@npbc.co.ke") {
    return res.status(403).json({ message: "Only ICT Services can manage users." });
  }
  next();
});

router.get("/", async (_req, res) => {
  try {
    const users = await User.find().select(publicFields).sort({ name: 1, _id: 1 }).lean();
    const onlineSince = Date.now() - 2 * 60 * 1000;
    res.json(users.map((user) => ({
      ...user,
      lastLoginAt: user.lastLoginAt ?? null,
      lastSeenAt: user.lastSeenAt ?? null,
      online: Boolean(user.active && user.lastSeenAt && new Date(user.lastSeenAt).getTime() >= onlineSince),
    })));
  } catch {
    res.status(500).json({ message: "Unable to load users." });
  }
});

router.post("/", async (req, res) => {
  const { name, email, password, role = "ADMIN" } = req.body;
  if (typeof name !== "string" || !name.trim() || typeof email !== "string"
      || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
    return res.status(400).json({ message: "Enter a name and a valid email address." });
  }
  if (typeof password !== "string" || password.length < 8 || Buffer.byteLength(password, "utf8") > 72) {
    return res.status(400).json({ message: "Password must contain at least 8 characters and at most 72 bytes." });
  }
  if (role !== "ADMIN") {
    return res.status(400).json({ message: "New users must have the Admin role. Super Admin is reserved for ICT Services." });
  }
  try {
    const user = await User.create({
      name: name.trim(), email: email.trim().toLowerCase(),
      password: await bcrypt.hash(password, 12), role: "ADMIN", active: true,
    });
    res.status(201).json({ _id: user._id, name: user.name, email: user.email, role: user.role, active: user.active, createdAt: user.createdAt });
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ message: "A user with this email already exists." });
    res.status(500).json({ message: "Unable to create user." });
  }
});
router.patch("/:id", async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: "Invalid user ID." });
  }
  const { name, email, active, password } = req.body;
  const changes = {};
  if (name !== undefined) {
    if (typeof name !== "string" || !name.trim()) return res.status(400).json({ message: "Enter a name." });
    changes.name = name.trim();
  }
  if (email !== undefined) {
    if (typeof email !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      return res.status(400).json({ message: "Enter a valid email address." });
    }
    changes.email = email.trim().toLowerCase();
    if (changes.email === "ictservices@npbc.co.ke") return res.status(400).json({ message: "This email is reserved for ICT Services." });
  }
  if (active !== undefined) {
    if (typeof active !== "boolean") return res.status(400).json({ message: "Active status must be true or false." });
    changes.active = active;
  }
  if (password !== undefined && password !== "") {
    if (typeof password !== "string" || password.length < 8 || Buffer.byteLength(password, "utf8") > 72) {
      return res.status(400).json({ message: "Password must contain at least 8 characters and at most 72 bytes." });
    }
  }
  if (req.body.role !== undefined && req.body.role !== "ADMIN") {
    return res.status(400).json({ message: "This form edits Admin accounts." });
  }
  try {
    if (password !== undefined && password !== "") {
      changes.password = await bcrypt.hash(password, 12);
      changes.resetPasswordToken = null;
      changes.resetPasswordExpires = null;
    }
    if (!Object.keys(changes).length) return res.status(400).json({ message: "Provide user details to update." });
    const user = await User.findOneAndUpdate(
      { _id: req.params.id, role: "ADMIN", email: { $ne: "ictservices@npbc.co.ke" } },
      { $set: changes },
      { new: true, runValidators: true },
    ).select(publicFields);
    if (!user) return res.status(404).json({ message: "Editable Admin user not found." });
    res.json(user);
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ message: "A user with this email already exists." });
    res.status(500).json({ message: "Unable to update user." });
  }
});

export default router;
