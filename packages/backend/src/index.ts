// ============================================
// KARAOKE APP - BACKEND SERVER
// Main entry point - Express + Socket.io
// ============================================

// Load environment variables FIRST (before any other imports)
import dotenv from "dotenv";

dotenv.config();

import cors from "cors";
import express from "express";
import rateLimit from "express-rate-limit";
import helmet from "helmet";
import { createServer } from "http";
import mongoose from "mongoose";
import { Server as SocketServer } from "socket.io";
import { errorHandler } from "./middleware/errorHandler.js";
import { roomRoutes } from "./routes/room.routes.js";
import { youtubeRoutes } from "./routes/youtube.routes.js";
import { setupSocketHandlers } from "./socket/index.js";
import { logger } from "./utils/logger.js";

// Log environment check
logger.info(
	`🔑 YouTube API Key: ${process.env.YOUTUBE_API_KEY ? "Configured ✓" : "Not configured ✗"}`,
);

const app = express();
const httpServer = createServer(app);

// ============ CORS Configuration ============
const corsOrigins = process.env.CORS_ORIGINS?.split(",") || [
	"http://localhost:3000",
	"http://localhost:3002",
];

const corsOptions = {
	origin: corsOrigins,
	credentials: true,
	methods: ["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
	allowedHeaders: ["Content-Type", "Authorization", "X-Host-Token"],
};

// ============ Socket.io Setup ============
const io = new SocketServer(httpServer, {
	cors: corsOptions,
	pingTimeout: 60000,
	pingInterval: 25000,
});

// ============ Middleware ============
app.use(
	helmet({
		crossOriginResourcePolicy: { policy: "cross-origin" },
	}),
);
app.use(cors(corsOptions));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Rate limiting for API routes
const apiLimiter = rateLimit({
	windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || "60000"),
	max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS || "100"),
	message: { error: "Too many requests, please try again later." },
	standardHeaders: true,
	legacyHeaders: false,
});

// Apply rate limiting to API routes
app.use("/api/", apiLimiter);

// ============ Health Check ============
app.get("/health", (_req: express.Request, res: express.Response) => {
	res.json({
		status: "ok",
		timestamp: new Date().toISOString(),
		uptime: process.uptime(),
	});
});

// ============ API Routes ============
app.use("/api/rooms", roomRoutes);
app.use("/api/youtube", youtubeRoutes);

// ============ Error Handler ============
app.use(errorHandler);

// ============ Socket.io Handlers ============
setupSocketHandlers(io);

// ============ Database Connection ============
const MONGODB_URI =
	process.env.MONGODB_URI || "mongodb://localhost:27017/karaoke";

async function connectDatabase() {
	try {
		await mongoose.connect(MONGODB_URI);
		logger.info("✅ Connected to MongoDB");
	} catch (error) {
		logger.error("❌ MongoDB connection error:", error);
		// Nếu không có MongoDB, sử dụng in-memory storage
		logger.warn(
			"⚠️ Running with in-memory storage (data will be lost on restart)",
		);
	}
}

// ============ Start Server ============
const PORT = parseInt(process.env.PORT || "3001");

async function startServer() {
	await connectDatabase();

	httpServer.listen(PORT, () => {
		logger.info(`
╔══════════════════════════════════════════════════════════╗
║         🎤 KARAOKE APP - BACKEND SERVER                  ║
╠══════════════════════════════════════════════════════════╣
║  Server running on: http://localhost:${PORT}               ║
║  Environment: ${process.env.NODE_ENV || "development"}                         ║
║  Socket.io: Ready                                        ║
╚══════════════════════════════════════════════════════════╝
    `);
	});
}

// Graceful shutdown
process.on("SIGTERM", async () => {
	logger.info("SIGTERM received. Shutting down gracefully...");
	await mongoose.connection.close();
	httpServer.close(() => {
		logger.info("Server closed");
		process.exit(0);
	});
});

startServer().catch(console.error);

export { io };
