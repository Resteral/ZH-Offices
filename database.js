import Database from 'better-sqlite3';
import { config } from './config.js';

const db = new Database(config.databaseFile);

// Initialize schema
db.exec(`
  CREATE TABLE IF NOT EXISTS players (
    discord_id TEXT PRIMARY KEY,
    username TEXT NOT NULL,
    elo INTEGER DEFAULT 1000,
    peak_elo INTEGER DEFAULT 1000,
    wins INTEGER DEFAULT 0,
    losses INTEGER DEFAULT 0,
    draws INTEGER DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS matches (
    match_id INTEGER PRIMARY KEY AUTOINCREMENT,
    team_1_captain TEXT NOT NULL,
    team_2_captain TEXT NOT NULL,
    status TEXT DEFAULT 'drafting',
    winner_team INTEGER, -- 1 = Team 1, 2 = Team 2, 0 = Draw
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    completed_at DATETIME
  );

  CREATE TABLE IF NOT EXISTS match_players (
    match_id INTEGER,
    discord_id TEXT,
    team INTEGER, -- 1 or 2
    elo_before INTEGER,
    elo_after INTEGER,
    PRIMARY KEY (match_id, discord_id),
    FOREIGN KEY (match_id) REFERENCES matches(match_id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS elo_history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    discord_id TEXT,
    elo INTEGER,
    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
    match_id INTEGER,
    FOREIGN KEY (discord_id) REFERENCES players(discord_id) ON DELETE CASCADE
  );
`);

export const dbService = {
  /**
   * Get player by ID, creating them if they don't exist
   */
  getOrCreatePlayer(discordId, username) {
    let player = db.prepare('SELECT * FROM players WHERE discord_id = ?').get(discordId);
    
    if (!player) {
      db.prepare(`
        INSERT INTO players (discord_id, username, elo, peak_elo, wins, losses, draws)
        VALUES (?, ?, ?, ?, 0, 0, 0)
      `).run(discordId, username, config.defaultElo, config.defaultElo);
      
      player = {
        discord_id: discordId,
        username: username,
        elo: config.defaultElo,
        peak_elo: config.defaultElo,
        wins: 0,
        losses: 0,
        draws: 0
      };

      // Add initial elo history
      db.prepare(`
        INSERT INTO elo_history (discord_id, elo, match_id)
        VALUES (?, ?, NULL)
      `).run(discordId, config.defaultElo);
    } else if (username && player.username !== username) {
      // Update username if it changed
      db.prepare('UPDATE players SET username = ? WHERE discord_id = ?').run(username, discordId);
      player.username = username;
    }
    
    return player;
  },

  /**
   * Update player stats after a match
   */
  updatePlayerStats(discordId, elo, isWin, isLoss, isDraw) {
    const player = db.prepare('SELECT * FROM players WHERE discord_id = ?').get(discordId);
    if (!player) return;

    const newPeakElo = Math.max(player.peak_elo, elo);
    const winIncrement = isWin ? 1 : 0;
    const lossIncrement = isLoss ? 1 : 0;
    const drawIncrement = isDraw ? 1 : 0;

    db.prepare(`
      UPDATE players 
      SET elo = ?, peak_elo = ?, wins = wins + ?, losses = losses + ?, draws = draws + ?
      WHERE discord_id = ?
    `).run(elo, newPeakElo, winIncrement, lossIncrement, drawIncrement, discordId);
  },

  /**
   * Set specific ELO for a player (admin command)
   */
  setPlayerElo(discordId, username, elo) {
    const player = this.getOrCreatePlayer(discordId, username);
    const newPeakElo = Math.max(player.peak_elo, elo);

    db.prepare(`
      UPDATE players 
      SET elo = ?, peak_elo = ?
      WHERE discord_id = ?
    `).run(elo, newPeakElo, discordId);

    db.prepare(`
      INSERT INTO elo_history (discord_id, elo, match_id)
      VALUES (?, ?, NULL)
    `).run(discordId, elo);
  },

  /**
   * Create a new match entry
   */
  createMatch(team1CapId, team2CapId) {
    const result = db.prepare(`
      INSERT INTO matches (team_1_captain, team_2_captain, status)
      VALUES (?, ?, 'drafting')
    `).run(team1CapId, team2CapId);

    return result.lastInsertRowid;
  },

  /**
   * Add player to a match
   */
  addMatchPlayer(matchId, discordId, team, eloBefore) {
    db.prepare(`
      INSERT INTO match_players (match_id, discord_id, team, elo_before)
      VALUES (?, ?, ?, ?)
    `).run(matchId, discordId, team, eloBefore);
  },

  /**
   * Update player's final ELO for a match
   */
  updateMatchPlayerEloAfter(matchId, discordId, eloAfter) {
    db.prepare(`
      UPDATE match_players
      SET elo_after = ?
      WHERE match_id = ? AND discord_id = ?
    `).run(eloAfter, matchId, discordId);

    // Save history
    db.prepare(`
      INSERT INTO elo_history (discord_id, elo, match_id)
      VALUES (?, ?, ?)
    `).run(discordId, eloAfter, matchId);
  },

  /**
   * Finalize match status and winner
   */
  finalizeMatch(matchId, status, winnerTeam) {
    db.prepare(`
      UPDATE matches
      SET status = ?, winner_team = ?, completed_at = CURRENT_TIMESTAMP
      WHERE match_id = ?
    `).run(status, winnerTeam, matchId);
  },

  /**
   * Cancel match
   */
  cancelMatch(matchId) {
    db.prepare(`
      UPDATE matches
      SET status = 'cancelled', completed_at = CURRENT_TIMESTAMP
      WHERE match_id = ?
    `).run(matchId);
  },

  /**
   * Get active match for a player
   */
  getActiveMatchForPlayer(discordId) {
    // Check matches that are drafting or active and contain this player
    return db.prepare(`
      SELECT m.* FROM matches m
      JOIN match_players mp ON m.match_id = mp.match_id
      WHERE mp.discord_id = ? AND m.status IN ('drafting', 'active')
      LIMIT 1
    `).get(discordId);
  },

  /**
   * Get match details by ID
   */
  getMatch(matchId) {
    return db.prepare('SELECT * FROM matches WHERE match_id = ?').get(matchId);
  },

  /**
   * Get all players in a match
   */
  getMatchPlayers(matchId) {
    return db.prepare(`
      SELECT mp.*, p.username FROM match_players mp
      JOIN players p ON mp.discord_id = p.discord_id
      WHERE mp.match_id = ?
    `).all(matchId);
  },

  /**
   * Get ELO history for a user
   */
  getEloHistory(discordId, limit = 20) {
    return db.prepare(`
      SELECT * FROM elo_history
      WHERE discord_id = ?
      ORDER BY timestamp DESC
      LIMIT ?
    `).all(discordId, limit);
  },

  /**
   * Get top leaderboard
   */
  getLeaderboard(limit = 10) {
    return db.prepare(`
      SELECT *, (wins + losses + draws) as total_games
      FROM players
      ORDER BY elo DESC
      LIMIT ?
    `).all(limit);
  },

  /**
   * Get bottom (lowest ELO) leaderboard
   */
  getLowestLeaderboard(limit = 10) {
    return db.prepare(`
      SELECT *, (wins + losses + draws) as total_games
      FROM players
      ORDER BY elo ASC
      LIMIT ?
    `).all(limit);
  },

  /**
   * Get top peak ELO leaderboard
   */
  getPeakLeaderboard(limit = 10) {
    return db.prepare(`
      SELECT *, (wins + losses + draws) as total_games
      FROM players
      ORDER BY peak_elo DESC
      LIMIT ?
    `).all(limit);
  },

  /**
   * Get the leaderboard rank of a player by current ELO
   */
  getPlayerRank(discordId) {
    const row = db.prepare(`
      SELECT (SELECT COUNT(*) FROM players p2 WHERE p2.elo > p1.elo) + 1 AS rank
      FROM players p1
      WHERE p1.discord_id = ?
    `).get(discordId);
    return row ? row.rank : 'N/A';
  },

  /**
   * Get the leaderboard rank of a player by peak ELO
   */
  getPlayerPeakRank(discordId) {
    const row = db.prepare(`
      SELECT (SELECT COUNT(*) FROM players p2 WHERE p2.peak_elo > p1.peak_elo) + 1 AS rank
      FROM players p1
      WHERE p1.discord_id = ?
    `).get(discordId);
    return row ? row.rank : 'N/A';
  },

  /**
   * Get recent matches for a player
   */
  getPlayerMatches(discordId, limit = 5) {
    return db.prepare(`
      SELECT 
        m.match_id, 
        m.winner_team, 
        mp.team as my_team, 
        mp.elo_before, 
        mp.elo_after
      FROM matches m
      JOIN match_players mp ON m.match_id = mp.match_id
      WHERE mp.discord_id = ? AND m.status = 'completed'
      ORDER BY m.completed_at DESC
      LIMIT ?
    `).all(discordId, limit);
  },

  /**
   * Search for a player in the database by username (substring search)
   */
  searchPlayer(query) {
    return db.prepare('SELECT * FROM players WHERE username LIKE ? LIMIT 1').get(`%${query}%`);
  },

  /**
   * Calculate teammate win/loss records for a specific player
   */
  getTeammateStats(discordId) {
    // Find matches this player has completed
    // Join with match_players of teammates who were on the SAME team
    const teammateStats = db.prepare(`
      SELECT 
        mp2.discord_id as teammate_id,
        p.username as teammate_username,
        COUNT(*) as games_played,
        SUM(CASE WHEN 
          (m.winner_team = 1 AND mp1.team = 1) OR 
          (m.winner_team = 2 AND mp1.team = 2) 
          THEN 1 ELSE 0 END) as wins,
        SUM(CASE WHEN 
          (m.winner_team = 1 AND mp1.team = 2) OR 
          (m.winner_team = 2 AND mp1.team = 1) 
          THEN 1 ELSE 0 END) as losses,
        SUM(CASE WHEN m.winner_team = 0 THEN 1 ELSE 0 END) as draws
      FROM match_players mp1
      JOIN matches m ON mp1.match_id = m.match_id
      JOIN match_players mp2 ON m.match_id = mp2.match_id AND mp2.discord_id != mp1.discord_id AND mp2.team = mp1.team
      JOIN players p ON mp2.discord_id = p.discord_id
      WHERE mp1.discord_id = ? AND m.status = 'completed'
      GROUP BY mp2.discord_id
      ORDER BY games_played DESC
    `).all(discordId);

    return teammateStats;
  }
};
