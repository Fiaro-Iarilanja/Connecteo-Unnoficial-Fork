import { Camera, Map, Marker } from '@maplibre/maplibre-react-native';
import React from 'react';
import { StyleSheet, View } from 'react-native';

const STADIA_API_KEY = process.env.EXPO_PUBLIC_STADIA_KEY;
const DARK_MAP_STYLE = `https://tiles.stadiamaps.com/styles/alidade_smooth_dark.json?api_key=${STADIA_API_KEY}`;

type Coordinate = [lng: number, lat: number];

type MapLibreMapProps = {
    mapRef: React.RefObject<any>;
    cameraRef: React.RefObject<any>;
    currentUserLocation?: Coordinate;
    zoomLevel: number;
    onZoomChange: () => void;
};

export default function MapLibreMap({
    mapRef,
    cameraRef,
    currentUserLocation,
    zoomLevel,
    onZoomChange,
}: MapLibreMapProps) {
    return (
        <Map
            ref={mapRef}
            mapStyle={DARK_MAP_STYLE}
            style={styles.map}
            onRegionWillChange={onZoomChange}
            logo={false}
            attribution={false}
        >
            <Camera ref={cameraRef} />
            {currentUserLocation && (
                <Marker id="user" lngLat={currentUserLocation}>
                    <View style={{ ...styles.userMarker, width: zoomLevel, height: zoomLevel }} />
                </Marker>
            )}
        </Map>
    );
}

const styles = StyleSheet.create({
    map: {
        ...StyleSheet.absoluteFill,
    },
    userMarker: {
        backgroundColor: 'rgb(0,100,200)',
        borderRadius: 15,
        borderWidth: 2,
        borderColor: 'white',
    },
});
