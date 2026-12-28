# Putting Bariatu Racer online

Multiplayer needs one small program (the race server) running on the internet all the time. That program also serves the game page,
so **one free Render service is the whole deployment**. It needs no database, no API key and no password.

I could not do this part for you: it needs a hosting account in your name.

## The simple way: everything on Render

You need: a GitHub account and a Render account. Both have free plans.

1. Unzip `Bariatu-Racer-source.zip`.
2. On github.com choose **New repository**, name it `bariatu-racer`, then **uploading an existing file**. Drag in everything from *inside* the
   unzipped folder (`site`, `server`, `render.yaml`, `package.json` and the rest). **Commit changes**.
3. On render.com sign in with GitHub, then **New > Blueprint**, pick the `bariatu-racer` repository and **Apply**. `render.yaml` does the rest.
4. After a minute or two the service shows **Live** with an address such as `https://bariatu-racer.onrender.com`. Open it.
5. Test: **Multiplayer > Create race**, press **Share invite**, open the link on a second phone on mobile data, press ready, start.

Without the Blueprint: **New > Web Service**, same repository, Runtime *Node*, Build command `true`, Start command `node server/server.mjs`,
Region *Singapore*, Instance type *Free*.

**Your own address.** In the Render service open **Settings > Custom Domains**, add your domain, and create the DNS record it shows you.
HTTPS is set up for you, and the game switches to secure sockets (`wss://`) by itself.

**Free plan limits.** A free service sleeps after 15 quiet minutes and takes about a minute to wake; the game says so while it waits. It also has
only a tenth of a processor. One race of 4 or 5 friends used about 8% of a processor core in our test, which is close to that limit: fine for a try,
and if bikes stutter for everybody at once, move the service to a paid plan.

## Keeping the page on Netlify

Netlify can serve the page but cannot run the race server, so you still need the Render service above.

1. In `site/js/server-url.js` set `export const RACE_SERVER = 'https://YOUR-SERVICE.onrender.com';`
2. Deploy the `site` folder on Netlify as before.
3. In Render > Environment set `ALLOWED_ORIGINS` to your Netlify address, for example `https://yourgame.netlify.app` (several: separate with commas).

The server address is public information, not a secret, so it is fine in that file.

## Any other host

`Dockerfile` works on Railway, Fly.io, Google Cloud Run (set max instances to 1 and session timeout to 60 minutes) or your own machine:

    docker build -t bariatu-racer . && docker run -p 8080:8080 bariatu-racer

Without Docker, on any computer with Node 18 or newer: `node server/server.mjs`, then open http://localhost:8080. Phones on the same Wi-Fi can
join at `http://YOUR-COMPUTER-IP:8080`.

The host must allow WebSockets and must run **exactly one instance**, because rooms live in that program's memory.

## Settings (environment variables, all optional)

| Name | Default | What it does |
| --- | --- | --- |
| `PORT` | 8080 | Port to listen on. Most hosts set it themselves. |
| `MAX_PLAYERS` / `MIN_PLAYERS` | 8 / 2 | Friends per room (8 is the most the grid takes), and how many are needed to start. |
| `MAX_ROOMS` | 40 | Rooms open at once. |
| `ALLOWED_ORIGINS` | any | Sites whose pages may connect. |
| `RECONNECT_SECONDS` | 45 | How long a dropped rider's place is kept in a race. |
| `LOBBY_GRACE_SECONDS` / `HOST_GRACE_SECONDS` | 20 / 4 | The same in the lobby, and when the host badge moves on. |
| `LOAD_TIMEOUT_SECONDS` | 60 | Longest wait for a slow phone before the countdown. |
| `FINISH_WINDOW_SECONDS` | 90 | Time left for the others after the first friend finishes. |
| `MAX_CONNECTIONS_PER_IP` | 24 | Limit per internet connection. |

Addresses: page `/`, sockets `/ws`, health check `/health`.

Room state is held in memory only. A restart or a new deployment closes open rooms, and players are told so. Nothing about players is stored on the server.

## If something is wrong

| What you see | Why |
| --- | --- |
| "This copy of the game has no race server behind it" | The page is on a plain web host and `server-url.js` is empty. |
| "The race server is not answering" | The service is stopped or still waking. Open its `/health` address in a browser. |
| "Could not open a line to the race server" | Office or college Wi-Fi blocking WebSockets, or `ALLOWED_ORIGINS` does not list your page. |
| Everyone stutters together | The server is too small. Use a bigger plan. |
| One rider stutters | That phone's connection. The lobby shows each rider's delay in ms. |
