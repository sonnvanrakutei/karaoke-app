"use client";

import {
	Maximize,
	Minimize,
	Pause,
	Play,
	SkipForward,
	Volume2,
	VolumeX,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

// ============ YOUTUBE IFRAME API TYPES ============
interface YTPlayer {
	playVideo: () => void;
	pauseVideo: () => void;
	stopVideo: () => void;
	loadVideoById: (videoId: string) => void;
	cueVideoById: (videoId: string) => void;
	getCurrentTime: () => number;
	getDuration: () => number;
	getPlayerState: () => number;
	mute: () => void;
	unMute: () => void;
	isMuted: () => boolean;
	setVolume: (volume: number) => void;
	getVolume: () => number;
	seekTo: (seconds: number, allowSeekAhead: boolean) => void;
	destroy: () => void;
}

interface YTPlayerEvent {
	target: YTPlayer;
	data: number;
}

interface YTPlayerOptions {
	height?: string | number;
	width?: string | number;
	videoId?: string;
	playerVars?: {
		autoplay?: 0 | 1;
		controls?: 0 | 1;
		disablekb?: 0 | 1;
		enablejsapi?: 0 | 1;
		fs?: 0 | 1;
		iv_load_policy?: 1 | 3;
		modestbranding?: 0 | 1;
		rel?: 0 | 1;
		origin?: string;
	};
	events?: {
		onReady?: (event: YTPlayerEvent) => void;
		onStateChange?: (event: YTPlayerEvent) => void;
		onError?: (event: YTPlayerEvent) => void;
	};
}

interface YTPlayerState {
	UNSTARTED: -1;
	ENDED: 0;
	PLAYING: 1;
	PAUSED: 2;
	BUFFERING: 3;
	CUED: 5;
}

interface YT {
	Player: new (
		element: HTMLElement | string,
		options: YTPlayerOptions,
	) => YTPlayer;
	PlayerState: YTPlayerState;
}

declare global {
	interface Window {
		YT?: YT;
		onYouTubeIframeAPIReady?: () => void;
	}
}

interface YouTubePlayerProps {
	videoId: string | null;
	songTitle?: string;
	orderedBy?: string;
	onEnded: () => void;
	onStateChange?: (state: "playing" | "paused", currentTime: number) => void;
	onSkip?: () => void;
	autoPlay?: boolean;
}

export default function YouTubePlayer({
	videoId,
	songTitle,
	orderedBy,
	onEnded,
	onStateChange,
	onSkip,
	autoPlay = true,
}: YouTubePlayerProps) {
	const playerRef = useRef<YTPlayer | null>(null);
	const containerRef = useRef<HTMLDivElement>(null);
	const wrapperRef = useRef<HTMLDivElement>(null);

	const [isReady, setIsReady] = useState(false);
	const [isPlaying, setIsPlaying] = useState(false);
	const [isMuted, setIsMuted] = useState(false);
	const [isFullscreen, setIsFullscreen] = useState(false);
	const [showControls, setShowControls] = useState(true);
	const [currentTime, setCurrentTime] = useState(0);
	const [duration, setDuration] = useState(0);

	const intervalRef = useRef<NodeJS.Timeout | null>(null);
	const hideControlsRef = useRef<NodeJS.Timeout | null>(null);

	// ============ PLAYER INITIALIZATION ============
	const initPlayer = useCallback(() => {
		if (!containerRef.current || playerRef.current) return;
		if (!window.YT?.Player) return;

		playerRef.current = new window.YT.Player(containerRef.current, {
			height: "100%",
			width: "100%",
			videoId: videoId || undefined,
			playerVars: {
				autoplay: autoPlay ? 1 : 0,
				controls: 0, // Ẩn controls mặc định của YouTube
				disablekb: 1, // Tắt keyboard controls
				enablejsapi: 1, // Bật JS API
				modestbranding: 1, // Ẩn logo YouTube
				rel: 0, // Không hiện video liên quan
				fs: 0, // Tắt nút fullscreen của YouTube (dùng custom)
				iv_load_policy: 3, // Ẩn annotations
				origin: window.location.origin,
			},
			events: {
				onReady: (event: YTPlayerEvent) => {
					setIsReady(true);
					setDuration(event.target.getDuration());
					if (autoPlay && videoId) event.target.playVideo();
				},
				onStateChange: (event: YTPlayerEvent) => {
					const state = event.data;

					// YouTube Player States: -1 (unstarted), 0 (ended), 1 (playing), 2 (paused), 3 (buffering), 5 (cued)
					if (state === 1) {
						// PLAYING
						setIsPlaying(true);
						setDuration(event.target.getDuration());
						onStateChange?.("playing", event.target.getCurrentTime());
						if (intervalRef.current) clearInterval(intervalRef.current);
						intervalRef.current = setInterval(() => {
							if (playerRef.current)
								setCurrentTime(playerRef.current.getCurrentTime());
						}, 500);
					} else if (state === 2) {
						// PAUSED
						setIsPlaying(false);
						onStateChange?.("paused", event.target.getCurrentTime());
						if (intervalRef.current) clearInterval(intervalRef.current);
					} else if (state === 0) {
						// ENDED
						setIsPlaying(false);
						if (intervalRef.current) clearInterval(intervalRef.current);
						onEnded();
					}
				},
			},
		});
	}, [videoId, autoPlay, onEnded, onStateChange]);

	// Load YouTube IFrame API
	useEffect(() => {
		// Nếu YT API đã load, khởi tạo player ngay
		if (window.YT?.Player) {
			initPlayer();
			return;
		}

		// Nếu chưa có script, thêm vào
		const existingScript = document.querySelector(
			'script[src="https://www.youtube.com/iframe_api"]',
		);
		if (!existingScript) {
			const tag = document.createElement("script");
			tag.src = "https://www.youtube.com/iframe_api";
			document.head.appendChild(tag);
		}

		// Callback khi API ready
		window.onYouTubeIframeAPIReady = initPlayer;

		return () => {
			if (intervalRef.current) clearInterval(intervalRef.current);
		};
	}, [initPlayer]);

	// Load new video when videoId changes
	useEffect(() => {
		if (playerRef.current && isReady && videoId) {
			playerRef.current.loadVideoById(videoId);
			setCurrentTime(0);
		}
	}, [videoId, isReady]);

	// Cleanup
	useEffect(() => {
		return () => {
			if (intervalRef.current) clearInterval(intervalRef.current);
			if (hideControlsRef.current) clearTimeout(hideControlsRef.current);
			if (playerRef.current) {
				playerRef.current.destroy();
				playerRef.current = null;
			}
		};
	}, []);

	// ============ FULLSCREEN HANDLING ============
	useEffect(() => {
		const handleFullscreenChange = () => {
			const isFS = !!document.fullscreenElement;
			setIsFullscreen(isFS);
			setShowControls(true);
		};

		const handleKeyDown = (e: KeyboardEvent) => {
			if (e.key === "Escape" && isFullscreen) {
				document.exitFullscreen();
			}
			// Spacebar to play/pause
			if (e.key === " " && isFullscreen) {
				e.preventDefault();
				handlePlayPause();
			}
			// F key to toggle fullscreen
			if (e.key === "f" || e.key === "F") {
				handleFullscreen();
			}
		};

		document.addEventListener("fullscreenchange", handleFullscreenChange);
		document.addEventListener("keydown", handleKeyDown);

		return () => {
			document.removeEventListener("fullscreenchange", handleFullscreenChange);
			document.removeEventListener("keydown", handleKeyDown);
		};
	}, [isFullscreen]);

	// Auto-hide controls in fullscreen
	useEffect(() => {
		if (isFullscreen && isPlaying) {
			hideControlsRef.current = setTimeout(() => setShowControls(false), 3000);
		}
		return () => {
			if (hideControlsRef.current) clearTimeout(hideControlsRef.current);
		};
	}, [isFullscreen, isPlaying, showControls]);

	const handleMouseMove = () => {
		setShowControls(true);
		if (hideControlsRef.current) clearTimeout(hideControlsRef.current);
		if (isFullscreen && isPlaying) {
			hideControlsRef.current = setTimeout(() => setShowControls(false), 3000);
		}
	};

	// ============ PLAYER CONTROLS ============
	const handlePlayPause = () => {
		if (!playerRef.current) return;
		isPlaying ? playerRef.current.pauseVideo() : playerRef.current.playVideo();
	};

	const handleMuteToggle = () => {
		if (!playerRef.current) return;
		isMuted ? playerRef.current.unMute() : playerRef.current.mute();
		setIsMuted(!isMuted);
	};

	const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
		if (!playerRef.current) return;
		const newTime = parseFloat(e.target.value);
		playerRef.current.seekTo(newTime, true);
		setCurrentTime(newTime);
	};

	const handleFullscreen = async () => {
		if (!wrapperRef.current) return;

		try {
			if (!document.fullscreenElement) {
				await wrapperRef.current.requestFullscreen();
			} else {
				await document.exitFullscreen();
			}
		} catch (err) {
			console.error("Fullscreen error:", err);
		}
	};

	const formatTime = (seconds: number): string => {
		const mins = Math.floor(seconds / 60);
		const secs = Math.floor(seconds % 60);
		return `${mins}:${secs.toString().padStart(2, "0")}`;
	};

	// ============ RENDER ============
	return (
		<div
			ref={wrapperRef}
			className={`relative ${isFullscreen ? "fixed inset-0 z-50 bg-black" : "w-full"}`}
			onMouseMove={handleMouseMove}
			onDoubleClick={handleFullscreen}
		>
			{/* Video Container */}
			<div
				className={`bg-black overflow-hidden ${isFullscreen ? "w-full h-full" : "youtube-container rounded-xl"}`}
			>
				{videoId ? (
					<div ref={containerRef} className="absolute inset-0" />
				) : (
					<div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-slate-800 to-slate-900">
						<div className="text-center">
							<div className="w-24 h-24 mx-auto mb-4 rounded-full bg-white/5 flex items-center justify-center">
								<Play className="w-12 h-12 text-white/30" />
							</div>
							<p className="text-slate-400 text-lg">Chưa có bài hát</p>
							<p className="text-slate-500 text-sm mt-1">
								Bài hát sẽ tự động phát khi có người order
							</p>
						</div>
					</div>
				)}
			</div>

			{/* ============ FULLSCREEN OVERLAY ============ */}
			{isFullscreen && videoId && (
				<>
					{/* Top info bar */}
					<div
						className={`absolute top-0 left-0 right-0 p-6 bg-gradient-to-b from-black/80 to-transparent
            transition-opacity duration-300 ${showControls ? "opacity-100" : "opacity-0"}`}
					>
						<div className="flex items-center justify-between">
							<div>
								<p className="text-primary-400 text-sm font-medium">
									🎤 ĐANG PHÁT
								</p>
								<h2 className="text-white text-2xl font-bold mt-1 line-clamp-1">
									{songTitle || "Karaoke"}
								</h2>
								{orderedBy && (
									<p className="text-white/60 text-sm mt-1">
										Người hát: {orderedBy}
									</p>
								)}
							</div>
							<div className="text-right">
								<p className="text-white/40 text-xs">
									Nhấn ESC hoặc F để thoát
								</p>
								<p className="text-white/40 text-xs">Double-click để toggle</p>
							</div>
						</div>
					</div>

					{/* Bottom controls */}
					<div
						className={`absolute bottom-0 left-0 right-0 p-6 bg-gradient-to-t from-black/90 to-transparent
            transition-opacity duration-300 ${showControls ? "opacity-100" : "opacity-0"}`}
					>
						{/* Progress bar */}
						<div className="flex items-center gap-4 mb-4">
							<span className="text-white text-sm w-14 text-right font-mono">
								{formatTime(currentTime)}
							</span>
							<input
								type="range"
								min={0}
								max={duration || 100}
								value={currentTime}
								onChange={handleSeek}
								className="flex-1 h-1.5 bg-white/20 rounded-full appearance-none cursor-pointer
                  hover:h-2 transition-all
                  [&::-webkit-slider-thumb]:appearance-none 
                  [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:h-4 
                  [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-primary-500
                  [&::-webkit-slider-thumb]:cursor-pointer [&::-webkit-slider-thumb]:shadow-lg"
							/>
							<span className="text-white text-sm w-14 font-mono">
								{formatTime(duration)}
							</span>
						</div>

						{/* Control buttons */}
						<div className="flex items-center justify-center gap-6">
							<button
								onClick={handleMuteToggle}
								className="p-3 rounded-full bg-white/10 hover:bg-white/20 transition-colors"
							>
								{isMuted ? (
									<VolumeX className="w-6 h-6 text-white" />
								) : (
									<Volume2 className="w-6 h-6 text-white" />
								)}
							</button>

							<button
								onClick={handlePlayPause}
								className="p-5 rounded-full bg-white hover:scale-105 transition-transform"
							>
								{isPlaying ? (
									<Pause className="w-8 h-8 text-black" />
								) : (
									<Play className="w-8 h-8 text-black ml-1" />
								)}
							</button>

							<button
								onClick={onSkip}
								className="p-3 rounded-full bg-white/10 hover:bg-white/20 transition-colors"
							>
								<SkipForward className="w-6 h-6 text-white" />
							</button>

							<button
								onClick={handleFullscreen}
								className="p-3 rounded-full bg-white/10 hover:bg-white/20 transition-colors"
							>
								<Minimize className="w-6 h-6 text-white" />
							</button>
						</div>
					</div>
				</>
			)}

			{/* ============ NORMAL MODE CONTROLS ============ */}
			{!isFullscreen && videoId && (
				<div className="mt-4 glass rounded-xl p-4">
					{/* Progress bar */}
					<div className="flex items-center gap-3 mb-4">
						<span className="text-sm text-slate-400 w-12 text-right">
							{formatTime(currentTime)}
						</span>
						<input
							type="range"
							min={0}
							max={duration || 100}
							value={currentTime}
							onChange={handleSeek}
							className="flex-1 h-2 bg-white/10 rounded-full appearance-none cursor-pointer
                [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-4
                [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:rounded-full
                [&::-webkit-slider-thumb]:bg-primary-500 [&::-webkit-slider-thumb]:cursor-pointer"
						/>
						<span className="text-sm text-slate-400 w-12">
							{formatTime(duration)}
						</span>
					</div>

					{/* Control buttons */}
					<div className="flex items-center justify-center gap-4">
						<button
							onClick={handleMuteToggle}
							className="p-3 rounded-full bg-white/5 hover:bg-white/10 transition-colors"
						>
							{isMuted ? (
								<VolumeX className="w-6 h-6" />
							) : (
								<Volume2 className="w-6 h-6" />
							)}
						</button>

						<button
							onClick={handlePlayPause}
							className="p-4 rounded-full bg-gradient-to-r from-primary-500 to-accent-500 hover:scale-105 transition-transform"
						>
							{isPlaying ? (
								<Pause className="w-8 h-8" />
							) : (
								<Play className="w-8 h-8" />
							)}
						</button>

						<button
							onClick={onSkip}
							className="p-3 rounded-full bg-white/5 hover:bg-white/10 transition-colors"
						>
							<SkipForward className="w-6 h-6" />
						</button>

						<button
							onClick={handleFullscreen}
							className="p-3 rounded-full bg-white/5 hover:bg-white/10 transition-colors"
							title="Fullscreen (F)"
						>
							<Maximize className="w-6 h-6" />
						</button>
					</div>

					<p className="text-center text-xs text-slate-500 mt-3">
						Double-click video hoặc nhấn F để fullscreen
					</p>
				</div>
			)}
		</div>
	);
}
