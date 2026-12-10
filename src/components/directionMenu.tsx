import {
    fetchGooglePlaceDetails,
    fetchGooglePlaceLocation,
    getGoogleApiErrorMessage,
} from '@/services/googlePlacesService';
import React, { useEffect, useRef, useState } from 'react';
import {
    ActivityIndicator,
    FlatList,
    Image,
    Keyboard,
    Pressable,
    StyleSheet,
    Text,
    TextInput,
    View,
} from 'react-native';

type MapCoordinate = {
    latitude: number;
    longitude: number;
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

type DirectionMenuProps = {
    startPointName?: string;
    destinationName?: string;
    routeSummary?: { distance: string; duration: string } | null;
    directionsStatus?: string | null;
    canGetDirections?: boolean;
    onStartPointNameChange: (name: string) => void;
    onDestinationNameChange: (name: string) => void;
    onStartPointSelected: (coordinate: MapCoordinate, name: string) => void;
    onDestinationSelected: (coordinate: MapCoordinate, name: string) => void;
    onStartPointPress: () => void;
    onDestinationPress: () => void;
    onGetDirections: () => void;
    onClose: () => void;
    onSwapPoints: () => void;
};

const GOOGLE_API_KEY = process.env.EXPO_PUBLIC_GOOGLE_API_KEY;

export default function DirectionMenu({
    startPointName = '',
    destinationName = '',
    routeSummary,
    directionsStatus,
    canGetDirections = false,
    onStartPointNameChange,
    onDestinationNameChange,
    onStartPointSelected,
    onDestinationSelected,
    onStartPointPress,
    onDestinationPress,
    onGetDirections,
    onClose,
    onSwapPoints,
}: DirectionMenuProps) {
    const [activeField, setActiveField] = useState<'start' | 'destination' | null>(null);
    const [suggestions, setSuggestions] = useState<PlaceSuggestion[]>([]);
    const [isSearching, setIsSearching] = useState(false);
    const [selectionError, setSelectionError] = useState<string | null>(null);
    const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const requestIdRef = useRef(0);
    const sessionTokenRef = useRef<string | null>(null);

    useEffect(() => () => {
        if (debounceRef.current) clearTimeout(debounceRef.current);
        requestIdRef.current += 1;
    }, []);

    async function fetchSuggestions(text: string) {
        const input = text.trim();
        const requestId = ++requestIdRef.current;
        if (!input) {
            setSuggestions([]);
            setIsSearching(false);
            return;
        }
        if (!GOOGLE_API_KEY) {
            setSuggestions([]);
            setIsSearching(false);
            setSelectionError('Google Maps API key is not configured.');
            return;
        }

        setIsSearching(true);
        setSelectionError(null);
        sessionTokenRef.current ??= `${Date.now()}-${Math.random().toString(36).slice(2)}`;
        try {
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
            const nextSuggestions = (result.suggestions ?? []).flatMap((suggestion) => {
                const prediction = suggestion.placePrediction;
                if (!prediction?.placeId || !prediction.text?.text) return [];
                return [{
                    placeId: prediction.placeId,
                    mainText: prediction.structuredFormat?.mainText?.text ?? prediction.text.text,
                    secondaryText: prediction.structuredFormat?.secondaryText?.text ?? '',
                    fullText: prediction.text.text,
                }];
            });
            if (requestId === requestIdRef.current) setSuggestions(nextSuggestions);
        } catch (error) {
            if (requestId === requestIdRef.current) {
                setSuggestions([]);
                setSelectionError(error instanceof Error ? error.message : 'Place search failed.');
                console.error('Direction place autocomplete failed:', error);
            }
        } finally {
            if (requestId === requestIdRef.current) setIsSearching(false);
        }
    }

    function changeField(field: 'start' | 'destination', text: string) {
        setActiveField(field);
        setSelectionError(null);
        setSuggestions([]);
        if (field === 'start') onStartPointNameChange(text);
        else onDestinationNameChange(text);

        requestIdRef.current += 1;
        if (debounceRef.current) clearTimeout(debounceRef.current);
        if (!text.trim()) {
            sessionTokenRef.current = null;
            setIsSearching(false);
            return;
        }
        debounceRef.current = setTimeout(() => void fetchSuggestions(text), 300);
    }

    function beginMapPick(field: 'start' | 'destination') {
        setActiveField(null);
        setSuggestions([]);
        requestIdRef.current += 1;
        if (debounceRef.current) clearTimeout(debounceRef.current);
        Keyboard.dismiss();
        if (field === 'start') onStartPointPress();
        else onDestinationPress();
    }

    function swapFields() {
        setActiveField(null);
        setSuggestions([]);
        requestIdRef.current += 1;
        if (debounceRef.current) clearTimeout(debounceRef.current);
        Keyboard.dismiss();
        onSwapPoints();
    }

    async function selectSuggestion(suggestion: PlaceSuggestion) {
        const field = activeField;
        if (!field) return;
        const requestId = ++requestIdRef.current;
        const sessionToken = sessionTokenRef.current;
        sessionTokenRef.current = null;
        setSuggestions([]);
        setSelectionError(null);
        setIsSearching(true);
        try {
            const details = await fetchGooglePlaceDetails(suggestion.placeId, sessionToken);
            const location = details.location
                ?? await fetchGooglePlaceLocation(suggestion.placeId);
            if (requestId !== requestIdRef.current) return;
            const name = details.displayName?.text ?? suggestion.mainText;
            const address = details.formattedAddress;
            const label = address && address !== name ? `${name}, ${address}` : name;
            if (field === 'start') onStartPointSelected(location, label);
            else onDestinationSelected(location, label);
            setActiveField(null);
            Keyboard.dismiss();
        } catch (error) {
            if (requestId === requestIdRef.current) {
                setSelectionError(error instanceof Error ? error.message : 'Place location could not be loaded.');
                console.error('Direction place selection failed:', error);
            }
        } finally {
            if (requestId === requestIdRef.current) setIsSearching(false);
        }
    }

    const isLoading = directionsStatus === 'loading';
    const hasError = Boolean(directionsStatus && directionsStatus !== 'loading');
    const showSuggestions = activeField !== null && (suggestions.length > 0 || selectionError !== null);

    return (
        <View style={styles.container}>
            <View style={styles.header}>
                <Text style={styles.title}>Directions</Text>
                <Pressable style={styles.headerAction} onPress={swapFields} accessibilityLabel="Swap start and destination">
                    <Text style={styles.swapText}>⇅</Text>
                </Pressable>
                <Pressable style={styles.headerAction} onPress={onClose} accessibilityLabel="Close directions">
                    <Text style={styles.closeText}>✕</Text>
                </Pressable>
            </View>

            <View style={styles.fields}>
                <View style={styles.fieldRow}>
                    <Text style={styles.originDot}>●</Text>
                    <TextInput
                        style={styles.textInput}
                        placeholder="Choose starting point"
                        placeholderTextColor="#80868B"
                        value={startPointName}
                        onFocus={() => setActiveField('start')}
                        onChangeText={(text) => changeField('start', text)}
                        returnKeyType="search"
                        accessibilityLabel="Starting point"
                    />
                    <Pressable style={styles.mapPickButton} onPress={() => beginMapPick('start')} accessibilityLabel="Choose start point on map">
                        <Image source={require('@/assets/images/gps.png')} />
                    </Pressable>
                </View>
                <View style={styles.separator} />
                <View style={styles.fieldRow}>
                    <Text style={styles.destinationDot}>●</Text>
                    <TextInput
                        style={styles.textInput}
                        placeholder="Choose destination"
                        placeholderTextColor="#80868B"
                        value={destinationName}
                        onFocus={() => setActiveField('destination')}
                        onChangeText={(text) => changeField('destination', text)}
                        returnKeyType="search"
                        accessibilityLabel="Destination"
                    />
                    <Pressable style={styles.mapPickButton} onPress={() => beginMapPick('destination')} accessibilityLabel="Choose destination on map">
                        <Image source={require('@/assets/images/gps.png')} />
                    </Pressable>
                </View>
            </View>

            {isSearching && <ActivityIndicator style={styles.loader} size="small" color="#4285F4" />}

            {showSuggestions && (
                <View style={styles.suggestionsContainer}>
                    {selectionError ? (
                        <Text style={styles.errorText}>{selectionError}</Text>
                    ) : (
                        <FlatList
                            data={suggestions}
                            keyboardShouldPersistTaps="handled"
                            keyExtractor={(item) => item.placeId}
                            renderItem={({ item, index }) => (
                                <Pressable
                                    style={[styles.suggestion, index < suggestions.length - 1 && styles.suggestionBorder]}
                                    onPress={() => void selectSuggestion(item)}
                                >
                                    <Text style={styles.pin}>●</Text>
                                    <View style={styles.suggestionText}>
                                        <Text numberOfLines={1} style={styles.suggestionMain}>{item.mainText}</Text>
                                        <Text numberOfLines={1} style={styles.suggestionSecondary}>
                                            {item.secondaryText || item.fullText}
                                        </Text>
                                    </View>
                                </Pressable>
                            )}
                        />
                    )}
                    <Image
                        source={{ uri: 'https://maps.gstatic.com/mapfiles/api-3/images/powered-by-google-on-non-white3.png' }}
                        style={styles.googleAttribution}
                        resizeMode="contain"
                        accessibilityLabel="Powered by Google"
                    />
                </View>
            )}

            {routeSummary && (
                <View style={styles.routeSummary}>
                    <Text style={styles.routeValue}>{routeSummary.distance}</Text>
                    <Text style={styles.summarySeparator}>·</Text>
                    <Text style={styles.routeValue}>{routeSummary.duration}</Text>
                </View>
            )}

            {hasError && <Text style={styles.errorText}>{directionsStatus}</Text>}

            <Pressable
                style={[styles.getDirectionsButton, (!canGetDirections || isLoading) && styles.buttonDisabled]}
                onPress={onGetDirections}
                disabled={!canGetDirections || isLoading}
            >
                {isLoading
                    ? <ActivityIndicator size="small" color="#FFFFFF" />
                    : <Text style={styles.getDirectionsButtonText}>Show route</Text>}
            </Pressable>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        position: 'absolute',
        top: 64,
        left: 12,
        right: 12,
        padding: 12,
        backgroundColor: '#FFFFFF',
        borderRadius: 12,
        shadowColor: '#000000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.22,
        shadowRadius: 5,
        elevation: 8,
        zIndex: 20,
    },
    header: {
        height: 28,
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 6,
    },
    title: {
        flex: 1,
        color: '#202124',
        fontSize: 16,
        fontWeight: '600',
    },
    headerAction: {
        width: 34,
        height: 32,
        alignItems: 'center',
        justifyContent: 'center',
    },
    swapText: {
        color: '#5F6368',
        fontSize: 22,
    },
    closeText: {
        color: '#5F6368',
        fontSize: 18,
    },
    fields: {
        borderRadius: 8,
        backgroundColor: '#F1F3F4',
        paddingHorizontal: 8,
    },
    fieldRow: {
        minHeight: 42,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    originDot: {
        color: '#4285F4',
        fontSize: 11,
        width: 16,
        textAlign: 'center',
    },
    destinationDot: {
        color: '#EA4335',
        fontSize: 11,
        width: 16,
        textAlign: 'center',
    },
    textInput: {
        flex: 1,
        minWidth: 0,
        paddingVertical: 8,
        color: '#202124',
        fontSize: 14,
    },
    mapPickButton: {
        width: 32,
        height: 32,
        alignItems: 'center',
        justifyContent: 'center',
    },
    separator: {
        height: StyleSheet.hairlineWidth,
        marginLeft: 24,
        backgroundColor: '#DADCE0',
    },
    loader: {
        position: 'absolute',
        right: 51,
        top: 88,
        zIndex: 2,
    },
    suggestionsContainer: {
        position: 'absolute',
        top: 112,
        left: 12,
        right: 12,
        maxHeight: 220,
        backgroundColor: '#FFFFFF',
        borderRadius: 8,
        paddingHorizontal: 8,
        paddingBottom: 6,
        elevation: 10,
        zIndex: 30,
    },
    suggestion: {
        minHeight: 54,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        paddingHorizontal: 8,
        paddingVertical: 7,
    },
    suggestionBorder: {
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: '#DADCE0',
    },
    pin: {
        color: '#5F6368',
        fontSize: 12,
    },
    suggestionText: {
        flex: 1,
    },
    suggestionMain: {
        color: '#202124',
        fontSize: 14,
    },
    suggestionSecondary: {
        marginTop: 2,
        color: '#5F6368',
        fontSize: 12,
    },
    googleAttribution: {
        width: 120,
        height: 16,
        alignSelf: 'flex-end',
        marginTop: 5,
    },
    routeSummary: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 7,
        marginTop: 8,
    },
    routeValue: {
        color: '#202124',
        fontSize: 13,
        fontWeight: '600',
    },
    summarySeparator: {
        color: '#80868B',
    },
    errorText: {
        marginTop: 6,
        color: '#B3261E',
        fontSize: 12,
    },
    getDirectionsButton: {
        alignSelf: 'flex-end',
        minWidth: 104,
        height: 34,
        marginTop: 8,
        paddingHorizontal: 12,
        borderRadius: 17,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#1A73E8',
    },
    buttonDisabled: {
        backgroundColor: '#AAB4C2',
    },
    getDirectionsButtonText: {
        color: '#FFFFFF',
        fontSize: 13,
        fontWeight: '600',
    },
});
