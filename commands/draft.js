import { state } from '../utils/state.js';
import { dbService } from '../database.js';
import { embedHelper } from '../utils/embeds.js';

export async function draftPlayer(message, args) {
  const userId = message.author.id;

  // 1. Get current active draft for this player
  const draft = state.getDraftByPlayer(userId);
  if (!draft) {
    return message.reply('❌ You are not in an active drafting phase.');
  }

  // 2. Check if it's this captain's turn
  if (draft.turn !== userId) {
    return message.reply("❌ It is not your turn to draft! Wait for the other captain.");
  }

  if (args.length === 0) {
    return message.reply(`⚠️ Please specify a player to draft. E.g. \`-draft 1\` or \`-draft @player\`.`);
  }

  const query = args.join(' ').trim();
  let chosenPlayer = null;
  let chosenIndex = -1;

  // Try to parse as index number (1-based)
  const index = parseInt(query, 10);
  if (!isNaN(index) && index >= 1 && index <= draft.available.length) {
    chosenIndex = index - 1;
    chosenPlayer = draft.available[chosenIndex];
  } else {
    // Search by username or mention ID
    const cleanQuery = query.replace(/[<@!>]/g, '').toLowerCase();
    chosenIndex = draft.available.findIndex(p => 
      p.id === cleanQuery || 
      p.username.toLowerCase().includes(cleanQuery)
    );
    if (chosenIndex !== -1) {
      chosenPlayer = draft.available[chosenIndex];
    }
  }

  if (!chosenPlayer) {
    return message.reply(`❌ Player not found in the pool. Please use a number (1-${draft.available.length}) or their name.`);
  }

  // Determine current captain's team
  const isCap1 = userId === draft.captain1.id;
  const currentTeamNum = isCap1 ? 1 : 2;
  const currentTeam = isCap1 ? draft.team1 : draft.team2;

  // 3. Perform the pick
  draft.available.splice(chosenIndex, 1);
  currentTeam.push({
    discord_id: chosenPlayer.id,
    username: chosenPlayer.username,
    elo_before: chosenPlayer.elo
  });

  // Save the pick in DB
  dbService.addMatchPlayer(draft.matchId, chosenPlayer.id, currentTeamNum, chosenPlayer.elo);

  message.channel.send(`📣 <@${userId}> drafted **${chosenPlayer.username}** for **Team ${currentTeamNum}**!`);

  // 4. Handle auto-assign for the last player
  if (draft.available.length === 1) {
    const lastPlayer = draft.available[0];
    const nextTeamNum = currentTeamNum === 1 ? 2 : 1;
    const nextTeam = nextTeamNum === 1 ? draft.team1 : draft.team2;

    draft.available.splice(0, 1);
    nextTeam.push({
      discord_id: lastPlayer.id,
      username: lastPlayer.username,
      elo_before: lastPlayer.elo
    });

    dbService.addMatchPlayer(draft.matchId, lastPlayer.id, nextTeamNum, lastPlayer.elo);
    message.channel.send(`🤖 Auto-assigned last player **${lastPlayer.username}** to **Team ${nextTeamNum}**.`);
  }

  // 5. Check if drafting is complete
  if (draft.available.length === 0) {
    try {
      // Update match status to active in DB
      dbService.finalizeMatch(draft.matchId, 'active', null);

      // Create final match embed
      const matchEmbed = embedHelper.matchEmbed(
        draft.matchId,
        { discord_id: draft.captain1.id, elo: draft.captain1.elo },
        draft.team1,
        { discord_id: draft.captain2.id, elo: draft.captain2.elo },
        draft.team2,
        true // Yes, draft is finished
      );

      message.channel.send({
        content: `⚔️ **Draft Complete! Match #${draft.matchId} has officially started.**`,
        embeds: [matchEmbed]
      });

      // Remove from active memory drafts
      state.removeDraft(draft.matchId);
    } catch (err) {
      console.error('Error starting match:', err);
      message.channel.send('❌ Failed to start the match in the database.');
    }
  } else {
    // 6. Flip turn
    draft.turn = (draft.turn === draft.captain1.id) ? draft.captain2.id : draft.captain1.id;
    draft.turnCount++;

    // Send updated draft embed
    const embed = embedHelper.draftEmbed(
      draft.matchId,
      draft.captain1,
      draft.captain2,
      draft.team1,
      draft.team2,
      draft.available,
      draft.turn
    );

    message.channel.send({ embeds: [embed] });
  }
}
export async function draftPlayerShortcut(message, args) {
  return draftPlayer(message, args);
}
