/**
 * ==============================================================================
 * FICHIER : server.js
 * RÔLE    : Démarre le serveur HTTP Express et gère les connexions WebSocket et les erreurs d'arrêt
 * CRÉÉ LE : 15/05/2026
 * AUTEUR  : Nour
 * ==============================================================================
 */

const dotenv = require('dotenv');
dotenv.config();

const fs = require('fs');
const path = require('path');

const logsDir = path.join(__dirname, 'logs');
if (!fs.existsSync(logsDir)) fs.mkdirSync(logsDir);

const http = require('http');
const connectDB = require('./config/db');
const app = require('./app');
const logger = require('./config/logger');
const socketManager = require('./config/socketManager');

connectDB();

const server = http.createServer(app);
socketManager.init(server);

function startScheduler(label, modulePath) {
  try {
    const Scheduler = require(modulePath);
    Scheduler.startScheduler();
    logger.info(`${label} started`);
  } catch (error) {
    logger.warn(`${label} disabled: ${error.message}`);
  }
}

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
  logger.info(`Server started on port ${PORT}`);
  logger.info(`API available at http://localhost:${PORT}/api`);

  startScheduler('ReservationScheduler', './services/reservationScheduler');
  startScheduler('NotificationScheduler', './services/notificationScheduler');
  startScheduler('RelocationScheduler', './services/relocationScheduler');
});
