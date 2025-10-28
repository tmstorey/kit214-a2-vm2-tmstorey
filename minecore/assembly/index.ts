
class ScreenCoordinate {
  x: i32 = 0;
  y: i32 = 0;
}

export function toScreenCoordinates(a: i32, b: i32, c: i32, baseX: i32, baseY: i32): ScreenCoordinate {
  /*
  Trimetric projection function
  Uses ABC coordinate system to avoid unneccessary confusion
  A is Altitude, B is Breadth, C is Couldn't think of a C word
  c  a       b
   \ |   _.-'
    \|.-'
     '
  a lines of blocks are 72 pixels in height
  b lines are 72 pixels in witdh and 36 in height
  c lines are 48 in both width and height  
  x =   0a + 72b - 48c
  y = -72a - 36b - 48c
  */
  let coordinates = new ScreenCoordinate;
  coordinates.x = baseX + (72 * b) - (48 * c);
  coordinates.y = baseY + (-72 * a) + (-36 * b) + (-48 * c);
  return coordinates;

}
