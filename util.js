
import moment from 'moment';

function randomId() {
  return Math.random().toString(36).substring(2, 5).toUpperCase();
}

function parseBool(value) {
  value = value.toLowerCase();
  if (value == "true") {
    return true;
  } else {
    return false;
  }
}

// Credit: https://www.slingacademy.com/article/javascript-how-to-iterate-through-2-arrays-in-parallel/
function* zip(arrays) {
  let iterators = arrays.map(a => a[Symbol.iterator]());
  while (true) {
    let results = iterators.map(it => it.next());
    if (results.some(r => r.done)) return;
    yield results.map(r => r.value);
  }
}

function loadingState(dark = false) {
  let timestamp = moment().unix();
  let length = timestamp % 3;
  let dot = ".";
  let loadingText = "Loading." + dot.repeat(length);

  let bgColour = "#ffffff";
  let textColour = "#000000";
  if (dark) {
    bgColour = "#000000";
    textColour = "#ffffff";
  }

  let response = [
    {
      type: "box",
      x: 0,
      y: 0,
      width: 2000,
      height: 2000,
      color: bgColour,
    },
    {
      type: "text",
      x: 10,
      y: 10,
      text: loadingText,
      textAlign: "left",
      color: "#00000000",
      "textColor": textColour,
      fontSize: 18
    },
  ];
  return response;
}


export { loadingState, parseBool, randomId, zip };
