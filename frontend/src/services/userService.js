import api from "./api";

export const canManageUsers = (user) => user?.email === "ictservices@npbc.co.ke";

export async function getUsers() {
  const { data } = await api.get("/users", { timeout: 10000 });
  return data;
}
export async function createUser(user) {
  const { data } = await api.post("/users", user);
  return data;
}

export async function updateUser(id, user) {
  const { data } = await api.patch(`/users/${id}`, user);
  return data;
}
