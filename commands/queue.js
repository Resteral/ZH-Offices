import { config } from '../config.js';
import { dbService } from '../database.js';
import { state } from '../utils/state.js';
import { embedHelper } from '../utils/embeds.js';

export async function joinQueue(message) {
  const userId = message.author.id;
  const username = message.author.username;

  // 1. Check if player is already in an active match/draft
  const activeMatch = dbService.getActiveMatchForPlayer(userId);
  if (activeMatch) {
    return message.reply(`❌ You are already in an active match (Match #${activeMatch.match_id}). Complete or cancel it first!`);
  }

  const activeDraft = state.getDraftByPlayer(userId);
  if (activeDraft) {
    return message.reply(`❌ You are already in a draft for Match #${activeDraft.matchId}!`);
  }

  // 2. Fetch or create player from DB
  const player = dbService.getOrCreatePlayer(userId, username);

  // 3. Add to in-memory queue
  const added = state.addToQueue({
    id: player.discord_id,
    username: player.username,
    elo: player.elo
  });

  if (!added) {
    return message.reply('⚠️ You are already in the queue!');
  }

  const queue = state.getQueue();
  message.channel.send(`✅ **${username}** (${player.elo} ELO) joined the queue! (${queue.length}/${config.queueSize})`);

  // 4. Trigger match creation if queue is full
  if (queue.length >= config.queueSize) {
    // Copy and clear the queue
    const lobbyPlayers = [...queue];
    state.clearQueue();

    // Sort players by ELO descending to find the captains
    lobbyPlayers.sort((a, b) => b.elo - a.elo);

    const cap1 = lobbyPlayers[0];
    const cap2 = lobbyPlayers[1];

    try {
      // Create match in DB
      const matchId = dbService.createMatch(cap1.id, cap2.id);

      // Add captains to match players table
      dbService.addMatchPlayer(matchId, cap1.id, 1, cap1.elo);
      dbService.addMatchPlayer(matchId, cap2.id, 2, cap2.elo);

      // Start the draft phase
      const draftState = state.startDraft(matchId, lobbyPlayers, message.channel.id);

      // Send the starting embed
      const embed = embedHelper.draftEmbed(
        matchId,
        draftState.captain1,
        draftState.captain2,
        draftState.team1,
        draftState.team2,
        draftState.available,
        draftState.turn
      );

      message.channel.send({
        content: `🚨 **Match #${matchId} Found!** 🚨\nCaptains: <@${cap1.id}> (Highest ELO) and <@${cap2.id}> (Second Highest ELO).`,
        embeds: [embed]
      });
    } catch (err) {
      console.error('Failed to create match:', err);
      message.channel.send('❌ An error occurred while creating the match. Queue has been reset.');
      state.clearQueue();
    }
  }
}

export async function leaveQueue(message) {
  const userId = message.author.id;
  const username = message.author.username;

  const removed = state.removeFromQueue(userId);
  if (removed) {
    const queue = state.getQueue();
    message.reply(`✅ Left the queue. (${queue.length}/${config.queueSize})`);
  } else {
    message.reply('⚠️ You are not in the queue!');
  }
}

export async function showQueue(message) {
  const queue = state.getQueue();
  const embed = embedHelper.queueEmbed(queue, config.queueSize);
  message.channel.send({ embeds: [embed] });
}

export async function cancelMatchOrQueue(message) {
  const userId = message.author.id;
  const isAdmin = message.member?.permissions.has('Administrator');

  // Check if user is in an active draft
  const activeDraft = state.getDraftByPlayer(userId);
  if (activeDraft) {
    const isCaptain = activeDraft.captain1.id === userId || activeDraft.captain2.id === userId;
    
    if (!isCaptain && !isAdmin) {
      return message.reply('❌ Only Team Captains or Server Admins can cancel the match drafting.');
    }

    dbService.cancelMatch(activeDraft.matchId);
    state.removeDraft(activeDraft.matchId);
    return message.channel.send(`⛔ **Match #${activeDraft.matchId} has been cancelled** by <@${userId}>.`);
  }

  // Check if player is in an active match in DB (already drafted)
  const activeMatch = dbService.getActiveMatchForPlayer(userId);
  if (activeMatch) {
    const isCaptain = activeMatch.team_1_captain === userId || activeMatch.team_2_captain === userId;

    if (!isCaptain && !isAdmin) {
      return message.reply('❌ Only Team Captains or Server Admins can cancel the active match.');
    }

    dbService.cancelMatch(activeMatch.match_id);
    return message.channel.send(`⛔ **Match #${activeMatch.match_id} has been cancelled** by <@${userId}>.`);
  }

  // Admin clear queue check
  if (isAdmin && state.getQueue().length > 0) {
    state.clearQueue();
    return message.reply('🧹 Matchmaking queue has been cleared by Admin.');
  }

  message.reply('⚠️ You are not in an active match or draft queue.');
}
