// Translate a screen tap to the map and pick the nearest reachable build slot.
function mapPointFromClient(clientX, clientY, rect, width, height, rotated=false) {
  if (rect.width <= 0 || rect.height <= 0) return null;
  const x=(clientX-rect.left)/rect.width,y=(clientY-rect.top)/rect.height;
  return rotated?{x:y*width,y:(1-x)*height}:{x:x*width,y:y*height};
}
function visibleBuildingSlot(slots, point, occupied, towerScale=1) {
  // Buildings rise above their pads in the painting. Give taps on the body
  // to the most foreground building, using the same ground-depth convention.
  let visible = -1, depth = -Infinity;
  for(const slot of occupied){
    const [x,y]=slots[slot];
    if(y>depth&&Math.abs(point.x-x)<=24*towerScale&&point.y>=y+5-67*towerScale&&point.y<y-22){visible=slot;depth=y;}
  }
  return visible;
}
function nearestBuildSlot(slots, point, rectWidth, mapWidth, occupied=[],towerScale=1) {
  const visible=visibleBuildingSlot(slots,point,occupied,towerScale);
  if(visible>=0)return visible;
  const scale=rectWidth/mapWidth;
  const radius=Math.max(22,Math.min(34,38*scale))/scale;
  let selected = -1, distance = radius;
  for (let i=0;i<slots.length;i++) {
    const d=Math.hypot(point.x-slots[i][0],point.y-slots[i][1]);
    if(d<distance){distance=d;selected=i;}
  }
  return selected;
}
function mobileRallyPoint(state, point, rectWidth, mapWidth) {
  const nearest=nearestBarracksRoad(state,point);
  const tolerance=Math.max(20,22*mapWidth/rectWidth);
  return nearest && nearest.distance<=tolerance ? nearest.point : point;
}
