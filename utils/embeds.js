import { EmbedBuilder } from 'discord.js';
import { config } from '../config.js';

export const embedHelper = {
  /**
   * Embed for queue status
   */
  queueEmbed(players, queueSize) {
    const count = players.length;
    const progress = Math.min(count, queueSize);
    const percentage = Math.round((progress / queueSize) * 10);
    const bar = '█'.repeat(percentage) + '░'.repeat(10 - percentage);

    const playersList = count > 0 
      ? players.map((p, idx) => `\`${idx + 1}.\` <@${p.id}> (${p.elo} ELO)`).join('\n')
      : '*Queue is empty. Join using `-j`*';

    return new EmbedBuilder()
      .setColor(config.colors.primary)
      .setTitle('🎮 Matchmaking Queue')
      .setDescription(`**Queue Status**: \`[${bar}]\` **${count}/${queueSize}** players\n\n${playersList}`)
      .setFooter({ text: `Use ${config.prefix}j to join • ${config.prefix}l to leave` })
      .setTimestamp();
  },

  /**
   * Embed for active draft phase
   */
  draftEmbed(matchId, cap1, cap2, draftedTeam1, draftedTeam2, availablePlayers, turnPlayerId) {
    const listAvailable = availablePlayers.map((p, idx) => `\`${idx + 1}.\` **${p.username}** (${p.elo} ELO)`).join('\n');
    
    const formatTeam = (cap, members) => {
      const list = members.map(p => `• <@${p.discord_id}> (${p.elo_before} ELO)`).join('\n') || '*No players drafted yet*';
      return `👑 **Captain**: <@${cap.discord_id}> (${cap.elo} ELO)\n${list}`;
    };

    const isCap1Turn = turnPlayerId === cap1.discord_id;
    const turnMention = `<@${turnPlayerId}>`;

    return new EmbedBuilder()
      .setColor(config.colors.warning)
      .setTitle(`⚔️ Match #${matchId} - Drafting Phase`)
      .setDescription(`Both captains are picking players! Alternating draft turns.`)
      .addFields(
        { name: `🔴 Team 1 ${isCap1Turn ? '👈 (Picking)' : ''}`, value: formatTeam(cap1, draftedTeam1), inline: true },
        { name: `🔵 Team 2 ${!isCap1Turn ? '👈 (Picking)' : ''}`, value: formatTeam(cap2, draftedTeam2), inline: true },
        { name: '\u200B', value: '\u200B' }, // spacer
        { name: '👥 Available Players', value: listAvailable || '*All players drafted*' }
      )
      .addFields({ name: '🔄 Current Turn', value: `It is ${turnMention}'s turn to draft!\nUse \`${config.prefix}draft <number>\` or \`${config.prefix}d <number>\` to pick.` })
      .setFooter({ text: `Match ID: ${matchId}` })
      .setTimestamp();
  },

  /**
   * Embed for match finalized/active setup
   */
  matchEmbed(matchId, cap1, draftedTeam1, cap2, draftedTeam2, isDraftFinished = false) {
    const team1Players = [cap1, ...draftedTeam1];
    const team2Players = [cap2, ...draftedTeam2];
    
    const avg1 = Math.round(team1Players.reduce((sum, p) => sum + (p.elo || p.elo_before), 0) / team1Players.length);
    const avg2 = Math.round(team2Players.reduce((sum, p) => sum + (p.elo || p.elo_before), 0) / team2Players.length);

    const formatTeam = (players) => {
      return players.map((p, idx) => {
        const isCap = idx === 0;
        return `${isCap ? '👑 ' : '• '}<@${p.discord_id}> (${p.elo || p.elo_before} ELO)`;
      }).join('\n');
    };

    const embed = new EmbedBuilder()
      .setTitle(`⚔️ Match #${matchId} Started!`)
      .setDescription(isDraftFinished ? 'Drafting is complete! Go play the match.' : 'Match is active!')
      .addFields(
        { name: `🔴 Team 1 (Avg ELO: ${avg1})`, value: formatTeam(team1Players), inline: true },
        { name: `🔵 Team 2 (Avg ELO: ${avg2})`, value: formatTeam(team2Players), inline: true }
      )
      .setTimestamp();

    if (isDraftFinished) {
      embed.setColor(config.colors.success)
        .addFields({ 
          name: '🏆 Reporting Result', 
          value: `Once the match finishes, either captain must report the result using:\n\`${config.prefix}report win\` or \`${config.prefix}report loss\`\n*(Only Team Captains can report)*` 
        });
    } else {
      embed.setColor(config.colors.info);
    }

    return embed;
  },

  /**
   * Embed for profile/stats display
   */
  statsEmbed(player, rank, recentMatches = []) {
    const winrate = player.wins + player.losses > 0 
      ? ((player.wins / (player.wins + player.losses)) * 100).toFixed(1)
      : '0.0';

    const recentList = recentMatches.length > 0
      ? recentMatches.map(m => {
          const matchResult = m.winner_team === 0 
            ? '🤝 Draw' 
            : (m.winner_team === m.my_team ? '🟢 Win' : '🔴 Loss');
          const eloChange = m.elo_after - m.elo_before;
          const eloSign = eloChange >= 0 ? `+${eloChange}` : `${eloChange}`;
          return `\`Match #${m.match_id}\`: ${matchResult} (${eloSign} ELO) • ${m.elo_after} ELO`;
        }).join('\n')
      : '*No matches played yet*';

    return new EmbedBuilder()
      .setColor(config.colors.primary)
      .setTitle(`👤 Player Profile: ${player.username}`)
      .setDescription(`Leaderboard Rank: **#${rank}**`)
      .addFields(
        { name: '📊 Rating', value: `Current: **${player.elo}**\nPeak: **${player.peak_elo}**`, inline: true },
        { name: '🏆 Record', value: `Wins: **${player.wins}**\nLosses: **${player.losses}**\nDraws: **${player.draws}**`, inline: true },
        { name: '📈 Win Rate', value: `**${winrate}%**\nTotal: **${player.wins + player.losses + player.draws}** games`, inline: true },
        { name: '🕒 Recent Matches', value: recentList }
      )
      .setThumbnail(`https://robohash.org/${player.discord_id}.png?set=set4`) // Cute kitty avatar for flair
      .setTimestamp();
  },

  /**
   * Embed for comparing two players
   */
  compareEmbed(p1, rank1, p2, rank2) {
    const wr1 = p1.wins + p1.losses > 0 ? ((p1.wins / (p1.wins + p1.losses)) * 100).toFixed(1) : '0.0';
    const wr2 = p2.wins + p2.losses > 0 ? ((p2.wins / (p2.wins + p2.losses)) * 100).toFixed(1) : '0.0';

    return new EmbedBuilder()
      .setColor(config.colors.info)
      .setTitle(`📊 Comparison: ${p1.username} vs ${p2.username}`)
      .addFields(
        { name: 'Metric', value: `**ELO**\n**Peak ELO**\n**Rank**\n**Wins**\n**Losses**\n**Draws**\n**Win Rate**\n**Total Games**`, inline: true },
        { name: p1.username, value: `**${p1.elo}**\n${p1.peak_elo}\n#${rank1}\n${p1.wins}\n${p1.losses}\n${p1.draws}\n${wr1}%\n${p1.wins + p1.losses + p1.draws}`, inline: true },
        { name: p2.username, value: `**${p2.elo}**\n${p2.peak_elo}\n#${rank2}\n${p2.wins}\n${p2.losses}\n${p2.draws}\n${wr2}%\n${p2.wins + p2.losses + p2.draws}`, inline: true }
      )
      .setTimestamp();
  },

  /**
   * Embed for leaderboards (Top, Lowest, Peak)
   */
  leaderboardEmbed(title, players, metricKey = 'elo', metricLabel = 'ELO') {
    const list = players.length > 0
      ? players.map((p, idx) => {
          let emoji = '🔹';
          if (idx === 0) emoji = '🥇';
          else if (idx === 1) emoji = '🥈';
          else if (idx === 2) emoji = '🥉';
          
          const val = p[metricKey];
          return `${emoji} \`#${idx + 1}\` <@${p.discord_id}> — **${val}** ${metricLabel} (${p.wins}W - ${p.losses}L)`;
        }).join('\n')
      : '*No players recorded yet.*';

    return new EmbedBuilder()
      .setColor(config.colors.primary)
      .setTitle(`🏆 ${title}`)
      .setDescription(list)
      .setTimestamp();
  },

  /**
   * Embed for teammate statistics
   */
  teammatesEmbed(username, teammates, isBest = true) {
    const title = isBest ? `👍 Best Teammates for ${username}` : `👎 Worst Teammates for ${username}`;
    
    // Sort teammates
    // Best: highest win rate, minimum 2 games.
    // Worst: lowest win rate, minimum 2 games.
    // Fall back to 1 game if no games with 2+ played.
    const filtered = teammates.filter(t => t.games_played >= 1);
    
    const sorted = [...filtered].sort((a, b) => {
      const wrA = a.wins / a.games_played;
      const wrB = b.wins / b.games_played;
      if (isBest) {
        // High winrate first, then more games
        return wrB - wrA || b.games_played - a.games_played;
      } else {
        // Low winrate first, then more games
        return wrA - wrB || b.games_played - a.games_played;
      }
    });

    const list = sorted.slice(0, 10).map((t, idx) => {
      const wr = ((t.wins / t.games_played) * 100).toFixed(1);
      return `\`${idx + 1}.\` <@${t.teammate_id}> — **${wr}%** WR (${t.wins}W - ${t.losses}L) over ${t.games_played} games`;
    }).join('\n');

    return new EmbedBuilder()
      .setColor(isBest ? config.colors.success : config.colors.danger)
      .setTitle(title)
      .setDescription(list || '*Not enough match history with other players to calculate teammate stats.*')
      .setTimestamp();
  }
};
