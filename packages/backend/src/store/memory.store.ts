// ============================================
// KARAOKE APP - IN-MEMORY STORE
// Fallback storage when MongoDB is not available
// ============================================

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

interface RoomSettings {
  maxSongsPerPerson: number;
  autoPlayNext: boolean;
  allowVoting: boolean;
  votePriority: boolean;
  requireApproval: boolean;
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

class InMemoryStore {
  private rooms: Map<string, Room> = new Map();

  async createRoom(room: Room): Promise<Room> {
    this.rooms.set(room.id, room);
    return room;
  }

  async findRoomById(id: string): Promise<Room | null> {
    return this.rooms.get(id) || null;
  }

  async updateRoom(id: string, updates: Partial<Room>): Promise<Room | null> {
    const room = this.rooms.get(id);
    if (!room) return null;
    
    const updatedRoom = { ...room, ...updates, updatedAt: new Date() };
    this.rooms.set(id, updatedRoom);
    return updatedRoom;
  }

  async deleteRoom(id: string): Promise<boolean> {
    return this.rooms.delete(id);
  }

  async findAllRooms(): Promise<Room[]> {
    return Array.from(this.rooms.values());
  }

  // Queue operations
  async addToQueue(roomId: string, song: Song): Promise<Room | null> {
    const room = this.rooms.get(roomId);
    if (!room) return null;

    room.queue.push(song);
    room.updatedAt = new Date();
    
    // Sort by votes if vote priority is enabled
    if (room.settings.votePriority) {
      room.queue.sort((a, b) => b.votes - a.votes);
    }
    
    return room;
  }

  async removeFromQueue(roomId: string, songId: string): Promise<Room | null> {
    const room = this.rooms.get(roomId);
    if (!room) return null;

    room.queue = room.queue.filter(s => s.id !== songId);
    room.updatedAt = new Date();
    return room;
  }

  async reorderQueue(roomId: string, songIds: string[]): Promise<Room | null> {
    const room = this.rooms.get(roomId);
    if (!room) return null;

    const orderedQueue: Song[] = [];
    for (const id of songIds) {
      const song = room.queue.find(s => s.id === id);
      if (song) orderedQueue.push(song);
    }
    
    room.queue = orderedQueue;
    room.updatedAt = new Date();
    return room;
  }

  async voteSong(roomId: string, songId: string, userName: string): Promise<Room | null> {
    const room = this.rooms.get(roomId);
    if (!room) return null;

    const song = room.queue.find(s => s.id === songId);
    if (!song) return null;

    // Check if already voted
    if (song.votedBy.includes(userName)) {
      // Remove vote
      song.votedBy = song.votedBy.filter(u => u !== userName);
      song.votes--;
    } else {
      // Add vote
      song.votedBy.push(userName);
      song.votes++;
    }

    // Re-sort if vote priority enabled
    if (room.settings.votePriority) {
      room.queue.sort((a, b) => b.votes - a.votes);
    }

    room.updatedAt = new Date();
    return room;
  }

  async playNextSong(roomId: string): Promise<Room | null> {
    const room = this.rooms.get(roomId);
    if (!room) return null;

    // Move current song to history
    if (room.currentSong) {
      room.currentSong.status = 'done';
      room.history.unshift(room.currentSong);
    }

    // Get next song from queue
    const nextSong = room.queue.shift();
    if (nextSong) {
      nextSong.status = 'playing';
      nextSong.playedAt = new Date();
      room.currentSong = nextSong;
    } else {
      room.currentSong = null;
    }

    room.updatedAt = new Date();
    return room;
  }

  async skipCurrentSong(roomId: string): Promise<Room | null> {
    const room = this.rooms.get(roomId);
    if (!room) return null;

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

    room.updatedAt = new Date();
    return room;
  }

  // Count songs by user
  countSongsByUser(roomId: string, userName: string): number {
    const room = this.rooms.get(roomId);
    if (!room) return 0;

    return room.queue.filter(s => 
      s.orderedBy.toLowerCase() === userName.toLowerCase()
    ).length;
  }
}

// Export singleton instance
export const memoryStore = new InMemoryStore();
