import DirectionMenu from '@/components/directionMenu';
import Information from '@/components/information';
import { COVERAGE_FILL_ALPHA } from '@/constants/coverage';
import { useCoverageAround } from '@/hooks/useCoverageAround';
import { usePylones } from '@/hooks/usePylones';
import {
    fetchGooglePlaceDetails,
    getGoogleApiErrorMessage,
    type GooglePlaceDetails,
} from '@/services/googlePlacesService';
import { BlurView } from "expo-blur";
import * as Location from 'expo-location';
import React, { useCallback, useEffect, useRef } from 'react';
import {
    Animated,
    Image,
    Keyboard,
    Modal,
    Pressable,
    StyleSheet,
    TouchableWithoutFeedback, View
} from 'react-native';
import MapView, { Circle, Polyline, PROVIDER_GOOGLE, type PoiClickEvent } from "react-native-maps";
import MapLibreMap from '../components/mapLibreMap';
import { AIAssistantView } from '../components/AIAssistantView';
import MapSearchMenu from '../components/mapSearchMenu';

const STADIA_API_KEY = process.env.EXPO_PUBLIC_STADIA_KEY;
const GOOGLE_API_KEY = process.env.EXPO_PUBLIC_GOOGLE_API_KEY;

const c = {
    cardBg: '#1B2420',
    cardBgAlt: '#232D28',
    textDark: '#F2F5F3',
    textLight: '#FFFFFF',
    textMuted: '#9CA3AF',
    subtitle: '#7FA78C',
    border: '#2C3A32',
    primary: '#3E8E63',
    primaryDark: '#2E6B4A',
    primaryLight: '#7FA78C',
    danger: '#FF8A80',
    dangerBg: '#3B1F1E',
    dangerText: '#FF8A80',
    overlay: 'rgba(0,0,0,0.5)',
    success: '#66BB6A',
    warning: '#FFB74D',
    info: '#4FC3F7',
    placeholder: '#7FA78C',
    inputBg: '#FFFFFF'
}

type MapCoordinate = {
    latitude: number;
    longitude: number;
};

type GoogleRouteResponse = {
    routes?: {
        distanceMeters?: number;
        duration?: string;
        polyline?: {
            encodedPolyline?: string;
        };
    }[];
};

function decodePolyline(encoded: string): MapCoordinate[] {
    const coordinates: MapCoordinate[] = [];
    let index = 0;
    let latitude = 0;
    let longitude = 0;

    while (index < encoded.length) {
        let result = 0;
        let shift = 0;
        let byte: number;
        do {
            byte = encoded.charCodeAt(index++) - 63;
            result |= (byte & 0x1f) << shift;
            shift += 5;
        } while (byte >= 0x20);
        latitude += (result & 1) ? ~(result >> 1) : result >> 1;

        result = 0;
        shift = 0;
        do {
            byte = encoded.charCodeAt(index++) - 63;
            result |= (byte & 0x1f) << shift;
            shift += 5;
        } while (byte >= 0x20);
        longitude += (result & 1) ? ~(result >> 1) : result >> 1;

        coordinates.push({
            latitude: latitude / 1e5,
            longitude: longitude / 1e5,
        });
    }

    return coordinates;
}

function formatRouteDistance(meters: number): string {
    return meters >= 1000
        ? `${(meters / 1000).toFixed(1)} km`
        : `${Math.round(meters)} m`;
}

function formatRouteDuration(duration: string): string {
    const seconds = Number.parseFloat(duration);
    if (!Number.isFinite(seconds)) return duration;

    const minutes = Math.round(seconds / 60);
    const hours = Math.floor(minutes / 60);
    const remainingMinutes = minutes % 60;
    return hours > 0
        ? `${hours} h ${remainingMinutes} min`
        : `${minutes} min`;
}

export function MapScreen() {
    const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
    const [placeToSearch, setPlaceToSearch] = React.useState('');
    const [assistantVisible, setAssistantVisible] = React.useState(false);
    const [loading, setLoading] = React.useState(false);
    const [map, setMap] = React.useState("");
    const mapRef = useRef<any>(null);
    const cameraRef = useRef<any>(null);
    const [zoomLevel, setZoomLevel] = React.useState(0.5);
    const [entry, setEntry] = React.useState<string[]>([]);
    const [isFocused, setIsFocused] = React.useState(false);
    const [blurOpacity] = React.useState(() => new Animated.Value(0));
    const [info, setInfo] = React.useState<GooglePlaceDetails | null>(null);
    const [bSActivated, setBSActivated] = React.useState(false);
    const test = "Test";

    // --- Couverture réseau ---
    // Les pylônes sont chargés depuis Supabase mais ne sont JAMAIS affichés :
    // on s'en sert seulement pour calculer les cercles autour du lieu sélectionné
    // (recherche ou clic sur la carte : dans les deux cas le lieu est dans info.location).
    const { pylones, loading: pylonesLoading } = usePylones();
    const { zones, technologies } = useCoverageAround(pylones, info?.location ?? null);
    const poiRequestId = useRef(0);
    const [detailsStatus, setDetailsStatus] = React.useState<string | null>(null);
    const [routeCoordinates, setRouteCoordinates] = React.useState<MapCoordinate[]>([]);
    const [routeSummary, setRouteSummary] = React.useState<{
        distance: string;
        duration: string;
    } | null>(null);
    const [directionsStatus, setDirectionsStatus] = React.useState<string | null>(null);

    // Direction menu states
    const [startPoint, setStartPoint] = React.useState<MapCoordinate | null>(null);
    const [startPointName, setStartPointName] = React.useState('');
    const [destination, setDestination] = React.useState<MapCoordinate | null>(null);
    const [destinationName, setDestinationName] = React.useState('');
    const [directionMode, setDirectionMode] = React.useState<'start' | 'destination' | null>(null);
    const [directionMenuOpen, setDirectionMenuOpen] = React.useState(false);

    // Quand une couverture est affichée, on cadre la carte pour voir tous les cercles
    useEffect(() => {
        if (zones.length === 0) return;
        const points = zones.flatMap((z) => {
            const dLat = z.radiusKm / 111;
            const dLon = z.radiusKm / (111 * Math.max(Math.cos((z.center.latitude * Math.PI) / 180), 0.1));
            return [
                { latitude: z.center.latitude + dLat, longitude: z.center.longitude },
                { latitude: z.center.latitude - dLat, longitude: z.center.longitude },
                { latitude: z.center.latitude, longitude: z.center.longitude + dLon },
                { latitude: z.center.latitude, longitude: z.center.longitude - dLon },
            ];
        });
        mapRef.current?.fitToCoordinates(points, {
            edgePadding: { top: 120, right: 40, bottom: 320, left: 40 },
            animated: true,
        });
    }, [zones]);

    const animateTo = (value: any) => {
        Animated.timing(blurOpacity, {
            toValue: value,
            duration: 220,
            useNativeDriver: true,
        }).start();
    };

    const [currentUserLocation, setCurrentUserLocation] = React.useState<
        [lng: number, lat: number] | undefined
    >(undefined);
    const currentLocation = React.useMemo(
        () => currentUserLocation
            ? { longitude: currentUserLocation[0], latitude: currentUserLocation[1] }
            : null,
        [currentUserLocation]
    );

    const [result, setResult] = React.useState<{
        coordinate: [number, number];
        name: string;
    } | null>(null);

    async function getZoom() {
        const zoom = await mapRef.current?.getZoom();
        setZoomLevel(zoom);
    }

    const getLocation = useCallback(async (): Promise<[number, number]> => {
        try {
            const location = await Location.getCurrentPositionAsync({});
            const nextLocation: [number, number] = [
                location.coords.longitude,
                location.coords.latitude,
            ];
            setCurrentUserLocation(nextLocation);
            return nextLocation;
        } catch (error) {
            setErrorMsg('Unable to get your current location.');
            throw error;
        }
    }, []);

    const requestLocation = useCallback(async () => {
        const { status } = await Location.requestForegroundPermissionsAsync();

        if (status !== 'granted') {
            setErrorMsg('Permission to access location was denied');
            return;
        }

        try {
            await getLocation();
        } catch (error) {
            console.error('Location request failed:', error);
        }
    }, [getLocation]);


    const handleFocus = () => {
        setIsFocused(true);
        animateTo(1);
    };

    const handleBlur = () => {
        setIsFocused(false);
        animateTo(0);
    };

    const dismissSearch = () => {
        Keyboard.dismiss();
        handleBlur();
    };

    useEffect(() => {
        const timeoutId = setTimeout(() => {
            void requestLocation();
        }, 0);

        return () => clearTimeout(timeoutId);
    }, [requestLocation]);

    async function focusOnUser() {
        try {
            const [longitude, latitude] = await getLocation();
            mapRef.current?.animateToRegion({
                longitude: longitude,
                latitude: latitude,
                latitudeDelta: 0.01,
                longitudeDelta: 0.01
            },
                3000)
            /*
            cameraRef.current?.flyTo({
                center: [longitude,latitude],
                duration: 12000,
                zoom: 16,
            });
            */
        } catch (error) {
            console.error('Focus on user failed:', error);
        }
    }

    const searchPlace = async () => {
        if (!placeToSearch.trim()) return;
        setLoading(true);
        try {
            const url = `https://api.stadiamaps.com/geocoding/v1/search?api_key=${STADIA_API_KEY}&text=${encodeURIComponent(placeToSearch)}`;
            const response = await fetch(url);
            const data = await response.json();

            if (!data.features || data.features.length === 0) {
                console.log('No results found');
                return;
            }

            const place = data.features[0];
            console.log(place);
            const [lng, lat] = place.geometry.coordinates;
            console.log(place);


            setResult({ coordinate: [lng, lat], name: place.properties.label });
            //cameraRef.current?.flyTo({ center: [lng, lat], zoom: 5, duration: 12000 });
        } catch (err) {
            console.error('Geocoding error:', err);
        } finally {
            setLoading(false);
        }
    };

    function centerOnPlace(coordinate = info?.location) {
        handleBlur();
        if (!coordinate) return;
        mapRef.current?.animateToRegion(
            {
                longitude: coordinate.longitude,
                latitude: coordinate.latitude,
                latitudeDelta: 0.01,
                longitudeDelta: 0.01
            }
        );
    }

    function handleSearchPlaceSelected(coordinate: MapCoordinate) {
        setRouteCoordinates([]);
        setRouteSummary(null);
        setDirectionsStatus(null);
        centerOnPlace(coordinate);
    }

    async function getDirectionsWithCustomPoints() {
        if (!startPoint) {
            setDirectionsStatus('Please select a start point.');
            return;
        }
        if (!destination) {
            setDirectionsStatus('Please select a destination.');
            return;
        }
        if (!GOOGLE_API_KEY) {
            setDirectionsStatus('Google Maps API key is not configured.');
            return;
        }

        setDirectionsStatus('loading');
        setRouteCoordinates([]);
        setRouteSummary(null);
        try {
            const response = await fetch('https://routes.googleapis.com/directions/v2:computeRoutes', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-Goog-Api-Key': GOOGLE_API_KEY,
                    'X-Goog-FieldMask': [
                        'routes.distanceMeters',
                        'routes.duration',
                        'routes.polyline.encodedPolyline',
                    ].join(','),
                },
                body: JSON.stringify({
                    origin: {
                        location: {
                            latLng: {
                                latitude: startPoint.latitude,
                                longitude: startPoint.longitude,
                            },
                        },
                    },
                    destination: {
                        location: {
                            latLng: destination,
                        },
                    },
                    travelMode: 'DRIVE',
                    routingPreference: 'TRAFFIC_UNAWARE',
                    polylineQuality: 'OVERVIEW',
                    languageCode: 'fr',
                    units: 'METRIC',
                }),
            });

            if (!response.ok) {
                const apiMessage = await getGoogleApiErrorMessage(response);
                throw new Error(`Google Routes request failed (${response.status}): ${apiMessage}`);
            }

            const result = await response.json() as GoogleRouteResponse;
            const route = result.routes?.[0];
            const path = route?.polyline?.encodedPolyline
                ? decodePolyline(route.polyline.encodedPolyline)
                : [];
            if (!route || path.length === 0) {
                throw new Error('Google Routes did not return a route for this place.');
            }

            setRouteCoordinates(path);
            if (route.distanceMeters !== undefined && route.duration) {
                setRouteSummary({
                    distance: formatRouteDistance(route.distanceMeters),
                    duration: formatRouteDuration(route.duration),
                });
            }
            setDirectionsStatus(null);
            mapRef.current?.fitToCoordinates(path, {
                edgePadding: { top: 110, right: 55, bottom: 300, left: 55 },
                animated: true,
            });
        } catch (error) {
            const message = error instanceof Error ? error.message : 'Unable to calculate a route.';
            setDirectionsStatus(message);
            console.error('Google Routes lookup failed:', error);
        }
    }

    async function getDirections() {
        const destination = info?.location;
        if (destination?.latitude == null || destination.longitude == null) {
            setDirectionsStatus('The selected place does not have a map location.');
            return;
        }
        if (!GOOGLE_API_KEY) {
            setDirectionsStatus('Google Maps API key is not configured.');
            return;
        }

        setDirectionsStatus('loading');
        setRouteCoordinates([]);
        setRouteSummary(null);
        try {
            const originLocation = currentUserLocation ?? await getLocation();
            const response = await fetch('https://routes.googleapis.com/directions/v2:computeRoutes', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-Goog-Api-Key': GOOGLE_API_KEY,
                    'X-Goog-FieldMask': [
                        'routes.distanceMeters',
                        'routes.duration',
                        'routes.polyline.encodedPolyline',
                    ].join(','),
                },
                body: JSON.stringify({
                    origin: {
                        location: {
                            latLng: {
                                latitude: originLocation[1],
                                longitude: originLocation[0],
                            },
                        },
                    },
                    destination: {
                        location: {
                            latLng: destination,
                        },
                    },
                    travelMode: 'DRIVE',
                    routingPreference: 'TRAFFIC_UNAWARE',
                    polylineQuality: 'OVERVIEW',
                    languageCode: 'fr',
                    units: 'METRIC',
                }),
            });

            if (!response.ok) {
                const apiMessage = await getGoogleApiErrorMessage(response);
                throw new Error(`Google Routes request failed (${response.status}): ${apiMessage}`);
            }

            const result = await response.json() as GoogleRouteResponse;
            const route = result.routes?.[0];
            const path = route?.polyline?.encodedPolyline
                ? decodePolyline(route.polyline.encodedPolyline)
                : [];
            if (!route || path.length === 0) {
                throw new Error('Google Routes did not return a route for this place.');
            }

            setRouteCoordinates(path);
            if (route.distanceMeters !== undefined && route.duration) {
                setRouteSummary({
                    distance: formatRouteDistance(route.distanceMeters),
                    duration: formatRouteDuration(route.duration),
                });
            }
            setDirectionsStatus(null);
            mapRef.current?.fitToCoordinates(path, {
                edgePadding: { top: 110, right: 55, bottom: 300, left: 55 },
                animated: true,
            });
        } catch (error) {
            const message = error instanceof Error ? error.message : 'Unable to calculate a route.';
            setDirectionsStatus(message);
            console.error('Google Routes lookup failed:', error);
        }
    }

    async function handlePlaceSelection(placeId: string, name: string, coordinate: MapCoordinate) {
        const requestId = ++poiRequestId.current;

        setEntry([name, '']);
        setInfo({ location: coordinate });
        setBSActivated(true);
        setDetailsStatus('loading');
        setRouteCoordinates([]);
        setRouteSummary(null);
        setDirectionsStatus(null);
        handleBlur();

        try {
            const details = await fetchGooglePlaceDetails(placeId);
            if (requestId !== poiRequestId.current) return;

            setInfo(details);
            setEntry([
                details.displayName?.text ?? name,
                details.formattedAddress ?? '',
            ]);
            setDetailsStatus(null);
        } catch (error) {
            if (requestId !== poiRequestId.current) return;
            setDetailsStatus(
                error instanceof Error ? error.message : 'Place details could not be loaded.'
            );
            console.error('Place details lookup failed:', error);
        }
    }

    async function handlePoiPress(event: PoiClickEvent) {
        const { placeId, name, coordinate } = event.nativeEvent;
        await handlePlaceSelection(placeId, name, coordinate);
    }

    function closeDirections() {
        setRouteCoordinates([]);
        setRouteSummary(null);
        setDirectionsStatus(null);
    }

    function handleStartPointPress() {
        setDirectionMenuOpen(true);
        setDirectionMode('start');
        setIsFocused(false);
        animateTo(0);
    }

    function handleDestinationPress() {
        setDirectionMenuOpen(true);
        setDirectionMode('destination');
        setIsFocused(false);
        animateTo(0);
    }

    function handleCloseDirectionMenu() {
        closeDirections();
        setDirectionMenuOpen(false);
        setDirectionMode(null);
        setStartPoint(null);
        setStartPointName('');
        setDestination(null);
        setDestinationName('');
    }

    function handleDirectionNameChange(point: 'start' | 'destination', name: string) {
        setDirectionMenuOpen(true);
        if (point === 'start') {
            setStartPoint(null);
            setStartPointName(name);
        } else {
            setDestination(null);
            setDestinationName(name);
        }
        setRouteCoordinates([]);
        setRouteSummary(null);
        setDirectionsStatus(null);
    }

    function handleDirectionPointSelected(
        point: 'start' | 'destination',
        coordinate: MapCoordinate,
        name: string
    ) {
        if (point === 'start') {
            setStartPoint(coordinate);
            setStartPointName(name);
        } else {
            setDestination(coordinate);
            setDestinationName(name);
        }
        setDirectionMenuOpen(true);
        setDirectionMode(null);
        setIsFocused(false);
        animateTo(0);
        setRouteCoordinates([]);
        setRouteSummary(null);
        setDirectionsStatus(null);
    }

    function handleSwapDirectionPoints() {
        setStartPoint(destination);
        setStartPointName(destinationName);
        setDestination(startPoint);
        setDestinationName(startPointName);
        setRouteCoordinates([]);
        setRouteSummary(null);
        setDirectionsStatus(null);
    }

    function handlePoiPressForDirection(event: PoiClickEvent) {
        const { placeId, name, coordinate } = event.nativeEvent;

        if (directionMode === 'start') {
            handleDirectionPointSelected('start', coordinate, name);
        } else if (directionMode === 'destination') {
            handleDirectionPointSelected('destination', coordinate, name);
        } else {
            handlePoiPress(event);
        }
    }

    return (
        <View style={styles.screen}>
            <View style={styles.container}>
                {
                    true ?
                        <>
                            <MapView
                                provider={PROVIDER_GOOGLE}
                                style={styles.map}
                                initialRegion={
                                    {
                                        latitude: -18.77,
                                        longitude: 46.87,
                                        latitudeDelta: 15,
                                        longitudeDelta: 15,
                                    }

                                }
                                mapPadding={{ top: 65, right: 0, bottom: 0, left: 0 }}
                                showsUserLocation={true}
                                showsMyLocationButton={false}
                                onPoiClick={handlePoiPressForDirection}
                                ref={mapRef}
                            >
                                {zones.map((z) => (
                                    <Circle
                                        key={z.tech}
                                        center={z.center}
                                        radius={z.radiusKm * 1000}
                                        strokeColor={z.color}
                                        strokeWidth={2}
                                        fillColor={z.color + COVERAGE_FILL_ALPHA}
                                    />
                                ))}
                                {routeCoordinates.length > 0 && (
                                    <Polyline
                                        coordinates={routeCoordinates}
                                        strokeColor="#4285F4"
                                        strokeWidth={5}
                                    />
                                )}
                            </MapView>

                            <Animated.View
                                style={[StyleSheet.absoluteFill, { opacity: blurOpacity }]}
                                pointerEvents={isFocused ? 'auto' : 'none'}
                            >
                                <TouchableWithoutFeedback onPress={dismissSearch}>
                                    <BlurView intensity={80} tint="light" style={StyleSheet.absoluteFill} />
                                </TouchableWithoutFeedback>
                            </Animated.View>
                        </>
                        :
                        <MapLibreMap
                            mapRef={mapRef}
                            cameraRef={cameraRef}
                            currentUserLocation={currentUserLocation}
                            zoomLevel={zoomLevel}
                            onZoomChange={getZoom}
                        />
                }
                <Pressable style={({ pressed }) => [
                    {
                        ...styles.focusButton,
                        backgroundColor: pressed ? "grey" : "white"
                    }
                ]}
                    onPress={focusOnUser}>
                    <Image source={require("@/assets/images/focus.png")} />
                </Pressable>
                {directionMenuOpen || routeCoordinates.length > 0 ?
                    <DirectionMenu
                        startPointName={startPointName}
                        destinationName={destinationName}
                        routeSummary={routeSummary}
                        directionsStatus={directionsStatus}
                        canGetDirections={Boolean(startPoint && destination)}
                        onStartPointNameChange={(name) => handleDirectionNameChange('start', name)}
                        onDestinationNameChange={(name) => handleDirectionNameChange('destination', name)}
                        onStartPointSelected={(coordinate, name) => handleDirectionPointSelected('start', coordinate, name)}
                        onDestinationSelected={(coordinate, name) => handleDirectionPointSelected('destination', coordinate, name)}
                        onStartPointPress={handleStartPointPress}
                        onDestinationPress={handleDestinationPress}
                        onGetDirections={getDirectionsWithCustomPoints}
                        onClose={handleCloseDirectionMenu}
                        onSwapPoints={handleSwapDirectionPoints}
                    />
                    : <MapSearchMenu
                        placeToSearch={placeToSearch}
                        searchPlace={searchPlace}
                        setPlaceToSearch={setPlaceToSearch}
                        isFocused={isFocused}
                        setEntry={setEntry}
                        handleFocus={handleFocus}
                        handleBlur={handleBlur}
                        setInfo={setInfo}
                        setBSActivated={setBSActivated}
                        onPlaceSelected={handleSearchPlaceSelected}
                        onDetailsStatusChange={setDetailsStatus}
                        onAskAI={() => {
                            Keyboard.dismiss();
                            handleBlur();
                            setAssistantVisible(true);
                        }}
                    />}
                <Modal
                    animationType="slide"
                    presentationStyle="pageSheet"
                    visible={assistantVisible}
                    onRequestClose={() => setAssistantVisible(false)}
                >
                    <AIAssistantView
                        initialQuery={placeToSearch}
                        onClose={() => setAssistantVisible(false)}
                        onSelectPlace={(name, coordinates) => {
                            setAssistantVisible(false);
                            setPlaceToSearch(name);
                            handleSearchPlaceSelected({
                                longitude: coordinates[0],
                                latitude: coordinates[1],
                            });
                        }}
                    />
                </Modal>
                <Information
                    info={info}
                    entry={entry}
                    activated={bSActivated}
                    centerOnPlace={centerOnPlace}
                    currentLocation={currentLocation}
                    onRequestLocation={() => void requestLocation()}
                    onNearbyPlacePress={(placeId, name, coordinate) => {
                        centerOnPlace(coordinate);
                        void handlePlaceSelection(placeId, name, coordinate);
                    }}
                    technologies={technologies}
                    coverageLoading={pylonesLoading}
                    detailsStatus={detailsStatus}
                    onGetDirections={getDirections}
                    directionsStatus={directionsStatus}
                    routeSummary={routeSummary}
                    closeDirections={closeDirections}
                />
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    screen: { flex: 1, width: '100%', backgroundColor: 'transparent' },
    container: { width: '100%', flex: 1 },
    headerTitle: { zIndex: 1, fontSize: 26, fontWeight: '700', color: c.textDark },
    profileCard: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: c.primaryDark,
        marginHorizontal: 20,
        borderRadius: 20,
        padding: 16,
    },
    avatar: {
        width: 48,
        height: 48,
        borderRadius: 24,
        backgroundColor: c.primary,
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 14
    },
    profileName: { color: c.textLight, fontSize: 17, fontWeight: '700' },
    profileStatus: { color: c.subtitle, fontSize: 13, marginTop: 2 },
    list: { marginTop: 24, marginHorizontal: 20 },
    statCard: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 16,
        borderBottomWidth: 1,
        borderBottomColor: c.border,
    },
    statIcon: { width: 30, alignItems: 'center', marginRight: 12 },
    statValue: { fontSize: 18, fontWeight: '700', color: c.textDark },
    statLabel: { fontSize: 13, color: c.textMuted, marginTop: 2 },
    map: {
        ...StyleSheet.absoluteFill,

    },
    focusButton: {
        position: "absolute",
        width: 35,
        height: 35,
        bottom: "10%",
        right: "5%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        borderRadius: 10
    }
});
