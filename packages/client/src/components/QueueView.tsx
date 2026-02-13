'use client';

import Image from 'next/image';
import { ThumbsUp, Music, User, Play } from 'lucide-react';
import { useClientStore } from '@/store/clientStore';
import type { Song } from '@/types';

export default function QueueView() {
  const { room, userName, voteSong } = useClientStore();

  if (!room) return null;

  const { currentSong, queue, settings } = room;

  const handleVote = (songId: string) => {
    if (!settings.allowVoting) return;
    voteSong(songId);
  };

  return (
    <div className="space-y-4">
      {/* Current Song */}
      {currentSong && (
        <div className="glass rounded-xl p-4">
          <div className="flex items-center gap-2 mb-3">
            <div className="flex gap-1">
              <span className="now-playing-bar w-1 h-4 bg-primary-500 rounded-full" />
              <span className="now-playing-bar w-1 h-4 bg-primary-500 rounded-full" />
              <span className="now-playing-bar w-1 h-4 bg-primary-500 rounded-full" />
            </div>
            <span className="text-sm font-medium text-primary-400">ĐANG PHÁT</span>
          </div>
          <div className="flex items-center gap-3">
            <div className="relative w-16 h-12 rounded-lg overflow-hidden flex-shrink-0">
              <Image src={currentSong.thumbnail} alt={currentSong.title} fill className="object-cover" sizes="64px" />
              <div className="absolute inset-0 flex items-center justify-center bg-black/50">
                <Play className="w-6 h-6 text-white" fill="white" />
              </div>
            </div>
            <div className="flex-1 min-w-0">
              <h4 className="font-medium line-clamp-1">{currentSong.title}</h4>
              <div className="flex items-center gap-2 text-xs text-slate-400 mt-0.5">
                <User className="w-3 h-3" />
                <span>{currentSong.orderedBy}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Queue */}
      <div>
        <h3 className="text-lg font-semibold mb-3">Hàng chờ ({queue.length} bài)</h3>
        {queue.length === 0 ? (
          <div className="text-center py-8 text-slate-400">
            <Music className="w-12 h-12 mx-auto mb-2 opacity-50" />
            <p>Chưa có bài nào trong hàng chờ</p>
            <p className="text-sm mt-1">Tìm và thêm bài hát ở trên!</p>
          </div>
        ) : (
          <div className="space-y-2">
            {queue.map((song: Song, index: number) => (
              <div
                key={song.id}
                className="flex items-center gap-3 p-3 rounded-xl bg-white/5 hover:bg-white/10 transition-colors"
              >
                <span className="w-6 text-center text-slate-500 font-medium">{index + 1}</span>
                <div className="relative w-14 h-10 rounded-lg overflow-hidden flex-shrink-0">
                  <Image src={song.thumbnail} alt={song.title} fill className="object-cover" sizes="56px" />
                </div>
                <div className="flex-1 min-w-0">
                  <h4 className="font-medium text-sm line-clamp-1">{song.title}</h4>
                  <div className="flex items-center gap-2 text-xs text-slate-400 mt-0.5">
                    <User className="w-3 h-3" />
                    <span>{song.orderedBy}</span>
                  </div>
                </div>
                {settings.allowVoting && (
                  <button
                    onClick={() => handleVote(song.id)}
                    className={`flex items-center gap-1 px-2 py-1 rounded-full transition-colors ${
                      song.votedBy.includes(userName)
                        ? 'bg-primary-500 text-white'
                        : 'bg-white/10 hover:bg-white/20'
                    }`}
                  >
                    <ThumbsUp className="w-3 h-3" />
                    <span className="text-xs font-medium">{song.votes}</span>
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
