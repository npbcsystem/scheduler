import Branch, { centerTypes } from "../models/Branch.js";
import Progress from "../models/Progress.js";
import Schedule from "../models/Schedule.js";

const invalidCenterType = (type) =>
  type !== undefined && type !== null && !centerTypes.includes(type);

const centerTypeError = { message: "Select a valid center type." };

const validStudentCounts = (counts) => counts === undefined || (
  counts !== null && typeof counts === "object" && !Array.isArray(counts)
  && Object.entries(counts).every(([level, count]) =>
    ["CERTIFICATE", "ASSOCIATE", "DIPLOMA"].includes(level)
    && (count === null || (Number.isSafeInteger(count) && count >= 0)))
);

export const createBranch = async (req, res) => {
  try {
    if (!validStudentCounts(req.body.studentCounts)) {
      return res.status(400).json({ message: "Student counts must be non-negative whole numbers or blank for each academic level." });
    }
    if (invalidCenterType(req.body.type)) {
      return res.status(400).json(centerTypeError);
    }

    const branch = await Branch.create(req.body);

    res.status(201).json(branch);
  } catch (error) {
    res.status(500).json({
      message: error.message,
    });
  }
};

export const getBranches = async (req, res) => {
  try {
    const branches = await Branch.find();

    res.json(branches);
  } catch (error) {
    res.status(500).json({
      message: error.message,
    });
  }
};

export const getBranch = async (req, res) => {
  try {
    const branch = await Branch.findById(req.params.id);

    if (!branch) {
      return res.status(404).json({
        message: "Branch not found",
      });
    }

    res.json(branch);
  } catch (error) {
    res.status(500).json({
      message: error.message,
    });
  }
};

export const updateBranch = async (req, res) => {
  try {
    const branch = await Branch.findById(req.params.id);

    if (!branch) {
      return res.status(404).json({
        message: "Branch not found",
      });
    }

    const {
      name,
      region,
      type,
      levels,
      week,
      active,
      coordinatorName,
      coordinatorPhone,
      studentCounts,
    } = req.body;

    if (!validStudentCounts(studentCounts)) {
      return res.status(400).json({ message: "Student counts must be non-negative whole numbers or blank for each academic level." });
    }
    if (invalidCenterType(type)) {
      return res.status(400).json(centerTypeError);
    }

    // ---------------------------------------------
    // Validate levels
    // ---------------------------------------------

    const allowedLevels = ["CERTIFICATE", "ASSOCIATE", "DIPLOMA"];

    if (levels !== undefined) {
      if (!Array.isArray(levels)) {
        return res.status(400).json({
          message: "Levels must be an array.",
        });
      }

      const invalidLevels = levels.filter(
        (level) => !allowedLevels.includes(level),
      );

      if (invalidLevels.length > 0) {
        return res.status(400).json({
          message: `Invalid levels: ${invalidLevels.join(", ")}`,
        });
      }
    }

    // ---------------------------------------------
    // Validate week
    // ---------------------------------------------

    if (week !== undefined && ![1, 2, 3, 4, 5 ].includes(Number(week))) {
      return res.status(400).json({
        message: "Week must be between 1 and 5.",
      });
    }

    // ---------------------------------------------
    // Check removed levels
    // ---------------------------------------------

    if (levels !== undefined) {
      const oldLevels = branch.levels || [];

      const removedLevels = oldLevels.filter(
        (level) => !levels.includes(level),
      );

      for (const level of removedLevels) {
        const progress = await Progress.findOne({
          branch: branch._id,
          level,
        });

        const scheduleCount = await Schedule.countDocuments({
          branch: branch._id,
          level,
        });

        if (progress || scheduleCount > 0) {
          return res.status(409).json({
            message: `Cannot remove ${level}. This branch already has academic records for this level.`,
            level,
            progressExists: !!progress,
            scheduleCount,
          });
        }
      }
    }

    // ---------------------------------------------
    // Update branch
    // ---------------------------------------------

    if (name !== undefined) {
      branch.name = name;
    }

    if (region !== undefined) {
      branch.region = region;
    }

    if (type !== undefined) {
      branch.type = type;
    }

    if (levels !== undefined) {
      branch.levels = levels;
    }

    if (studentCounts !== undefined) {
      for (const [level, count] of Object.entries(studentCounts)) {
        branch.set(`studentCounts.${level}`, count);
      }
    }

    if (week !== undefined) {
      branch.week = Number(week);
    }

    if (active !== undefined) {
      branch.active = active;
    }

    if (coordinatorName !== undefined) {
      branch.coordinatorName = coordinatorName;
    }

    if (coordinatorPhone !== undefined) {
      branch.coordinatorPhone = coordinatorPhone;
    }

    await branch.save();

    res.json(branch);
  } catch (error) {
    console.error("UPDATE BRANCH ERROR:", error);

    res.status(500).json({
      message: error.message,
    });
  }
};

export const deleteBranch = async (req, res) => {
  try {
    const branch = await Branch.findByIdAndDelete(req.params.id);

    if (!branch) {
      return res.status(404).json({
        message: "Branch not found",
      });
    }

    res.json({
      message: "Branch deleted",
    });
  } catch (error) {
    res.status(500).json({
      message: error.message,
    });
  }
};
