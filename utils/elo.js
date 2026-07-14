import { config } from '../config.js';

/**
 * Calculates ELO changes for two teams in a match
 * @param {number[]} team1Elos - Array of ELO ratings for Team 1 players
 * @param {number[]} team2Elos - Array of ELO ratings for Team 2 players
 * @param {number} outcome - 1: Team 1 wins, 2: Team 2 wins, 0: Draw
 * @returns {{team1Change: number, team2Change: number}} ELO rating change for members of each team
 */
export function calculateEloChanges(team1Elos, team2Elos, outcome) {
  const avgElo1 = team1Elos.reduce((a, b) => a + b, 0) / team1Elos.length;
  const avgElo2 = team2Elos.reduce((a, b) => a + b, 0) / team2Elos.length;

  // Expected score for Team 1
  const expected1 = 1 / (1 + Math.pow(10, (avgElo2 - avgElo1) / 400));
  // Expected score for Team 2
  const expected2 = 1 - expected1;

  // Actual scores
  let score1 = 0.5;
  let score2 = 0.5;

  if (outcome === 1) {
    score1 = 1;
    score2 = 0;
  } else if (outcome === 2) {
    score1 = 0;
    score2 = 1;
  }

  // Calculate ELO changes using config K-factor
  const K = config.kFactor;
  const change1 = Math.round(K * (score1 - expected1));
  const change2 = Math.round(K * (score2 - expected2));

  return {
    team1Change: change1,
    team2Change: change2
  };
}
