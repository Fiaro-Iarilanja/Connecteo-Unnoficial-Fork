import type { Tech } from '@/constants/coverage';
import {
    getGoogleApiErrorMessage,
    getGooglePlacePhotoUri,
    type GooglePlaceDetails,
} from '@/services/googlePlacesService';
import { Fonts } from '@/theme';
import { Ionicons } from '@expo/vector-icons';
import BottomSheet, { BottomSheetScrollView } from "@gorhom/bottom-sheet";
import NetInfo from '@react-native-community/netinfo';
import React from "react";
import { ActivityIndicator, Image, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { StarRatingDisplay } from 'react-native-star-rating-widget';
import Interactions from "./interactions";
import TechBadges from "./TechBadges";

type RouteSummary = {
    distance: string;
    duration: string;
};

type MapCoordinate = {
    latitude: number;
    longitude: number;
};

type NearbyPlace = {
    id: string;
    name: string;
    address?: string;
    rating?: number;
    type?: string;
    location: MapCoordinate;
};

type InformationProps = {
    centerOnPlace: () => void;
    currentLocation: MapCoordinate | null;
    onRequestLocation: () => void;
    onNearbyPlacePress: (placeId: string, name: string, coordinate: MapCoordinate) => void;
    technologies: Tech[];
    coverageLoading?: boolean;
    info: GooglePlaceDetails | null;
    entry: string[];
    activated: boolean;
    detailsStatus: string | null;
    onGetDirections: () => void;
    directionsStatus: string | null;
    routeSummary: RouteSummary | null;
    closeDirections: () => void;
}

const GEOAPIFY_KEY = process.env.EXPO_PUBLIC_GEOAPIFY_KEY;
const GOOGLE_API_KEY = process.env.EXPO_PUBLIC_GOOGLE_API_KEY;


export default function Information(props: InformationProps) {
    const {
        info,
        entry,
        activated,
        currentLocation,
        onRequestLocation,
        onNearbyPlacePress,
        detailsStatus,
        onGetDirections,
        directionsStatus,
        routeSummary,
        technologies,
        coverageLoading,
        closeDirections
    } = props;
    const [main, place] = entry;
    const bSRef = React.useRef<BottomSheet>(null);

    React.useEffect(() => {
        if (activated) {
            bSRef.current?.snapToIndex(1);
        }
    }, [activated, entry, info])

    const images = [{ uri: "https://placehold.net/8-800x600.png" }, { uri: "https://placehold.net/8-800x600.png" }];
    const addressLines = (info?.addressComponents ?? [])
        .filter((component) => component.longText && component.types?.some((type) =>
            ['locality', 'administrative_area_level_1', 'country', 'postal_code'].includes(type)
        ))
        .map((component) => component.longText)
        .filter((value, index, values) => values.indexOf(value) === index);
    const placeTypes = (info?.types ?? [])
        .filter((type) => !['establishment', 'point_of_interest'].includes(type))
        .slice(0, 5);
    const openingHours = info?.currentOpeningHours?.weekdayDescriptions
        ?? info?.regularOpeningHours?.weekdayDescriptions;
    const priceLevel = info?.priceLevel?.replace('PRICE_LEVEL_', '').toLowerCase().replaceAll('_', ' ');
    const placePhotos = (info?.photos ?? [])
        .flatMap((photo) => {
            if (!photo.name) return [];
            const uri = getGooglePlacePhotoUri(photo.name);
            return uri ? [{ ...photo, uri }] : [];
        })
        .slice(0, 3);

    async function openExternalLink(uri: string, context: string) {
        try {
            await Linking.openURL(uri);
        } catch (error) {
            console.error(`Unable to open ${context}:`, error);
        }
    }

    function openReviews() {
        if (info?.googleMapsUri) {
            void openExternalLink(info.googleMapsUri, 'Google Maps place');
        }
    }

    return (
        <View style={styles.overlay} pointerEvents="box-none">
            <BottomSheet
                index={1}
                snapPoints={['5%', '40%', '80%']}
                backgroundStyle={styles.background}
                handleIndicatorStyle={styles.handleIndicator}
                enableDynamicSizing={false}
                ref={bSRef}
            >
                <BottomSheetScrollView
                    contentContainerStyle={styles.sheetContent}
                    showsVerticalScrollIndicator={false}
                >
                    {
                        entry.length > 0 ? (
                            <View style={styles.infoContainer}>
                                <Text style={styles.name}>{info?.displayName?.text || main || 'Place'}</Text>
                                {!!(place || info?.formattedAddress) && (
                                    <Text style={styles.place}>
                                        {info?.formattedAddress || place}
                                    </Text>
                                )}

                                {info?.rating !== undefined && (
                                    <View style={styles.rating}>
                                        <Text style={styles.ratingText}>{info.rating.toFixed(1)}</Text>
                                        <StarRatingDisplay
                                            rating={info.rating}
                                            starSize={15}
                                            step="quarter"
                                        />
                                        {info.userRatingCount !== undefined && (
                                            <Text style={styles.ratingText}>
                                                ({info.userRatingCount.toLocaleString()})
                                            </Text>
                                        )}
                                        {!!priceLevel && (
                                            <Text style={styles.ratingText}>· {priceLevel}</Text>
                                        )}
                                    </View>
                                )}

                                {!!info?.primaryTypeDisplayName?.text && (
                                    <Text style={styles.mutedText}>
                                        {info.primaryTypeDisplayName.text}
                                    </Text>
                                )}

                                <Interactions
                                    onGetDirections={onGetDirections}
                                    phoneNumber={info?.nationalPhoneNumber}
                                    websiteUri={info?.websiteUri}
                                />

                                <TechBadges technologies={technologies} loading={coverageLoading} />

                                {placePhotos.length > 0 && (
                                    <ScrollView
                                        horizontal
                                        showsHorizontalScrollIndicator={false}
                                        style={styles.photos}
                                    >
                                        {placePhotos.map((photo) => (
                                            <View key={photo.name} style={styles.photoCard}>
                                                <Image
                                                    source={{ uri: photo.uri }}
                                                    style={styles.photo}
                                                    resizeMode="cover"
                                                />
                                                {!!photo.authorAttributions?.length && (
                                                    <View style={styles.photoAttributions}>
                                                        {photo.authorAttributions.map((attribution, index) => (
                                                            <Text
                                                                key={`${attribution.displayName ?? 'author'}-${index}`}
                                                                style={styles.photoAttribution}
                                                                onPress={() => {
                                                                    if (attribution.uri) {
                                                                        void openExternalLink(attribution.uri, 'photo attribution');
                                                                    }
                                                                }}
                                                            >
                                                                {attribution.displayName ?? 'Photo attribution'}
                                                            </Text>
                                                        ))}
                                                    </View>
                                                )}
                                            </View>
                                        ))}
                                    </ScrollView>
                                )}

                                {!!info?.businessStatus && info.businessStatus !== 'OPERATIONAL' && (
                                    <Text style={styles.routeError}>
                                        {info.businessStatus.replaceAll('_', ' ').toLowerCase()}
                                    </Text>
                                )}

                                {directionsStatus === 'loading' && (
                                    <View style={styles.routeStatus}>
                                        <ActivityIndicator color="#8AB4F8" size="small" />
                                        <Text style={styles.mutedText}>Finding a driving route...</Text>
                                    </View>
                                )}
                                {!!directionsStatus && directionsStatus !== 'loading' && (
                                    <Text style={styles.routeError}>{directionsStatus}</Text>
                                )}
                                {routeSummary && (
                                    <View style={styles.routeSummary}>
                                        <Text style={styles.routeSummaryText}>
                                            {routeSummary.distance} · {routeSummary.duration}
                                        </Text>
                                        <Pressable
                                            onPress={closeDirections}
                                        >
                                            <Image style={styles.closeRoute} source={require('@/assets/images/close-window.png')} />
                                        </Pressable>
                                    </View>
                                )}

                                {detailsStatus === 'loading' && (
                                    <View style={styles.routeStatus}>
                                        <ActivityIndicator color="#8AB4F8" size="small" />
                                        <Text style={styles.mutedText}>Loading place details...</Text>
                                    </View>
                                )}
                                {!!detailsStatus && detailsStatus !== 'loading' && (
                                    <Text style={styles.routeError}>{detailsStatus}</Text>
                                )}

                                {placeTypes.length > 0 && (
                                    <View style={styles.section}>
                                        <Text style={styles.sectionTitle}>Place type</Text>
                                        <View style={styles.typeList}>
                                            {placeTypes.map((type) => (
                                                <Text key={type} style={styles.typeChip}>
                                                    {type.replaceAll('_', ' ')}
                                                </Text>
                                            ))}
                                        </View>
                                    </View>
                                )}

                                {addressLines.length > 0 && (
                                    <View style={styles.section}>
                                        <Text style={styles.sectionTitle}>Address details</Text>
                                        <Text style={styles.detailText}>{addressLines.join(' · ')}</Text>
                                    </View>
                                )}

                                {!!info?.plusCode?.globalCode && (
                                    <View style={styles.section}>
                                        <Text style={styles.sectionTitle}>Plus code</Text>
                                        <Text style={styles.detailText}>
                                            {info.plusCode.compoundCode ?? info.plusCode.globalCode}
                                        </Text>
                                    </View>
                                )}

                                {!!info?.editorialSummary?.text && (
                                    <View style={styles.section}>
                                        <Text style={styles.sectionTitle}>About</Text>
                                        <Text style={styles.detailText}>
                                            {info.editorialSummary.text}
                                        </Text>
                                    </View>
                                )}

                                {!!info?.reviewSummary?.text?.text && (
                                    <View style={styles.section}>
                                        <Text style={styles.sectionTitle}>Review summary</Text>
                                        <Text style={styles.detailText}>
                                            {info.reviewSummary.text.text}
                                        </Text>
                                    </View>
                                )}

                                {!!openingHours?.length && (
                                    <View style={styles.section}>
                                        <Text style={styles.sectionTitle}>
                                            {info?.currentOpeningHours?.openNow === undefined
                                                ? 'Opening hours'
                                                : info.currentOpeningHours.openNow ? 'Open now' : 'Closed now'}
                                        </Text>
                                        {openingHours.map((hours) => (
                                            <Text key={hours} style={styles.detailText}>{hours}</Text>
                                        ))}
                                    </View>
                                )}

                                {!!info?.reviews?.length && (
                                    <View style={styles.section}>
                                        <Text style={styles.sectionTitle}>Reviews</Text>
                                        {info.reviews.slice(0, 3).map((review, index) => (
                                            <View key={`${review.authorAttribution?.displayName ?? 'review'}-${index}`} style={styles.review}>
                                                <View style={styles.reviewHeader}>
                                                    {!!review.authorAttribution?.displayName && (
                                                        <Text
                                                            style={styles.reviewAuthor}
                                                            onPress={() => {
                                                                if (review.authorAttribution?.uri) {
                                                                    void openExternalLink(review.authorAttribution.uri, 'review attribution');
                                                                }
                                                            }}
                                                        >
                                                            {review.authorAttribution.displayName}
                                                        </Text>
                                                    )}
                                                    {!!review.rating && (
                                                        <Text style={styles.ratingText}>
                                                            {review.rating.toFixed(1)} ★
                                                        </Text>
                                                    )}
                                                </View>
                                                {!!review.relativePublishTimeDescription && (
                                                    <Text style={styles.mutedText}>
                                                        {review.relativePublishTimeDescription}
                                                    </Text>
                                                )}
                                                {!!review.text?.text && (
                                                    <Text style={styles.detailText}>{review.text.text}</Text>
                                                )}
                                            </View>
                                        ))}
                                        {!!info?.googleMapsUri && (
                                            <Text onPress={() => void openReviews()} style={styles.googleMapsLink}>
                                                More on Google Maps
                                            </Text>
                                        )}
                                    </View>
                                )}

                                <Text style={styles.googleAttribution}>Place details from Google</Text>
                            </View>
                        ) : (
                            <NearbyDiscoveries
                                location={currentLocation}
                                onRequestLocation={onRequestLocation}
                                onPlacePress={onNearbyPlacePress}
                            />
                        )}
                </BottomSheetScrollView>
            </BottomSheet>
        </View>
    )
}

function NearbyDiscoveries({
    location,
    onRequestLocation,
    onPlacePress,
}: {
    location: MapCoordinate | null;
    onRequestLocation: () => void;
    onPlacePress: (placeId: string, name: string, coordinate: MapCoordinate) => void;
}) {
    const [online, setOnline] = React.useState<boolean | null>(null);
    const [placesResult, setPlacesResult] = React.useState<{
        key: string;
        places: NearbyPlace[];
        error: string | null;
    } | null>(null);
    const requestId = React.useRef(0);
    const locationKey = location
        ? `${location.latitude.toFixed(3)},${location.longitude.toFixed(3)}`
        : '';

    React.useEffect(
        () => NetInfo.addEventListener((state) => {
            setOnline(state.isConnected !== false && state.isInternetReachable !== false);
        }),
        []
    );

    React.useEffect(() => {
        if (!location || online !== true) return;

        const currentRequestId = ++requestId.current;
        let active = true;
        const loadNearbyPlaces = async () => {
            if (!GOOGLE_API_KEY) {
                setPlacesResult({
                    key: locationKey,
                    places: [],
                    error: 'Nearby places are unavailable right now.',
                });
                return;
            }

            try {
                const response = await fetch('https://places.googleapis.com/v1/places:searchNearby', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'X-Goog-Api-Key': GOOGLE_API_KEY,
                        'X-Goog-FieldMask': [
                            'places.id',
                            'places.displayName',
                            'places.formattedAddress',
                            'places.rating',
                            'places.primaryTypeDisplayName',
                            'places.location',
                        ].join(','),
                    },
                    body: JSON.stringify({
                        includedTypes: ['tourist_attraction', 'park', 'museum', 'art_gallery'],
                        maxResultCount: 8,
                        rankPreference: 'POPULARITY',
                        locationRestriction: {
                            circle: {
                                center: location,
                                radius: 8000,
                            },
                        },
                    }),
                });
                if (!response.ok) {
                    const message = await getGoogleApiErrorMessage(response);
                    throw new Error(`Nearby places request failed (${response.status}): ${message}`);
                }

                const result = await response.json() as {
                    places?: {
                        id?: string;
                        displayName?: { text?: string };
                        formattedAddress?: string;
                        rating?: number;
                        primaryTypeDisplayName?: { text?: string };
                        location?: MapCoordinate;
                    }[];
                };
                if (!active || currentRequestId !== requestId.current) return;
                const places = (result.places ?? []).flatMap((place) => {
                    if (!place.id || !place.displayName?.text || !place.location) return [];
                    return [{
                        id: place.id,
                        name: place.displayName.text,
                        address: place.formattedAddress,
                        rating: place.rating,
                        type: place.primaryTypeDisplayName?.text,
                        location: place.location,
                    }];
                });
                setPlacesResult({ key: locationKey, places, error: null });
            } catch (error) {
                if (!active || currentRequestId !== requestId.current) return;
                const message = error instanceof Error ? error.message : 'Unable to load nearby places.';
                console.error('Nearby places lookup failed:', error);
                setPlacesResult({ key: locationKey, places: [], error: message });
            }
        };

        void loadNearbyPlaces();
        return () => {
            active = false;
            requestId.current += 1;
        };
    }, [location, locationKey, online]);

    const currentResult = placesResult?.key === locationKey ? placesResult : null;
    const isLoading = Boolean(location && online !== false && !currentResult);

    return (
        <View style={styles.discoveries}>
            <View style={styles.discoveryHeading}>
                <View style={styles.discoveryIcon}>
                    <Ionicons name="compass-outline" size={22} color="#8AB4F8" />
                </View>
                <View style={styles.discoveryHeadingText}>
                    <Text style={styles.discoveryTitle}>Explore around you</Text>
                    <Text style={styles.discoverySubtitle}>
                        {location ? 'Interesting places nearby' : 'A little inspiration for your next outing'}
                    </Text>
                </View>
            </View>

            {!location ? (
                <View style={styles.discoveryFallback}>
                    <Text style={styles.discoveryFallbackTitle}>Your next stop is out there</Text>
                    <Text style={styles.discoveryFallbackText}>
                        Turn on location to find parks, landmarks and cultural spots nearby.
                    </Text>
                    <Pressable style={styles.locationButton} onPress={onRequestLocation}>
                        <Ionicons name="navigate-outline" size={16} color="#FFFFFF" />
                        <Text style={styles.locationButtonText}>Use my location</Text>
                    </Pressable>
                    <DiscoveryCategoryChips />
                </View>
            ) : online === false ? (
                <View style={styles.discoveryFallback}>
                    <Ionicons name="cloud-offline-outline" size={24} color="#8AB4F8" />
                    <Text style={styles.discoveryFallbackTitle}>You&apos;re offline</Text>
                    <Text style={styles.discoveryFallbackText}>
                        Your map is still here. When you reconnect, we’ll find places worth visiting nearby.
                    </Text>
                    <DiscoveryCategoryChips />
                </View>
            ) : isLoading ? (
                <View style={styles.discoveryStatus}>
                    <ActivityIndicator color="#8AB4F8" size="small" />
                    <Text style={styles.discoverySubtitle}>Finding places close to you…</Text>
                </View>
            ) : currentResult?.places.length ? (
                <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.nearbyList}
                >
                    {currentResult.places.map((place) => (
                        <Pressable
                            key={place.id}
                            style={styles.nearbyCard}
                            onPress={() => onPlacePress(place.id, place.name, place.location)}
                        >
                            <View style={styles.nearbyCardIcon}>
                                <Ionicons name="location-outline" size={18} color="#8AB4F8" />
                            </View>
                            <Text numberOfLines={1} style={styles.nearbyName}>{place.name}</Text>
                            <Text numberOfLines={1} style={styles.nearbyMeta}>
                                {place.type || place.address || 'Nearby place'}
                            </Text>
                            {place.rating !== undefined && (
                                <Text style={styles.nearbyRating}>★ {place.rating.toFixed(1)}</Text>
                            )}
                        </Pressable>
                    ))}
                </ScrollView>
            ) : (
                <View style={styles.discoveryFallback}>
                    <Ionicons name="sparkles-outline" size={24} color="#8AB4F8" />
                    <Text style={styles.discoveryFallbackTitle}>A good day to explore</Text>
                    <Text style={styles.discoveryFallbackText}>
                        {currentResult?.error
                            ? 'Nearby picks are taking a break. Try again when your connection is steady.'
                            : 'No popular places showed up nearby yet. Search the map to find a spot.'}
                    </Text>
                    <DiscoveryCategoryChips />
                </View>
            )}

            <Image
                source={{ uri: 'https://maps.gstatic.com/mapfiles/api-3/images/powered-by-google-on-non-white3.png' }}
                style={styles.discoveryAttribution}
                resizeMode="contain"
                accessibilityLabel="Powered by Google"
            />
        </View>
    );
}

function DiscoveryCategoryChips() {
    return (
        <View style={styles.discoveryChips}>
            {[
                { icon: 'leaf-outline' as const, label: 'Nature' },
                { icon: 'business-outline' as const, label: 'Landmarks' },
                { icon: 'color-palette-outline' as const, label: 'Culture' },
            ].map((category) => (
                <View key={category.label} style={styles.discoveryChip}>
                    <Ionicons name={category.icon} size={14} color="#B8D2FF" />
                    <Text style={styles.discoveryChipText}>{category.label}</Text>
                </View>
            ))}
        </View>
    );
}

const styles = StyleSheet.create({
    overlay: {
        ...StyleSheet.absoluteFill,
        zIndex: 10,
        elevation: 10,
    },
    background: {
        backgroundColor: '#FFFFFF',
    },
    handleIndicator: {
        backgroundColor: '#98A2B3',
    },
    sheetContent: {
        paddingHorizontal: 24,
        paddingTop: 12,
        paddingBottom: 36,
    },
    infoContainer: {
        display: "flex",
        flexDirection: "column",
        gap: 10,
    },
    discoveries: {
        gap: 14,
        paddingBottom: 18,
    },
    discoveryHeading: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        marginBottom: 4,
    },
    discoveryIcon: {
        width: 42,
        height: 42,
        borderRadius: 21,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#26364A',
    },
    discoveryHeadingText: {
        flex: 1,
        gap: 3,
    },
    discoveryTitle: {
        color: '#FFFFFF',
        fontSize: 20,
        fontWeight: '700',
        fontFamily: Fonts.sans,
    },
    discoverySubtitle: {
        color: '#AAB4C0',
        fontSize: 13,
        fontFamily: Fonts.sans,
    },
    discoveryFallback: {
        alignItems: 'flex-start',
        gap: 9,
        borderRadius: 16,
        padding: 16,
        backgroundColor: '#1B242D',
    },
    discoveryFallbackTitle: {
        color: '#FFFFFF',
        fontSize: 16,
        fontWeight: '600',
        fontFamily: Fonts.sans,
    },
    discoveryFallbackText: {
        color: '#BEC8D4',
        fontSize: 13,
        lineHeight: 19,
        fontFamily: Fonts.sans,
    },
    locationButton: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 7,
        marginTop: 2,
        borderRadius: 18,
        paddingHorizontal: 13,
        paddingVertical: 8,
        backgroundColor: '#315F9F',
    },
    locationButtonText: {
        color: '#FFFFFF',
        fontSize: 13,
        fontWeight: '600',
        fontFamily: Fonts.sans,
    },
    discoveryChips: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 7,
        marginTop: 2,
    },
    discoveryChip: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
        borderRadius: 16,
        borderWidth: StyleSheet.hairlineWidth,
        borderColor: '#40536A',
        paddingHorizontal: 10,
        paddingVertical: 6,
    },
    discoveryChipText: {
        color: '#D8E5F7',
        fontSize: 12,
        fontFamily: Fonts.sans,
    },
    discoveryStatus: {
        minHeight: 96,
        alignItems: 'center',
        justifyContent: 'center',
        gap: 10,
        borderRadius: 16,
        backgroundColor: '#1B242D',
    },
    nearbyList: {
        gap: 10,
        paddingRight: 4,
    },
    nearbyCard: {
        width: 174,
        minHeight: 126,
        padding: 12,
        borderRadius: 14,
        backgroundColor: '#1B242D',
    },
    nearbyCardIcon: {
        width: 30,
        height: 30,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 15,
        marginBottom: 9,
        backgroundColor: '#26364A',
    },
    nearbyName: {
        color: '#FFFFFF',
        fontSize: 14,
        fontWeight: '600',
        fontFamily: Fonts.sans,
    },
    nearbyMeta: {
        marginTop: 4,
        color: '#AAB4C0',
        fontSize: 11,
        fontFamily: Fonts.sans,
    },
    nearbyRating: {
        marginTop: 7,
        color: '#F4C95D',
        fontSize: 12,
        fontFamily: Fonts.sans,
    },
    discoveryAttribution: {
        width: 120,
        height: 16,
        alignSelf: 'flex-end',
    },
    imagesList: {
        marginTop: 20,
        flex: 1,
        height: 330,
    },
    name: {
        color: '#172033',
        fontSize: 24,
        lineHeight: 32,
        fontFamily: Fonts.sans,

    },
    place: {
        color: '#172033',
        fontSize: 13,
        lineHeight: 18,
        fontFamily: Fonts.sans,
    },
    section: {
        borderTopWidth: StyleSheet.hairlineWidth,
        borderTopColor: '#E4E7EC',
        paddingTop: 12,
        gap: 6,
    },
    sectionTitle: {
        color: '#172033',
        fontSize: 15,
        fontFamily: Fonts.sans,
    },
    detailText: {
        color: '#667085',
        fontSize: 13,
        lineHeight: 19,
        fontFamily: Fonts.sans,
    },
    typeList: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 6,
    },
    typeChip: {
        color: '#D3E3FD',
        backgroundColor: '#EAF0FF',
        borderRadius: 14,
        overflow: 'hidden',
        paddingHorizontal: 10,
        paddingVertical: 5,
        fontSize: 12,
        textTransform: 'capitalize',
        fontFamily: Fonts.sans,
    },
    routeSummary: {
        backgroundColor: '#F2F4F7',
        borderRadius: 12,
        padding: 12,
        display: "flex",
        flexDirection: "row",
        justifyContent: "space-between"
    },
    routeSummaryText: {
        color: '#8AB4F8',
        fontSize: 14,
        fontFamily: Fonts.sans,
    },
    closeRoute: {
        borderRadius: 10,
        backgroundColor: 'rgba(255,255,255,0.5)'
    },
    routeStatus: {
        flexDirection: 'row',
        alignItems: "center",
        gap: 8,
    },
    mutedText: {
        color: '#667085',
        fontSize: 13,
        fontFamily: Fonts.sans,
    },
    routeError: {
        color: '#FF8A80',
        fontSize: 13,
        fontFamily: Fonts.sans,
    },
    rating: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
    },
    ratingText: {
        color: '#475467',
        fontSize: 12,
        fontFamily: Fonts.sans,
    },
    review: {
        borderTopWidth: StyleSheet.hairlineWidth,
        borderTopColor: '#E4E7EC',
        paddingTop: 10,
        gap: 4,
    },
    reviewHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    reviewAuthor: {
        color: '#172033',
        fontSize: 13,
        fontFamily: Fonts.sans,
    },
    googleMapsLink: {
        color: '#8AB4F8',
        fontSize: 13,
        fontFamily: Fonts.sans,
        paddingTop: 6,
    },
    googleAttribution: {
        color: '#667085',
        fontSize: 11,
        fontFamily: Fonts.sans,
        textAlign: 'right',
        paddingTop: 8,
    },
    photos: {
        marginHorizontal: -24,
    },
    photoCard: {
        marginLeft: 8,
    },
    photo: {
        width: 260,
        height: 160,
        borderRadius: 12,
        backgroundColor: '#EAECF0',
    },
    photoAttributions: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 4,
        paddingHorizontal: 4,
        paddingVertical: 4,
    },
    photoAttribution: {
        color: '#667085',
        fontSize: 10,
        fontFamily: Fonts.sans,
    },
});
