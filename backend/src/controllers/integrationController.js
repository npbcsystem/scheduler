
import { formatIntegrationSchedule, historyQuery, populatedSchedules } from "../services/integrationScheduleService.js";
import Lecturer from "../models/Lecturer.js";

export const getIntegrationLecturers = async (_req, res) => {
  try {
    const records = await Lecturer.find()
      .select("name email phone courses preferredRegions secondaryRegions active maxAssignmentsPerMonth updatedAt")
      .populate("courses", "name code level")
      .sort({ name: 1, _id: 1 });

    const phoneCounts = new Map();
    for (const lecturer of records) {
      const phone = (lecturer.phone || "").replace(/\D/g, "").replace(/^254/, "0");
      if (phone) phoneCounts.set(phone, (phoneCounts.get(phone) || 0) + 1);
    }
    const lecturers = records.map((lecturer) => {
      const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(lecturer.email || "");
      const phone = (lecturer.phone || "").replace(/\D/g, "").replace(/^254/, "0");
      const dataIssues = [];
      if (!validEmail) dataIssues.push(lecturer.email ? "INVALID_EMAIL" : "MISSING_EMAIL");
      if (phone && phoneCounts.get(phone) > 1) dataIssues.push("SHARED_PHONE");
      return {
      id: String(lecturer._id),
      name: lecturer.name,
      email: validEmail ? lecturer.email : null,
      phone: lecturer.phone || null,
      active: lecturer.active,
      updatedAt: lecturer.updatedAt || null,
      dataIssues,
      courses: lecturer.courses.filter(Boolean).map((course) => ({
        id: String(course._id),
        name: course.name,
        code: course.code || null,
        level: course.level || null,
      })),
      preferredRegions: lecturer.preferredRegions,
      secondaryRegions: lecturer.secondaryRegions,
      maxAssignmentsPerMonth: lecturer.maxAssignmentsPerMonth,
      };
    });

    res.json({ success: true, totalLecturers: lecturers.length, lecturers });
  } catch (error) {
    console.error("INTEGRATION LECTURERS ERROR:", error);
    res.status(500).json({ success: false, message: "Unable to retrieve lecturers." });
  }
};

// Get the current date in the Nairobi timezone
const getNairobiDate = () => {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Nairobi",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const values = Object.fromEntries(
    parts.map((part) => [part.type, part.value])
  );

  return {
    year: Number(values.year),
    month: Number(values.month),
    day: Number(values.day),
  };
};

// Calculate the Saturday of the current calendar week
const getSaturday = (offsetWeeks = 0) => {
  const { year, month, day } = getNairobiDate();

  const date = new Date(Date.UTC(year, month - 1, day));

  const dayOfWeek = date.getUTCDay();

  const daysUntilSaturday = (6 - dayOfWeek + 7) % 7;

  date.setUTCDate(
    date.getUTCDate() + daysUntilSaturday + offsetWeeks * 7
  );

  const targetYear = date.getUTCFullYear();
  const targetMonth = date.getUTCMonth() + 1;
  const targetDay = date.getUTCDate();

  return {
    year: targetYear,
    month: targetMonth,
    day: targetDay,
    week: Math.ceil(targetDay / 7),
    date: [
      targetYear,
      String(targetMonth).padStart(2, "0"),
      String(targetDay).padStart(2, "0"),
    ].join("-"),
  };
};

export const getCurrentAndNextSchedules = async (req, res) => {
  try {
    const currentSaturday = getSaturday(0);
    const nextSaturday = getSaturday(1);

    const periods = [
      {
        type: "CURRENT_WEEK",
        ...currentSaturday,
      },
      {
        type: "NEXT_WEEK",
        ...nextSaturday,
      },
    ];

    const schedules = await populatedSchedules({
      status: "APPROVED",
      $or: periods.map((period) => ({
        year: period.year,
        month: period.month,
        week: period.week,
      })),
    })
      .sort({ year: 1, month: 1, week: 1 });

    const formattedSchedules = schedules.map((schedule) => {
      const period = periods.find(
        (item) =>
          item.year === schedule.year &&
          item.month === schedule.month &&
          item.week === schedule.week
      );

      return formatIntegrationSchedule(schedule, period);
    });

    res.json({
      success: true,
      timezone: "Africa/Nairobi",

      period: {
        currentWeek: currentSaturday.date,
        nextWeek: nextSaturday.date,
      },

      totalSchedules: formattedSchedules.length,

      schedules: formattedSchedules,
    });
  } catch (error) {
    console.error("INTEGRATION API ERROR:", error);

    res.status(500).json({
      success: false,
      message: "Unable to retrieve schedules.",
    });
  }
};

export const getScheduleHistory = async (req, res) => {
  let parsed;
  try { parsed = historyQuery(req.query); }
  catch (error) { return res.status(400).json({ success: false, message: error.message }); }
  try {
    const records = await populatedSchedules(parsed.filter).sort({ _id: 1 }).limit(parsed.limit + 1);
    const hasMore = records.length > parsed.limit;
    const page = records.slice(0, parsed.limit);
    res.json({
      success: true, timezone: "Africa/Nairobi",
      totalSchedules: page.length,
      schedules: page.map((schedule) => formatIntegrationSchedule(schedule)),
      updatedUntil: parsed.until.toISOString(),
      hasMore,
      nextAfterId: hasMore ? String(page[page.length - 1]._id) : null,
    });
  } catch (error) {
    console.error("INTEGRATION HISTORY ERROR:", error);
    res.status(500).json({ success: false, message: "Unable to retrieve schedule history." });
  }
};
