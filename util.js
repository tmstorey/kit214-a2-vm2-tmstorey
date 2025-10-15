
function randomId() {
  return Math.random().toString(36).substring(2, 5).toUpperCase();
}

export { randomId };
