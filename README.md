# kit214-assignment-2-vm2

Handles the 3 Game Services

## Configuration
* SSL certificate (as in tut 4)
* pm2
* Node 22 rather than 20
* AssemblyScript
* ecosystem.config.js file:
```javascript
const apps = [{
  name: "kit214-assignment-2-vm2",
  script: "index.js",
  env: {
    NODE_ENV: "production",
    DB_USER: "assignment2",
    DB_PASSWORD: "REDACTED",
    BASE_URL: "https://lab-9fc7177d-1b63-4e84-8a2f-08ef8d705343.australiaeast.cloudapp.azure.com:7014/"
  }
}]

export { apps };
```

## Database structure
```
counter:
  players:
    id
    room_id
    player_name 
  rooms:
    id
    count
    word

voting:
  options:
    id
    room_id
    option_name
    image_url
  players:
    id
    room_id
    player_name
  rooms:
    id
    settings
  votes:
    id
    player_id
    option_id
    room_id
    vote

mineblock:
  players:
    id
    room_id
    player_name 
    last_active
    active
    state: json
  rooms:
    id
    settings
    state
  chunks:
    id
    room_id
    x
    y
    chunk
```

## Mineblock description
The core, math-y functions are in minecore/assembly/index.ts. This includes decompressing the chunks, changing their direction, 
culling hidden blocks and returning the array of blocks. Culling uses the bitmask algorithm from [here](https://www.youtube.com/watch?v=qnGoGq7DWMc).
Run npm asbuild in minecore to build the AssemblyScript.

minestate.js handles rendering state and when a tick occurs. All calls to minestate rely on the same tick, so as not to duplicate work.
minestate then uses the data from minecore to construct the indiviual list of boxes sent to the frontend, culling any outside the viewport.

mineinput.js handles player input, updateing the player state and sometimes chunk data.

mineblock.js handles the boilerplate for interacting with the frontend.

Chunks are 16x16x16. They are stored compressed, by storing coordinates in the first three 4-bit sections of a Uint16 and the block type in the last, 
then skipping any blocks of the same type. They are decompressed into flat Uint8Arrays of length 4096.
