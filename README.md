# Discord 8mans Matchmaking & Queue Bot

A premium Discord matchmaking bot that manages an 8-player queue, handles drafting by top ELO captains, calculates ELO adjustments dynamically, maintains comprehensive player profiles, and draws progression charts!

## Features

- **Matchmaking Queue**: Players join the queue using `-j` until 8 players are present. Once full, the queue clears and a lobby is initialized.
- **Top ELO Captains**: The two highest ELO players in the lobby are automatically assigned as Team Captains.
- **Alternating Draft**: Captains take turns drafting players (via index number or name lookup) until teams are complete. The last player is auto-assigned.
- **ELO Rating system**: Dynamic calculation using a standard Elo rating system (K-factor = 32).
- **Player Stats & History**: Detailed profile embeds including peak ELO, wins, losses, winrate, and recent matches.
- **Teammate Synergy**: Track whom players win or lose with most often (`-best` / `-worst` teammates).
- **Leaderboards**: Standard ELO leaderboard (`-lb`), Peak rating leaderboard (`-peak`), and Lowest ELO leaderboard (`-lowest`).
- **ELO Chart**: Automatically generates progression line charts of rating history using the QuickChart API.

---

## Installation & Setup

### Prerequisites
- Node.js (v18.0.0 or higher)
- NPM (packaged with Node.js)

### 1. Clone & Install Dependencies
Navigate to the project folder and install dependencies:
```bash
npm install
```

### 2. Set Up Discord Developer Portal
1. Go to the [Discord Developer Portal](https://discord.com/developers/applications).
2. Click **New Application** and give your bot a name.
3. Select **Bot** from the left-hand menu.
4. Click **Reset Token** and copy the bot token.
5. Scroll down to **Privileged Gateway Intents** and enable:
   - **Members Intent** (required to search and list users)
   - **Message Content Intent** (required to read text commands starting with `-`)
6. Save Changes.
7. Go to **OAuth2 > URL Generator**:
   - Under **Scopes**, select `bot`.
   - Under **Bot Permissions**, select:
     - `Read Messages/View Channels`
     - `Send Messages`
     - `Embed Links`
     - `Read Message History`
   - Copy the generated URL at the bottom and paste it in a browser to invite the bot to your server.

### 3. Configure Settings
Rename `.env.example` to `.env` (or edit the existing `.env` file) and paste your bot token:
```ini
DISCORD_TOKEN=your_copied_bot_token_here
PREFIX=-
DEFAULT_ELO=1000
K_FACTOR=32
QUEUE_SIZE=8
DATABASE_FILE=database.sqlite
```

---

## Commands List

### 🎮 Queue & Lobby Commands
- `-j` or `-join` : Join the matchmaking queue.
- `-l` or `-leave` : Leave the queue.
- `-q` or `-queue` : View the current players in queue.
- `-cancel` : Cancel the active match drafting/active match or clear queue (admins only).

### ⚔️ Draft Command
- `-d <index/name>` or `-draft <index/name>` : Draft a player from the available pool (Captains only, turn-based).
  - *Tip: You can use the index number (e.g. `-d 3`) or type the player's name.*

### 🏆 Match Reporting
- `-report win` / `-report loss` / `-report draw` : Report match outcome (Captains only).
  - *Reporting win/loss adjusts ELO for all 8 players and completes the match.*

### 📊 Statistics & Charts
- `-stats [@user]` : View a player profile (wins, losses, win rate, ELO, peak, recent matches).
- `-compare <@user1> [@user2]` : Compare stats of two players side-by-side.
- `-best [@user]` : List teammates with whom this player has the highest win rate.
- `-worst [@user]` : List teammates with whom this player has the lowest win rate.
- `-lowest` : View leaderboard of players with the lowest ELO.
- `-peak` : View the peak ELO leaderboard.
- `-peak [@user]` : Show the peak rating details of a specific user.
- `-elochart [@user]` or `-chart [@user]` : Render a line chart showing the player's ELO progression over time.
- `-lb` or `-leaderboard` : View the top 10 ELO leaderboard.

### 🛡️ Admin Management
- `-forcewin <match_id> <1/2/draw>` : Override and complete an active match.
- `-setelo <@user> <elo_value>` : Manually override a player's ELO rating.

---

## Testing & Verifying
You can run an offline simulation test to verify the database schema, ELO calculations, and statistics tracking:
```bash
npm test
```

## Running the Bot
To start the bot in production mode:
```bash
npm start
```
