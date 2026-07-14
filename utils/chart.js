/**
 * Generates a QuickChart URL for ELO progression
 * @param {string} username - Player's username
 * @param {object[]} eloHistory - Array of history objects { elo, timestamp } sorted DESC
 * @returns {string} QuickChart URL
 */
export function getEloChartUrl(username, eloHistory) {
  // Reverse to get chronological order (left to right)
  const history = [...eloHistory].reverse();
  
  const eloData = history.map(h => h.elo);
  // Generate label indices (1, 2, 3...)
  const labels = history.map((_, idx) => `#${idx}`);

  // ChartJS config structure for QuickChart
  const chartConfig = {
    type: 'line',
    data: {
      labels: labels,
      datasets: [
        {
          label: `${username}'s ELO Rating`,
          data: eloData,
          fill: true,
          backgroundColor: 'rgba(88, 101, 242, 0.1)',
          borderColor: '#5865F2',
          borderWidth: 3,
          pointBackgroundColor: '#FFFFFF',
          pointBorderColor: '#5865F2',
          pointRadius: 4,
          lineTension: 0.3
        }
      ]
    },
    options: {
      title: {
        display: true,
        text: `ELO Progression Chart - ${username}`,
        fontColor: '#FFFFFF',
        fontSize: 16
      },
      legend: {
        labels: {
          fontColor: '#B9BBBE'
        }
      },
      scales: {
        yAxes: [
          {
            gridLines: {
              color: 'rgba(255, 255, 255, 0.08)'
            },
            ticks: {
              fontColor: '#B9BBBE',
              fontSize: 11
            }
          }
        ],
        xAxes: [
          {
            gridLines: {
              color: 'rgba(255, 255, 255, 0.04)'
            },
            ticks: {
              fontColor: '#B9BBBE',
              fontSize: 11
            }
          }
        ]
      }
    }
  };

  const chartString = JSON.stringify(chartConfig);
  // Base QuickChart URL with background and dimensions
  const baseUrl = `https://quickchart.io/chart?bkg=%231e1f22&w=600&h=350&c=${encodeURIComponent(chartString)}`;

  return baseUrl;
}
