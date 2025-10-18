
import moment from 'moment';
import { clampRgb, formatHex8 } from 'culori';
import Rand, { PRNG } from 'rand-seed';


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
// note: requires node version >= 22
function* zip(arrays) {
  let iterators = arrays.map(a => a[Symbol.iterator]());
  while (true) {
    let results = iterators.map(it => it.next());
    if (results.some(r => r.done)) return;
    yield results.map(r => r.value);
  }
}

function randomColor(seed) {
  const rand = new Rand(seed, PRNG.xoshiro128ss);

  let hue = ((Math.round(rand.next() * 16) + 13) * -20) % 360;
  let oklch = {
    mode: 'oklch',
    l: 0.9,
    c: 0.4,
    h: hue,
    alpha: 1
  };
  return formatHex8(clampRgb(oklch));
}

function loadingState(dark = false) {
  let timestamp = moment().unix();
  let length = timestamp % 3;
  let dot = ".";
  let loadingText = "Loading." + dot.repeat(length);

  /*
  let bgColour = "#ffffff";
  let textColour = "#000000";
  if (dark) {
    bgColour = "#000000";
    textColour = "#ffffff";
  }
  */

  let response = [
    /*
    {
      type: "box",
      x: 0,
      y: 0,
      width: 2000,
      height: 2000,
      color: bgColour,
    },
    */
    {
      type: "text",
      x: 10,
      y: 10,
      text: loadingText,
      textAlign: "left",
      //"textColor": textColour,
      fontSize: 18
    },
  ];
  return response;
}


export { loadingState, parseBool, randomColor, randomId, zip };
