// client/src/socket.js
import { io } from "socket.io-client";

let socket = null;

export function initSocket(token) {
  // reuse existing connection
  if (socket?.connected || socket?.connecting) return socket;

  const url =
    import.meta.env.VITE_WS_URL ||
    import.meta.env.VITE_API_URL ||
    window.location.origin;

  socket = io(url, {
    path: "/socket.io",
    transports: ["websocket"],     // force ws for instant delivery
    withCredentials: true,
    auth: { token },
    reconnection: true,
    reconnectionDelay: 500,
    reconnectionDelayMax: 5000,
    timeout: 10000,
  });

  // helpful logs while testing
  socket.on("connect", () => console.log("[ws] connected", socket.id));
  socket.on("connect_error", (e) => console.warn("[ws] connect_error", e?.message));
  socket.on("disconnect", (r) => console.log("[ws] disconnected:", r));

  return socket;
}

export const getSocket = () => socket;

export function disconnectSocket() {
  if (socket) {
    socket.removeAllListeners();
    socket.disconnect();
    socket = null;
  }
}
