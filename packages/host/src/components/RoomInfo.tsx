'use client';

import { useState } from 'react';
import { QrCode, Copy, Check, Settings, Users } from 'lucide-react';
import type { Room } from '@/types';

interface RoomInfoProps {
  room: Room;
  qrCode?: string;
}

export default function RoomInfo({ room, qrCode }: RoomInfoProps) {
  const [copied, setCopied] = useState(false);
  const joinUrl = `${typeof window !== 'undefined' ? window.location.origin.replace('3000', '3002') : ''}/join/${room.id}`;

  const handleCopy = async () => {
    await navigator.clipboard.writeText(joinUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="glass rounded-xl p-4 space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold">{room.name}</h2>
          <p className="text-sm text-slate-400">Room ID: {room.id}</p>
        </div>
        <div className="flex items-center gap-2">
          <span className={`w-2 h-2 rounded-full ${room.status === 'active' ? 'bg-green-500' : 'bg-yellow-500'}`} />
          <span className="text-sm text-slate-400 capitalize">{room.status}</span>
        </div>
      </div>

      {/* Join URL */}
      <div className="flex items-center gap-2 p-3 rounded-lg bg-white/5">
        <input
          type="text"
          value={joinUrl}
          readOnly
          className="flex-1 bg-transparent text-sm text-slate-300 outline-none"
        />
        <button
          onClick={handleCopy}
          className="p-2 rounded-lg hover:bg-white/10 transition-colors"
        >
          {copied ? <Check className="w-4 h-4 text-green-500" /> : <Copy className="w-4 h-4" />}
        </button>
      </div>

      {/* QR Code */}
      {qrCode && (
        <div className="flex justify-center">
          <div className="bg-white p-2 rounded-lg">
            <img src={qrCode} alt="QR Code" className="w-32 h-32" />
          </div>
        </div>
      )}

      {/* Settings summary */}
      <div className="grid grid-cols-2 gap-2 text-sm">
        <div className="flex items-center gap-2 text-slate-400">
          <Users className="w-4 h-4" />
          <span>Max {room.settings.maxSongsPerPerson} bài/người</span>
        </div>
        <div className="flex items-center gap-2 text-slate-400">
          <Settings className="w-4 h-4" />
          <span>{room.settings.autoPlayNext ? 'Auto play' : 'Manual'}</span>
        </div>
      </div>
    </div>
  );
}
