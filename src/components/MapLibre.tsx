import { Camera, Map, Marker } from "@maplibre/maplibre-react-native";
import { StyleSheet, View } from "react-native";


const STADIA_API_KEY = process.env.EXPO_PUBLIC_STADIA_KEY;
const LIGHT_MAP_STYLE = `https://tiles.stadiamaps.com/styles/alidade_smooth.json?api_key=${STADIA_API_KEY}`;
const DARK_MAP_STYLE = `https://tiles.stadiamaps.com/styles/alidade_smooth_dark.json?api_key=${STADIA_API_KEY}`;

type MapLibreProps = {
    mapRef: any,
    cameraRef: any,
    getZoom: () => void,
    setNodePressed: (bool: boolean) => void,
    currentUserLocation: any,
    zoomLevel: any
}


export default function MapLibre(props: MapLibreProps) {
    const { mapRef, cameraRef, getZoom, currentUserLocation, zoomLevel, setNodePressed } = props;
    return (<>
        <Map
            ref={mapRef}
            mapStyle={DARK_MAP_STYLE}
            style={styles.map}
            onRegionWillChange={getZoom}
            logo={false}
            attribution={false}
        >
            <Camera ref={cameraRef} />
            {currentUserLocation && (
                <Marker id="user" lngLat={currentUserLocation!} onPress={() => setNodePressed(true)}>
                    <View style={{ ...styles.userMarker, width: zoomLevel, height: zoomLevel }} />
                </Marker>
            )}
        </Map>

    </>)
}

const styles = StyleSheet.create({
    map: {
        ...StyleSheet.absoluteFill,
    },
    userMarker: {
        backgroundColor: 'rgb(0,100,200)',
        borderRadius: 15,
        borderWidth: 2,
        borderColor: 'white'
    },
})