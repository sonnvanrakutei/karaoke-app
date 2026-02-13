'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Mic, Plus, ArrowRight } from 'lucide-react';

/**
 * Host Home Page
 * - Tạo phòng mới
 * - Hoặc vào phòng đã có (với host token)
 */
export default function HostHomePage() {
  const router = useRouter();
  const [roomName, setRoomName] = useState('');
  const [existingRoomId, setExistingRoomId] = useState('');
  const [hostToken, setHostToken] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const [error, setError] = useState('');

  // Tạo phòng mới
  const handleCreateRoom = async () => {
    if (!roomName.trim()) {
      setError('Vui lòng nhập tên phòng');
      return;
    }

    setIsCreating(true);
    setError('');

    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'}/api/rooms`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ name: roomName.trim() }),
      });

      const data = await response.json();

      if (!data.success) {
        throw new Error(data.error?.message || 'Failed to create room');
      }

      // Lưu host token vào localStorage
      localStorage.setItem(`host_token_${data.data.room.id}`, data.data.room.hostToken);

      // Redirect to room
      router.push(`/room/${data.data.room.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tạo phòng');
    } finally {
      setIsCreating(false);
    }
  };

  // Vào phòng đã có
  const handleJoinExisting = () => {
    if (!existingRoomId.trim() || !hostToken.trim()) {
      setError('Vui lòng nhập Room ID và Host Token');
      return;
    }

    // Lưu host token
    localStorage.setItem(`host_token_${existingRoomId.trim()}`, hostToken.trim());

    // Redirect
    router.push(`/room/${existingRoomId.trim()}`);
  };

  return (
    <main className="min-h-screen flex items-center justify-center p-4">
      <div className="w-full max-w-md space-y-8">
        {/* Logo & Title */}
        <div className="text-center">
          <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-gradient-to-br from-primary-500 to-accent-500 mb-6">
            <Mic className="w-10 h-10 text-white" />
          </div>
          <h1 className="text-4xl font-bold gradient-text mb-2">
            Karaoke Host
          </h1>
          <p className="text-slate-400">
            Tạo phòng và điều khiển buổi hát karaoke của bạn
          </p>
        </div>

        {/* Error Message */}
        {error && (
          <div className="p-4 bg-red-500/20 border border-red-500/50 rounded-lg text-red-300 text-center">
            {error}
          </div>
        )}

        {/* Create New Room */}
        <div className="glass rounded-2xl p-6 space-y-4">
          <h2 className="text-xl font-semibold flex items-center gap-2">
            <Plus className="w-5 h-5 text-primary-400" />
            Tạo phòng mới
          </h2>
          
          <input
            type="text"
            placeholder="Tên phòng (vd: Phòng Karaoke 1)"
            value={roomName}
            onChange={(e) => setRoomName(e.target.value)}
            className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl focus:outline-none focus:border-primary-500 transition-colors"
            onKeyDown={(e) => e.key === 'Enter' && handleCreateRoom()}
          />
          
          <button
            onClick={handleCreateRoom}
            disabled={isCreating}
            className="w-full py-3 bg-gradient-to-r from-primary-500 to-accent-500 rounded-xl font-semibold hover:opacity-90 transition-opacity disabled:opacity-50 flex items-center justify-center gap-2"
          >
            {isCreating ? (
              <>
                <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                Đang tạo...
              </>
            ) : (
              <>
                Tạo phòng
                <ArrowRight className="w-5 h-5" />
              </>
            )}
          </button>
        </div>

        {/* Divider */}
        <div className="flex items-center gap-4">
          <div className="flex-1 h-px bg-white/10" />
          <span className="text-slate-500 text-sm">hoặc</span>
          <div className="flex-1 h-px bg-white/10" />
        </div>

        {/* Join Existing Room */}
        <div className="glass rounded-2xl p-6 space-y-4">
          <h2 className="text-xl font-semibold">
            Vào phòng đã có
          </h2>
          
          <input
            type="text"
            placeholder="Room ID"
            value={existingRoomId}
            onChange={(e) => setExistingRoomId(e.target.value)}
            className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl focus:outline-none focus:border-primary-500 transition-colors"
          />
          
          <input
            type="password"
            placeholder="Host Token"
            value={hostToken}
            onChange={(e) => setHostToken(e.target.value)}
            className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl focus:outline-none focus:border-primary-500 transition-colors"
          />
          
          <button
            onClick={handleJoinExisting}
            className="w-full py-3 border border-white/20 rounded-xl font-semibold hover:bg-white/5 transition-colors"
          >
            Vào phòng
          </button>
        </div>
      </div>
    </main>
  );
}
