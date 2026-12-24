import { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { Alert, Box, Button, Chip, CircularProgress, Paper, Stack, TextField, Typography } from "@mui/material";
import { useAuth } from "../context/AuthContext";
import { canManageUsers, createUser, getUsers } from "../services/userService";
import PageHeader from "../components/layout/PageHeader";
import EditUserDialog from "../components/dialogs/EditUserDialog";

const roleLabels = { SUPER_ADMIN: "Super Admin", ADMIN: "Admin", STAFF: "Staff", VIEWER: "Viewer" };

function formatActivity(date) {
  if (!date) return "Not recorded yet";
  return new Intl.DateTimeFormat("en-KE", {
    dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Nairobi",
  }).format(new Date(date));
}

function UserSettings() {
  const [users, setUsers] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [revision, setRevision] = useState(0);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [editingUser, setEditingUser] = useState(null);

  useEffect(() => {
    let active = true;
    let refreshing = false;
    const refresh = async () => {
      if (refreshing || document.visibilityState !== "visible") return;
      refreshing = true;
      try {
        const data = await getUsers();
        if (active) { setUsers(data); setLoadError(""); }
      } catch (err) {
        if (active) setLoadError(err.response?.data?.message || "Unable to load users.");
      } finally { refreshing = false; }
    };
    refresh();
    const interval = setInterval(refresh, 30000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      active = false;
      clearInterval(interval);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [revision]);

  async function handleSubmit(event) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setError("");
    setSuccess("");
    try {
      const added = await createUser({ name, email, password, role: "ADMIN" });
      setSuccess(`${added.name} can now sign in as an Admin.`);
      setName("");
      setEmail("");
      setPassword("");
      setRevision((value) => value + 1);
    } catch (err) {
      setError(err.response?.data?.message || "Unable to create user.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Stack spacing={3}>
      <PageHeader title="Settings" description="Manage Scheduler login accounts and access roles." />
      {success && <Alert severity="success">{success}</Alert>}
      <Box sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0, 1fr)", lg: "minmax(0, 1fr) minmax(0, 1.2fr)" }, gap: 3, alignItems: "start" }}>
        <Paper component="section" sx={{ p: { xs: 2, sm: 3 } }}>
          <Typography component="h2" variant="h6">Add user</Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, mb: 2 }}>
            New users receive the Admin role. ICT Services holds the Super Admin role and manages accounts.
          </Typography>
          <Stack component="form" onSubmit={handleSubmit} spacing={2}>
            {error && <Alert severity="error">{error}</Alert>}
            <TextField label="Full name" value={name} onChange={(event) => setName(event.target.value)} required fullWidth disabled={saving} autoComplete="off" />
            <TextField label="Email address" type="email" value={email} onChange={(event) => setEmail(event.target.value)} required fullWidth disabled={saving} autoComplete="off" />
            <TextField label="Initial password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} required fullWidth disabled={saving} autoComplete="new-password" helperText="At least 8 characters" slotProps={{ htmlInput: { minLength: 8 } }} />
            <Button type="submit" variant="contained" disabled={saving || !name.trim() || !email.trim() || password.length < 8} sx={{ minHeight: 44 }}>
              {saving ? "Creating user…" : "Create user"}
            </Button>
          </Stack>
        </Paper>
        <Paper component="section" sx={{ p: { xs: 2, sm: 3 } }}>
          <Typography component="h2" variant="h6">Login users</Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            Online means a visible Scheduler tab reported activity in the last 2 minutes. Updates every 30 seconds. Times are in Nairobi time (EAT).
          </Typography>
          {loadError && <Alert severity="error" action={<Button color="inherit" onClick={() => setRevision((value) => value + 1)}>Retry</Button>}>{loadError}</Alert>}
          {!users && !loadError && <CircularProgress aria-label="Loading users" />}
          <Stack spacing={1.5}>
            {users?.map((user) => (
              <Box key={user._id} sx={{ p: 1.5, border: "1px solid", borderColor: "divider", borderRadius: 2, overflowWrap: "anywhere" }}>
                <Typography fontWeight={700}>{user.name}</Typography>
                <Typography variant="body2" color="text.secondary">{user.email}</Typography>
                <Stack direction="row" spacing={1} sx={{ mt: 1, flexWrap: "wrap" }}>
                  <Chip size="small" label={roleLabels[user.role] || user.role} color={user.role === "SUPER_ADMIN" ? "primary" : "default"} />
                  <Chip size="small" label={user.active ? "Active" : "Inactive"} color={user.active ? "success" : "error"} />
                  <Chip size="small" variant="outlined" label={user.online ? "Online" : "Offline"} color={user.online ? "success" : "default"} />
                </Stack>
                <Typography variant="body2" sx={{ mt: 1 }}>Last login: {formatActivity(user.lastLoginAt)}</Typography>
                <Typography variant="caption" color="text.secondary">Last seen: {formatActivity(user.lastSeenAt)}</Typography>
                {user.role === "ADMIN" && !canManageUsers(user) && (
                  <Button variant="outlined" onClick={() => { setEditingUser(user); setSuccess(""); }} sx={{ display: "block", mt: 1.5, minHeight: 44 }}>
                    Edit user
                  </Button>
                )}
              </Box>
            ))}
          </Stack>
        </Paper>
      </Box>
      {editingUser && <EditUserDialog
        key={editingUser._id}
        user={editingUser}
        onClose={() => setEditingUser(null)}
        onUpdated={(updated) => {
          setEditingUser(null);
          setSuccess(`${updated.name} updated.`);
          setRevision((value) => value + 1);
        }}
      />}
    </Stack>
  );
}

export default function Settings() {
  const { user } = useAuth();
  return canManageUsers(user) ? <UserSettings /> : <Navigate to="/" replace />;
}
