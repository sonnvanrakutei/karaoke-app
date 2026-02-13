'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { Loader2, ArrowLeft, User, AlertCircle } from 'lucide-react';
import { useClientStore } from '@/store/clientStore';
import SearchSongs from '@/components/SearchSongs';
import QueueView from '@/components/QueueView';

export default function JoinRoomPage() {
  const params = useParams();
  const router = useRouter();
  const roomId = params.roomId as string;

  const { room, isConnected, userName, error, connect, disconnect, setUserName, setError } = useClientStore();
  const [inputName, setInputName] = useState('');
  const [hasJoined, setHasJoined] = useState(false);

  useEffect(() => {
    // Check for saved username
    const saved = localStorage.getItem('karaoke_username');
    if (saved) {
      setInputName(saved);
    }

    return () => disconnect();
  }, [disconnect]);

  const handleJoin = () => {
    if (!inputName.trim()) {
      setError('Vui lòng nhập tên của bạn');
      return;
    }

    localStorage.setItem('karaoke_username', inputName.trim());
    setUserName(inputName.trim());
    connect(roomId, inputName.trim());
    setHasJoined(true);
  };

  // Name input screen
  if (!hasJoined) {
    return (
      <main className="min-h-screen flex items-center justify-center p-4">
        <div className="w-full max-w-md space-y-6">
          <button
            onClick={() => router.push('/')}
            className="flex items-center gap-2 text-slate-400 hover:text-white"
          >
            <ArrowLeft className="w-4 h-4" />
            Quay lại
          </button>

          <div className="text-center">
            <h1 className="text-2xl font-bold mb-2">Tham gia phòng</h1>
            <p className="text-slate-400">Nhập tên để bắt đầu order bài hát</p>
          </div>

          {error && (
            <div className="flex items-center gap-2 p-3 bg-red-500/20 border border-red-500/50 rounded-lg text-red-300">
              <AlertCircle className="w-5 h-5 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="glass rounded-xl p-6 space-y-4">
            <div className="relative">
              <User className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
              <input
                type="text"
                placeholder="Tên của bạn"
                value={inputName}
                onChange={(e) => setInputName(e.target.value)}
                className="w-full pl-12 pr-4 py-3 bg-white/5 border border-white/10 rounded-xl focus:outline-none focus:border-primary-500"
                onKeyDown={(e) => e.key === 'Enter' && handleJoin()}
                autoFocus
              />
            </div>
            <button
              onClick={handleJoin}
              className="w-full py-3 bg-gradient-to-r from-primary-500 to-accent-500 rounded-xl font-semibold hover:opacity-90"
            >
              Vào phòng
            </button>
          </div>
        </div>
      </main>
    );
  }

  // Loading state
  if (!isConnected || !room) {
    return (
      <main className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="w-12 h-12 animate-spin text-primary-500 mx-auto mb-4" />
          <p className="text-slate-400">Đang kết nối...</p>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen pb-20">
      {/* Header */}
      <header className="sticky top-0 z-10 glass border-b border-white/10 px-4 py-3">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="font-bold text-lg">{room.name}</h1>
            <p className="text-xs text-slate-400">Xin chào, {userName}!</p>
          </div>
          <div className="flex items-center gap-2">
            <span className={`w-2 h-2 rounded-full ${isConnected ? 'bg-green-500' : 'bg-red-500'}`} />
            <span className="text-xs text-slate-400">{isConnected ? 'Online' : 'Offline'}</span>
          </div>
        </div>
      </header>

      {/* Error */}
      {error && (
        <div className="mx-4 mt-4 flex items-center gap-2 p-3 bg-red-500/20 border border-red-500/50 rounded-lg text-red-300">
          <AlertCircle className="w-5 h-5 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Content */}
      <div className="p-4 space-y-6">
        {/* Search */}
        <div className="glass rounded-xl p-4">
          <h2 className="text-lg font-semibold mb-3">🎵 Tìm bài hát</h2>
          <SearchSongs />
        </div>

        {/* Queue */}
        <QueueView />
      </div>
    </main>
  );
}
