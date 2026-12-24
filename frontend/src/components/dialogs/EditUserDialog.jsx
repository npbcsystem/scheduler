import { useState } from "react";
import {
  Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle,
  FormControlLabel, Stack, Switch, TextField, useMediaQuery,
} from "@mui/material";
import { updateUser } from "../../services/userService";

export default function EditUserDialog({ user, onClose, onUpdated }) {
  const fullScreen = useMediaQuery((theme) => theme.breakpoints.down("sm"));
  const [name, setName] = useState(user.name);
  const [email, setEmail] = useState(user.email);
  const [active, setActive] = useState(user.active);
  const [password, setPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function save(event) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setError("");
    try {
      const data = { name, email, active };
      if (password) data.password = password;
      const updated = await updateUser(user._id, data);
      setPassword("");
      onUpdated(updated);
    } catch (err) {
      setError(err.response?.data?.message || "Unable to save the user.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open onClose={saving ? undefined : onClose} fullScreen={fullScreen} fullWidth maxWidth="sm" aria-labelledby="edit-user-title">
      <DialogTitle id="edit-user-title">Edit user</DialogTitle>
      <DialogContent>
        <Stack component="form" id="edit-user-form" onSubmit={save} spacing={2} sx={{ pt: 2 }}>
          {error && <Alert severity="error">{error}</Alert>}
          <TextField label="Full name" value={name} onChange={(event) => setName(event.target.value)} required fullWidth disabled={saving} autoComplete="off" />
          <TextField label="Email address" type="email" value={email} onChange={(event) => setEmail(event.target.value)} required fullWidth disabled={saving} autoComplete="off" />
          <TextField label="New password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} fullWidth disabled={saving} autoComplete="new-password" helperText="Leave blank to keep the current password. Minimum 8 characters for a new password." slotProps={{ htmlInput: { minLength: 8 } }} />
          <FormControlLabel control={<Switch checked={active} onChange={(event) => setActive(event.target.checked)} disabled={saving} />} label="Active account" />
        </Stack>
      </DialogContent>
      <DialogActions sx={{ "& > button": { minHeight: 44 } }}>
        <Button onClick={onClose} disabled={saving}>Cancel</Button>
        <Button form="edit-user-form" type="submit" variant="contained" disabled={saving || !name.trim() || !email.trim() || (password.length > 0 && password.length < 8)}>
          {saving ? "Saving…" : "Save changes"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
