import { Ionicons } from '@expo/vector-icons';
import {
    fetchGooglePlaceDetails,
    fetchGooglePlaceLocation,
    getGoogleApiErrorMessage,
} from '@/services/googlePlacesService';
import { Fonts } from '@/theme';
import React, { useCallback, useEffect } from 'react';
import {
    ActivityIndicator,
    FlatList,
    Image,
    Pressable,
    StyleSheet, Text,
    TextInput, TouchableOpacity,
    View
} from 'react-native';



type MapSearchBarProps = {
    placeToSearch: string;
    setPlaceToSearch: (text: string) => void;
    searchPlace: () => void;
    isFocused: boolean;
    setEntry: (arg: any) => void;
    handleFocus: () => void;
    handleBlur: () => void;
    setInfo: (arg: any) => void;
    setBSActivated: (arg: boolean) => void;
    onPlaceSelected?: (coordinate: { latitude: number; longitude: number }) => void;
    onDetailsStatusChange?: (status: string | null) => void;
    onAskAI?: () => void;
};

type PlaceSuggestion = {
    placeId: string;
    mainText: string;
    secondaryText: string;
    fullText: string;
};

type AutocompleteResponse = {
    suggestions?: {
        placePrediction?: {
            placeId?: string;
            text?: { text?: string };
            structuredFormat?: {
                mainText?: { text?: string };
                secondaryText?: { text?: string };
            };
        };
    }[];
};

const GOOGLE_API_KEY = process.env.EXPO_PUBLIC_GOOGLE_API_KEY;

export default function MapSearchMenu(props: MapSearchBarProps) {
    const {
        placeToSearch, setPlaceToSearch,
        searchPlace, isFocused, setEntry,
        handleFocus, handleBlur, setInfo,
        setBSActivated, onPlaceSelected, onDetailsStatusChange, onAskAI } = props;
    const [data, setData] = React.useState<PlaceSuggestion[]>([]);
    const debounce = React.useRef<ReturnType<typeof setTimeout> | null>(null);
    const requestIdRef = React.useRef(0);
    const sessionTokenRef = React.useRef<string | null>(null);
    const [loading, setLoading] = React.useState(false);
    const [place, setPlace] = React.useState(undefined);


    const fetchSuggestions = useCallback(async (text: string) => {
        const input = text.trim();
        const currentRequestId = ++requestIdRef.current;
        if (input.length === 0) {
            setData([]);
            setLoading(false);
            return;
        }

        if (!GOOGLE_API_KEY) {
            setData([]);
            setLoading(false);
            console.error('EXPO_PUBLIC_GOOGLE_API_KEY is not configured');
            return;
        }

        setLoading(true);
        try {
            sessionTokenRef.current ??= `${Date.now()}-${Math.random().toString(36).slice(2)}`;
            const response = await fetch('https://places.googleapis.com/v1/places:autocomplete', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-Goog-Api-Key': GOOGLE_API_KEY,
                    'X-Goog-FieldMask': [
                        'suggestions.placePrediction.placeId',
                        'suggestions.placePrediction.text',
                        'suggestions.placePrediction.structuredFormat',
                    ].join(','),
                },
                body: JSON.stringify({
                    input,
                    languageCode: 'fr',
                    sessionToken: sessionTokenRef.current,
                }),
            });
            if (!response.ok) {
                const message = await getGoogleApiErrorMessage(response);
                throw new Error(`Place autocomplete request failed (${response.status}): ${message}`);
            }

            const result = await response.json() as AutocompleteResponse;
            const suggestions: PlaceSuggestion[] = (result.suggestions ?? [])
                .flatMap((suggestion) => {
                    const prediction = suggestion.placePrediction;
                    if (!prediction?.placeId || !prediction?.text?.text) return [];

                    return [{
                        placeId: prediction.placeId,
                        mainText: prediction.structuredFormat?.mainText?.text ?? prediction.text.text,
                        secondaryText: prediction.structuredFormat?.secondaryText?.text ?? '',
                        fullText: prediction.text.text,
                    }];
                });
            if (currentRequestId === requestIdRef.current) setData(suggestions);
        } catch (error) {
            if (currentRequestId === requestIdRef.current) {
                setData([]);
                console.error('Place autocomplete lookup failed:', error);
            }
        } finally {
            if (currentRequestId === requestIdRef.current) setLoading(false);
        }
    }, []);

    useEffect(() => () => {
        if (debounce.current) clearTimeout(debounce.current);
        requestIdRef.current += 1;
    }, []);

    function changeText(text: string) {
        requestIdRef.current += 1;
        setPlaceToSearch(text);
        handleFocus();
        if (debounce.current) clearTimeout(debounce.current);
        if (!text.trim()) {
            sessionTokenRef.current = null;
            setData([]);
            setLoading(false);
            return;
        }
        debounce.current = setTimeout(() => fetchSuggestions(text), 350);
    }

    async function handleGetInfo(suggestion: PlaceSuggestion) {
        const currentRequestId = ++requestIdRef.current;
        const sessionToken = sessionTokenRef.current;
        sessionTokenRef.current = null;
        setData([]);
        setEntry([suggestion.mainText, suggestion.secondaryText]);
        setInfo(null);
        setBSActivated(true);
        onDetailsStatusChange?.('loading');

        setLoading(true);
        try {
            const placeDetails = await fetchGooglePlaceDetails(suggestion.placeId, sessionToken);
            if (currentRequestId !== requestIdRef.current) return;
            const location = placeDetails.location
                ?? await fetchGooglePlaceLocation(suggestion.placeId);
            if (currentRequestId !== requestIdRef.current) return;
            const details = { ...placeDetails, location };
            setInfo(details);
            setEntry([
                details.displayName?.text ?? suggestion.mainText,
                details.formattedAddress ?? suggestion.secondaryText,
            ]);
            onPlaceSelected?.(location);
            onDetailsStatusChange?.(null);
            handleBlur();
        } catch (error) {
            if (currentRequestId === requestIdRef.current) {
                const detailsError = error instanceof Error
                    ? error.message
                    : 'Place details could not be loaded.';
                console.error('Place details lookup failed:', error);
                try {
                    const location = await fetchGooglePlaceLocation(suggestion.placeId);
                    if (currentRequestId !== requestIdRef.current) return;
                    setInfo({ location });
                    onPlaceSelected?.(location);
                    onDetailsStatusChange?.(detailsError);
                    handleBlur();
                } catch (locationError) {
                    if (currentRequestId !== requestIdRef.current) return;
                    const locationMessage = locationError instanceof Error
                        ? locationError.message
                        : 'Place location could not be loaded.';
                    console.error('Place location fallback failed:', locationError);
                    onDetailsStatusChange?.(`${detailsError} ${locationMessage}`);
                }
            }
        } finally {
            if (currentRequestId === requestIdRef.current) setLoading(false);
        }
    }


    async function getPlaceInformation(place_info: any) {
        const query = place_info.join(', ');
        const apiKey = GOOGLE_API_KEY;
        if (!apiKey) {
            throw new Error('EXPO_PUBLIC_GOOGLE_API_KEY is not configured');
        }
        const res = await fetch('https://places.googleapis.com/v1/places:searchText', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-Goog-Api-Key': apiKey,
                'X-Goog-FieldMask': 'places.id'
            },
            body: JSON.stringify({ textQuery: query })
        });
        const data = await res.json();
        const placeId = data?.places[0].id;

        const detailsRes = await fetch(`https://places.googleapis.com/v1/places/${placeId}`, {
            headers: {
                'X-Goog-Api-Key': apiKey,
                'X-Goog-FieldMask': [
                    'displayName',
                    'rating',
                    'userRatingCount',
                    'reviews',
                    'formattedAddress',
                    'internationalPhoneNumber',
                    'websiteUri',
                    'photos',
                    "location"
                ].join(',')
            }
        });
        const details = await detailsRes.json();
        setInfo(details);
    }

    return (
        <View
            style={{
                ...styles.mapSearchMenu
            }}
        >


            <View style={styles.searchBar}>
                {
                    isFocused ?
                        <Pressable
                            onPress={handleBlur}
                            style={{ paddingRight: 2 }}
                        >
                            <Image
                                source={require('@/assets/images/left-arrow.png')}
                            />
                        </Pressable> :
                        <Pressable
                            onPress={handleFocus}
                            style={{ paddingRight: 2 }}
                        >
                            <Image
                                source={require('@/assets/images/map.png')}
                            />
                        </Pressable>
                }

                <TextInput
                    value={placeToSearch}
                    onChangeText={changeText}
                    onPress={handleFocus}
                    placeholder="Analamahitsy, ..."
                    placeholderTextColor="rgb(63, 65, 68, 0.5)"
                    style={styles.searchInput}
                />
                <Pressable
                    onPress={searchPlace}
                    style={({ pressed }) => [styles.actionButton, pressed && styles.actionButtonPressed]}>
                    <Image source={require('../../assets/images/search.png')} />
                </Pressable>
                <Pressable
                    accessibilityLabel="Demander à l’assistant IA"
                    onPress={onAskAI}
                    style={({ pressed }) => [styles.actionButton, styles.aiButton, pressed && styles.aiButtonPressed]}
                >
                    <Ionicons color="#FFFFFF" name="sparkles" size={18} />
                </Pressable>
                {loading && <ActivityIndicator style={styles.loader} size="small" />}
            </View>
            {
                isFocused && data.length > 0 && (
                    <View style={styles.suggestionsContainer}>
                        <FlatList
                            style={styles.list}
                            data={data}
                            keyboardShouldPersistTaps="handled"
                            keyExtractor={(item) => item.placeId}
                            renderItem={({ item, index }) => (
                                <TouchableOpacity
                                    style={{
                                        ...styles.item,
                                        borderBottomWidth: index === data.length - 1 ? 0 : 1
                                    }}
                                    onPress={() => void handleGetInfo(item)}
                                >
                                    <Image style={styles.icon} source={require("@/assets/images/pin.png")} />
                                    <View style={styles.suggestionText}>
                                        <Text style={styles.itemTextName}>
                                            {item.mainText}
                                        </Text>
                                        <Text style={styles.itemTextMain}>
                                            {item.secondaryText || item.fullText}
                                        </Text>
                                    </View>
                                </TouchableOpacity>
                            )}
                        />
                        <Image
                            source={{ uri: 'https://maps.gstatic.com/mapfiles/api-3/images/powered-by-google-on-non-white3.png' }}
                            style={styles.googleAttribution}
                            resizeMode="contain"
                            accessibilityLabel="Powered by Google"
                        />
                    </View>
                )
            }
        </View >
    );
}

const styles = StyleSheet.create({
    searchBar: {
        alignItems: 'center',
        justifyContent: 'space-between',
        flexDirection: 'row',
        position: 'absolute',
        top: 70,
        height: 40,
        backgroundColor: '#FFFFFF',
        margin: 5,
        borderWidth: 1,
        borderRadius: 20,
        width: '84%',
        paddingLeft: 7,
        paddingRight: 7,
        gap: 5,
        zIndex: 2,
    },
    actionButton: {
        alignItems: 'center',
        justifyContent: 'center',
        width: 32,
        height: 32,
        borderRadius: 16,
        backgroundColor: 'rgba(0,0,0,0.2)',
    },
    actionButtonPressed: { backgroundColor: 'rgb(63, 65, 68)' },
    aiButton: { backgroundColor: '#2F5FFF' },
    aiButtonPressed: { backgroundColor: '#2148CC' },
    searchInput: {
        flex: 1,
        color: "black"
    },
    mapSearchMenu: {
        width: "100%",
        height: "100%",
        display: 'flex',
        flexDirection: "column",
        alignItems: "center",
    },
    loader: {
        position: 'absolute',
        right: 13,
        transform: [{ scale: 1.9 }]
    },
    list: {
        maxHeight: "100%",
        width: "100%",

    },
    suggestionsContainer: {
        marginTop: 125,
        maxHeight: "85%",
        width: "90%",
        backgroundColor: '#FFFFFF',
        borderRadius: 12,
        paddingHorizontal: 6,
        paddingBottom: 6,
    },
    item: {
        display: "flex",
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: 12,
        paddingVertical: 14,
        borderBottomColor: '#E4E7EC',
        borderBottomWidth: 1,
        gap: 12
    },
    suggestionText: {
        flex: 1,
    },
    googleAttribution: {
        width: 120,
        height: 16,
        alignSelf: 'flex-end',
        marginTop: 6,
    },
    icon: {
        tintColor: '#2F5FFF'
    },
    itemTextName: {
        fontSize: 13,
        lineHeight: 18,
        color: "#172033",
        fontFamily: Fonts.sans,
        flexShrink: 1,
    },
    itemTextMain: {
        fontSize: 11,
        lineHeight: 16,
        color: "#667085",
        fontFamily: Fonts.sans,
        flexShrink: 1,
    }
});
