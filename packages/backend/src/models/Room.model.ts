// ============================================
// KARAOKE APP - ROOM MODEL
// MongoDB schema for Room entity
// ============================================

import mongoose, { Schema, Document } from 'mongoose';

// Song sub-schema
const SongSchema = new Schema({
  id: { type: String, required: true },
  videoId: { type: String, required: true },
  title: { type: String, required: true },
  thumbnail: { type: String, required: true },
  duration: { type: Number, required: true },
  orderedBy: { type: String, required: true },
  orderedAt: { type: Date, default: Date.now },
  status: { 
    type: String, 
    enum: ['waiting', 'playing', 'done', 'skipped'],
    default: 'waiting'
  },
  votes: { type: Number, default: 0 },
  votedBy: [{ type: String }],
  playedAt: { type: Date }
}, { _id: false });

// Room settings sub-schema
const RoomSettingsSchema = new Schema({
  maxSongsPerPerson: { type: Number, default: 3 },
  autoPlayNext: { type: Boolean, default: true },
  allowVoting: { type: Boolean, default: true },
  votePriority: { type: Boolean, default: true },
  requireApproval: { type: Boolean, default: false }
}, { _id: false });

// Room main schema
const RoomSchema = new Schema({
  id: { type: String, required: true, unique: true, index: true },
  name: { type: String, required: true },
  hostToken: { type: String, required: true },
  currentSong: { type: SongSchema, default: null },
  queue: [SongSchema],
  history: [SongSchema],
  status: { 
    type: String, 
    enum: ['active', 'paused', 'closed'],
    default: 'active'
  },
  settings: { type: RoomSettingsSchema, default: () => ({}) }
}, { 
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Index for faster queries
RoomSchema.index({ createdAt: -1 });
RoomSchema.index({ status: 1 });

export interface IRoomDocument extends Document {
  id: string;
  name: string;
  hostToken: string;
  currentSong: {
    id: string;
    videoId: string;
    title: string;
    thumbnail: string;
    duration: number;
    orderedBy: string;
    orderedAt: Date;
    status: string;
    votes: number;
    votedBy: string[];
    playedAt?: Date;
  } | null;
  queue: Array<{
    id: string;
    videoId: string;
    title: string;
    thumbnail: string;
    duration: number;
    orderedBy: string;
    orderedAt: Date;
    status: string;
    votes: number;
    votedBy: string[];
    playedAt?: Date;
  }>;
  history: Array<{
    id: string;
    videoId: string;
    title: string;
    thumbnail: string;
    duration: number;
    orderedBy: string;
    orderedAt: Date;
    status: string;
    votes: number;
    votedBy: string[];
    playedAt?: Date;
  }>;
  status: string;
  settings: {
    maxSongsPerPerson: number;
    autoPlayNext: boolean;
    allowVoting: boolean;
    votePriority: boolean;
    requireApproval: boolean;
  };
  createdAt: Date;
  updatedAt: Date;
}

export const RoomModel = mongoose.model<IRoomDocument>('Room', RoomSchema);
