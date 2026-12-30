// Adapted from Down My Street on main. x east and z south, in metres around the selected place.
import { areaOf, boundsOf, boxOf, centreOf, cutLine, cutRing, distanceTo, Grid, hash, inside, nearestOn, tidy } from "./shape.js";
import { loadTile, metresAt, tilesAround, toWorld, ZOOM } from "./tiles.js";

export const REACH = 600;
const LAYERS = ["building", "transportation", "transportation_name", "landcover", "landuse", "park", "water", "place"];
const widths = { motorway: 13, trunk: 12, primary: 10.5, secondary: 9, tertiary: 7.5, minor: 6, service: 3.6, track: 3, busway: 6, raceway: 9, path: 2.2, rail: 3, transit: 3 };
const drives = new Set(["motorway", "trunk", "primary", "secondary", "tertiary", "minor", "busway"]);
const nameOf = (props) => String(props.name ?? props["name:latin"] ?? props.name_en ?? "").trim();
/** Rough guess of the storeys where the map does not know the height. */
function guessHeight(area, density, roll) {
  if (area < 28) return 2.5 + roll * 0.5;
  if (area > 1800) return 6 + roll * 7;
  if (density < 0.24) return area < 380 ? 3.1 + (roll > 0.42 ? 2.9 : 0) + roll * 0.4 : 5 + roll * 5;
  return (2 + Math.floor(roll * 3.6) + (density > 0.4 ? 1 : 0)) * 3.15 + 0.6;
}

// A target inside the roof, away from edges and courtyards.
export function onRoof({ ring, holes, bounds: [x0, z0, x1, z1], x, z }) {
  const roomAt = (x, z) => (inside(ring, x, z) && !holes.some((hole) => inside(hole, x, z)) ? Math.min(...[ring, ...holes].map((one) => distanceTo(one, x, z))) : -1);
  let best = { x, z, room: roomAt(x, z) };
  for (let i = 1; i < 12; i++) for (let j = 1; j < 12; j++) {
    const at = { x: x0 + ((x1 - x0) * i) / 12, z: z0 + ((z1 - z0) * j) / 12 };
    const room = roomAt(at.x, at.z);
    if (room > best.room + 0.3) best = { ...at, room };
  }
  return { score: 0, x: best.x, z: best.z, nx: 0, nz: 1, wx: best.x, wz: best.z - Math.max(1.5, Math.min(3, best.room + 0.5)), roof: true };
}

export function buildTown(tiles, { lat, lon, number }) {
  const [ox, oy] = toWorld(lat, lon);
  const scale = metresAt(lat);
  const n = 2 ** ZOOM;
  const buildings = [];
  const roads = [];
  const named = [];
  const greens = [];
  const waters = [];
  const places = [];

  for (const { tile, layers } of tiles) {
    const local = (extent) => {
      const k = scale / (n * extent);
      const bx = (tile.left / n - ox) * scale;
      const bz = (tile.y / n - oy) * scale;
      return (points) => {
        const out = new Array(points.length);
        for (let i = 0; i < points.length; i += 2) {
          out[i] = bx + points[i] * k;
          out[i + 1] = bz + points[i + 1] * k;
        }
        return out;
      };
    };
    const edge = (extent) => {
      const make = local(extent);
      const [x0, z0, x1, z1] = make([0, 0, extent, extent]);
      return { make, x0, z0, x1, z1 };
    };
    const near = ([x0, z0, x1, z1], more = 0) => x0 < REACH + more && x1 > -REACH - more && z0 < REACH + more && z1 > -REACH - more;

    const houses = layers.building;
    if (houses) {
      const { make, x0, z0, x1, z1 } = edge(houses.extent);
      for (const { type, props, parts } of houses.features) {
        if (type !== 3) continue;
        if (props.hide_3d) continue;
        let last = null;
        for (const part of parts) {
          if (part.length < 6) continue;
          const size = areaOf(part);
          const whole = make(part);
          if (size < 0) {
            // A courtyard belongs to the house before it.
            if (last) {
              const hole = tidy(cutRing(whole, x0, z0, x1, z1));
              if (hole.length >= 6 && Math.abs(areaOf(hole)) > 6) last.holes.push(hole);
            }
            continue;
          }
          last = null;
          if (!near(boundsOf(whole))) continue;
          const ring = tidy(cutRing(whole, x0, z0, x1, z1));
          if (ring.length < 6) continue;
          const area = areaOf(ring);
          if (area < 5) continue;
          const known = Number.isFinite(props.render_height) && props.render_height !== 5 && props.render_height > 0 && props.render_height <= 1000;
          last = {
            ring,
            holes: [],
            area,
            known,
            height: known ? props.render_height : 0,
            base: props.render_min_height > 0 && known ? Math.min(props.render_min_height, props.render_height - 1) : 0,
            edge: [x0, z0, x1, z1],
          };
          buildings.push(last);
        }
      }
    }

    for (const name of ["transportation", "transportation_name"]) {
      const layer = layers[name];
      if (!layer) continue;
      const { make, x0, z0, x1, z1 } = edge(layer.extent);
      for (const { type, props, parts } of layer.features) {
        if (type !== 2) continue;
        const kind = String(props.class ?? "").replace("_construction", "");
        if (!(kind in widths) || props.brunnel === "tunnel" || props.subclass === "subway" || props.subclass === "corridor" || props.subclass === "platform") continue;
        for (const part of parts)
          for (const line of cutLine(make(part), x0, z0, x1, z1)) {
            if (line.length < 4 || !near(boundsOf(line))) continue;
            if (name === "transportation") roads.push({ kind, line, width: widths[kind], steps: props.subclass === "steps" });
            else if (nameOf(props)) named.push({ kind, line, name: nameOf(props) });
          }
      }
    }

    for (const [name, list] of [
      ["landcover", greens],
      ["park", greens],
      ["landuse", greens],
      ["water", waters],
    ]) {
      const layer = layers[name];
      if (!layer) continue;
      const { make, x0, z0, x1, z1 } = edge(layer.extent);
      for (const { type, props, parts } of layer.features) {
        if (type !== 3) continue;
        const kind = String(props.class ?? name);
        if (name === "landuse" && !["cemetery", "pitch", "playground"].includes(kind)) continue;
        if (name === "water" && (props.brunnel === "tunnel" || kind === "swimming_pool")) continue;
        let last = null;
        for (const part of parts) {
          const ring = cutRing(make(part), x0, z0, x1, z1);
          // An island in the water before it.
          if (areaOf(part) < 0) {
            if (last && ring.length >= 6) last.holes.push(ring);
            continue;
          }
          last = null;
          if (ring.length >= 6 && near(boundsOf(ring))) list.push((last = { kind, ring, holes: [], bounds: boundsOf(ring) }));
        }
      }
    }

    const settled = layers.place;
    if (settled) {
      const { make } = edge(settled.extent);
      for (const { props, parts } of settled.features) {
        if (!parts[0] || !nameOf(props)) continue;
        const [x, z] = make(parts[0]);
        places.push({ x, z, name: nameOf(props), kind: String(props.class) });
      }
    }
  }

  // How closely built is it here? Decides how tall the unknown houses are.
  const cell = 90;
  const built = new Map();
  for (const house of buildings) {
    [house.x, house.z] = centreOf(house.ring);
    const key = `${Math.round(house.x / cell)},${Math.round(house.z / cell)}`;
    built.set(key, (built.get(key) ?? 0) + house.area);
  }
  const densityAt = (x, z) => {
    let sum = 0;
    const i = Math.round(x / cell);
    const j = Math.round(z / cell);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) sum += built.get(`${i + a},${j + b}`) ?? 0;
    return sum / (9 * cell * cell);
  };
  // Pitched roofs are rare from Morocco to India.
  const flatCountry = lat > 8 && lat < 37.5 && lon > -18 && lon < 90;
  const grid = new Grid(24);
  let lookAhead = 32;
  buildings.forEach((house, id) => {
    house.id = id;
    house.seed = hash(Math.round(house.x * 1.7) + Math.round(house.z * 2.3) * 0.731 + house.area * 0.013);
    house.density = densityAt(house.x, house.z);
    const roll = hash(house.seed * 91.7 + 3.1);
    if (!house.known) house.height = guessHeight(house.area, house.density, roll);
    house.bounds = boundsOf(house.ring);
    const box = boxOf(house.ring);
    house.box = box;
    const [a, b, c, d] = house.edge;
    const cut = house.bounds[0] <= a + 0.05 || house.bounds[1] <= b + 0.05 || house.bounds[2] >= c - 0.05 || house.bounds[3] >= d - 0.05;
    const square = box ? house.area / box.area : 0;
    const pitched = !cut && box && !house.holes.length && !house.base && square > 0.7 && box.hw > 1.9 && box.hw < 8.5 && house.area > 26 && house.height < 14.5 && hash(house.seed * 13.7) > (flatCountry ? 0.86 : house.density > 0.42 ? 0.42 : 0.07);
    house.roof = pitched ? (hash(house.seed * 5.3) > 0.68 && box.hl > box.hw * 1.15 ? "hip" : "gable") : "flat";
    if (pitched) {
      house.slope = Math.tan(((30 + hash(house.seed * 7.7) * 14) * Math.PI) / 180);
      // A known height is the ridge; the eaves are lower.
      house.eaves = house.known ? Math.max(2.3, house.height - box.hw * house.slope) : house.height;
      house.top = house.eaves + box.hw * house.slope;
    } else {
      house.eaves = house.height;
      house.top = house.height;
    }
    // A very low house has low rooms: without that it would have neither a door nor a window.
    house.floor = Math.min(2.85 + hash(house.seed * 23.3) * 0.55, Math.max(2.2, house.eaves + 0.2));
    lookAhead = Math.max(lookAhead,house.top / 1.45 + 6);
    grid.add(house, ...house.bounds);
  });
  const houseAt = (x, z) => {
    for (const house of grid.near(x, z)) if (inside(house.ring, x, z) && !house.holes.some((hole) => inside(hole, x, z))) return house;
    return null;
  };

  // Your home is a mapped roof, never an invented house.
  const ax = 0, az = 0;
  let home = houseAt(ax, az);
  if (!home) {
    let best = Infinity;
    for (const house of grid.near(ax, az, 160)) {
      if (house.area < 30) continue;
      const far = distanceTo(house.ring, ax, az) + (house.area > 2500 ? 40 : 0) + (house.area < 45 ? 15 : 0);
      if (far < best) {
        best = far;
        home = house;
      }
    }
  }
  if (home) home.home = true;
  const lanes = new Grid(40);
  for (const road of roads) for (let i = 0; i + 3 < road.line.length; i += 2) lanes.add({ road, i }, Math.min(road.line[i], road.line[i + 2]), Math.min(road.line[i + 1], road.line[i + 3]), Math.max(road.line[i], road.line[i + 2]), Math.max(road.line[i + 1], road.line[i + 3]));
  const roadNear = (x, z, r, want = (road) => drives.has(road.kind)) => {
    let best = null;
    for (const { road, i } of lanes.near(x, z, r)) {
      if (!want(road)) continue;
      const hit = nearestOn(road.line[i], road.line[i + 1], road.line[i + 2], road.line[i + 3], x, z);
      if (hit.far <= r && (!best || hit.far < best.far)) {
        const dx = road.line[i + 2] - road.line[i];
        const dz = road.line[i + 3] - road.line[i + 1];
        const long = Math.hypot(dx, dz) || 1;
        best = { ...hit, road, ux: dx / long, uz: dz / long };
      }
    }
    return best;
  };
  /** Whether a road, with its pavement, covers this place. The nearest road is not always the one that does. */
  const pavedAt = (x, z, extra = 0) => {
    for (const { road, i } of lanes.near(x, z, 14)) {
      const bare = ["path", "track", "service", "rail", "transit", "motorway"].includes(road.kind);
      if (nearestOn(road.line[i], road.line[i + 1], road.line[i + 2], road.line[i + 3], x, z).far < road.width / 2 + (bare ? 0 : 2.1) + extra) return true;
    }
    return false;
  };
  // The names of tunnels do not belong to the streets above them.
  const open = named.filter(({ line }) => {
    let hits = 0;
    let all = 0;
    for (let i = 0; i + 3 < line.length; i += 2) {
      all++;
      if (roadNear((line[i] + line[i + 2]) / 2, (line[i + 1] + line[i + 3]) / 2, 5, () => true)) hits++;
    }
    return hits * 2 >= all;
  });
  named.length = 0;
  named.push(...open);
  const streetOf = (x, z, r = 90) => {
    let best = null;
    for (const street of named)
      for (let i = 0; i + 3 < street.line.length; i += 2) {
        const hit = nearestOn(street.line[i], street.line[i + 1], street.line[i + 2], street.line[i + 3], x, z);
        const far = hit.far + (street.kind === "path" || street.kind === "service" ? 12 : 0);
        if (far < r && (!best || far < best.far)) best = { name: street.name, far };
      }
    return best?.name ?? "";
  };

  const greenGrid = new Grid(48);
  for (const green of greens) greenGrid.add(green, ...green.bounds);
  const greenAt = (x, z) => {
    let found = null;
    for (const green of greenGrid.near(x, z)) if (green.kind !== "sand" && green.kind !== "ice" && inside(green.ring, x, z)) found = green.kind === "wood" ? green : (found ?? green);
    return found;
  };

  const waterGrid = new Grid(48);
  for (const water of waters) waterGrid.add(water, ...water.bounds);
  const waterAt = (x, z) => {
    for (const water of waterGrid.near(x, z)) if (inside(water.ring, x, z) && !water.holes.some((hole) => inside(hole, x, z))) return water;
    return null;
  };

  return { lookAhead, buildings, home, roads, named, greens, waters, grid, houseAt, pavedAt, greenAt, waterAt, streetOf, town: places.sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z))[0]?.name ?? "" };
}

export async function loadTown(place, onStep, cachedOnly, signal) {
  const list = tilesAround(place.lat, place.lon, REACH);
  let done = 0;
  onStep?.(0, list.length);
  const tiles = await Promise.all(
    list.map(async (tile) => {
      const layers = await loadTile(tile, LAYERS, cachedOnly, signal);
      onStep?.(++done, list.length);
      return { tile, layers };
    }),
  );
  return buildTown(tiles, place);
}
