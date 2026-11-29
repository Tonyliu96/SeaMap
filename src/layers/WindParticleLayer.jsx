import { useEffect, useRef } from "react";
import L from "leaflet";
import { useMap } from "react-leaflet";
import { screenVectorFromBearing } from "../utils/mapVectors.js";

/*
 * Wind streamlines in the style of Windy / earth.nullschool:
 * - the wind at any screen point is interpolated (inverse-distance weighting)
 *   from every buoy reading, so direction and speed vary across the map;
 * - each frame fades the previous one a little, leaving tapering trails;
 * - colour and alpha follow wind speed, using the active theme's tokens.
 */

const PARTICLE_DENSITY = 1 / 2200;   // particles per CSS pixel² of map
const MAX_PARTICLES = 1100;
const MIN_PARTICLES = 160;
const TRAIL_FADE = 0.955;             // fraction of last frame kept (higher = longer trails)
const LINE_WIDTH = 1.25;
const MAX_AGE = [70, 140];            // frames
const FRAME_MS = 1000 / 30;             // update cap; motion is scaled by elapsed time
const CURL = 0.55;                    // radians of gentle meander added to the field

// Wind-speed bands (km/h) → theme token + opacity.
const SPEED_BANDS = [
  { max: 10, token: "--c-steel", alpha: 0.6 },
  { max: 20, token: "--c-primary", alpha: 0.8 },
  { max: 30, token: "--c-ink-strong", alpha: 0.78 },
  { max: Infinity, token: "--c-signal", alpha: 0.9 }
];

function readPalette() {
  const styles = getComputedStyle(document.documentElement);
  return SPEED_BANDS.map((band) => {
    const rgb = styles.getPropertyValue(band.token).trim().split(/\s+/).join(", ");
    return { max: band.max, stroke: `rgba(${rgb}, ${band.alpha})` };
  });
}

function bandIndex(speed) {
  return SPEED_BANDS.findIndex((band) => speed < band.max);
}

export default function WindParticleLayer({ enabled, samples }) {
  const map = useMap();
  const samplesRef = useRef(samples);
  samplesRef.current = samples;

  useEffect(() => {
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!enabled || reducedMotion) return undefined;

    const canvas = L.DomUtil.create("canvas", "mhl-wind-particles");
    map.getPanes().overlayPane.appendChild(canvas);
    const ctx = canvas.getContext("2d");
    let width = 0;
    let height = 0;
    let particles = [];
    let points = [];          // buoy samples projected to container pixels
    let palette = readPalette();
    let frame = 0;
    let paused = false;
    let lastTime = 0;

    const project = () => {
      points = (samplesRef.current ?? [])
        .filter((sample) => Number.isFinite(sample.toBearing) && Number.isFinite(sample.speed))
        .map((sample) => {
          const point = map.latLngToContainerPoint([sample.lat, sample.lng]);
          const vector = screenVectorFromBearing(sample.toBearing);
          return { x: point.x, y: point.y, vx: vector.x * sample.speed, vy: vector.y * sample.speed };
        });
    };

    // Inverse-distance weighted wind vector (km/h, screen axes) at a pixel.
    const fieldAt = (x, y) => {
      let wx = 0;
      let wy = 0;
      let total = 0;
      for (const point of points) {
        const dx = x - point.x;
        const dy = y - point.y;
        const weight = 1 / (dx * dx + dy * dy + 4000);
        wx += point.vx * weight;
        wy += point.vy * weight;
        total += weight;
      }
      if (!total) return null;
      wx /= total;
      wy /= total;
      // Gentle, position-dependent rotation so streamlines meander instead of
      // running as perfectly parallel lines.
      const angle = CURL * Math.sin(x * 0.0035 + y * 0.0025) * Math.cos(y * 0.003 - x * 0.0015);
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      return { x: wx * cos - wy * sin, y: wx * sin + wy * cos };
    };

    const spawn = (particle = {}) => {
      particle.x = Math.random() * width;
      particle.y = Math.random() * height;
      particle.age = Math.floor(Math.random() * MAX_AGE[1]);
      particle.maxAge = MAX_AGE[0] + Math.random() * (MAX_AGE[1] - MAX_AGE[0]);
      return particle;
    };

    const resize = () => {
      const size = map.getSize();
      // Thin, fading lines don't need retina resolution; 1× keeps the
      // full-screen canvas cheap to composite over the map every frame.
      const dpr = 1;
      width = size.x;
      height = size.y;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      L.DomUtil.setPosition(canvas, map.containerPointToLayerPoint([0, 0]));
      const count = Math.max(MIN_PARTICLES, Math.min(MAX_PARTICLES, Math.round(width * height * PARTICLE_DENSITY)));
      particles = Array.from({ length: count }, () => spawn());
      project();
    };

    const clear = () => ctx.clearRect(0, 0, width, height);

    const draw = (time) => {
      frame = window.requestAnimationFrame(draw);
      if (paused || !points.length) return;
      const elapsed = lastTime ? time - lastTime : FRAME_MS;
      if (elapsed < FRAME_MS - 1) return;
      lastTime = time;
      // Scale per-update motion and fade to real time (60 fps reference), capped
      // so a background tab returning doesn't make particles jump.
      const timeScale = Math.min(elapsed / (1000 / 60), 4);

      // Fade what is already on the canvas (keeps transparency for the map below).
      ctx.globalCompositeOperation = "destination-in";
      ctx.fillStyle = `rgba(0, 0, 0, ${Math.pow(TRAIL_FADE, timeScale)})`;
      ctx.fillRect(0, 0, width, height);
      ctx.globalCompositeOperation = "source-over";
      ctx.lineWidth = LINE_WIDTH;
      ctx.lineCap = "round";

      // Batch segments by colour band: one stroke() per band per frame.
      const paths = SPEED_BANDS.map(() => new Path2D());
      for (const particle of particles) {
        const wind = particle.age < particle.maxAge ? fieldAt(particle.x, particle.y) : null;
        if (!wind) {
          spawn(particle);
          particle.age = 0;
          continue;
        }
        const speed = Math.hypot(wind.x, wind.y);
        // Screen speed grows with wind speed but stays readable at both ends.
        const step = (0.45 + Math.min(speed, 60) * 0.06) * timeScale;
        const nx = particle.x + (wind.x / (speed || 1)) * step;
        const ny = particle.y + (wind.y / (speed || 1)) * step;
        if (nx < 0 || ny < 0 || nx > width || ny > height) {
          spawn(particle);
          particle.age = 0;
          continue;
        }
        const path = paths[bandIndex(speed)];
        path.moveTo(particle.x, particle.y);
        path.lineTo(nx, ny);
        particle.x = nx;
        particle.y = ny;
        particle.age += timeScale;
      }
      paths.forEach((path, index) => {
        ctx.strokeStyle = palette[index].stroke;
        ctx.stroke(path);
      });
    };

    // Trails would smear while the map pans/zooms, so blank and pause until it settles.
    const onMoveStart = () => {
      paused = true;
      clear();
    };
    const onMoveEnd = () => {
      resize();
      clear();
      paused = false;
    };

    // Re-read colours when the theme class on <html> changes.
    const themeObserver = new MutationObserver(() => {
      palette = readPalette();
      clear();
    });
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });

    resize();
    map.on("movestart zoomstart", onMoveStart);
    map.on("moveend zoomend resize", onMoveEnd);
    frame = window.requestAnimationFrame(draw);

    return () => {
      window.cancelAnimationFrame(frame);
      themeObserver.disconnect();
      map.off("movestart zoomstart", onMoveStart);
      map.off("moveend zoomend resize", onMoveEnd);
      canvas.remove();
    };
  }, [enabled, map]);

  // New readings: re-project without restarting the animation.
  useEffect(() => {
    samplesRef.current = samples;
  }, [samples]);

  return null;
}
