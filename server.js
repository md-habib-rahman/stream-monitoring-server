require("dotenv").config();
const express = require("express");
const cors = require("cors");
const http = require("http");
const prisma = require("./config/prisma");
const streamRoutes = require("./routes/streamRoutes");
const eventRoutes = require("./routes/eventRoutes");
const authRoutes = require("./routes/authRoutes");
const userRoutes = require("./routes/userRoutes");
const alertRecipientRoutes = require("./routes/alertRecipientRoutes");
const subscriptionRoutes = require("./routes/subscriptionRoutes");
const infrastructureRoutes = require("./routes/infrastructureRoutes");
const pingReportRoutes = require("./routes/pingReportRoutes");
const { createTbsRouter } = require("./routes/tbsRoutes");
const tbsDeviceRepository = require("./repositories/tbsDeviceRepository");
const TbsClient = require("./services/tbs/TbsClient");
const TbsManager = require("./services/tbs/tbsManager");

const { getAllChannels } = require("./repositories/channelRepository");
const uploadRoutes = require("./routes/uploadRoutes");
const authenticatedToken = require("./middleware/authMiddleware");

const { monitorStreams, getStatus } = require("./monitor/streamMonitor");

const tbsManager = new TbsManager({
  deviceRepository: tbsDeviceRepository,
  clientFactory: (device) => new TbsClient(device),
});

const app = express();
app.use(express.json());

app.use(cors());

const server = http.createServer(app);

const { Server } = require("socket.io");
const jwt = require("jsonwebtoken");

const io = new Server(server, {
  cors: {
    origin: "*",
  },
});

io.use(async (socket, next) => {
  const token = socket.handshake.auth?.token;

  if (!token) {
    return next(new Error("Unauthorized"));
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await prisma.users.findUnique({
      where: { id: decoded.id },
      select: {
        id: true,
        username: true,
        role: true,
        enabled: true,
        token_version: true,
      },
    });

    if (
      !user ||
      user.enabled === false ||
      (decoded.tokenVersion || 0) !== (user.token_version || 0)
    ) {
      return next(new Error("Unauthorized"));
    }

    socket.data.user = {
      id: user.id,
      username: user.username,
      role: String(user.role || "USER").toUpperCase(),
    };
    next();
  } catch (error) {
    console.error("Socket authentication failed:", error);
    next(new Error("Unauthorized"));
  }
});

app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/alert-recipients", alertRecipientRoutes);
app.use("/api/subscriptions", subscriptionRoutes);
app.use("/api/infrastructure", infrastructureRoutes);
app.use("/api", pingReportRoutes);
app.use("/api/tbs", createTbsRouter({ manager: tbsManager }));
app.use("/api/channels", streamRoutes);
app.use("/api/upload", uploadRoutes);
app.use("/api/events", eventRoutes);


async function startMonitoring() {
  while (true) {
    try {
      await monitorStreams();
      io.emit("stream-update", getStatus());
    } catch (err) {
      console.error("[Monitor Error]", err);
    }

    await new Promise((resolve) => setTimeout(resolve, 60000));
  }
}

app.get("/api/streams", authenticatedToken, (req, res) => {
  res.json(getStatus());
});

startMonitoring().catch((error) => {
  console.error("HLS stream monitoring failed:", error);
});
tbsManager.loadFromDatabase().catch((error) => {
  console.error("TBS device registry failed to load:", error);
});

server.listen(3001, "127.0.0.1", () => {
  console.log("Server running on port 3001");
});
