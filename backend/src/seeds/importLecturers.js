import "dotenv/config";
import fs from "node:fs/promises";
import ExcelJS from "exceljs";
import mongoose from "mongoose";
import Lecturer from "../models/Lecturer.js";
import Course from "../models/Course.js";
import { kenyaCounties } from "../../../frontend/src/components/dialogs/kenya.js";

const args = process.argv.slice(2);
const file = args.find((arg) => !arg.startsWith("--"));
const offline = args.includes("--offline");
const apply = args.includes("--apply");
const normalize = (value) => String(value ?? "").trim().toLowerCase().replace(/\s+/g, " ");
const phoneKey = (value) => String(value ?? "").replace(/\D/g, "").replace(/^254/, "0");
const reportIndex = args.indexOf("--report");
const reportPath = reportIndex >= 0 ? args[reportIndex + 1] : null;

async function main() {
  if (!file || (offline && apply)) {
    throw new Error("Usage: node src/seeds/importLecturers.js FILE [--offline | --apply] [--report PATH]");
  }
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(file);
  const sheet = workbook.worksheets.find((item) => item.getRow(1).getCell(2).text === "Full Name");
  if (!sheet || sheet.getRow(1).getCell(5).text !== "Email Address"
      || !sheet.getRow(1).getCell(7).text.includes("counties")
      || !sheet.getRow(1).getCell(8).text.includes("Level 1")
      || !sheet.getRow(1).getCell(9).text.includes("Level 2")
      || !sheet.getRow(1).getCell(10).text.includes("Level 3")) {
    throw new Error("Unexpected form columns. Check the spreadsheet headers before importing.");
  }

  let courses;
  let existing = [];
  if (offline) {
    const source = await fs.readFile(new URL("./courseSeeder.js", import.meta.url), "utf8");
    courses = [...source.matchAll(/name:\s*"([^"]+)",\s*code:\s*"([^"]+)",\s*level:\s*"([^"]+)"/g)]
      .map(([, name, code, level]) => ({ _id: code, name, code, level }));
  } else {
    const deadline = setTimeout(() => {
      console.error("Database connection timed out. Check MONGO_URI and database network access.");
      process.exit(1);
    }, 20000);
    await mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 10000 });
    clearTimeout(deadline);
    courses = await Course.find().lean();
    existing = await Lecturer.find().select("name email phone").lean();
  }
  const catalog = new Map();
  for (const course of courses) {
    const key = `${course.level}:${normalize(course.name)}`;
    catalog.set(key, [...(catalog.get(key) ?? []), course]);
  }
  const countyMap = new Map(kenyaCounties.map((county) => [normalize(county), county]));
  countyMap.set("nairobi city", "Nairobi");
  const aliases = {
    "DIPLOMA:communication skills": "Corinthians",
    "DIPLOMA:new religious movements": "Apologetics",
    "DIPLOMA:pentecostalism": "Introduction to Pentecostalism",
  };
  const rows = [];
  for (let number = 2; number <= sheet.rowCount; number++) {
    const row = sheet.getRow(number);
    if (!row.getCell(2).text.trim() && !row.getCell(5).text.trim()) continue;
    const data = {
      name: row.getCell(2).text.trim(),
      phone: phoneKey(row.getCell(3).text),
      email: normalize(row.getCell(5).text),
      courses: [], preferredRegions: [],
    };
    const issues = [];
    if (!data.name) issues.push("Missing name");
    if (!/^0[17]\d{8}$/.test(data.phone)) issues.push("Invalid Kenyan phone number");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) issues.push("Invalid email");
    const countyNames = row.getCell(7).text.split(",").map((value) => value.trim()).filter(Boolean);
    for (const county of countyNames) {
      const mapped = countyMap.get(normalize(county));
      if (mapped) data.preferredRegions.push(mapped);
      else issues.push(`Unknown county: ${county}`);
    }
    if (!countyNames.length) issues.push("Missing preferred counties");
    for (const [column, level] of [[8, "CERTIFICATE"], [9, "ASSOCIATE"], [10, "DIPLOMA"]]) {
      // This course title contains the same comma used between form selections.
      const text = row.getCell(column).text.replaceAll("Church Leadership, Management & Governance", "Church Leadership; Management & Governance");
      for (const selection of text.split(",").map((value) => value.trim()).filter(Boolean)) {
        const title = selection.replace("Church Leadership; Management & Governance", "Church Leadership, Management & Governance");
        const matches = catalog.get(`${level}:${normalize(aliases[`${level}:${normalize(title)}`] ?? title)}`) ?? [];
        if (matches.length === 1) data.courses.push(String(matches[0]._id));
        else issues.push(`${matches.length ? "Ambiguous" : "Unmatched"} ${level} course: ${title}`);
      }
    }
    data.courses = [...new Set(data.courses)];
    data.preferredRegions = [...new Set(data.preferredRegions)];
    if (!data.courses.length) issues.push("No matched courses");
    rows.push({ row: number, data, issues });
  }

  const duplicates = [];
  for (const field of ["email", "phone", "name"]) {
    const groups = new Map();
    for (const item of rows) {
      const key = normalize(item.data[field]);
      if (key) groups.set(key, [...(groups.get(key) ?? []), item]);
    }
    for (const group of groups.values()) {
      if (group.length < 2) continue;
      const numbers = group.map((item) => item.row);
      duplicates.push({ field, rows: numbers });
      for (const item of group) item.issues.push(`Duplicate ${field} in spreadsheet rows ${numbers.join(", ")}`);
    }
  }
  for (const item of rows) {
    const matches = existing.filter((record) => normalize(record.email) === item.data.email
      || phoneKey(record.phone) === item.data.phone || normalize(record.name) === normalize(item.data.name));
    if (matches.length) item.issues.push(`Existing lecturer match: ${matches.map((record) => record._id).join(", ")}`);
  }
  const ready = rows.filter((item) => !item.issues.length);
  let inserted = 0;
  if (apply) {
    await Lecturer.init();
    for (const item of ready) {
      const result = await Lecturer.updateOne(
        { email: item.data.email }, { $setOnInsert: item.data }, { upsert: true, runValidators: true },
      );
      inserted += result.upsertedCount;
    }
  }
  const report = {
    mode: offline ? "Workbook audit using seed catalog; database duplicates unchecked" : apply ? "Applied" : "Database preview",
    responses: rows.length, ready: ready.length, requiresReview: rows.length - ready.length, inserted,
    duplicates,
    readyRows: ready.map(({ row, data }) => ({ row, ...data })),
    review: rows.filter((item) => item.issues.length),
  };
  if (reportPath) await fs.writeFile(reportPath, JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
}

try { await main(); }
catch (error) { console.error(error.message); process.exitCode = 1; }
finally { await mongoose.disconnect(); }
