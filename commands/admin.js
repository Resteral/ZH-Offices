import { dbService } from '../database.js';
import { calculateEloChanges } from '../utils/elo.js';

export async function reportMatch(message, args) {
  const userId = message.author.id;

  // 1. Find active match for this user
  const match = dbService.getActiveMatchForPlayer(userId);
  if (!match) {
    return message.reply('❌ You are not in an active match.');
  }

  if (match.status === 'drafting') {
    return message.reply('❌ The match is still in drafting phase. Draft must finish before reporting.');
  }

  // 2. Validate reporter is captain or admin
  const isCap1 = userId === match.team_1_captain;
  const isCap2 = userId === match.team_2_captain;
  const isAdmin = message.member?.permissions.has('Administrator');

  if (!isCap1 && !isCap2 && !isAdmin) {
    return message.reply('❌ Only Team Captains or Server Admins can report match results.');
  }

  if (args.length === 0) {
    return message.reply(`⚠️ Please specify the outcome. Use \`-report win\`, \`-report loss\`, or \`-report draw\`.`);
  }

  const outcomeStr = args[0].toLowerCase();
  let winnerTeam = null; // 1 = Team 1, 2 = Team 2, 0 = Draw

  if (outcomeStr === 'win') {
    // If Captain 1 reports win -> Team 1 won. If Captain 2 reports win -> Team 2 won.
    if (isCap1) winnerTeam = 1;
    else if (isCap2) winnerTeam = 2;
    else {
      return message.reply('❌ As an Admin, please use `-forcewin <match_id> <1/2/draw>` to resolve matches.');
    }
  } else if (outcomeStr === 'loss' || outcomeStr === 'lose') {
    // If Captain 1 reports loss -> Team 2 won. If Captain 2 reports loss -> Team 1 won.
    if (isCap1) winnerTeam = 2;
    else if (isCap2) winnerTeam = 1;
    else {
      return message.reply('❌ As an Admin, please use `-forcewin <match_id> <1/2/draw>` to resolve matches.');
    }
  } else if (outcomeStr === 'draw' || outcomeStr === 'tie') {
    winnerTeam = 0;
  } else {
    return message.reply('❌ Invalid outcome. Use `win`, `loss`, or `draw`.');
  }

  await processMatchResolution(message.channel, match.match_id, winnerTeam);
}

export async function forceWin(message, args) {
  // Admin only
  if (!message.member?.permissions.has('Administrator')) {
    return message.reply('❌ You do not have permissions to use this command.');
  }

  if (args.length < 2) {
    return message.reply(`⚠️ Usage: \`-forcewin <match_id> <1/2/draw>\``);
  }

  const matchId = parseInt(args[0], 10);
  const outcomeStr = args[1].toLowerCase();
  
  if (isNaN(matchId)) {
    return message.reply('❌ Invalid match ID.');
  }

  const match = dbService.getMatch(matchId);
  if (!match) {
    return message.reply(`❌ Match #${matchId} not found.`);
  }

  if (match.status !== 'active') {
    return message.reply(`❌ Match #${matchId} is not in an active state (Current status: ${match.status}).`);
  }

  let winnerTeam = null;
  if (outcomeStr === '1') winnerTeam = 1;
  else if (outcomeStr === '2') winnerTeam = 2;
  else if (outcomeStr === 'draw' || outcomeStr === '0') winnerTeam = 0;
  else {
    return message.reply('❌ Invalid outcome. Use `1` (Team 1 wins), `2` (Team 2 wins), or `draw`.');
  }

  await processMatchResolution(message.channel, matchId, winnerTeam);
}

export async function setElo(message, args) {
  // Admin only
  if (!message.member?.permissions.has('Administrator')) {
    return message.reply('❌ You do not have permissions to use this command.');
  }

  if (args.length < 2) {
    return message.reply(`⚠️ Usage: \`-setelo <@user> <elo_value>\``);
  }

  // Resolve target player
  const mention = args[0];
  const match = mention.match(/^<@!?(\d+)>$/);
  let discordId = null;
  let username = '';

  if (match) {
    discordId = match[1];
    const user = message.client.users.cache.get(discordId) || await message.client.users.fetch(discordId).catch(() => null);
    if (user) username = user.username;
  } else {
    // Try to search DB by username
    const dbPlayer = dbService.searchPlayer(args[0]);
    if (dbPlayer) {
      discordId = dbPlayer.discord_id;
      username = dbPlayer.username;
    }
  }

  if (!discordId) {
    return message.reply('❌ Player not found. Use a valid user mention or exact username.');
  }

  const newElo = parseInt(args[1], 10);
  if (isNaN(newElo) || newElo < 0) {
    return message.reply('❌ Invalid ELO rating value. Must be a positive integer.');
  }

  try {
    dbService.setPlayerElo(discordId, username || 'Unknown', newElo);
    message.reply(`✅ Successfully updated ELO for **${username || discordId}** to **${newElo}**.`);
  } catch (err) {
    console.error('Error setting ELO:', err);
    message.reply('❌ Database error while setting ELO.');
  }
}

/**
 * Common logic to process and announce match completion and ELO changes
 */
async function processMatchResolution(channel, matchId, winnerTeam) {
  try {
    const match = dbService.getMatch(matchId);
    const players = dbService.getMatchPlayers(matchId);

    const team1 = players.filter(p => p.team === 1);
    const team2 = players.filter(p => p.team === 2);

    const team1Elos = team1.map(p => p.elo_before);
    const team2Elos = team2.map(p => p.elo_before);

    // Calculate shifts
    const { team1Change, team2Change } = calculateEloChanges(team1Elos, team2Elos, winnerTeam);

    // Update each player in Team 1
    for (const p of team1) {
      const newElo = p.elo_before + team1Change;
      const isWin = winnerTeam === 1;
      const isLoss = winnerTeam === 2;
      const isDraw = winnerTeam === 0;

      dbService.updatePlayerStats(p.discord_id, newElo, isWin, isLoss, isDraw);
      dbService.updateMatchPlayerEloAfter(matchId, p.discord_id, newElo);
    }

    // Update each player in Team 2
    for (const p of team2) {
      const newElo = p.elo_before + team2Change;
      const isWin = winnerTeam === 2;
      const isLoss = winnerTeam === 1;
      const isDraw = winnerTeam === 0;

      dbService.updatePlayerStats(p.discord_id, newElo, isWin, isLoss, isDraw);
      dbService.updateMatchPlayerEloAfter(matchId, p.discord_id, newElo);
    }

    // Finalize match status in DB
    dbService.finalizeMatch(matchId, 'completed', winnerTeam);

    // Formatting announcement
    let outcomeText = '';
    if (winnerTeam === 1) outcomeText = '🔴 **Team 1 Wins!**';
    else if (winnerTeam === 2) outcomeText = '🔵 **Team 2 Wins!**';
    else outcomeText = '🤝 **Match Ended in a Draw!**';

    const change1Sign = team1Change >= 0 ? `+${team1Change}` : `${team1Change}`;
    const change2Sign = team2Change >= 0 ? `+${team2Change}` : `${team2Change}`;

    const team1Results = team1.map(p => `• <@${p.discord_id}>: ${p.elo_before} ➔ **${p.elo_before + team1Change}** (${change1Sign})`).join('\n');
    const team2Results = team2.map(p => `• <@${p.discord_id}>: ${p.elo_before} ➔ **${p.elo_before + team2Change}** (${change2Sign})`).join('\n');

    const resultEmbed = {
      color: winnerTeam === 0 ? 0xFEE75C : (winnerTeam === 1 ? 0xED4245 : 0x3498DB),
      title: `🏆 Match #${matchId} Concluded`,
      description: `${outcomeText}\n\n**ELO Rating Adjustments:**`,
      fields: [
        { name: `🔴 Team 1 (${change1Sign} ELO)`, value: team1Results },
        { name: `🔵 Team 2 (${change2Sign} ELO)`, value: team2Results }
      ],
      timestamp: new Date()
    };

    channel.send({
      content: `🎉 **Match #${matchId} is complete!** Stats have been recorded.`,
      embeds: [resultEmbed]
    });
  } catch (err) {
    console.error('Error resolving match:', err);
    channel.send(`❌ Database error while resolving Match #${matchId}.`);
  }
}
