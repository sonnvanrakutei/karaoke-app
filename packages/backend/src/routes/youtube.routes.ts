// ============================================
// KARAOKE APP - YOUTUBE ROUTES
// REST API endpoints for YouTube integration
// ============================================

import { Router, Request, Response } from 'express';
import rateLimit from 'express-rate-limit';
import { youtubeService } from '../services/youtube.service.js';
import { asyncHandler, AppError } from '../middleware/errorHandler.js';

const router = Router();

// Rate limit for YouTube search (tránh spam và tiết kiệm quota)
const searchLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 20, // 20 requests per minute per IP
  message: { 
    success: false,
    error: { message: 'Too many search requests, please try again later.' }
  }
});

/**
 * GET /api/youtube/search
 * Tìm kiếm video trên YouTube
 */
router.get('/search', searchLimiter, asyncHandler(async (req: Request, res: Response) => {
  const query = req.query.q as string;
  const maxResults = parseInt(req.query.maxResults as string) || 10;

  if (!query || query.trim().length === 0) {
    throw new AppError('Search query is required', 400, 'INVALID_QUERY');
  }

  if (query.length > 100) {
    throw new AppError('Search query too long', 400, 'QUERY_TOO_LONG');
  }

  const results = await youtubeService.searchVideos(query.trim(), maxResults);

  res.json({
    success: true,
    data: {
      results,
      query: query.trim(),
      total: results.length
    }
  });
}));

/**
 * GET /api/youtube/video/:videoId
 * Lấy thông tin chi tiết video
 */
router.get('/video/:videoId', asyncHandler(async (req: Request, res: Response) => {
  const { videoId } = req.params;

  if (!videoId || videoId.length !== 11) {
    throw new AppError('Invalid video ID', 400, 'INVALID_VIDEO_ID');
  }

  const details = await youtubeService.getVideoDetails(videoId);

  if (!details) {
    throw new AppError('Video not found', 404, 'VIDEO_NOT_FOUND');
  }

  res.json({
    success: true,
    data: details
  });
}));

export { router as youtubeRoutes };
