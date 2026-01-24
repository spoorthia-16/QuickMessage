import express from "express";
import cors from "cors";
import "dotenv/config";
import dns from "dns";
import http from "http";
import jwt from "jsonwebtoken";
import { Server } from "socket.io";
import connectDB from "./lib/db.js";
import userRouter from "./routes/userRoutes.js";
import messageRouter from "./routes/messageRoutes.js";

// Use Google DNS as fallback for MongoDB connections
dns.setServers(["8.8.8.8", "8.8.4.4"]);

// Create express app
const app = express();

// Middleware
app.use(express.json());
app.use(cors());

// Flag to track if DB is connected (shared across function invocations)
let isDBConnected = false;
let dbConnectionPromise = null;

// Middleware to ensure DB connection
app.use(async (req, res, next) => {
  if (!isDBConnected) {
    // If a connection attempt is already in progress, wait for it
    if (dbConnectionPromise) {
      try {
        await dbConnectionPromise;
      } catch (error) {
        return res.status(500).json({ error: "Database connection failed" });
      }
    } else {
      // Start new connection attempt
      dbConnectionPromise = connectDB()
        .then(() => {
          isDBConnected = true;
          dbConnectionPromise = null;
        })
        .catch((error) => {
          console.error("Failed to connect to DB:", error.message);
          dbConnectionPromise = null;
          throw error;
        });
      
      try {
        await dbConnectionPromise;
      } catch (error) {
        return res.status(500).json({ error: "Database connection failed" });
      }
    }
  }
  next();
});

// Root route
app.get("/", (req, res) => {
  res.json({ message: "QuickMessage API is running", status: "ok" });
});

// Test route
app.get("/api/status", (req, res) => {
  res.send("Server is live!");
});

// Routes
app.use("/api/auth", userRouter);
app.use("/api/messages", messageRouter);

// Initialize socket.io server and user map (available in both local and serverless)
let server;
export let io;
export let userSocketMap = {}; // { userId: socketId }

// Initialize Socket.io if not in Vercel serverless environment
if (process.env.VERCEL !== "1" && !process.env.VERCEL_ENV) {
  server = http.createServer(app);
  io = new Server(server, {
    cors: { origin: "*" },
  });

  // Socket.io connection handler
  io.on("connection", (socket) => {
    try {
      const token = socket.handshake.auth?.token;

      if (!token) {
        console.log("Socket rejected: No token");
        socket.disconnect();
        return;
      }

      // Verify token
      try {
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
      } catch (tokenError) {
        console.log("Invalid token:", tokenError.message);
        socket.disconnect();
      }
    } catch (error) {
      console.error("Socket connection error:", error.message);
      socket.disconnect();
    }
  });

  const PORT = process.env.PORT || 5000;
  server.listen(PORT, () =>
    console.log("Server is running on PORT:", PORT)
  );
}

// Export the Express app as a serverless function handler for Vercel
export default app;
