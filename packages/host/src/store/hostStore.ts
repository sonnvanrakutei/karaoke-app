// ============================================
// KARAOKE APP - HOST STORE (ZUSTAND)
// Global state management for Host application
// ============================================

import { create } from 'zustand';
import { io, Socket } from 'socket.io-client';
import type { Room, Song, SocketEvent, RoomSettings } from '@/types';

interface HostState {
  // Connection state
  socket: Socket | null;
  isConnected: boolean;
  isConnecting: boolean;
  
  // Room state
  room: Room | null;
  error: string | null;
  
  // Player state
  isPlaying: boolean;
  currentTime: number;
  
  // Actions
  connect: (roomId: string, hostToken: string) => void;
  disconnect: () => void;
  
  // Player actions
  skipSong: () => void;
  removeSong: (songId: string) => void;
  reorderQueue: (songIds: string[]) => void;
  updateSettings: (settings: Partial<RoomSettings>) => void;
  onSongEnded: () => void;
  syncPlayerState: (state: 'playing' | 'paused', currentTime: number) => void;
  
  // Internal
  setRoom: (room: Room) => void;
  setError: (error: string | null) => void;
  updateQueue: (queue: Song[], currentSong: Song | null) => void;
  updateCurrentSong: (song: Song | null) => void;
}

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';

export const useHostStore = create<HostState>((set, get) => ({
  // Initial state
  socket: null,
  isConnected: false,
  isConnecting: false,
  room: null,
  error: null,
  isPlaying: false,
  currentTime: 0,

  // Connect to socket server as host
  connect: (roomId: string, hostToken: string) => {
    const existingSocket = get().socket;
    if (existingSocket?.connected) {
      existingSocket.disconnect();
    }

    set({ isConnecting: true, error: null });

    const socket = io(API_URL, {
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: 5,
      reconnectionDelay: 1000,
    });

    socket.on('connect', () => {
      console.log('Socket connected');
      // Join as host
      socket.emit('host_join' as SocketEvent, { roomId, hostToken });
    });

    socket.on('disconnect', () => {
      console.log('Socket disconnected');
      set({ isConnected: false });
    });

    socket.on('connect_error', (error) => {
      console.error('Connection error:', error);
      set({ 
        isConnecting: false, 
        error: 'Không thể kết nối đến server' 
      });
    });

    // Room update
    socket.on('room_update' as SocketEvent, (data: { room: Room }) => {
      console.log('Room update:', data.room);
      set({ 
        room: data.room, 
        isConnected: true, 
        isConnecting: false,
        isPlaying: data.room.currentSong !== null
      });
    });

    // Queue update
    socket.on('queue_update' as SocketEvent, (data: { queue: Song[]; currentSong: Song | null }) => {
      const room = get().room;
      if (room) {
        set({ 
          room: { 
            ...room, 
            queue: data.queue, 
            currentSong: data.currentSong 
          },
          isPlaying: data.currentSong !== null
        });
      }
    });

    // Current song update
    socket.on('current_song_update' as SocketEvent, (data: { song: Song | null }) => {
      const room = get().room;
      if (room) {
        set({ 
          room: { ...room, currentSong: data.song },
          isPlaying: data.song !== null,
          currentTime: 0
        });
      }
    });

    // Error handling
    socket.on('error' as SocketEvent, (data: { message: string }) => {
      console.error('Socket error:', data.message);
      set({ error: data.message });
    });

    // User events (for notifications)
    socket.on('user_joined', (data: { userName: string; userCount: number }) => {
      console.log(`User joined: ${data.userName} (${data.userCount} users)`);
    });

    socket.on('user_left', (data: { userName: string; userCount: number }) => {
      console.log(`User left: ${data.userName} (${data.userCount} users)`);
    });

    set({ socket });
  },

  // Disconnect from server
  disconnect: () => {
    const socket = get().socket;
    if (socket) {
      socket.disconnect();
      set({ socket: null, isConnected: false, room: null });
    }
  },

  // Skip current song
  skipSong: () => {
    const { socket, room } = get();
    if (socket && room) {
      socket.emit('skip_song' as SocketEvent, { roomId: room.id });
    }
  },

  // Remove song from queue
  removeSong: (songId: string) => {
    const { socket, room } = get();
    if (socket && room) {
      socket.emit('remove_song' as SocketEvent, { roomId: room.id, songId });
    }
  },

  // Reorder queue
  reorderQueue: (songIds: string[]) => {
    const { socket, room } = get();
    if (socket && room) {
      socket.emit('reorder_queue' as SocketEvent, { roomId: room.id, songIds });
    }
  },

  // Update room settings
  updateSettings: (settings: Partial<RoomSettings>) => {
    const { socket, room } = get();
    if (socket && room) {
      socket.emit('update_settings' as SocketEvent, { roomId: room.id, settings });
    }
  },

  // Called when song ends (from YouTube player)
  onSongEnded: () => {
    const { socket, room } = get();
    if (socket && room) {
      socket.emit('song_ended' as SocketEvent, { roomId: room.id });
    }
  },

  // Sync player state for multi-screen
  syncPlayerState: (state: 'playing' | 'paused', currentTime: number) => {
    const { socket, room } = get();
    if (socket && room) {
      socket.emit('player_state' as SocketEvent, { 
        roomId: room.id, 
        state, 
        currentTime 
      });
    }
    set({ isPlaying: state === 'playing', currentTime });
  },

  // Internal setters
  setRoom: (room: Room) => set({ room }),
  setError: (error: string | null) => set({ error }),
  updateQueue: (queue: Song[], currentSong: Song | null) => {
    const room = get().room;
    if (room) {
      set({ room: { ...room, queue, currentSong } });
    }
  },
  updateCurrentSong: (song: Song | null) => {
    const room = get().room;
    if (room) {
      set({ room: { ...room, currentSong: song } });
    }
  },
}));
