export enum SongStatus {
  WAITING = 'waiting',
  PLAYING = 'playing',
  DONE = 'done',
  SKIPPED = 'skipped'
}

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

export interface RoomSettings {
  maxSongsPerPerson: number;
  autoPlayNext: boolean;
  allowVoting: boolean;
  votePriority: boolean;
  requireApproval: boolean;
}

export interface Room {
  id: string;
  name: string;
  currentSong: Song | null;
  queue: Song[];
  history: Song[];
  status: 'active' | 'paused' | 'closed';
  settings: RoomSettings;
  createdAt: Date | string;
  updatedAt: Date | string;
}

export interface YouTubeSearchResult {
  videoId: string;
  title: string;
  thumbnail: string;
  channelTitle: string;
  duration?: string;
  durationSeconds?: number;
  viewCount?: string;
}

export enum SocketEvent {
  JOIN_ROOM = 'join_room',
  ADD_SONG = 'add_song',
  VOTE_SONG = 'vote_song',
  ROOM_UPDATE = 'room_update',
  QUEUE_UPDATE = 'queue_update',
  CURRENT_SONG_UPDATE = 'current_song_update',
  ERROR = 'error'
}
