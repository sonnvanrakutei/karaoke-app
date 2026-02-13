'use client';

import Image from 'next/image';
import { Music, User } from 'lucide-react';
import type { Song } from '@/types';

interface NowPlayingProps {
  song: Song | null;
}

export default function NowPlaying({ song }: NowPlayingProps) {
  if (!song) {
    return (
      <div className="glass rounded-xl p-6 text-center">
        <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-white/5 flex items-center justify-center">
          <Music className="w-8 h-8 text-slate-500" />
        </div>
        <p className="text-slate-400">Chưa có bài đang phát</p>
      </div>
    );
  }

  return (
    <div className="glass rounded-xl p-4">
      <div className="flex items-center gap-2 mb-3">
        <div className="flex gap-1">
          <span className="now-playing-bar w-1 h-4 bg-primary-500 rounded-full" />
          <span className="now-playing-bar w-1 h-4 bg-primary-500 rounded-full" />
          <span className="now-playing-bar w-1 h-4 bg-primary-500 rounded-full" />
        </div>
        <span className="text-sm font-medium text-primary-400">ĐANG PHÁT</span>
      </div>

      <div className="flex items-center gap-4">
        <div className="relative w-20 h-14 rounded-lg overflow-hidden flex-shrink-0">
          <Image
            src={song.thumbnail}
            alt={song.title}
            fill
            className="object-cover"
            sizes="80px"
          />
        </div>
        <div className="flex-1 min-w-0">
          <h3 className="font-semibold text-lg line-clamp-1">{song.title}</h3>
          <div className="flex items-center gap-2 text-sm text-slate-400 mt-1">
            <User className="w-4 h-4" />
            <span>{song.orderedBy}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
