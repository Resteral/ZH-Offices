import { dbService } from '../database.js';

class StateManager {
  constructor() {
    this.queue = [];
    this.activeDrafts = new Map(); // matchId -> draftState
  }

  // Queue Operations
  getQueue() {
    return this.queue;
  }

  addToQueue(player) {
    if (this.isInQueue(player.id)) return false;
    this.queue.push(player);
    return true;
  }

  removeFromQueue(discordId) {
    const initialLength = this.queue.length;
    this.queue = this.queue.filter(p => p.id !== discordId);
    return this.queue.length < initialLength;
  }

  clearQueue() {
    this.queue = [];
  }

  isInQueue(discordId) {
    return this.queue.some(p => p.id === discordId);
  }

  // Match / Draft Operations
  getDraft(matchId) {
    return this.activeDrafts.get(matchId);
  }

  getDraftByPlayer(discordId) {
    for (const draft of this.activeDrafts.values()) {
      if (
        draft.captain1.id === discordId ||
        draft.captain2.id === discordId ||
        draft.team1.some(p => p.id === discordId) ||
        draft.team2.some(p => p.id === discordId) ||
        draft.available.some(p => p.id === discordId)
      ) {
        return draft;
      }
    }
    return null;
  }

  startDraft(matchId, playersSorted, channelId) {
    const captain1 = playersSorted[0];
    const captain2 = playersSorted[1];
    const available = playersSorted.slice(2);

    const draftState = {
      matchId,
      channelId,
      captain1,
      captain2,
      team1: [], // Team 1 has Captain 1 + drafted players
      team2: [], // Team 2 has Captain 2 + drafted players
      available,
      turn: captain1.id, // Captain 1 drafts first
      turnCount: 1
    };

    this.activeDrafts.set(matchId, draftState);
    return draftState;
  }

  removeDraft(matchId) {
    this.activeDrafts.delete(matchId);
  }
}

export const state = new StateManager();
