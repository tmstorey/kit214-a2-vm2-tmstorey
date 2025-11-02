# kit214-assignment-2-vm2

Handles the 3 Game Services

## Configuration
* SSL certificate (as in tut 4)
* pm2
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
