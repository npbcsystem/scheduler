import api from "./api";

export const sendHeartbeat = () => api.post("/auth/heartbeat", {}, { timeout: 10000 });

export const loginUser = async (email, password) => {
  const response = await api.post("/auth/login", {
    email,
    password,
  });

  return response.data;
};
