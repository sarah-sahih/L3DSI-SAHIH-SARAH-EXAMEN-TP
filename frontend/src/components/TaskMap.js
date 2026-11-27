import { useEffect, useRef } from 'react';
import MapView, { Marker } from 'react-native-maps';

const DEFAULT_REGION = {
  latitude: 33.8869,
  longitude: 9.5375,
  latitudeDelta: 4,
  longitudeDelta: 4,
};

export default function TaskMap({ location, style, onPress, interactive = false }) {
  const mapRef = useRef(null);
  const hasCoords = Boolean(location && location.latitude && location.longitude);

  // Recentre la carte quand une nouvelle position est choisie (GPS ou clic)
  useEffect(() => {
    if (hasCoords && mapRef.current) {
      mapRef.current.animateToRegion(
        {
          latitude: location.latitude,
          longitude: location.longitude,
          latitudeDelta: 0.01,
          longitudeDelta: 0.01,
        },
        400,
      );
    }
  }, [location?.latitude, location?.longitude]);

  if (!interactive && !hasCoords) return null;

  const initialRegion = hasCoords
    ? {
        latitude: location.latitude,
        longitude: location.longitude,
        latitudeDelta: 0.01,
        longitudeDelta: 0.01,
      }
    : DEFAULT_REGION;

  return (
    <MapView
      ref={mapRef}
      style={style}
      initialRegion={initialRegion}
      onPress={interactive ? onPress : undefined}
      scrollEnabled={interactive}
      zoomEnabled={interactive}
    >
      {hasCoords && (
        <Marker
          coordinate={location}
          draggable={interactive}
          onDragEnd={interactive ? onPress : undefined}
        />
      )}
    </MapView>
  );
}
