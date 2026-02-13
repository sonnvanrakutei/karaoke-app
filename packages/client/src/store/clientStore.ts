import { create } from 'zustand';
import { io, Socket } from 'socket.io-client';
import type { Room, Song, SocketEvent, YouTubeSearchResult } from '@/types';

interface ClientState {
  socket: Socket | null;
  isConnected: boolean;
  room: Room | null;
  userName: string;
  error: string | null;
  searchResults: YouTubeSearchResult[];
  isSearching: boolean;

  connect: (roomId: string, userName: string) => void;
  disconnect: () => void;
  setUserName: (name: string) => void;
  addSong: (song: YouTubeSearchResult) => void;
  voteSong: (songId: string) => void;
  searchSongs: (query: string) => Promise<void>;
  clearSearch: () => void;
  setError: (error: string | null) => void;
}

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';

export const useClientStore = create<ClientState>((set, get) => ({
  socket: null,
  isConnected: false,
  room: null,
  userName: '',
  error: null,
  searchResults: [],
  isSearching: false,

  connect: (roomId: string, userName: string) => {
    const existing = get().socket;
    if (existing?.connected) existing.disconnect();

    set({ userName, error: null });

    const socket = io(API_URL, {
      transports: ['websocket', 'polling'],
      reconnection: true,
    });

    socket.on('connect', () => {
      socket.emit('join_room' as SocketEvent, { roomId, userName });
    });

    socket.on('disconnect', () => set({ isConnected: false }));

    socket.on('room_update' as SocketEvent, (data: { room: Room }) => {
      set({ room: data.room, isConnected: true });
    });

    socket.on('queue_update' as SocketEvent, (data: { queue: Song[]; currentSong: Song | null }) => {
      const room = get().room;
      if (room) set({ room: { ...room, queue: data.queue, currentSong: data.currentSong } });
    });

    socket.on('current_song_update' as SocketEvent, (data: { song: Song | null }) => {
      const room = get().room;
      if (room) set({ room: { ...room, currentSong: data.song } });
    });

    socket.on('error' as SocketEvent, (data: { message: string }) => {
      set({ error: data.message });
    });

    set({ socket });
  },

  disconnect: () => {
    const socket = get().socket;
    if (socket) {
      socket.disconnect();
      set({ socket: null, isConnected: false, room: null });
    }
  },

  setUserName: (name: string) => set({ userName: name }),

  addSong: (song: YouTubeSearchResult) => {
    const { socket, room, userName } = get();
    if (!socket || !room || !userName) {
      set({ error: 'Vui lòng nhập tên của bạn' });
      return;
    }

    socket.emit('add_song' as SocketEvent, {
      roomId: room.id,
      videoId: song.videoId,
      title: song.title,
      thumbnail: song.thumbnail,
      duration: song.durationSeconds || 0,
      orderedBy: userName,
    });

    set({ searchResults: [] });
  },

  voteSong: (songId: string) => {
    const { socket, room, userName } = get();
    if (!socket || !room || !userName) return;

    socket.emit('vote_song' as SocketEvent, {
      roomId: room.id,
      songId,
      userName,
    });
  },

  searchSongs: async (query: string) => {
    if (!query.trim()) {
      set({ searchResults: [] });
      return;
    }

    set({ isSearching: true });
    try {
      const response = await fetch(`${API_URL}/api/youtube/search?q=${encodeURIComponent(query)}`);
      const data = await response.json();
      if (data.success) {
        set({ searchResults: data.data.results });
      }
    } catch (err) {
      console.error('Search error:', err);
    } finally {
      set({ isSearching: false });
    }
  },

  clearSearch: () => set({ searchResults: [] }),
  setError: (error: string | null) => set({ error }),
}));
