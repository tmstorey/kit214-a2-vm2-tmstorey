
import moment from 'moment';

function randomId() {
  return Math.random().toString(36).substring(2, 5).toUpperCase();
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

export { randomId, loadingState };
