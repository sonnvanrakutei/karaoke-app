'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Mic, ArrowRight } from 'lucide-react';

export default function ClientHomePage() {
  const router = useRouter();
  const [roomId, setRoomId] = useState('');
  const [error, setError] = useState('');

  const handleJoin = async () => {
    if (!roomId.trim()) {
      setError('Vui lòng nhập mã phòng');
      return;
    }

    try {
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'}/api/rooms/${roomId.trim()}`
      );
      const data = await response.json();

      if (!data.success) {
        setError('Không tìm thấy phòng');
        return;
      }

      router.push(`/join/${roomId.trim()}`);
    } catch {
      setError('Không thể kết nối đến server');
    }
  };

  return (
    <main className="min-h-screen flex items-center justify-center p-4">
      <div className="w-full max-w-md space-y-8">
        <div className="text-center">
          <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-gradient-to-br from-primary-500 to-accent-500 mb-6">
            <Mic className="w-10 h-10 text-white" />
          </div>
          <h1 className="text-4xl font-bold gradient-text mb-2">Karaoke</h1>
          <p className="text-slate-400">Nhập mã phòng để tham gia và order bài hát</p>
        </div>

        {error && (
          <div className="p-4 bg-red-500/20 border border-red-500/50 rounded-lg text-red-300 text-center">
            {error}
          </div>
        )}

        <div className="glass rounded-2xl p-6 space-y-4">
          <input
            type="text"
            placeholder="Nhập mã phòng (vd: abc12345)"
            value={roomId}
            onChange={(e) => { setRoomId(e.target.value); setError(''); }}
            className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl focus:outline-none focus:border-primary-500 text-center text-xl tracking-widest uppercase"
            onKeyDown={(e) => e.key === 'Enter' && handleJoin()}
          />
          <button
            onClick={handleJoin}
            className="w-full py-3 bg-gradient-to-r from-primary-500 to-accent-500 rounded-xl font-semibold hover:opacity-90 flex items-center justify-center gap-2"
          >
            Vào phòng
            <ArrowRight className="w-5 h-5" />
          </button>
        </div>
      </div>
    </main>
  );
}
