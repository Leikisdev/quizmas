import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useEffect } from "react";
import { MapContainer, Marker, Polyline, TileLayer, useMap, useMapEvents } from "react-leaflet";
import type { LatLng, MapView, TeamId } from "../../shared/types";
import { mascotUrl } from "../format";

const WORLD: MapView = { lat: 20, lng: 0, zoom: 2 };

function Tiles() {
  return (
    <TileLayer
      url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
      attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
      maxZoom={19}
    />
  );
}

const mascotIcon = (mascot: string, size = 44) =>
  L.divIcon({
    className: "map-pin",
    html: `<img src="${mascotUrl(mascot)}" alt="" style="width:${size}px;height:${size}px">`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  });

const correctIcon = L.divIcon({
  className: "map-pin map-pin-correct",
  html: "🎯",
  iconSize: [48, 48],
  iconAnchor: [24, 24],
});

// ---- Team: click to place a pin ----

function ClickToPlace({ onPick }: { onPick: (p: LatLng) => void }) {
  useMapEvents({ click: (e) => onPick({ lat: e.latlng.lat, lng: wrapLng(e.latlng.lng) }) });
  return null;
}

/** Leaflet lets you scroll past the date line; normalise to -180..180. */
const wrapLng = (lng: number) => ((((lng + 180) % 360) + 360) % 360) - 180;

export function GeoPicker({
  value,
  start,
  mascot,
  onPick,
}: {
  value?: LatLng;
  start?: MapView;
  mascot: string;
  /** Leave out to lock the pin (e.g. when time is up). */
  onPick?: (p: LatLng) => void;
}) {
  const view = start ?? WORLD;
  return (
    <MapContainer center={[view.lat, view.lng]} zoom={view.zoom} className="map" worldCopyJump>
      <Tiles />
      {onPick && <ClickToPlace onPick={onPick} />}
      {value && <Marker position={[value.lat, value.lng]} icon={mascotIcon(mascot)} />}
    </MapContainer>
  );
}

// ---- TV: both pins, then the true location ----

function FitBounds({ points }: { points: LatLng[] }) {
  const map = useMap();
  const key = JSON.stringify(points);
  useEffect(() => {
    if (points.length === 0) map.setView([WORLD.lat, WORLD.lng], WORLD.zoom);
    else if (points.length === 1) map.setView([points[0].lat, points[0].lng], 6);
    else map.fitBounds(L.latLngBounds(points.map((p) => [p.lat, p.lng])), { padding: [80, 80], maxZoom: 14 });
  }, [key, map]);
  return null;
}

export function GeoReveal({
  pins,
  correct,
}: {
  pins: { team: TeamId; mascot: string; at: LatLng }[];
  correct?: LatLng;
}) {
  const points = [...pins.map((p) => p.at), ...(correct ? [correct] : [])];
  return (
    <MapContainer center={[WORLD.lat, WORLD.lng]} zoom={WORLD.zoom} className="map" zoomControl={false}>
      <Tiles />
      <FitBounds points={points} />
      {pins.map((p) => (
        <Marker key={p.team} position={[p.at.lat, p.at.lng]} icon={mascotIcon(p.mascot, 64)} />
      ))}
      {correct && (
        <>
          <Marker position={[correct.lat, correct.lng]} icon={correctIcon} zIndexOffset={1000} />
          {pins.map((p) => (
            <Polyline
              key={p.team}
              positions={[
                [p.at.lat, p.at.lng],
                [correct.lat, correct.lng],
              ]}
              pathOptions={{ color: "#d4a017", weight: 4, dashArray: "10 8" }}
            />
          ))}
        </>
      )}
    </MapContainer>
  );
}
