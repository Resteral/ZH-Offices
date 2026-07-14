import { dbService } from '../database.js';
import { embedHelper } from '../utils/embeds.js';
import { getEloChartUrl } from '../utils/chart.js';

/**
 * Resolves a player from message context or arguments (mentions or search)
 */
async function resolvePlayer(message, args) {
  if (args.length === 0) {
    const author = message.author;
    const dbPlayer = dbService.getOrCreatePlayer(author.id, author.username);
    return dbPlayer;
  }

  // Check if first arg is a mention
  const mention = args[0];
  const match = mention.match(/^<@!?(\d+)>$/);
  if (match) {
    const discordId = match[1];
    // Fetch user info from cache or API
    const user = message.client.users.cache.get(discordId) || await message.client.users.fetch(discordId).catch(() => null);
    if (!user) return null;
    return dbService.getOrCreatePlayer(discordId, user.username);
  }

  // Plain string search
  const searchQuery = args.join(' ');
  const dbPlayer = dbService.searchPlayer(searchQuery);
  return dbPlayer || null;
}

export async function getPlayerStats(message, args) {
  try {
    const player = await resolvePlayer(message, args);
    if (!player) {
      return message.reply('❌ Player not found in database. Make sure they have joined a queue or use their exact Discord mention.');
    }

    const rank = dbService.getPlayerRank(player.discord_id);
    const recentMatches = dbService.getPlayerMatches(player.discord_id, 5);

    const embed = embedHelper.statsEmbed(player, rank, recentMatches);
    message.channel.send({ embeds: [embed] });
  } catch (err) {
    console.error('Error fetching player stats:', err);
    message.reply('❌ Failed to retrieve player statistics.');
  }
}

export async function comparePlayers(message, args) {
  try {
    if (args.length === 0) {
      return message.reply(`⚠️ Please specify at least one player to compare with. E.g. \`-compare @player\` or \`-compare @player1 @player2\`.`);
    }

    let p1 = null;
    let p2 = null;

    if (args.length === 1) {
      // Compare author with target
      p1 = dbService.getOrCreatePlayer(message.author.id, message.author.username);
      p2 = await resolvePlayer(message, args);
    } else {
      // Compare arg0 with arg1
      p1 = await resolvePlayer(message, [args[0]]);
      p2 = await resolvePlayer(message, args.slice(1));
    }

    if (!p1 || !p2) {
      return message.reply('❌ One or both players could not be found. Make sure they have played a match or are valid mentions.');
    }

    if (p1.discord_id === p2.discord_id) {
      return message.reply('❌ You cannot compare a player with themselves!');
    }

    const rank1 = dbService.getPlayerRank(p1.discord_id);
    const rank2 = dbService.getPlayerRank(p2.discord_id);

    const embed = embedHelper.compareEmbed(p1, rank1, p2, rank2);
    message.channel.send({ embeds: [embed] });
  } catch (err) {
    console.error('Error comparing players:', err);
    message.reply('❌ Failed to compare players.');
  }
}

export async function getTeammates(message, args, isBest = true) {
  try {
    const cleanArgs = [...args];
    if (cleanArgs[0] && (cleanArgs[0].toLowerCase() === 'teammates' || cleanArgs[0].toLowerCase() === 'teammate')) {
      cleanArgs.shift();
    }

    const player = await resolvePlayer(message, cleanArgs);
    if (!player) {
      return message.reply('❌ Player not found in database.');
    }

    const teammates = dbService.getTeammateStats(player.discord_id);
    const embed = embedHelper.teammatesEmbed(player.username, teammates, isBest);
    message.channel.send({ embeds: [embed] });
  } catch (err) {
    console.error('Error fetching teammate stats:', err);
    message.reply('❌ Failed to retrieve teammate statistics.');
  }
}

export async function getLowestEloLeaderboard(message) {
  try {
    const players = dbService.getLowestLeaderboard(10);
    const embed = embedHelper.leaderboardEmbed('Lowest ELO Leaderboard 📉', players, 'elo', 'ELO');
    message.channel.send({ embeds: [embed] });
  } catch (err) {
    console.error('Error fetching lowest ELO leaderboard:', err);
    message.reply('❌ Failed to fetch leaderboard.');
  }
}

export async function getPeakEloLeaderboard(message, args) {
  try {
    const cleanArgs = [...args];
    if (cleanArgs[0] && cleanArgs[0].toLowerCase() === 'elo') {
      cleanArgs.shift();
    }

    // If a user was specified, show peak ELO for that user
    if (cleanArgs.length > 0) {
      const player = await resolvePlayer(message, cleanArgs);
      if (!player) {
        return message.reply('❌ Player not found in database.');
      }
      const rank = dbService.getPlayerPeakRank(player.discord_id);
      return message.channel.send(`📈 **${player.username}** has a peak ELO of **${player.peak_elo}** (Peak Rank: **#${rank}**).`);
    }

    // Otherwise show peak leaderboard
    const players = dbService.getPeakLeaderboard(10);
    const embed = embedHelper.leaderboardEmbed('Peak ELO Leaderboard 👑', players, 'peak_elo', 'Peak ELO');
    message.channel.send({ embeds: [embed] });
  } catch (err) {
    console.error('Error fetching peak ELO leaderboard:', err);
    message.reply('❌ Failed to fetch peak ELO leaderboard.');
  }
}

export async function getEloChart(message, args) {
  try {
    const player = await resolvePlayer(message, args);
    if (!player) {
      return message.reply('❌ Player not found in database.');
    }

    const history = dbService.getEloHistory(player.discord_id, 20); // Get last 20 changes
    if (history.length < 2) {
      return message.reply(`⚠️ **${player.username}** needs to have at least 2 ELO rating points recorded to draw a progression chart (Currently has ${history.length}).`);
    }

    const chartUrl = getEloChartUrl(player.username, history);

    // Send it directly in an embed
    const embed = {
      color: 0x5865F2,
      title: `📈 ELO Chart for ${player.username}`,
      description: `Showing progression over the last **${history.length}** matches.\nCurrent ELO: **${player.elo}**`,
      image: {
        url: chartUrl
      },
      timestamp: new Date()
    };

    message.channel.send({ embeds: [embed] });
  } catch (err) {
    console.error('Error generating ELO chart:', err);
    message.reply('❌ Failed to generate ELO chart.');
  }
}

export async function getStandardLeaderboard(message) {
  try {
    const players = dbService.getLeaderboard(10);
    const embed = embedHelper.leaderboardEmbed('Top ELO Leaderboard 🏆', players, 'elo', 'ELO');
    message.channel.send({ embeds: [embed] });
  } catch (err) {
    console.error('Error fetching leaderboard:', err);
    message.reply('❌ Failed to fetch leaderboard.');
  }
}
