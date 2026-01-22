import express from "express";
import cors from "cors";
import "dotenv/config";
import http from "http";
import jwt from "jsonwebtoken";
import dns from "dns";
import connectDB from "./lib/db.js"; // ✅ FIXED import
import userRouter from "./routes/userRoutes.js";
import messageRouter from "./routes/messageRoutes.js";
import { Server } from "socket.io";

// Use Google DNS as fallback for MongoDB connections
dns.setServers(["8.8.8.8", "8.8.4.4"]);

// Create express app and HTTP server
const app = express();
const server = http.createServer(app);

// Middleware
app.use(express.json());
app.use(cors());

// Test route
app.get("/api/status", (req, res) => {
  res.send("Server is live!");
});

// Connect DB FIRST
await connectDB();

// Initialize socket.io server
export const io = new Server(server, {
  cors: { origin: "*" },
});

// Store online users
export const userSocketMap = {}; // { userId: socketId }

// Socket.io connection handler
io.on("connection", (socket) => {
  try {
    const token = socket.handshake.auth?.token;

    if (!token) {
      console.log("Socket rejected: No token");
      socket.disconnect();
      return;
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const userId = decoded.id || decoded._id;

    console.log("User connected:", userId);

    userSocketMap[userId] = socket.id;
    io.emit("getOnlineUsers", Object.keys(userSocketMap));

    socket.on("disconnect", () => {
      console.log("User disconnected:", userId);
      delete userSocketMap[userId];
      io.emit("getOnlineUsers", Object.keys(userSocketMap));
    });
  } catch (error) {
    console.log("Socket auth error:", error.message);
    socket.disconnect();
  }
});

// Routes
app.use("/api/auth", userRouter);
app.use("/api/messages", messageRouter);

const PORT = process.env.PORT || 5000;
server.listen(PORT, () =>
  console.log("Server is running on PORT:", PORT)
);
