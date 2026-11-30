# Tears in Rain

Escaped replicants glide along three neon rails. Soak them with rain before the
storm runs dry. Its id is still `water-cannon`, so its scores and links carry
over from when the booth was called Water Cannon.

## How to play

- Move the mouse to aim the cannon, and click to fire a shot of rain.
- You have 15 shots. The game ends when the storm runs dry and the last shot has landed.
- Click again on the game over screen to play another round.

## Scoring

Each target scores 10 points for every 60 px/s of speed, rounded up:

| Rail   | Speed    | Points |
| ------ | -------- | ------ |
| Top    | 180 px/s | 30     |
| Middle | 120 px/s | 20     |
| Bottom | 60 px/s  | 10     |

Your final score is saved to the carnival's score board when the game ends.

## Options

Add `?shots=25` to the page URL to change the size of the tank, for example
`http://localhost:5173/?shots=25#/play/water-cannon`.

## Files

- `game.ts`: the game logic (`createState`, `fire`, `step`, `scoreForHit`) and the
  `waterCannon` entry, the default export the midway finds.
- `game.test.ts`: tests for the game logic.
