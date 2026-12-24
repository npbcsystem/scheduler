import { useEffect, useState } from "react";
import { Box, Paper, Stack, Typography, useMediaQuery } from "@mui/material";
import { brand } from "../../theme";

function AnimatedCount({ count }) {
  const [displayed, setDisplayed] = useState(0);
  const reduceMotion = useMediaQuery("(prefers-reduced-motion: reduce)");

  useEffect(() => {
    if (reduceMotion || count === 0) return;
    const started = performance.now();
    let frame;
    const tick = (now) => {
      const progress = Math.min((now - started) / 900, 1);
      setDisplayed(Math.round(count * (1 - (1 - progress) ** 3)));
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [count, reduceMotion]);

  return (
    <Box
      component="span"
      aria-label={`${count.toLocaleString()} items shown`}
      sx={{
        display: "inline-flex", alignItems: "center", justifyContent: "center",
        minWidth: "2.5ch", px: 1.25, py: 0.35, borderRadius: "10px",
        bgcolor: "#ffffff15", border: "1px solid #ffffff30", color: brand.brass,
        fontSize: "0.62em", fontVariantNumeric: "tabular-nums", letterSpacing: 0,
      }}
    >
      <span aria-hidden="true">{(reduceMotion || count === 0 ? count : displayed).toLocaleString()}</span>
    </Box>
  );
}

export default function PageHeader({ title, description, count, children }) {
  return (
    <Paper
      component="header"
      elevation={0}
      sx={{
        p: { xs: 2.5, sm: 4 },
        borderRadius: "20px",
        color: "#fff",
        background: brand.banner,
        border: "1px solid #2a557a",
        boxShadow: "0 10px 24px #1537571c",
      }}
    >
      <Stack
        direction={{ xs: "column", lg: "row" }}
        spacing={3}
        sx={{ justifyContent: "space-between", alignItems: { xs: "stretch", lg: "center" } }}
      >
        <Box>
          <Box aria-hidden sx={{ width: 26, height: 3, borderRadius: 2, bgcolor: brand.brass, mb: 1.5 }} />
          <Typography component="h1" variant="h4" sx={{ fontSize: { xs: "1.75rem", md: "2.25rem" }, display: "flex", alignItems: "center", flexWrap: "wrap", gap: 1.5 }}>
            {title}
            {Number.isInteger(count) && count >= 0 && <AnimatedCount key={count} count={count} />}
          </Typography>
          <Typography sx={{ color: "#d8e7f6", mt: 0.75, maxWidth: "56ch" }}>
            {description}
          </Typography>
        </Box>
        {children}
      </Stack>
    </Paper>
  );
}
