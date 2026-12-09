// Original layout: Observatory. The navigation graph and sight blockers are
// shared by the simulator, tactical canvas and Three.js scene.
export const MAP = {
  id: 'observatory', name: 'Observatory', location: 'Mediterranean research station', size: 60,
  sites: { A: { x: 17, z: -14, radius: 5 }, B: { x: -17, z: -14, radius: 5 } },
  nodes: {
    t_spawn: { x: 0, z: 23 }, t_left: { x: -16, z: 19 }, t_right: { x: 17, z: 19 },
    b_main: { x: -18, z: 6 }, a_main: { x: 19, z: 6 }, t_mid: { x: 0, z: 10 },
    mid: { x: 0, z: 0 }, connector: { x: 7, z: -5 }, catwalk: { x: -7, z: -5 },
    a_entry: { x: 18, z: -4 }, b_entry: { x: -18, z: -4 },
    a_site: { x: 17, z: -14 }, b_site: { x: -17, z: -14 },
    a_back: { x: 22, z: -22 }, b_back: { x: -22, z: -22 },
    ct_mid: { x: 0, z: -17 }, ct_spawn: { x: 0, z: -25 },
  },
  edges: [
    ['t_spawn','t_left'], ['t_spawn','t_right'], ['t_spawn','t_mid'],
    ['t_left','b_main'], ['t_right','a_main'], ['t_mid','mid'],
    ['b_main','b_entry'], ['a_main','a_entry'], ['mid','connector'], ['mid','catwalk'],
    ['catwalk','b_entry'], ['connector','a_entry'], ['a_entry','a_site'], ['b_entry','b_site'],
    ['a_site','a_back'], ['b_site','b_back'], ['a_site','ct_mid'], ['b_site','ct_mid'],
    ['ct_mid','ct_spawn'], ['a_back','ct_spawn'], ['b_back','ct_spawn'], ['mid','ct_mid'],
  ],
  buildings: [
    [-9, 11, 8, 10, 6.2], [9, 11, 8, 10, 5.5],
    [-10.5, 1, 6, 5, 5], [10.5, 1, 6, 5, 4.5],
    [-7.5, -11, 7, 5, 6], [7.5, -11, 7, 5, 5.5],
    [-9, 24, 5, 4, 4], [9, 24, 5, 4, 4],
    [-26, 4, 5, 17, 5], [27, 4, 5, 18, 6],
    [-27, -15, 4, 9, 5], [28, -16, 4, 9, 6],
    [-11, -27, 10, 3, 4], [11, -27, 10, 3, 4],
  ],
  cover: [[13,-15,2.1,2.4,1.7], [21,-12,2,2,2.4], [-21,-14,2,2,1.8], [-13,-17,2,3,2.2], [-3,1,1.2,2.2,1.4], [4,6,1.5,2,1.6], [-20,11,1.5,2,1.6]],
};
export const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export function heightAt(x,z) {return x>9&&x<25&&z< -7&&z> -26 ? Math.min(.9,(-7-z)/5*.9):0;}
export function nearestNode(position) {
  return Object.keys(MAP.nodes).reduce((best, id) => distance(position, MAP.nodes[id]) < distance(position, MAP.nodes[best]) ? id : best, 't_spawn');
}
export function findPath(start, end) {
  if (start === end) return [end];
  const costs = { [start]: 0 }, parents = {}, open = new Set([start]);
  while (open.size) {
    const current = [...open].reduce((a,b) => (costs[a] ?? Infinity) < (costs[b] ?? Infinity) ? a : b);
    open.delete(current);
    if (current === end) {
      const result = [end];
      while (result[0] !== start) result.unshift(parents[result[0]]);
      return result;
    }
    for (const edge of MAP.edges) {
      if (!edge.includes(current)) continue;
      const next = edge[0] === current ? edge[1] : edge[0];
      const cost = costs[current] + distance(MAP.nodes[current], MAP.nodes[next]);
      if (cost < (costs[next] ?? Infinity)) { costs[next] = cost; parents[next] = current; open.add(next); }
    }
  }
  return [start];
}
function crossesBox(a, b, [x,z,w,d], padding = 0) {
  let min = 0, max = 1;
  for (const [origin, delta, low, high] of [[a.x,b.x-a.x,x-w/2-padding,x+w/2+padding], [a.z,b.z-a.z,z-d/2-padding,z+d/2+padding]]) {
    if (Math.abs(delta) < .0001) { if (origin < low || origin > high) return false; }
    else {
      const p = (low-origin)/delta, q = (high-origin)/delta;
      min = Math.max(min, Math.min(p,q)); max = Math.min(max, Math.max(p,q));
      if (min > max) return false;
    }
  }
  return true;
}
export function lineOfSight(a, b, smoke = []) {
  if (MAP.buildings.some(box => crossesBox(a,b,box))) return false;
  return !smoke.some(s => crossesBox(a,b,[s.x,s.z,4.8,4.8]));
}
export function coverAt(position) {
  return MAP.cover.some(([x,z,w,d]) => distance(position, {x,z}) < Math.max(w,d) + 1.9) ? .83 : 1;
}
