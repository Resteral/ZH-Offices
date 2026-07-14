import { dbService } from './database.js';
import { calculateEloChanges } from './utils/elo.js';
import { getEloChartUrl } from './utils/chart.js';

console.log('🧪 Starting Discord Queue Bot Verification Script...\n');

try {
  // 1. Verify Player creation and default values
  console.log('1. Verifying player creation...');
  const player1 = dbService.getOrCreatePlayer('111111', 'Alice');
  const player2 = dbService.getOrCreatePlayer('222222', 'Bob');
  const player3 = dbService.getOrCreatePlayer('333333', 'Charlie');
  const player4 = dbService.getOrCreatePlayer('444444', 'David');
  const player5 = dbService.getOrCreatePlayer('555555', 'Eve');
  const player6 = dbService.getOrCreatePlayer('666666', 'Frank');
  const player7 = dbService.getOrCreatePlayer('777777', 'Grace');
  const player8 = dbService.getOrCreatePlayer('888888', 'Hank');

  console.log(`✅ Players created: ${player1.username} (${player1.elo} ELO), ${player2.username} (${player2.elo} ELO)`);

  // 2. Set mock ELO ratings to simulate captain assignment
  console.log('\n2. Setting ELOs to test sorting and captains...');
  dbService.setPlayerElo('111111', 'Alice', 1200); // Highest ELO (Cap 1)
  dbService.setPlayerElo('222222', 'Bob', 1150);   // Second Highest ELO (Cap 2)
  dbService.setPlayerElo('333333', 'Charlie', 1000);
  dbService.setPlayerElo('444444', 'David', 950);
  dbService.setPlayerElo('555555', 'Eve', 1050);
  dbService.setPlayerElo('666666', 'Frank', 900);
  dbService.setPlayerElo('777777', 'Grace', 1010);
  dbService.setPlayerElo('888888', 'Hank', 980);

  const updatedAlice = dbService.getOrCreatePlayer('111111', 'Alice');
  const updatedBob = dbService.getOrCreatePlayer('222222', 'Bob');
  console.log(`✅ Alice ELO updated to: ${updatedAlice.elo} (Peak: ${updatedAlice.peak_elo})`);
  console.log(`✅ Bob ELO updated to: ${updatedBob.elo} (Peak: ${updatedBob.peak_elo})`);

  // 3. Test Leaderboard queries
  console.log('\n3. Testing leaderboards...');
  const leaderboard = dbService.getLeaderboard(5);
  console.log('🏆 Top 5 Players:');
  leaderboard.forEach((p, idx) => console.log(`  #${idx+1}: ${p.username} - ${p.elo} ELO`));

  const lowestLb = dbService.getLowestLeaderboard(3);
  console.log('📉 Bottom 3 Players (Lowest ELO):');
  lowestLb.forEach((p, idx) => console.log(`  #${idx+1}: ${p.username} - ${p.elo} ELO`));

  // 4. Test ELO Calculation
  console.log('\n4. Testing ELO rating formula...');
  // Team 1: Alice, Charlie, Eve, Grace (Avg: ~1067)
  // Team 2: Bob, David, Frank, Hank (Avg: ~995)
  const team1Elos = [1200, 1000, 1050, 1010];
  const team2Elos = [1150, 950, 900, 980];
  
  // Alice team wins
  const winResults = calculateEloChanges(team1Elos, team2Elos, 1);
  console.log(`✅ Team 1 wins scenario ELO shifts: Team 1: ${winResults.team1Change >= 0 ? '+' : ''}${winResults.team1Change}, Team 2: ${winResults.team2Change}`);
  
  // Bob team wins
  const lossResults = calculateEloChanges(team1Elos, team2Elos, 2);
  console.log(`✅ Team 2 wins scenario ELO shifts: Team 1: ${lossResults.team1Change}, Team 2: ${lossResults.team2Change >= 0 ? '+' : ''}${lossResults.team2Change}`);

  // Draw
  const drawResults = calculateEloChanges(team1Elos, team2Elos, 0);
  console.log(`✅ Draw scenario ELO shifts: Team 1: ${drawResults.team1Change}, Team 2: ${drawResults.team2Change}`);

  // 5. Simulate drafting cycle and database match logging
  console.log('\n5. Simulating a match cycle in the DB...');
  const matchId = dbService.createMatch('111111', '222222');
  console.log(`✅ Match created with ID: #${matchId}`);

  // Add players with their before ratings
  const team1Players = ['111111', '333333', '555555', '777777'];
  const team2Players = ['222222', '444444', '666666', '888888'];

  team1Players.forEach(id => {
    const p = dbService.getOrCreatePlayer(id);
    dbService.addMatchPlayer(matchId, id, 1, p.elo);
  });
  team2Players.forEach(id => {
    const p = dbService.getOrCreatePlayer(id);
    dbService.addMatchPlayer(matchId, id, 2, p.elo);
  });

  // Finalize drafting and make active
  dbService.finalizeMatch(matchId, 'active', null);
  console.log(`✅ Match status updated to 'active'`);

  // Team 1 wins match
  const matchShift = calculateEloChanges(
    team1Players.map(id => dbService.getOrCreatePlayer(id).elo),
    team2Players.map(id => dbService.getOrCreatePlayer(id).elo),
    1
  );

  // Apply rating changes
  team1Players.forEach(id => {
    const p = dbService.getOrCreatePlayer(id);
    const newElo = p.elo + matchShift.team1Change;
    dbService.updatePlayerStats(id, newElo, true, false, false);
    dbService.updateMatchPlayerEloAfter(matchId, id, newElo);
  });
  team2Players.forEach(id => {
    const p = dbService.getOrCreatePlayer(id);
    const newElo = p.elo + matchShift.team2Change;
    dbService.updatePlayerStats(id, newElo, false, true, false);
    dbService.updateMatchPlayerEloAfter(matchId, id, newElo);
  });

  dbService.finalizeMatch(matchId, 'completed', 1);
  console.log(`✅ Match #${matchId} completed. Team 1 won.`);

  // Check stats for player 1 (Alice)
  const aliceStats = dbService.getOrCreatePlayer('111111');
  console.log(`✅ Alice Stats: ${aliceStats.wins}W - ${aliceStats.losses}L, Current ELO: ${aliceStats.elo} (Peak: ${aliceStats.peak_elo})`);

  // 6. Verify teammate statistics queries
  console.log('\n6. Checking teammate statistics...');
  const teammateStats = dbService.getTeammateStats('111111');
  console.log(`✅ Teammates for Alice:`);
  teammateStats.forEach(t => {
    console.log(`  - ${t.teammate_username}: ${t.wins}W - ${t.losses}L (${t.games_played} games)`);
  });

  // 7. Verify ELO progression chart URL generation
  console.log('\n7. Generating ELO Progression Chart URL...');
  const eloHistory = dbService.getEloHistory('111111', 10);
  const chartUrl = getEloChartUrl('Alice', eloHistory);
  console.log(`✅ Chart URL: ${chartUrl.slice(0, 100)}...`);

  console.log('\n🎉 ALL TESTS AND VERIFICATION SUCCESSFUL!');
} catch (err) {
  console.error('\n❌ VERIFICATION FAILED WITH ERROR:', err);
  process.exit(1);
}
