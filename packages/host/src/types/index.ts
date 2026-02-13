// ============================================
// KARAOKE APP - FRONTEND TYPES
// Shared types for Host and Client frontends
// ============================================

// Song status enum
export enum SongStatus {
  WAITING = 'waiting',
  PLAYING = 'playing',
  DONE = 'done',
  SKIPPED = 'skipped'
}

// Song interface
export interface Song {
  id: string;
  videoId: string;
  title: string;
  thumbnail: string;
  duration: number;
  orderedBy: string;
  orderedAt: Date | string;
  status: SongStatus;
  votes: number;
  votedBy: string[];
  playedAt?: Date | string;
}

// Room settings
export interface RoomSettings {
  maxSongsPerPerson: number;
  autoPlayNext: boolean;
  allowVoting: boolean;
  votePriority: boolean;
  requireApproval: boolean;
}

// Room interface
export interface Room {
  id: string;
  name: string;
  hostToken?: string;
  currentSong: Song | null;
  queue: Song[];
  history: Song[];
  status: 'active' | 'paused' | 'closed';
  settings: RoomSettings;
  createdAt: Date | string;
  updatedAt: Date | string;
}

// YouTube search result
export interface YouTubeSearchResult {
  videoId: string;
  title: string;
  thumbnail: string;
  channelTitle: string;
  duration?: string;
  durationSeconds?: number;
  viewCount?: string;
}

// Socket events
export enum SocketEvent {
  JOIN_ROOM = 'join_room',
  LEAVE_ROOM = 'leave_room',
  HOST_JOIN = 'host_join',
  ADD_SONG = 'add_song',
  VOTE_SONG = 'vote_song',
  REMOVE_SONG = 'remove_song',
  REORDER_QUEUE = 'reorder_queue',
  PLAY_SONG = 'play_song',
  PAUSE_SONG = 'pause_song',
  SKIP_SONG = 'skip_song',
  SONG_ENDED = 'song_ended',
  SYNC_TIME = 'sync_time',
  PLAYER_STATE = 'player_state',
  ROOM_UPDATE = 'room_update',
  QUEUE_UPDATE = 'queue_update',
  CURRENT_SONG_UPDATE = 'current_song_update',
  UPDATE_SETTINGS = 'update_settings',
  ERROR = 'error'
}

// API Response type
export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: {
    message: string;
    code?: string;
  };
}
