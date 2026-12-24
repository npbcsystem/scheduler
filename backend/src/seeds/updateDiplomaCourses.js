import "dotenv/config";
import mongoose from "mongoose";
import Course from "../models/Course.js";

const changes = [
  { code: "DIP007", from: ["Corinthians", "Communication Skills"], to: "Corinthians" },
  { code: "DIP011", from: ["New Religious Movements", "Apologetics"], to: "Apologetics" },
  { code: "DIP012", from: ["Pentecostalism", "Introduction to Pentecostalism"], to: "Introduction to Pentecostalism" },
];

try {
  await mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 10000 });
  const records = await Course.find({ code: { $in: changes.map((change) => change.code) } });
  // Validate the entire plan before changing any course.
  for (const change of changes) {
    const course = records.find((record) => record.code === change.code);
    if (!course || course.level !== "DIPLOMA" || !change.from.includes(course.name)) {
      throw new Error(`Review ${change.code}: missing course or unexpected name/level.`);
    }
    const duplicate = await Course.exists({ level: "DIPLOMA", name: change.to, _id: { $ne: course._id } });
    if (duplicate) throw new Error(`Review ${change.code}: another Diploma course already uses ${change.to}.`);
  }
  for (const change of changes) {
    const course = records.find((record) => record.code === change.code);
    console.log(`${change.code}: ${course.name} -> ${change.to}`);
    if (process.argv.includes("--apply")) {
      const result = await Course.updateOne(
        { _id: course._id, level: "DIPLOMA", name: course.name },
        { $set: { name: change.to } },
        { runValidators: true },
      );
      if (result.matchedCount !== 1) throw new Error(`Course ${change.code} changed during the update. Preview again.`);
    }
  }
  console.log(process.argv.includes("--apply") ? "Course names updated. Existing IDs preserved." : "Preview only. Use --apply to save these names.");
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
