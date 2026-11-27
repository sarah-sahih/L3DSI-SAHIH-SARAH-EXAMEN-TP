import { useEffect, useMemo, useRef } from 'react';
import { View, StyleSheet } from 'react-native';

const DEFAULT_LAT = 33.8869;
const DEFAULT_LNG = 9.5375;

export default function TaskMap({ location, style, onPress, interactive = false }) {
  const iframeRef = useRef(null);
  const onPressRef = useRef(onPress);
  onPressRef.current = onPress;

  const hasCoords = Boolean(location && location.latitude && location.longitude);

  // Écoute les clics venant de la carte Leaflet dans l'iframe
  useEffect(() => {
    if (!interactive) return;
    const handleMessage = (event) => {
      const data = event?.data;
      if (data?.type === 'map-click' && typeof data.latitude === 'number' && typeof data.longitude === 'number') {
        onPressRef.current?.({
          nativeEvent: {
            coordinate: { latitude: data.latitude, longitude: data.longitude },
          },
        });
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [interactive]);

  // Synchronise le marqueur quand la position change depuis l'extérieur (ex: bouton GPS ou suppression)
  useEffect(() => {
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    if (hasCoords) {
      win.postMessage({ type: 'set-location', latitude: location.latitude, longitude: location.longitude }, '*');
    } else {
      win.postMessage({ type: 'clear-location' }, '*');
    }
  }, [hasCoords, location?.latitude, location?.longitude]);

  const initialLat = hasCoords ? location.latitude : DEFAULT_LAT;
  const initialLng = hasCoords ? location.longitude : DEFAULT_LNG;
  const initialZoom = hasCoords ? 14 : 6;

  // HTML statique généré une seule fois pour ne pas recharger l'iframe à chaque clic
  const html = useMemo(() => `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <style>
    html, body, #map { margin: 0; padding: 0; width: 100%; height: 100%; }
  </style>
</head>
<body>
  <div id="map"></div>
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <script>
    var interactive = ${interactive ? 'true' : 'false'};
    var map = L.map('map', {
      dragging: interactive,
      scrollWheelZoom: interactive,
      doubleClickZoom: interactive,
      touchZoom: interactive
    }).setView([${initialLat}, ${initialLng}], ${initialZoom});

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '© OpenStreetMap'
    }).addTo(map);

    var marker = null;
    function setMarker(lat, lng, recenter) {
      if (marker) {
        marker.setLatLng([lat, lng]);
      } else {
        marker = L.marker([lat, lng], { draggable: interactive }).addTo(map);
        if (interactive) {
          marker.on('dragend', function (e) {
            var pos = e.target.getLatLng();
            window.parent.postMessage({ type: 'map-click', latitude: pos.lat, longitude: pos.lng }, '*');
          });
        }
      }
      if (recenter) map.setView([lat, lng], Math.max(map.getZoom(), 14));
    }

    if (${hasCoords ? 'true' : 'false'}) {
      setMarker(${initialLat}, ${initialLng}, false);
    }

    if (interactive) {
      map.on('click', function (e) {
        setMarker(e.latlng.lat, e.latlng.lng, false);
        window.parent.postMessage({ type: 'map-click', latitude: e.latlng.lat, longitude: e.latlng.lng }, '*');
      });
    }

    window.addEventListener('message', function (event) {
      var d = event.data;
      if (!d) return;
      if (d.type === 'set-location') {
        setMarker(d.latitude, d.longitude, true);
      } else if (d.type === 'clear-location' && marker) {
        map.removeLayer(marker);
        marker = null;
      }
    });
  </script>
</body>
</html>`, [interactive]);

  if (!interactive && !hasCoords) return null;

  return (
    <View style={[styles.container, style]}>
      <iframe
        ref={iframeRef}
        title="Carte de localisation"
        srcDoc={html}
        style={iframeStyle}
      />
    </View>
  );
}

const iframeStyle = {
  border: 0,
  width: '100%',
  height: '100%',
  borderRadius: 8,
};

const styles = StyleSheet.create({
  container: {
    overflow: 'hidden',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
});
