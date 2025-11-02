
import * as cheerio from 'cheerio';
import * as fs from 'fs';
import { zip } from './util.js';

//const URL = "https://www.utas.edu.au/about/academic-structure/information-and-communication-technology/industry-aligned-projects/showcase-events/ict-showcase-2025-semester-2/_nocache";

async function scrapeOptions(roomId) {
  // UTAS blocked my scraper so it doesn't work, so I load a local copy instead
  /*
  let fetchOptions = {
    "headers": {
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/127.0.0.0 Safari/537.36",
    }
  };
  let response = await fetch(URL, fetchOptions);
  let html = await response.text();
  let $ = cheerio.load(html);
  */
  const buffer = fs.readFileSync('showcase.html');
  const $ = cheerio.loadBuffer(buffer);
  let $sections = $("#content1-1381297 section");
  let options = [];
  let images = [];
  $sections.each((i, elem)=>{
    let text = $(elem).find("h2").text();
    options.push(text);
    let imageDiv = $(elem).find(".feature-story-promo__image").find("div");
    let style = imageDiv.attr("style");
    let match = style.match(/background-image:\surl\('([^\)]*)'\)/);
    if (match && match[1] && false) { // UTAS also blocks their images being loaded :(
      images.push(match[1]);
    } else {
      images.push(null);
    }
  });
  let ids = new Array(options.length).fill(roomId);
  return zip([ids, options, images]).toArray();
}


export default scrapeOptions;
