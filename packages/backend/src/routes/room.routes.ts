// ============================================
// KARAOKE APP - ROOM ROUTES
// REST API endpoints for room management
// ============================================

import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { roomService } from '../services/room.service.js';
import { asyncHandler, AppError } from '../middleware/errorHandler.js';
import { logger } from '../utils/logger.js';

const router = Router();

// ============ VALIDATION SCHEMAS ============

const createRoomSchema = z.object({
  name: z.string().min(1).max(100),
  settings: z.object({
    maxSongsPerPerson: z.number().min(1).max(10).optional(),
    autoPlayNext: z.boolean().optional(),
    allowVoting: z.boolean().optional(),
    votePriority: z.boolean().optional(),
    requireApproval: z.boolean().optional()
  }).optional()
});

const addSongSchema = z.object({
  videoId: z.string().min(1),
  title: z.string().min(1),
  thumbnail: z.string().url(),
  duration: z.number().min(0),
  orderedBy: z.string().min(1).max(50)
});

// ============ MIDDLEWARE ============

/**
 * Verify host token middleware
 */
async function verifyHost(req: Request, res: Response, next: () => void) {
  const roomId = req.params.roomId;
  const hostToken = req.headers['x-host-token'] as string;

  if (!hostToken) {
    throw new AppError('Host token required', 401, 'UNAUTHORIZED');
  }

  const isValid = await roomService.verifyHostToken(roomId, hostToken);
  if (!isValid) {
    throw new AppError('Invalid host token', 403, 'FORBIDDEN');
  }

  next();
}

// ============ ROUTES ============

/**
 * POST /api/rooms
 * Tạo phòng mới
 */
router.post('/', asyncHandler(async (req: Request, res: Response) => {
  const data = createRoomSchema.parse(req.body);
  const result = await roomService.createRoom(data);

  logger.info(`New room created: ${result.room.id}`);

  res.status(201).json({
    success: true,
    data: {
      room: result.room,
      qrCode: result.qrCode,
      joinUrl: `${process.env.CLIENT_URL || 'http://localhost:3002'}/join/${result.room.id}`
    }
  });
}));

/**
 * GET /api/rooms/:roomId
 * Lấy thông tin phòng (public)
 */
router.get('/:roomId', asyncHandler(async (req: Request, res: Response) => {
  const { roomId } = req.params;
  const room = await roomService.getPublicRoomInfo(roomId);

  if (!room) {
    throw new AppError('Room not found', 404, 'ROOM_NOT_FOUND');
  }

  res.json({
    success: true,
    data: room
  });
}));

/**
 * GET /api/rooms/:roomId/host
 * Lấy thông tin phòng cho host (cần token)
 */
router.get('/:roomId/host', asyncHandler(async (req: Request, res: Response) => {
  const { roomId } = req.params;
  const hostToken = req.headers['x-host-token'] as string;

  if (!hostToken) {
    throw new AppError('Host token required', 401);
  }

  const isValid = await roomService.verifyHostToken(roomId, hostToken);
  if (!isValid) {
    throw new AppError('Invalid host token', 403);
  }

  const room = await roomService.getRoomById(roomId);
  if (!room) {
    throw new AppError('Room not found', 404);
  }

  res.json({
    success: true,
    data: room
  });
}));

/**
 * POST /api/rooms/:roomId/songs
 * Thêm bài hát vào queue
 */
router.post('/:roomId/songs', asyncHandler(async (req: Request, res: Response) => {
  const { roomId } = req.params;
  const data = addSongSchema.parse(req.body);

  const room = await roomService.addSong({
    roomId,
    ...data
  });

  logger.info(`Song added to room ${roomId}: ${data.title}`);

  res.status(201).json({
    success: true,
    data: {
      queue: room.queue,
      currentSong: room.currentSong
    }
  });
}));

/**
 * DELETE /api/rooms/:roomId/songs/:songId
 * Xóa bài hát khỏi queue (cần host token)
 */
router.delete(
  '/:roomId/songs/:songId',
  asyncHandler(verifyHost),
  asyncHandler(async (req: Request, res: Response) => {
    const { roomId, songId } = req.params;
    const room = await roomService.removeSong(roomId, songId);

    res.json({
      success: true,
      data: {
        queue: room.queue
      }
    });
  })
);

/**
 * POST /api/rooms/:roomId/songs/:songId/vote
 * Vote cho bài hát
 */
router.post('/:roomId/songs/:songId/vote', asyncHandler(async (req: Request, res: Response) => {
  const { roomId, songId } = req.params;
  const { userName } = req.body;

  if (!userName) {
    throw new AppError('User name required', 400);
  }

  const room = await roomService.voteSong(roomId, songId, userName);

  res.json({
    success: true,
    data: {
      queue: room.queue
    }
  });
}));

/**
 * PUT /api/rooms/:roomId/queue/reorder
 * Sắp xếp lại queue (cần host token)
 */
router.put(
  '/:roomId/queue/reorder',
  asyncHandler(verifyHost),
  asyncHandler(async (req: Request, res: Response) => {
    const { roomId } = req.params;
    const { songIds } = req.body;

    if (!Array.isArray(songIds)) {
      throw new AppError('songIds must be an array', 400);
    }

    const room = await roomService.reorderQueue(roomId, songIds);

    res.json({
      success: true,
      data: {
        queue: room.queue
      }
    });
  })
);

/**
 * POST /api/rooms/:roomId/skip
 * Skip bài hiện tại (cần host token)
 */
router.post(
  '/:roomId/skip',
  asyncHandler(verifyHost),
  asyncHandler(async (req: Request, res: Response) => {
    const { roomId } = req.params;
    const room = await roomService.skipSong(roomId);

    res.json({
      success: true,
      data: {
        currentSong: room.currentSong,
        queue: room.queue
      }
    });
  })
);

/**
 * POST /api/rooms/:roomId/next
 * Phát bài tiếp theo (cần host token)
 */
router.post(
  '/:roomId/next',
  asyncHandler(verifyHost),
  asyncHandler(async (req: Request, res: Response) => {
    const { roomId } = req.params;
    const room = await roomService.playNextSong(roomId);

    res.json({
      success: true,
      data: {
        currentSong: room.currentSong,
        queue: room.queue
      }
    });
  })
);

/**
 * GET /api/rooms/:roomId/history
 * Lấy lịch sử bài hát
 */
router.get('/:roomId/history', asyncHandler(async (req: Request, res: Response) => {
  const { roomId } = req.params;
  const limit = parseInt(req.query.limit as string) || 50;
  
  const history = await roomService.getHistory(roomId, limit);

  res.json({
    success: true,
    data: history
  });
}));

/**
 * PATCH /api/rooms/:roomId/settings
 * Cập nhật settings (cần host token)
 */
router.patch(
  '/:roomId/settings',
  asyncHandler(verifyHost),
  asyncHandler(async (req: Request, res: Response) => {
    const { roomId } = req.params;
    const room = await roomService.updateSettings(roomId, req.body);

    res.json({
      success: true,
      data: {
        settings: room.settings
      }
    });
  })
);

/**
 * DELETE /api/rooms/:roomId
 * Đóng phòng (cần host token)
 */
router.delete(
  '/:roomId',
  asyncHandler(verifyHost),
  asyncHandler(async (req: Request, res: Response) => {
    const { roomId } = req.params;
    await roomService.closeRoom(roomId);

    res.json({
      success: true,
      message: 'Room closed'
    });
  })
);

export { router as roomRoutes };
