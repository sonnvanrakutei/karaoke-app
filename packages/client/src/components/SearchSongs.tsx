'use client';

import { useState, useEffect, useCallback } from 'react';
import Image from 'next/image';
import { Search, Plus, Loader2, X } from 'lucide-react';
import { useClientStore } from '@/store/clientStore';
import type { YouTubeSearchResult } from '@/types';

export default function SearchSongs() {
  const [query, setQuery] = useState('');
  const { searchResults, isSearching, searchSongs, addSong, clearSearch } = useClientStore();

  // Debounced search
  const debouncedSearch = useCallback(() => {
    const timer = setTimeout(() => {
      if (query.length >= 2) searchSongs(query);
    }, 500);
    return () => clearTimeout(timer);
  }, [query, searchSongs]);

  useEffect(() => {
    return debouncedSearch();
  }, [debouncedSearch]);

  const handleSelect = (song: YouTubeSearchResult) => {
    addSong(song);
    setQuery('');
  };

  return (
    <div className="space-y-4">
      <div className="relative">
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
        <input
          type="text"
          placeholder="Tìm bài hát karaoke..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="w-full pl-12 pr-12 py-3 bg-white/5 border border-white/10 rounded-xl focus:outline-none focus:border-primary-500"
        />
        {query && (
          <button
            onClick={() => { setQuery(''); clearSearch(); }}
            className="absolute right-4 top-1/2 -translate-y-1/2 p-1 hover:bg-white/10 rounded-full"
          >
            <X className="w-4 h-4 text-slate-400" />
          </button>
        )}
      </div>

      {isSearching && (
        <div className="flex items-center justify-center py-8">
          <Loader2 className="w-8 h-8 animate-spin text-primary-500" />
        </div>
      )}

      {searchResults.length > 0 && (
        <div className="space-y-2 max-h-[400px] overflow-y-auto">
          {searchResults.map((song) => (
            <div
              key={song.videoId}
              className="flex items-center gap-3 p-3 rounded-xl bg-white/5 hover:bg-white/10 transition-colors group"
            >
              <div className="relative w-20 h-14 rounded-lg overflow-hidden flex-shrink-0">
                <Image src={song.thumbnail} alt={song.title} fill className="object-cover" sizes="80px" />
                {song.duration && (
                  <span className="absolute bottom-1 right-1 px-1 bg-black/80 text-xs rounded">
                    {song.duration}
                  </span>
                )}
              </div>
              <div className="flex-1 min-w-0">
                <h4 className="font-medium text-sm line-clamp-2">{song.title}</h4>
                <p className="text-xs text-slate-400 mt-0.5">{song.channelTitle}</p>
              </div>
              <button
                onClick={() => handleSelect(song)}
                className="p-2 rounded-full bg-primary-500 text-white opacity-0 group-hover:opacity-100 transition-opacity"
              >
                <Plus className="w-5 h-5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
