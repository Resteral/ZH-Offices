import { Client, GatewayIntentBits } from 'discord.js';
import { config } from './config.js';

// Import commands
import { joinQueue, leaveQueue, showQueue, cancelMatchOrQueue } from './commands/queue.js';
import { draftPlayer } from './commands/draft.js';
import { 
  getPlayerStats, 
  comparePlayers, 
  getTeammates, 
  getLowestEloLeaderboard, 
  getPeakEloLeaderboard, 
  getEloChart,
  getStandardLeaderboard
} from './commands/stats.js';
import { reportMatch, forceWin, setElo } from './commands/admin.js';

// Create Client
const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildMembers
  ]
});

client.once('ready', () => {
  console.log(`🚀 Bot is ready! Logged in as ${client.user.tag}`);
  console.log(`Command prefix is set to: "${config.prefix}"`);
});

client.on('messageCreate', async (message) => {
  // Ignore bot messages or messages without the command prefix
  if (message.author.bot || !message.content.startsWith(config.prefix)) return;

  const content = message.content.slice(config.prefix.length).trim();
  const args = content.split(/\s+/);
  const commandName = args.shift().toLowerCase();

  try {
    switch (commandName) {
      // Queue commands
      case 'j':
      case 'join':
        await joinQueue(message);
        break;
      case 'l':
      case 'leave':
        await leaveQueue(message);
        break;
      case 'q':
      case 'queue':
        await showQueue(message);
        break;
      case 'cancel':
        await cancelMatchOrQueue(message);
        break;

      // Draft commands
      case 'd':
      case 'draft':
        await draftPlayer(message, args);
        break;

      // Statistics commands
      case 'stats':
      case 'profile':
        await getPlayerStats(message, args);
        break;
      case 'compare':
        await comparePlayers(message, args);
        break;
      case 'best':
        await getTeammates(message, args, true);
        break;
      case 'worst':
        await getTeammates(message, args, false);
        break;
      case 'lowest':
        await getLowestEloLeaderboard(message);
        break;
      case 'peak':
        await getPeakEloLeaderboard(message, args);
        break;
      case 'elochart':
      case 'chart':
        await getEloChart(message, args);
        break;
      case 'lb':
      case 'leaderboard':
        await getStandardLeaderboard(message);
        break;

      // Admin & Reporting commands
      case 'report':
        await reportMatch(message, args);
        break;
      case 'forcewin':
        await forceWin(message, args);
        break;
      case 'setelo':
        await setElo(message, args);
        break;

      // Help command
      case 'help':
        sendHelpMessage(message);
        break;

      default:
        // Ignore unrecognized commands silently to avoid channel clutter
        break;
    }
  } catch (err) {
    console.error(`Error executing command "${commandName}":`, err);
    message.reply('❌ An unexpected error occurred while executing that command.');
  }
});

function sendHelpMessage(message) {
  const p = config.prefix;
  const helpEmbed = {
    color: config.colors.primary,
    title: '🎮 Matchmaking & Queue Bot Commands',
    description: `Use these commands with the prefix \`${p}\` to join queues, draft teams, and view player stats.`,
    fields: [
      {
        name: '🎮 Queue Commands',
        value: `\`${p}j\` or \`${p}join\` - Join the match queue.\n\`${p}l\` or \`${p}leave\` - Leave the queue.\n\`${p}q\` or \`${p}queue\` - Show current queue status.\n\`${p}cancel\` - Cancel your current match/draft or clear queue (admins).`
      },
      {
        name: '⚔️ Drafting Commands',
        value: `\`${p}d <index>\` or \`${p}draft <index>\` - Draft a player (only during your captain turn).`
      },
      {
        name: '📊 Statistics Commands',
        value: `\`${p}stats [@user]\` - Show statistics profile.\n\`${p}compare <@user1> [@user2]\` - Compare two players side-by-side.\n\`${p}best [@user]\` - Find teammates with highest winrate.\n\`${p}worst [@user]\` - Find teammates with lowest winrate.\n\`${p}lowest\` - Show leaderboard starting from the lowest ELO.\n\`${p}peak\` - Show peak ELO leaderboard.\n\`${p}peak [@user]\` - View peak rating details for a user.\n\`${p}elochart [@user]\` - Draw an ELO rating progression chart.\n\`${p}lb\` or \`${p}leaderboard\` - Show top 10 ELO leaderboard.`
      },
      {
        name: '🏆 Reporting Commands',
        value: `\`${p}report <win/loss/draw>\` - Report match result (Team Captains only).`
      },
      {
        name: '🛡️ Admin Commands',
        value: `\`${p}forcewin <match_id> <1/2/draw>\` - Force resolve an active match.\n\`${p}setelo <@user> <value>\` - Manually set a player's ELO rating.`
      }
    ],
    timestamp: new Date()
  };
  
  message.channel.send({ embeds: [helpEmbed] });
}

// Log in
if (config.token && config.token !== 'replace_this_with_your_actual_discord_bot_token') {
  client.login(config.token).catch(err => {
    console.error('❌ Failed to login to Discord. Check your DISCORD_TOKEN in the .env file.', err.message);
  });
} else {
  console.log('⚠️ DISCORD_TOKEN is not configured in .env. Bot is running in offline/verification mode.');
}
