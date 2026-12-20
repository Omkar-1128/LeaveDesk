import cookieParser from 'cookie-parser';
import { Server } from 'socket.io';
import { LEAVE_CHANGED_EVENT } from '../../shared/leaveEvents.js';
import { getSessionUser } from '../middleware/session.js';

const ADMIN_ROOM = 'leave:admins';

function employeeRoom(employeeId) {
  return `leave:employee:${employeeId}`;
}

export function attachLeaveUpdates(server) {
  const io = new Server(server, {
    serveClient: false,
    allowRequest(req, done) {
      const { origin, host } = req.headers;
      done(
        null,
        !origin || origin === `http://${host}` || origin === `https://${host}`,
      );
    },
  });
  io.engine.use(cookieParser());

  io.use(async (socket, next) => {
    try {
      const user = await getSessionUser(socket.request.cookies);
      if (!user) return next(new Error('Please sign in.'));
      socket.data.leaveRoom =
        user.role === 'admin' ? ADMIN_ROOM : employeeRoom(user.id);
      next();
    } catch {
      next(new Error('Session could not be verified.'));
    }
  });

  io.on('connection', (socket) => {
    socket.join(socket.data.leaveRoom);
  });

  return io;
}

export function notifyAdmins(io) {
  io.to(ADMIN_ROOM).emit(LEAVE_CHANGED_EVENT);
}

export function notifyEmployee(io, employeeId) {
  io.to(employeeRoom(employeeId)).emit(LEAVE_CHANGED_EVENT);
}
