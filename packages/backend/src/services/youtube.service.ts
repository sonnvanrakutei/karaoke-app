// ============================================
// KARAOKE APP - YOUTUBE SERVICE
// YouTube Data API v3 integration
// ============================================

import { logger } from '../utils/logger.js';
import { AppError } from '../middleware/errorHandler.js';

interface YouTubeSearchResult {
  videoId: string;
  title: string;
  thumbnail: string;
  channelTitle: string;
  duration?: string;
  durationSeconds?: number;
  viewCount?: string;
  publishedAt?: string;
}

interface YouTubeVideoDetails {
  videoId: string;
  title: string;
  thumbnail: string;
  duration: number;
  channelTitle: string;
  viewCount: string;
}

// Cache for search results to reduce API calls
const searchCache = new Map<string, { results: YouTubeSearchResult[]; timestamp: number }>();
const CACHE_TTL = 5 * 60 * 1000; // 5 minutes

export class YouTubeService {
  private baseUrl = 'https://www.googleapis.com/youtube/v3';

  /**
   * Get API key (lazy load để đảm bảo env đã được load)
   */
  private get apiKey(): string {
    return process.env.YOUTUBE_API_KEY || '';
  }

  /**
   * Check if API key is configured
   */
  private checkApiKey(): boolean {
    const key = this.apiKey;
    if (!key) {
      logger.warn('⚠️ YouTube API key not configured. Using mock data.');
      return false;
    }
    return true;
  }

  /**
   * Parse ISO 8601 duration to seconds
   * Example: PT4M13S -> 253 seconds
   */
  private parseDuration(duration: string): number {
    const match = duration.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
    if (!match) return 0;

    const hours = parseInt(match[1] || '0', 10);
    const minutes = parseInt(match[2] || '0', 10);
    const seconds = parseInt(match[3] || '0', 10);

    return hours * 3600 + minutes * 60 + seconds;
  }

  /**
   * Format duration for display
   */
  private formatDuration(seconds: number): string {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  }

  /**
   * Search videos on YouTube
   * Tự động thêm keyword "karaoke" để tìm các video karaoke
   */
  async searchVideos(query: string, maxResults: number = 10): Promise<YouTubeSearchResult[]> {
    // Check cache first
    const cacheKey = `${query}-${maxResults}`;
    const cached = searchCache.get(cacheKey);
    if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
      logger.debug(`Cache hit for search: ${query}`);
      return cached.results;
    }

    // If no API key, return mock data
    if (!this.checkApiKey()) {
      return this.getMockSearchResults(query);
    }

    try {
      // Tự động thêm "karaoke" nếu chưa có trong query
      const searchQuery = query.toLowerCase().includes('karaoke') 
        ? query 
        : `${query} karaoke`;
      
      logger.info(`🔍 Searching YouTube for: "${searchQuery}"`);

      // Search for videos
      const searchUrl = new URL(`${this.baseUrl}/search`);
      searchUrl.searchParams.append('part', 'snippet');
      searchUrl.searchParams.append('q', searchQuery);
      searchUrl.searchParams.append('type', 'video');
      searchUrl.searchParams.append('maxResults', maxResults.toString());
      searchUrl.searchParams.append('videoEmbeddable', 'true');
      searchUrl.searchParams.append('videoCategoryId', '10'); // Music category
      searchUrl.searchParams.append('key', this.apiKey);

      const searchResponse = await fetch(searchUrl.toString());
      
      if (!searchResponse.ok) {
        const error = await searchResponse.json();
        logger.error('YouTube API error:', error);
        throw new AppError('YouTube API error', 500);
      }

      const searchData = await searchResponse.json() as {
        items: Array<{
          id: { videoId: string };
          snippet: {
            title: string;
            thumbnails: { high: { url: string } };
            channelTitle: string;
            publishedAt: string;
          };
        }>;
      };
      const videoIds = searchData.items.map((item) => item.id.videoId).join(',');

      // Get video details (for duration)
      const detailsUrl = new URL(`${this.baseUrl}/videos`);
      detailsUrl.searchParams.append('part', 'contentDetails,statistics');
      detailsUrl.searchParams.append('id', videoIds);
      detailsUrl.searchParams.append('key', this.apiKey);

      const detailsResponse = await fetch(detailsUrl.toString());
      const detailsData = await detailsResponse.json() as {
        items?: Array<{
          id: string;
          contentDetails?: { duration: string };
          statistics?: { viewCount: string };
        }>;
      };

      // Create a map of video details
      const detailsMap = new Map<string, { duration: string; viewCount: string }>();
      for (const item of detailsData.items || []) {
        detailsMap.set(item.id, {
          duration: item.contentDetails?.duration || 'PT0S',
          viewCount: item.statistics?.viewCount || '0'
        });
      }

      // Combine search results with details
      const results: YouTubeSearchResult[] = searchData.items.map(
        (item) => {
          const details = detailsMap.get(item.id.videoId);
          const durationSeconds = details ? this.parseDuration(details.duration) : 0;
          
          return {
            videoId: item.id.videoId,
            title: item.snippet.title,
            thumbnail: item.snippet.thumbnails.high?.url || '',
            channelTitle: item.snippet.channelTitle,
            duration: this.formatDuration(durationSeconds),
            durationSeconds,
            viewCount: details?.viewCount || '0',
            publishedAt: item.snippet.publishedAt
          };
        }
      );

      // Cache the results
      searchCache.set(cacheKey, { results, timestamp: Date.now() });
      
      logger.debug(`YouTube search completed: ${results.length} results for "${query}"`);
      return results;
    } catch (error) {
      logger.error('YouTube search error:', error);
      throw new AppError('Failed to search YouTube', 500);
    }
  }

  /**
   * Get video details by ID
   */
  async getVideoDetails(videoId: string): Promise<YouTubeVideoDetails | null> {
    if (!this.checkApiKey()) {
      return this.getMockVideoDetails(videoId);
    }

    try {
      const url = new URL(`${this.baseUrl}/videos`);
      url.searchParams.append('part', 'snippet,contentDetails,statistics');
      url.searchParams.append('id', videoId);
      url.searchParams.append('key', this.apiKey);

      const response = await fetch(url.toString());
      const data = await response.json() as {
        items?: Array<{
          id: string;
          snippet: {
            title: string;
            thumbnails: { high?: { url: string } };
            channelTitle: string;
          };
          contentDetails: { duration: string };
          statistics?: { viewCount: string };
        }>;
      };

      if (!data.items || data.items.length === 0) {
        return null;
      }

      const item = data.items[0];
      const durationSeconds = this.parseDuration(item.contentDetails.duration);

      return {
        videoId: item.id,
        title: item.snippet.title,
        thumbnail: item.snippet.thumbnails.high?.url || '',
        duration: durationSeconds,
        channelTitle: item.snippet.channelTitle,
        viewCount: item.statistics?.viewCount || '0'
      };
    } catch (error) {
      logger.error('Get video details error:', error);
      return null;
    }
  }

  /**
   * Mock search results for development without API key
   */
  private getMockSearchResults(query: string): YouTubeSearchResult[] {
    logger.debug(`Returning mock results for: ${query}`);
    
    const mockSongs = [
      {
        videoId: 'dQw4w9WgXcQ',
        title: `${query} - Karaoke Version`,
        thumbnail: 'https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg',
        channelTitle: 'Karaoke Channel',
        duration: '3:33',
        durationSeconds: 213,
        viewCount: '1000000'
      },
      {
        videoId: '9bZkp7q19f0',
        title: `${query} - Sing Along`,
        thumbnail: 'https://i.ytimg.com/vi/9bZkp7q19f0/hqdefault.jpg',
        channelTitle: 'Karaoke King',
        duration: '4:15',
        durationSeconds: 255,
        viewCount: '500000'
      },
      {
        videoId: 'kJQP7kiw5Fk',
        title: `${query} - Acoustic Karaoke`,
        thumbnail: 'https://i.ytimg.com/vi/kJQP7kiw5Fk/hqdefault.jpg',
        channelTitle: 'Acoustic Karaoke',
        duration: '3:45',
        durationSeconds: 225,
        viewCount: '750000'
      },
      {
        videoId: 'RgKAFK5djSk',
        title: `${query} - Instrumental`,
        thumbnail: 'https://i.ytimg.com/vi/RgKAFK5djSk/hqdefault.jpg',
        channelTitle: 'Instrumental Hub',
        duration: '4:30',
        durationSeconds: 270,
        viewCount: '2000000'
      },
      {
        videoId: 'JGwWNGJdvx8',
        title: `${query} - Piano Karaoke`,
        thumbnail: 'https://i.ytimg.com/vi/JGwWNGJdvx8/hqdefault.jpg',
        channelTitle: 'Piano Karaoke',
        duration: '3:55',
        durationSeconds: 235,
        viewCount: '300000'
      }
    ];

    return mockSongs;
  }

  /**
   * Mock video details for development
   */
  private getMockVideoDetails(videoId: string): YouTubeVideoDetails {
    return {
      videoId,
      title: 'Mock Video - Karaoke Version',
      thumbnail: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
      duration: 240,
      channelTitle: 'Mock Channel',
      viewCount: '100000'
    };
  }

  /**
   * Clear search cache
   */
  clearCache(): void {
    searchCache.clear();
    logger.debug('YouTube search cache cleared');
  }
}

// Export singleton instance
export const youtubeService = new YouTubeService();
