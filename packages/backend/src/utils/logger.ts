// ============================================
// KARAOKE APP - LOGGER UTILITY
// Simple logger with timestamps and colors
// ============================================

const colors = {
  reset: '\x1b[0m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m'
};

function getTimestamp(): string {
  return new Date().toISOString();
}

export const logger = {
  info: (message: string, ...args: unknown[]) => {
    console.log(`${colors.cyan}[${getTimestamp()}] INFO:${colors.reset}`, message, ...args);
  },
  
  warn: (message: string, ...args: unknown[]) => {
    console.warn(`${colors.yellow}[${getTimestamp()}] WARN:${colors.reset}`, message, ...args);
  },
  
  error: (message: string, ...args: unknown[]) => {
    console.error(`${colors.red}[${getTimestamp()}] ERROR:${colors.reset}`, message, ...args);
  },
  
  debug: (message: string, ...args: unknown[]) => {
    if (process.env.NODE_ENV === 'development') {
      console.log(`${colors.magenta}[${getTimestamp()}] DEBUG:${colors.reset}`, message, ...args);
    }
  },
  
  socket: (event: string, ...args: unknown[]) => {
    console.log(`${colors.green}[${getTimestamp()}] SOCKET:${colors.reset}`, event, ...args);
  }
};
