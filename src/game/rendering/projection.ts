/** Map projections and camera. Shared by the renderer and the hit-testing code. */

export interface Camera {
  /** centre of the view in map coordinates */
  cx: number;
  cy: number;
  zoom: number;
  /** 0 = flat, 1 = sphere (kept for the toggle) */
  globe: number;
  width: number;
  height: number;
  dpr: number;
}

/**
 * Equirectangular (Plate Carrée) projection with a Miller-like latitude
 * compression so polar regions do not stretch absurdly. This is a real map
 * projection, so every border is in the right place.
 */
export function projectFlat(lon: number, lat: number, cam: Camera): [number, number] {
  const baseW = 2048 * cam.zoom;
  const baseH = baseW / 2;
  const x = ((lon + 180) / 360) * baseW;
  const phi = (lat * Math.PI) / 180;
  const miller = 1.25 * Math.log(Math.tan(Math.PI / 4 + 0.4 * phi));
  const y = baseH / 2 - (miller / (Math.PI * 1.25)) * (baseH / 2);
  const originX = baseW / 2 + (cam.width / 2 - cam.cx * (baseW / 360));
  const originY = baseH / 2 + (cam.height / 2 - cam.cy * (baseH / 180));
  return [x - baseW / 2 + originX, y - baseH / 2 + originY];
}

/** 3D globe projection, used when the globe toggle is on. */
export function projectGlobe(lon: number, lat: number, cam: Camera): [number, number] | null {
  const r = Math.min(cam.width, cam.height) * 0.42 * cam.zoom;
  const cx = cam.width / 2;
  const cy = cam.height / 2;
  // rotate by camera centre (cx, cy are lon/lat degrees)
  const lam = ((lon - cam.cx) * Math.PI) / 180;
  const phi = (lat * Math.PI) / 180;
  const phi0 = (cam.cy * Math.PI) / 180;
  const x = Math.cos(phi) * Math.sin(lam);
  const y = Math.cos(phi0) * Math.sin(phi) - Math.sin(phi0) * Math.cos(phi) * Math.cos(lam);
  const z = Math.sin(phi0) * Math.sin(phi) + Math.cos(phi0) * Math.cos(phi) * Math.cos(lam);
  if (z < 0) return null; // back side of the sphere
  return [cx + x * r, cy - y * r];
}

export function project(lon: number, lat: number, cam: Camera): [number, number] | null {
  return cam.globe > 0.5 ? projectGlobe(lon, lat, cam) : projectFlat(lon, lat, cam);
}

/** Screen pixel → lon/lat (flat projection only, used for picking). */
export function unproject(x: number, y: number, cam: Camera): [number, number] {
  const baseW = 2048 * cam.zoom;
  const baseH = baseW / 2;
  const originX = baseW / 2 + (cam.width / 2 - cam.cx * (baseW / 360));
  const originY = baseH / 2 + (cam.height / 2 - cam.cy * (baseH / 180));
  const mx = x - originX + baseW / 2;
  const my = y - originY + baseH / 2;
  const lon = (mx / baseW) * 360 - 180;
  const miller = -(my / (baseH / 2) - 1) * Math.PI * 1.25;
  const lat = ((Math.atan(Math.exp(miller / 1.25)) - Math.PI / 4) / 0.4) * (180 / Math.PI);
  return [lon, Math.max(-89, Math.min(89, lat))];
}

/** Fit the whole world into the viewport. */
export function fitWorld(width: number, height: number): Camera {
  const zoom = Math.min(width / 2048, height / 1024) * 0.98;
  return { cx: 0, cy: 0, zoom, globe: 0, width, height, dpr: 1 };
}

export function clampCamera(cam: Camera): Camera {
  const maxZoom = 14;
  const minZoom = 0.5;
  return {
    ...cam,
    zoom: Math.max(minZoom, Math.min(maxZoom, cam.zoom)),
    cx: Math.max(-180, Math.min(180, cam.cx)),
    cy: Math.max(-85, Math.min(85, cam.cy)),
  };
}

/** Zoom keeping the point under the cursor fixed. */
export function zoomAt(cam: Camera, screenX: number, screenY: number, factor: number): Camera {
  const [lon0, lat0] = unproject(screenX, screenY, cam);
  const next = clampCamera({ ...cam, zoom: cam.zoom * factor });
  const [lon1, lat1] = unproject(screenX, screenY, next);
  return clampCamera({ ...next, cx: next.cx + (lon0 - lon1), cy: next.cy + (lat0 - lat1) });
}
