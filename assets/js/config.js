/* ==========================================================================
   EDIT ME
   Everything you are likely to change lives in this file.
   ========================================================================== */

const CONFIG = {
  // Shown in the Contact section with a copy button.
  discordUsername: 'n1euxz',

  // Where every "Message me on Discord" button goes: your profile or a server invite.
  discordLink: 'https://discord.com/users/1335582992843804672',

  // GitHub accounts used for the live repo and star counts.
  githubUsers: ['NeuzGG', 'ryxu-xo', 'Enyzelle'],
};

/* The project list. cat: bot | lib | tool | web
   stars are only the starting numbers, the live ones load from GitHub. */
const ARCHIVE = [
  { name: 'EnyzMid', repo: 'Enyzelle/EnyzMid', desc: 'Custom Discord status for YouTube, Netflix, Spotify and more. A simpler PreMiD.', lang: 'Python', cat: 'tool', stars: 7 },
  { name: 'Discord Bot Creator', repo: 'Enyzelle/Discord-Bot-Creator', desc: 'A script that sets up a new Discord bot for you.', lang: 'Shell', cat: 'tool', stars: 6 },
  { name: 'Lavaflow', repo: 'ryxu-xo/lavaflow', desc: 'My second Lavalink client, this time in TypeScript.', lang: 'TypeScript', cat: 'lib', stars: 0 },
  { name: 'robloxian-api', repo: 'NeuzGG/robloxian-api', desc: 'Roblox API wrapper for Node.js. Switches proxy when one stops working.', lang: 'JavaScript', cat: 'lib', stars: 0 },
  { name: 'Gehlee', repo: 'Enyzelle/Gehlee', desc: 'K-pop card collecting bot. Trades, daily rewards, leaderboard.', lang: 'discord.js', cat: 'bot', stars: 2 },
  { name: 'neuz-qrph', repo: 'NeuzGG/neuz-qrph', desc: 'Reads and makes GCash and InstaPay QR codes. No dependencies.', lang: 'Node.js', cat: 'lib', stars: 0 },
  { name: 'Moosek', repo: 'ryxu-xo/Moosek', desc: 'Music bot, runs on Euralink.', lang: 'JavaScript', cat: 'bot', stars: 1 },
  { name: 'Stellar Music', repo: 'Enyzelle/Stellar-Bot', desc: 'Music and moderation bot.', lang: 'JavaScript', cat: 'bot', stars: 3 },
  { name: 'Stellar Bot Web', repo: 'Enyzelle/Stellar-Bot-Web', url: 'https://stellar-bot-web.vercel.app', desc: 'The website for Stellar.', lang: 'HTML and CSS', cat: 'web', stars: 0 },
  { name: 'RyxuMod', repo: 'ryxu-xo/RyxuMod', desc: 'Mod menu for Geometry Dash.', lang: 'C++', cat: 'tool', stars: 3 },
  { name: 'BetterDiscord Plugins', repo: 'Enyzelle/BetterDiscord-Plugins', desc: 'My BetterDiscord plugins.', lang: 'JavaScript', cat: 'tool', stars: 4 },
  { name: 'Spotify Lyrics Status', repo: 'ryxu-xo/Spotify-Discord-Lyrics-Status', desc: 'Puts the lyrics of what you’re playing in your Discord status, line by line.', lang: 'JavaScript', cat: 'tool', stars: 0 },
  { name: 'Euralink', repo: 'ryxu-xo/euralink', desc: 'My first Lavalink client.', lang: 'JavaScript', cat: 'lib', stars: 1 },
  { name: 'VALORANT Optimizer', repo: 'NeuzGG/neuz-valorant-optimizer', desc: 'Checks your PC and sets VALORANT up for more FPS.', lang: 'Python', cat: 'tool', stars: 0 },
  { name: 'NeuzGG Discord RPC', repo: 'NeuzGG/DiscordRPC', desc: 'Discord status for the NeuzGG streaming site, with a “Watch along” button.', lang: 'JavaScript', cat: 'tool', stars: 0 },
  { name: 'TikTok Repost Purge', repo: 'ryxu-xo/TikTok-Repost-Purge', desc: 'Deletes all your TikTok reposts for you.', lang: 'Chrome extension', cat: 'tool', stars: 0 },
  { name: 'EnyzelleLibrary', repo: 'Enyzelle/EnyzelleLibrary', desc: 'The shared code behind my BetterDiscord plugins.', lang: 'JavaScript', cat: 'lib', stars: 1 },
  { name: 'lyrlib-api', repo: 'ryxu-xo/lyrlib-api', desc: 'Lyrics API for music bots.', lang: 'TypeScript', cat: 'lib', stars: 0 },
  { name: 'Lavalink Encoder', repo: 'ryxu-xo/ryxu-xo-lavalink-encoder', desc: 'Encodes and decodes Lavalink tracks.', lang: 'TypeScript', cat: 'lib', stars: 0 },
  { name: 'lava-voice-status', repo: 'ryxu-xo/lava-voice-status', desc: 'Shows the current song on the voice channel. Plugin for lava.ts.', lang: 'JavaScript', cat: 'lib', stars: 0 },
  { name: 'Bot Creator Advanced', repo: 'Enyzelle/Discord-Bot-Creator-ADVANCED', desc: 'Same idea as Bot Creator, more languages.', lang: 'Shell', cat: 'tool', stars: 2 },
  { name: 'Stellar', repo: 'Enyzelle/Stellar', desc: 'Moderation, auto-roles and logs.', lang: 'Discord bot', cat: 'bot', stars: 0 },
  { name: 'Desktop Music Player', repo: 'Enyzelle/Desktop-Music-Player', desc: 'Plays local files and Spotify.', lang: 'Python', cat: 'tool', stars: 0 },
];

/* The city in the About section: public GitHub contributions per month, per account.
   Copied from the GitHub profiles on 26 Dec 2026. Add a line for each new month. */
const CITY = {
  '2024-11': { Enyzelle: 1 }, '2024-12': { Enyzelle: 106 },
  '2025-01': { Enyzelle: 39 }, '2025-02': { Enyzelle: 20 }, '2025-03': { Enyzelle: 5 },
  '2025-09': { 'ryxu-xo': 6 }, '2025-10': { 'ryxu-xo': 1 }, '2025-11': { 'ryxu-xo': 1, NeuzGG: 1 }, '2025-12': { 'ryxu-xo': 1 },
  '2026-02': { 'ryxu-xo': 5 }, '2026-03': { 'ryxu-xo': 5 },
  '2026-06': { NeuzGG: 11 }, '2026-07': { NeuzGG: 8 }, '2026-09': { NeuzGG: 51 }, '2026-10': { NeuzGG: 3 }, '2026-12': { NeuzGG: 1 },
};
