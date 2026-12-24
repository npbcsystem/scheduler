import "dotenv/config";
import mongoose from "mongoose";
import User from "../models/User.js";

const roles = [
  ["ictservices@npbc.co.ke", "SUPER_ADMIN"],
  ["principal@npbc.co.ke", "ADMIN"],
  ["andrew.manyeki@npbc.co.ke", "ADMIN"],
];
try {
  await mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 10000 });
  for (const [email, role] of roles) {
    const result = await User.updateOne({ email }, { $set: { role } }, { runValidators: true });
    console.log(`${email}: ${result.matchedCount ? role : "Account not found"}`);
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
