import dotenv from 'dotenv';
dotenv.config();

export const config = {
  token: process.env.DISCORD_TOKEN,
  prefix: process.env.PREFIX || '-',
  defaultElo: parseInt(process.env.DEFAULT_ELO || '1000', 10),
  kFactor: parseInt(process.env.K_FACTOR || '32', 10),
  queueSize: parseInt(process.env.QUEUE_SIZE || '8', 10),
  databaseFile: process.env.DATABASE_FILE || 'database.sqlite',
  // Color codes for embeds
  colors: {
    primary: 0x5865F2, // Blurple
    success: 0x57F287, // Green
    danger: 0xED4245,  // Red
    warning: 0xFEE75C, // Yellow
    info: 0x3498DB     // Blue
  }
};
