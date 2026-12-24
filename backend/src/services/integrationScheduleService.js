import Schedule from "../models/Schedule.js";

export function scheduleDate({ year, month, week }) {
  if (!Number.isInteger(year) || year < 1000 || year > 9999 || !Number.isInteger(month)
      || month < 1 || month > 12 || !Number.isInteger(week) || week < 1 || week > 5) return null;
  const date = new Date(Date.UTC(year, month - 1, 1));
  date.setUTCDate(1 + (6 - date.getUTCDay() + 7) % 7 + (week - 1) * 7);
  return date.getUTCMonth() === month - 1 ? date.toISOString().slice(0, 10) : null;
}

export function populatedSchedules(filter) {
  // Keep stored identifiers even when a referenced record has been removed.
  const preserveId = (record, id) => record ?? (id ? { _id: id } : null);
  return Schedule.find(filter)
    .populate({ path: "branch", select: "name region type coordinatorName coordinatorPhone workspaceCenterId", transform: preserveId })
    .populate({ path: "course", select: "name code level programmeId workspaceCourseId workspaceLevelId", transform: preserveId })
    .populate({ path: "lecturer", select: "name phone email", transform: preserveId });
}

export function formatIntegrationSchedule(schedule, period = null) {
  const id = (record) => record?._id ? String(record._id) : null;
  return {
    scheduleId: String(schedule._id),
    lecturerId: id(schedule.lecturer),
    branchId: id(schedule.branch),
    courseId: id(schedule.course),
    programmeId: schedule.course?.programmeId || null,
    workspaceCenterId: schedule.branch?.workspaceCenterId || null,
    workspaceCourseId: schedule.course?.workspaceCourseId || null,
    workspaceLevelId: schedule.course?.workspaceLevelId || null,
    branch: schedule.branch?.name || null,
    region: schedule.branch?.region || null,
    centerType: schedule.branch?.type || null,
    course: schedule.course?.name || null,
    courseCode: schedule.course?.code || null,
    trainer: schedule.lecturer?.name || null,
    trainerPhone: schedule.lecturer?.phone || null,
    trainerEmail: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(schedule.lecturer?.email || "") ? schedule.lecturer.email : null,
    year: schedule.year,
    month: schedule.month,
    week: schedule.week,
    weekLabel: `Week ${schedule.week}`,
    weekType: period?.type || null,
    date: period?.date || scheduleDate(schedule),
    startTime: "08:00",
    endTime: "16:00",
    mode: "PHYSICAL",
    level: schedule.level,
    coordinator: schedule.branch?.coordinatorName || null,
    coordinatorPhone: schedule.branch?.coordinatorPhone || null,
    status: schedule.status,
    createdAt: schedule.createdAt || null,
    updatedAt: schedule.updatedAt || null,
  };
}

function parseDay(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new Error("Dates must use YYYY-MM-DD.");
  const date = new Date(`${value}T00:00:00.000Z`);
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value) throw new Error("Invalid calendar date.");
  return date;
}

function timestamp(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}T.*(?:Z|[+-]\d{2}:\d{2})$/.test(value)
      || !Number.isFinite(Date.parse(value))) throw new Error("Update timestamps must be ISO 8601 dates with a timezone.");
  parseDay(value.slice(0, 10));
  return new Date(value);
}

export function historyQuery(query, now = new Date()) {
  const filter = {};
  const until = query.updatedUntil === undefined ? now : timestamp(query.updatedUntil);
  if (until > now) throw new Error("updatedUntil cannot be in the future.");
  filter.updatedAt = { $lte: until };
  if (query.updatedSince !== undefined) {
    const since = timestamp(query.updatedSince);
    if (since > until) throw new Error("updatedSince must be on or before updatedUntil.");
    filter.updatedAt.$gte = since;
  }
  if (query.from !== undefined || query.to !== undefined) {
    const from = parseDay(query.from);
    const to = parseDay(query.to);
    if (from > to || to - from > 366 * 86400000) throw new Error("Use an ordered date range of at most 366 days.");
    const date = new Date(from);
    date.setUTCDate(date.getUTCDate() + (6 - date.getUTCDay() + 7) % 7);
    const periods = [];
    while (date <= to) {
      periods.push({ year: date.getUTCFullYear(), month: date.getUTCMonth() + 1, week: Math.ceil(date.getUTCDate() / 7) });
      date.setUTCDate(date.getUTCDate() + 7);
    }
    // An empty range must match no schedules.
    if (periods.length) filter.$or = periods;
    else filter._id = { $in: [] };
  }
  if (query.afterId !== undefined) {
    if (typeof query.afterId !== "string" || !/^[a-f\d]{24}$/i.test(query.afterId)) throw new Error("afterId must be a schedule ID.");
    filter._id = { ...filter._id, $gt: query.afterId };
  }
  const limit = query.limit === undefined ? 100 : Number(query.limit);
  if ((query.limit !== undefined && (typeof query.limit !== "string" || !/^\d+$/.test(query.limit)))
      || !Number.isInteger(limit) || limit < 1 || limit > 500) throw new Error("limit must be between 1 and 500.");
  return { filter, limit, until };
}
