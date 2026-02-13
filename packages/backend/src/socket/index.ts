// ============================================
// KARAOKE APP - SOCKET.IO HANDLERS
// Real-time communication between Host and Clients
// ============================================

import { Server as SocketServer, Socket } from 'socket.io';
import { roomService } from '../services/room.service.js';
import { logger } from '../utils/logger.js';

// Socket events enum
enum SocketEvent {
  // Connection events
  JOIN_ROOM = 'join_room',
  LEAVE_ROOM = 'leave_room',
  HOST_JOIN = 'host_join',
  
  // Song events
  ADD_SONG = 'add_song',
  VOTE_SONG = 'vote_song',
  REMOVE_SONG = 'remove_song',
  REORDER_QUEUE = 'reorder_queue',
  
  // Player events
  PLAY_SONG = 'play_song',
  PAUSE_SONG = 'pause_song',
  SKIP_SONG = 'skip_song',
  SONG_ENDED = 'song_ended',
  
  // Sync events
  SYNC_TIME = 'sync_time',
  PLAYER_STATE = 'player_state',
  
  // Update events
  ROOM_UPDATE = 'room_update',
  QUEUE_UPDATE = 'queue_update',
  CURRENT_SONG_UPDATE = 'current_song_update',
  
  // Settings
  UPDATE_SETTINGS = 'update_settings',
  
  // Error
  ERROR = 'error'
}

// Track connected users per room
const roomUsers = new Map<string, Set<string>>();

// Track host sockets per room
const roomHosts = new Map<string, string>();

/**
 * Setup all socket event handlers
 */
export function setupSocketHandlers(io: SocketServer) {
  io.on('connection', (socket: Socket) => {
    logger.socket('New connection', socket.id);

    // ============ JOIN ROOM (Client) ============
    socket.on(SocketEvent.JOIN_ROOM, async (data: { roomId: string; userName?: string }) => {
      try {
        const { roomId, userName } = data;
        
        // Verify room exists
        const room = await roomService.getPublicRoomInfo(roomId);
        if (!room) {
          socket.emit(SocketEvent.ERROR, { message: 'Room not found', code: 'ROOM_NOT_FOUND' });
          return;
        }

        // Join the socket room
        socket.join(roomId);
        
        // Track user
        if (!roomUsers.has(roomId)) {
          roomUsers.set(roomId, new Set());
        }
        roomUsers.get(roomId)?.add(socket.id);

        // Store user info on socket
        socket.data.roomId = roomId;
        socket.data.userName = userName || 'Anonymous';
        socket.data.isHost = false;

        logger.socket(`User joined room: ${roomId}`, { userName, socketId: socket.id });

        // Send current room state
        socket.emit(SocketEvent.ROOM_UPDATE, { room });
        
        // Notify others
        socket.to(roomId).emit('user_joined', { 
          userName: socket.data.userName,
          userCount: roomUsers.get(roomId)?.size || 0
        });
      } catch (error) {
        logger.error('Error in JOIN_ROOM:', error);
        socket.emit(SocketEvent.ERROR, { message: 'Failed to join room' });
      }
    });

    // ============ HOST JOIN ============
    socket.on(SocketEvent.HOST_JOIN, async (data: { roomId: string; hostToken: string }) => {
      try {
        const { roomId, hostToken } = data;

        // Verify host token
        const isValid = await roomService.verifyHostToken(roomId, hostToken);
        if (!isValid) {
          socket.emit(SocketEvent.ERROR, { message: 'Invalid host token', code: 'INVALID_TOKEN' });
          return;
        }

        // Join the socket room
        socket.join(roomId);
        socket.join(`${roomId}:host`); // Special room for host-only messages

        // Track host
        roomHosts.set(roomId, socket.id);

        // Store info on socket
        socket.data.roomId = roomId;
        socket.data.isHost = true;

        logger.socket(`Host joined room: ${roomId}`, socket.id);

        // Send full room data (including hostToken)
        const room = await roomService.getRoomById(roomId);
        socket.emit(SocketEvent.ROOM_UPDATE, { room });
      } catch (error) {
        logger.error('Error in HOST_JOIN:', error);
        socket.emit(SocketEvent.ERROR, { message: 'Failed to join as host' });
      }
    });

    // ============ ADD SONG ============
    socket.on(SocketEvent.ADD_SONG, async (data: {
      roomId: string;
      videoId: string;
      title: string;
      thumbnail: string;
      duration: number;
      orderedBy: string;
    }) => {
      try {
        const room = await roomService.addSong(data);
        
        logger.socket(`Song added: ${data.title}`, { roomId: data.roomId });

        // Notify all in room
        io.to(data.roomId).emit(SocketEvent.QUEUE_UPDATE, {
          queue: room.queue,
          currentSong: room.currentSong
        });

        // If no current song and autoplay is on, start playing
        if (!room.currentSong && room.settings.autoPlayNext && room.queue.length > 0) {
          const updatedRoom = await roomService.playNextSong(data.roomId);
          io.to(data.roomId).emit(SocketEvent.CURRENT_SONG_UPDATE, {
            song: updatedRoom.currentSong
          });
          io.to(data.roomId).emit(SocketEvent.QUEUE_UPDATE, {
            queue: updatedRoom.queue,
            currentSong: updatedRoom.currentSong
          });
        }
      } catch (error: unknown) {
        logger.error('Error in ADD_SONG:', error);
        const errorMessage = error instanceof Error ? error.message : 'Failed to add song';
        socket.emit(SocketEvent.ERROR, { message: errorMessage });
      }
    });

    // ============ VOTE SONG ============
    socket.on(SocketEvent.VOTE_SONG, async (data: { roomId: string; songId: string; userName: string }) => {
      try {
        const room = await roomService.voteSong(data.roomId, data.songId, data.userName);
        
        io.to(data.roomId).emit(SocketEvent.QUEUE_UPDATE, {
          queue: room.queue,
          currentSong: room.currentSong
        });
      } catch (error) {
        logger.error('Error in VOTE_SONG:', error);
        socket.emit(SocketEvent.ERROR, { message: 'Failed to vote' });
      }
    });

    // ============ REMOVE SONG (Host only) ============
    socket.on(SocketEvent.REMOVE_SONG, async (data: { roomId: string; songId: string }) => {
      try {
        if (!socket.data.isHost) {
          socket.emit(SocketEvent.ERROR, { message: 'Only host can remove songs', code: 'FORBIDDEN' });
          return;
        }

        const room = await roomService.removeSong(data.roomId, data.songId);
        
        io.to(data.roomId).emit(SocketEvent.QUEUE_UPDATE, {
          queue: room.queue,
          currentSong: room.currentSong
        });
      } catch (error) {
        logger.error('Error in REMOVE_SONG:', error);
        socket.emit(SocketEvent.ERROR, { message: 'Failed to remove song' });
      }
    });

    // ============ REORDER QUEUE (Host only) ============
    socket.on(SocketEvent.REORDER_QUEUE, async (data: { roomId: string; songIds: string[] }) => {
      try {
        if (!socket.data.isHost) {
          socket.emit(SocketEvent.ERROR, { message: 'Only host can reorder', code: 'FORBIDDEN' });
          return;
        }

        const room = await roomService.reorderQueue(data.roomId, data.songIds);
        
        io.to(data.roomId).emit(SocketEvent.QUEUE_UPDATE, {
          queue: room.queue,
          currentSong: room.currentSong
        });
      } catch (error) {
        logger.error('Error in REORDER_QUEUE:', error);
        socket.emit(SocketEvent.ERROR, { message: 'Failed to reorder queue' });
      }
    });

    // ============ SKIP SONG (Host only) ============
    socket.on(SocketEvent.SKIP_SONG, async (data: { roomId: string }) => {
      try {
        if (!socket.data.isHost) {
          socket.emit(SocketEvent.ERROR, { message: 'Only host can skip', code: 'FORBIDDEN' });
          return;
        }

        const room = await roomService.skipSong(data.roomId);
        
        logger.socket(`Song skipped in room: ${data.roomId}`);

        io.to(data.roomId).emit(SocketEvent.CURRENT_SONG_UPDATE, {
          song: room.currentSong
        });
        io.to(data.roomId).emit(SocketEvent.QUEUE_UPDATE, {
          queue: room.queue,
          currentSong: room.currentSong
        });
      } catch (error) {
        logger.error('Error in SKIP_SONG:', error);
        socket.emit(SocketEvent.ERROR, { message: 'Failed to skip song' });
      }
    });

    // ============ SONG ENDED (Host reports) ============
    socket.on(SocketEvent.SONG_ENDED, async (data: { roomId: string }) => {
      try {
        if (!socket.data.isHost) return;

        const room = await roomService.getRoomById(data.roomId);
        if (!room) return;

        // Auto play next if enabled
        if (room.settings.autoPlayNext) {
          const updatedRoom = await roomService.playNextSong(data.roomId);
          
          logger.socket(`Auto-playing next song in room: ${data.roomId}`);

          io.to(data.roomId).emit(SocketEvent.CURRENT_SONG_UPDATE, {
            song: updatedRoom.currentSong
          });
          io.to(data.roomId).emit(SocketEvent.QUEUE_UPDATE, {
            queue: updatedRoom.queue,
            currentSong: updatedRoom.currentSong
          });
        }
      } catch (error) {
        logger.error('Error in SONG_ENDED:', error);
      }
    });

    // ============ PLAYER STATE SYNC ============
    socket.on(SocketEvent.PLAYER_STATE, (data: { 
      roomId: string;
      state: 'playing' | 'paused';
      currentTime: number;
    }) => {
      if (!socket.data.isHost) return;

      // Broadcast to all clients for multi-screen sync
      socket.to(data.roomId).emit(SocketEvent.PLAYER_STATE, data);
    });

    // ============ UPDATE SETTINGS (Host only) ============
    socket.on(SocketEvent.UPDATE_SETTINGS, async (data: { 
      roomId: string;
      settings: Record<string, unknown>;
    }) => {
      try {
        if (!socket.data.isHost) {
          socket.emit(SocketEvent.ERROR, { message: 'Only host can update settings' });
          return;
        }

        const room = await roomService.updateSettings(data.roomId, data.settings);
        
        io.to(data.roomId).emit(SocketEvent.ROOM_UPDATE, { room });
      } catch (error) {
        logger.error('Error in UPDATE_SETTINGS:', error);
        socket.emit(SocketEvent.ERROR, { message: 'Failed to update settings' });
      }
    });

    // ============ DISCONNECT ============
    socket.on('disconnect', () => {
      const roomId = socket.data.roomId;
      
      if (roomId) {
        // Remove from user tracking
        roomUsers.get(roomId)?.delete(socket.id);
        
        // If host disconnected
        if (socket.data.isHost && roomHosts.get(roomId) === socket.id) {
          roomHosts.delete(roomId);
          io.to(roomId).emit('host_disconnected');
        }

        // Notify others
        socket.to(roomId).emit('user_left', {
          userName: socket.data.userName,
          userCount: roomUsers.get(roomId)?.size || 0
        });
      }

      logger.socket('Disconnected', socket.id);
    });
  });

  logger.info('✅ Socket.io handlers initialized');
}
