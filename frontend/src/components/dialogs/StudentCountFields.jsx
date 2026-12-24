import { Box, Stack, TextField, Typography } from "@mui/material";

const levelLabels = { CERTIFICATE: "Certificate", ASSOCIATE: "Associate", DIPLOMA: "Diploma" };

export default function StudentCountFields({ levels, value, onChange }) {
  if (!levels.length) return null;

  return (
    <Box>
      <Typography fontWeight={700} sx={{ mb: 0.5 }}>Number of students</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
        Optional for each level. Leave blank if unknown.
      </Typography>
      <Stack spacing={2}>
        {levels.map((level) => {
          const count = value[level] ?? "";
          const invalid = count !== "" && (!Number.isSafeInteger(Number(count)) || Number(count) < 0);
          return (
            <TextField
              key={level}
              fullWidth
              type="number"
              label={`${levelLabels[level]} students`}
              value={count}
              onChange={(event) => onChange({ ...value, [level]: event.target.value === "" ? null : Number(event.target.value) })}
              slotProps={{ htmlInput: { min: 0, step: 1 } }}
              error={invalid}
              helperText={invalid ? "Enter a whole number of zero or more." : undefined}
            />
          );
        })}
      </Stack>
    </Box>
  );
}
