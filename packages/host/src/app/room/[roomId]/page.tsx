'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft, Loader2 } from 'lucide-react';
import { useHostStore } from '@/store/hostStore';
import YouTubePlayer from '@/components/YouTubePlayer';
import Queue from '@/components/Queue';
import NowPlaying from '@/components/NowPlaying';
import RoomInfo from '@/components/RoomInfo';

export default function HostRoomPage() {
  const params = useParams();
  const router = useRouter();
  const roomId = params.roomId as string;
  
  const { 
    room, 
    isConnected, 
    isConnecting, 
    error,
    connect, 
    disconnect,
    skipSong,
    removeSong,
    reorderQueue,
    onSongEnded,
    syncPlayerState
  } = useHostStore();

  const [qrCode, setQrCode] = useState<string>('');

  useEffect(() => {
    const hostToken = localStorage.getItem(`host_token_${roomId}`);
    
    if (!hostToken) {
      router.push('/');
      return;
    }

    connect(roomId, hostToken);
    
    // Generate QR code URL
    const joinUrl = `http://localhost:3002/join/${roomId}`;
    setQrCode(`https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${encodeURIComponent(joinUrl)}`);

    return () => {
      disconnect();
    };
  }, [roomId, connect, disconnect, router]);

  if (isConnecting) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="w-12 h-12 animate-spin text-primary-500 mx-auto mb-4" />
          <p className="text-slate-400">Đang kết nối...</p>
        </div>
      </div>
    );
  }

  if (error && !isConnected) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-red-500/20 flex items-center justify-center">
            <span className="text-2xl">❌</span>
          </div>
          <h2 className="text-xl font-semibold mb-2">Không thể kết nối</h2>
          <p className="text-slate-400 mb-4">{error}</p>
          <button onClick={() => router.push('/')} className="px-4 py-2 bg-primary-500 rounded-lg">
            Quay lại
          </button>
        </div>
      </div>
    );
  }

  if (!room) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-12 h-12 animate-spin text-primary-500" />
      </div>
    );
  }

  return (
    <div className="min-h-screen p-4 lg:p-6">
      <header className="flex items-center gap-4 mb-6">
        <button onClick={() => router.push('/')} className="p-2 rounded-lg hover:bg-white/10">
          <ArrowLeft className="w-6 h-6" />
        </button>
        <div>
          <h1 className="text-2xl font-bold">{room.name}</h1>
          <p className="text-sm text-slate-400">Host Control Panel</p>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <span className={`w-2 h-2 rounded-full ${isConnected ? 'bg-green-500' : 'bg-red-500'}`} />
          <span className="text-sm text-slate-400">{isConnected ? 'Đã kết nối' : 'Mất kết nối'}</span>
        </div>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <YouTubePlayer
            videoId={room.currentSong?.videoId || null}
            songTitle={room.currentSong?.title}
            orderedBy={room.currentSong?.orderedBy}
            onEnded={onSongEnded}
            onStateChange={syncPlayerState}
            onSkip={skipSong}
            autoPlay={true}
          />
          <NowPlaying song={room.currentSong} />
        </div>
        <div className="space-y-6">
          <RoomInfo room={room} qrCode={qrCode} />
          <div className="glass rounded-xl p-4">
            <Queue queue={room.queue} onRemove={removeSong} onReorder={reorderQueue} />
          </div>
        </div>
      </div>
    </div>
  );
}
