// ============================================
// KARAOKE APP - ROOM SERVICE
// Business logic for room operations
// ============================================

import { nanoid } from 'nanoid';
import QRCode from 'qrcode';
import mongoose from 'mongoose';
import { RoomModel, IRoomDocument } from '../models/Room.model.js';
import { memoryStore } from '../store/memory.store.js';
import { AppError } from '../middleware/errorHandler.js';
import { logger } from '../utils/logger.js';

// Types
interface RoomSettings {
  maxSongsPerPerson: number;
  autoPlayNext: boolean;
  allowVoting: boolean;
  votePriority: boolean;
  requireApproval: boolean;
}

interface Song {
  id: string;
  videoId: string;
  title: string;
  thumbnail: string;
  duration: number;
  orderedBy: string;
  orderedAt: Date;
  status: 'waiting' | 'playing' | 'done' | 'skipped';
  votes: number;
  votedBy: string[];
  playedAt?: Date;
}

interface Room {
  id: string;
  name: string;
  hostToken: string;
  currentSong: Song | null;
  queue: Song[];
  history: Song[];
  status: 'active' | 'paused' | 'closed';
  settings: RoomSettings;
  createdAt: Date;
  updatedAt: Date;
}

interface CreateRoomInput {
  name: string;
  settings?: Partial<RoomSettings>;
}

interface AddSongInput {
  roomId: string;
  videoId: string;
  title: string;
  thumbnail: string;
  duration: number;
  orderedBy: string;
}

// Check if MongoDB is connected
function isMongoConnected(): boolean {
  return mongoose.connection.readyState === 1;
}

// Convert Mongoose document to plain object
function toRoom(doc: IRoomDocument): Room {
  return {
    id: doc.id,
    name: doc.name,
    hostToken: doc.hostToken,
    currentSong: doc.currentSong as Song | null,
    queue: doc.queue as Song[],
    history: doc.history as Song[],
    status: doc.status as Room['status'],
    settings: doc.settings as RoomSettings,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt
  };
}

export class RoomService {
  /**
   * Tạo phòng karaoke mới
   */
  async createRoom(input: CreateRoomInput): Promise<{ room: Room; qrCode: string }> {
    const roomId = nanoid(8); // Short unique ID
    const hostToken = nanoid(32); // Secure token for host

    const defaultSettings: RoomSettings = {
      maxSongsPerPerson: 3,
      autoPlayNext: true,
      allowVoting: true,
      votePriority: true,
      requireApproval: false
    };

    const roomData: Room = {
      id: roomId,
      name: input.name,
      hostToken,
      currentSong: null,
      queue: [],
      history: [],
      status: 'active',
      settings: { ...defaultSettings, ...input.settings },
      createdAt: new Date(),
      updatedAt: new Date()
    };

    let room: Room;

    if (isMongoConnected()) {
      const doc = await RoomModel.create(roomData);
      room = toRoom(doc);
    } else {
      room = await memoryStore.createRoom(roomData);
    }

    // Generate QR code
    const joinUrl = `${process.env.CLIENT_URL || 'http://localhost:3002'}/join/${roomId}`;
    const qrCode = await QRCode.toDataURL(joinUrl, {
      width: 300,
      margin: 2,
      color: {
        dark: '#000000',
        light: '#ffffff'
      }
    });

    logger.info(`Room created: ${roomId}`);
    return { room, qrCode };
  }

  /**
   * Lấy thông tin phòng theo ID
   */
  async getRoomById(roomId: string): Promise<Room | null> {
    if (isMongoConnected()) {
      const doc = await RoomModel.findOne({ id: roomId });
      return doc ? toRoom(doc) : null;
    }
    return memoryStore.findRoomById(roomId);
  }

  /**
   * Lấy thông tin phòng (public - không có hostToken)
   */
  async getPublicRoomInfo(roomId: string): Promise<Omit<Room, 'hostToken'> | null> {
    const room = await this.getRoomById(roomId);
    if (!room) return null;

    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { hostToken, ...publicRoom } = room;
    return publicRoom;
  }

  /**
   * Xác thực host token
   */
  async verifyHostToken(roomId: string, token: string): Promise<boolean> {
    const room = await this.getRoomById(roomId);
    return room?.hostToken === token;
  }

  /**
   * Thêm bài hát vào queue
   */
  async addSong(input: AddSongInput): Promise<Room> {
    const room = await this.getRoomById(input.roomId);
    if (!room) {
      throw new AppError('Room not found', 404, 'ROOM_NOT_FOUND');
    }

    // Check max songs per person
    const userSongCount = room.queue.filter(
      s => s.orderedBy.toLowerCase() === input.orderedBy.toLowerCase()
    ).length;

    if (userSongCount >= room.settings.maxSongsPerPerson) {
      throw new AppError(
        `Maximum ${room.settings.maxSongsPerPerson} songs per person`,
        400,
        'MAX_SONGS_EXCEEDED'
      );
    }

    const song: Song = {
      id: nanoid(12),
      videoId: input.videoId,
      title: input.title,
      thumbnail: input.thumbnail,
      duration: input.duration,
      orderedBy: input.orderedBy,
      orderedAt: new Date(),
      status: 'waiting',
      votes: 0,
      votedBy: []
    };

    if (isMongoConnected()) {
      const doc = await RoomModel.findOneAndUpdate(
        { id: input.roomId },
        { 
          $push: { queue: song },
          $set: { updatedAt: new Date() }
        },
        { new: true }
      );
      
      if (!doc) throw new AppError('Room not found', 404);
      
      // Sort by votes if needed
      if (room.settings.votePriority) {
        doc.queue.sort((a, b) => b.votes - a.votes);
        await doc.save();
      }
      
      return toRoom(doc);
    }

    const updated = await memoryStore.addToQueue(input.roomId, song);
    if (!updated) throw new AppError('Room not found', 404);
    return updated;
  }

  /**
   * Vote cho bài hát
   */
  async voteSong(roomId: string, songId: string, userName: string): Promise<Room> {
    if (isMongoConnected()) {
      const room = await RoomModel.findOne({ id: roomId });
      if (!room) throw new AppError('Room not found', 404);

      const songIndex = room.queue.findIndex(s => s.id === songId);
      if (songIndex === -1) throw new AppError('Song not found', 404);

      const song = room.queue[songIndex];
      const votedIndex = song.votedBy.indexOf(userName);

      if (votedIndex > -1) {
        song.votedBy.splice(votedIndex, 1);
        song.votes--;
      } else {
        song.votedBy.push(userName);
        song.votes++;
      }

      // Re-sort if vote priority enabled
      if (room.settings.votePriority) {
        room.queue.sort((a, b) => b.votes - a.votes);
      }

      await room.save();
      return toRoom(room);
    }

    const updated = await memoryStore.voteSong(roomId, songId, userName);
    if (!updated) throw new AppError('Room or song not found', 404);
    return updated;
  }

  /**
   * Xóa bài hát khỏi queue
   */
  async removeSong(roomId: string, songId: string): Promise<Room> {
    if (isMongoConnected()) {
      const doc = await RoomModel.findOneAndUpdate(
        { id: roomId },
        { 
          $pull: { queue: { id: songId } },
          $set: { updatedAt: new Date() }
        },
        { new: true }
      );
      if (!doc) throw new AppError('Room not found', 404);
      return toRoom(doc);
    }

    const updated = await memoryStore.removeFromQueue(roomId, songId);
    if (!updated) throw new AppError('Room not found', 404);
    return updated;
  }

  /**
   * Sắp xếp lại queue
   */
  async reorderQueue(roomId: string, songIds: string[]): Promise<Room> {
    if (isMongoConnected()) {
      const room = await RoomModel.findOne({ id: roomId });
      if (!room) throw new AppError('Room not found', 404);

      const orderedQueue: typeof room.queue = [];
      for (const id of songIds) {
        const song = room.queue.find(s => s.id === id);
        if (song) orderedQueue.push(song);
      }
      room.queue = orderedQueue;
      await room.save();
      return toRoom(room);
    }

    const updated = await memoryStore.reorderQueue(roomId, songIds);
    if (!updated) throw new AppError('Room not found', 404);
    return updated;
  }

  /**
   * Phát bài tiếp theo
   */
  async playNextSong(roomId: string): Promise<Room> {
    if (isMongoConnected()) {
      const room = await RoomModel.findOne({ id: roomId });
      if (!room) throw new AppError('Room not found', 404);

      // Move current song to history
      if (room.currentSong) {
        room.currentSong.status = 'done';
        room.history.unshift(room.currentSong);
      }

      // Get next song
      const nextSong = room.queue.shift();
      if (nextSong) {
        nextSong.status = 'playing';
        nextSong.playedAt = new Date();
        room.currentSong = nextSong;
      } else {
        room.currentSong = null;
      }

      await room.save();
      return toRoom(room);
    }

    const updated = await memoryStore.playNextSong(roomId);
    if (!updated) throw new AppError('Room not found', 404);
    return updated;
  }

  /**
   * Skip bài hiện tại
   */
  async skipSong(roomId: string): Promise<Room> {
    if (isMongoConnected()) {
      const room = await RoomModel.findOne({ id: roomId });
      if (!room) throw new AppError('Room not found', 404);

      if (room.currentSong) {
        room.currentSong.status = 'skipped';
        room.history.unshift(room.currentSong);
      }

      const nextSong = room.queue.shift();
      if (nextSong) {
        nextSong.status = 'playing';
        nextSong.playedAt = new Date();
        room.currentSong = nextSong;
      } else {
        room.currentSong = null;
      }

      await room.save();
      return toRoom(room);
    }

    const updated = await memoryStore.skipCurrentSong(roomId);
    if (!updated) throw new AppError('Room not found', 404);
    return updated;
  }

  /**
   * Cập nhật settings phòng
   */
  async updateSettings(roomId: string, settings: Partial<RoomSettings>): Promise<Room> {
    if (isMongoConnected()) {
      const doc = await RoomModel.findOneAndUpdate(
        { id: roomId },
        { 
          $set: { 
            settings: settings,
            updatedAt: new Date() 
          }
        },
        { new: true }
      );
      if (!doc) throw new AppError('Room not found', 404);
      return toRoom(doc);
    }

    const room = await memoryStore.findRoomById(roomId);
    if (!room) throw new AppError('Room not found', 404);
    
    const updated = await memoryStore.updateRoom(roomId, {
      settings: { ...room.settings, ...settings }
    });
    if (!updated) throw new AppError('Room not found', 404);
    return updated;
  }

  /**
   * Lấy lịch sử bài hát
   */
  async getHistory(roomId: string, limit: number = 50): Promise<Song[]> {
    const room = await this.getRoomById(roomId);
    if (!room) throw new AppError('Room not found', 404);
    return room.history.slice(0, limit);
  }

  /**
   * Đóng phòng
   */
  async closeRoom(roomId: string): Promise<void> {
    if (isMongoConnected()) {
      await RoomModel.findOneAndUpdate(
        { id: roomId },
        { $set: { status: 'closed', updatedAt: new Date() } }
      );
    } else {
      await memoryStore.updateRoom(roomId, { status: 'closed' });
    }
    logger.info(`Room closed: ${roomId}`);
  }
}

// Export singleton instance
export const roomService = new RoomService();
