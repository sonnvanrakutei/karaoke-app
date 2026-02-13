// ============================================
// KARAOKE APP - SHARED TYPES
// Định nghĩa các types dùng chung giữa Frontend và Backend
// ============================================

// ============ ENUMS ============
export enum SongStatus {
  WAITING = 'waiting',
  PLAYING = 'playing',
  DONE = 'done',
  SKIPPED = 'skipped'
}

export enum RoomStatus {
  ACTIVE = 'active',
  PAUSED = 'paused',
  CLOSED = 'closed'
}

// ============ BASE ENTITIES ============

/**
 * Song entity - Đại diện cho một bài hát trong queue
 */
export interface Song {
  id: string;
  videoId: string;           // YouTube video ID
  title: string;             // Tên bài hát
  thumbnail: string;         // URL thumbnail
  duration: number;          // Thời lượng (giây)
  orderedBy: string;         // Tên người order
  orderedAt: Date;           // Thời gian order
  status: SongStatus;        // Trạng thái
  votes: number;             // Số vote
  votedBy: string[];         // Danh sách người đã vote
  playedAt?: Date;           // Thời gian bắt đầu phát
}

/**
 * Room entity - Đại diện cho một phòng karaoke
 */
export interface Room {
  id: string;
  name: string;              // Tên phòng
  hostToken: string;         // Secret token cho host
  currentSong: Song | null;  // Bài đang phát
  queue: Song[];             // Hàng chờ
  history: Song[];           // Lịch sử bài đã hát
  status: RoomStatus;        // Trạng thái phòng
  settings: RoomSettings;    // Cài đặt phòng
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Room settings - Cài đặt cho phòng
 */
export interface RoomSettings {
  maxSongsPerPerson: number;      // Giới hạn số bài mỗi người
  autoPlayNext: boolean;          // Tự động phát bài tiếp
  allowVoting: boolean;           // Cho phép vote
  votePriority: boolean;          // Ưu tiên bài nhiều vote
  requireApproval: boolean;       // Cần host duyệt bài
}

// ============ API REQUEST/RESPONSE ============

/**
 * Request tạo phòng mới
 */
export interface CreateRoomRequest {
  name: string;
  settings?: Partial<RoomSettings>;
}

/**
 * Response tạo phòng
 */
export interface CreateRoomResponse {
  room: Room;
  hostToken: string;
  joinUrl: string;
  qrCode: string;
}

/**
 * Request thêm bài hát
 */
export interface AddSongRequest {
  roomId: string;
  videoId: string;
  title: string;
  thumbnail: string;
  duration: number;
  orderedBy: string;
}

/**
 * Request tìm kiếm YouTube
 */
export interface SearchYouTubeRequest {
  query: string;
  maxResults?: number;
}

/**
 * Kết quả tìm kiếm YouTube
 */
export interface YouTubeSearchResult {
  videoId: string;
  title: string;
  thumbnail: string;
  channelTitle: string;
  duration?: number;
  viewCount?: string;
}

// ============ WEBSOCKET EVENTS ============

/**
 * Các event types cho WebSocket
 */
export enum SocketEvent {
  // Client -> Server
  JOIN_ROOM = 'join_room',
  LEAVE_ROOM = 'leave_room',
  ADD_SONG = 'add_song',
  VOTE_SONG = 'vote_song',
  
  // Host -> Server
  HOST_JOIN = 'host_join',
  PLAY_SONG = 'play_song',
  PAUSE_SONG = 'pause_song',
  SKIP_SONG = 'skip_song',
  REMOVE_SONG = 'remove_song',
  REORDER_QUEUE = 'reorder_queue',
  SONG_ENDED = 'song_ended',
  UPDATE_SETTINGS = 'update_settings',
  
  // Server -> All
  ROOM_UPDATE = 'room_update',
  QUEUE_UPDATE = 'queue_update',
  CURRENT_SONG_UPDATE = 'current_song_update',
  ERROR = 'error',
  
  // Sync events
  SYNC_TIME = 'sync_time',
  PLAYER_STATE = 'player_state'
}

/**
 * Payload cho các socket events
 */
export interface SocketPayloads {
  [SocketEvent.JOIN_ROOM]: { roomId: string; userName?: string };
  [SocketEvent.HOST_JOIN]: { roomId: string; hostToken: string };
  [SocketEvent.ADD_SONG]: AddSongRequest;
  [SocketEvent.VOTE_SONG]: { roomId: string; songId: string; userName: string };
  [SocketEvent.SKIP_SONG]: { roomId: string };
  [SocketEvent.REMOVE_SONG]: { roomId: string; songId: string };
  [SocketEvent.REORDER_QUEUE]: { roomId: string; songIds: string[] };
  [SocketEvent.SONG_ENDED]: { roomId: string };
  [SocketEvent.ROOM_UPDATE]: { room: Room };
  [SocketEvent.QUEUE_UPDATE]: { queue: Song[]; currentSong: Song | null };
  [SocketEvent.CURRENT_SONG_UPDATE]: { song: Song | null };
  [SocketEvent.PLAYER_STATE]: { 
    roomId: string;
    state: 'playing' | 'paused';
    currentTime: number;
  };
  [SocketEvent.ERROR]: { message: string; code?: string };
}

// ============ UTILITY TYPES ============

/**
 * API Response wrapper
 */
export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: {
    message: string;
    code?: string;
  };
}

/**
 * Pagination params
 */
export interface PaginationParams {
  page: number;
  limit: number;
}

/**
 * Paginated response
 */
export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  totalPages: number;
}

// ============ YOUTUBE PLAYER TYPES ============

export interface YouTubePlayerState {
  videoId: string;
  currentTime: number;
  duration: number;
  state: 'unstarted' | 'ended' | 'playing' | 'paused' | 'buffering' | 'cued';
}

export enum YouTubePlayerStateCode {
  UNSTARTED = -1,
  ENDED = 0,
  PLAYING = 1,
  PAUSED = 2,
  BUFFERING = 3,
  CUED = 5
}
