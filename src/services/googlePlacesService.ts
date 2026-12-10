export type GooglePlaceDetails = {
    addressComponents?: {
        longText?: string;
        types?: string[];
    }[];
    businessStatus?: string;
    currentOpeningHours?: {
        openNow?: boolean;
        weekdayDescriptions?: string[];
    };
    displayName?: { text?: string };
    editorialSummary?: { text?: string };
    formattedAddress?: string;
    googleMapsUri?: string;
    location?: {
        latitude: number;
        longitude: number;
    };
    nationalPhoneNumber?: string;
    plusCode?: {
        globalCode?: string;
        compoundCode?: string;
    };
    priceLevel?: string;
    primaryTypeDisplayName?: { text?: string };
    photos?: {
        name?: string;
        authorAttributions?: {
            displayName?: string;
            uri?: string;
        }[];
    }[];
    rating?: number;
    regularOpeningHours?: {
        weekdayDescriptions?: string[];
    };
    reviewSummary?: { text?: { text?: string } };
    reviews?: {
        authorAttribution?: {
            displayName?: string;
            uri?: string;
        };
        googleMapsUri?: string;
        rating?: number;
        relativePublishTimeDescription?: string;
        text?: { text?: string };
    }[];
    types?: string[];
    userRatingCount?: number;
    websiteUri?: string;
};

export type GooglePlaceLocation = {
    latitude: number;
    longitude: number;
};

export const GOOGLE_PLACE_DETAILS_FIELD_MASK = [
    'addressComponents',
    'businessStatus',
    'currentOpeningHours.openNow',
    'currentOpeningHours.weekdayDescriptions',
    'displayName',
    'editorialSummary',
    'formattedAddress',
    'googleMapsUri',
    'location',
    'nationalPhoneNumber',
    'plusCode',
    'priceLevel',
    'primaryTypeDisplayName',
    'photos.name',
    'photos.authorAttributions',
    'rating',
    'regularOpeningHours.weekdayDescriptions',
    'reviewSummary',
    'reviews.authorAttribution.displayName',
    'reviews.authorAttribution.uri',
    'reviews.googleMapsUri',
    'reviews.rating',
    'reviews.relativePublishTimeDescription',
    'reviews.text',
    'types',
    'userRatingCount',
    'websiteUri',
].join(',');

const GOOGLE_API_KEY = process.env.EXPO_PUBLIC_GOOGLE_API_KEY;

export function getGooglePlacePhotoUri(photoName: string): string | undefined {
    if (!GOOGLE_API_KEY) return undefined;
    return `https://places.googleapis.com/v1/${photoName}/media?maxWidthPx=720&key=${encodeURIComponent(GOOGLE_API_KEY)}`;
}

export async function getGoogleApiErrorMessage(response: Response): Promise<string> {
    const body = await response.text();
    try {
        const parsed = JSON.parse(body);
        return parsed.error?.message ?? body ?? response.statusText;
    } catch {
        return body || response.statusText;
    }
}

export async function fetchGooglePlaceDetails(
    placeId: string,
    sessionToken?: string | null
): Promise<GooglePlaceDetails> {
    if (!GOOGLE_API_KEY) {
        throw new Error('EXPO_PUBLIC_GOOGLE_API_KEY is not configured');
    }

    const query = new URLSearchParams({ languageCode: 'fr' });
    if (sessionToken) query.set('sessionToken', sessionToken);
    const response = await fetch(
        `https://places.googleapis.com/v1/places/${encodeURIComponent(placeId)}?${query.toString()}`,
        {
            headers: {
                'X-Goog-Api-Key': GOOGLE_API_KEY,
                'X-Goog-FieldMask': GOOGLE_PLACE_DETAILS_FIELD_MASK,
            },
        }
    );
    if (!response.ok) {
        const message = await getGoogleApiErrorMessage(response);
        throw new Error(`Place details request failed (${response.status}): ${message}`);
    }

    return await response.json() as GooglePlaceDetails;
}

export async function fetchGooglePlaceLocation(placeId: string): Promise<GooglePlaceLocation> {
    if (!GOOGLE_API_KEY) {
        throw new Error('EXPO_PUBLIC_GOOGLE_API_KEY is not configured');
    }

    const query = new URLSearchParams({
        place_id: placeId,
        key: GOOGLE_API_KEY,
    });
    const response = await fetch(
        `https://maps.googleapis.com/maps/api/geocode/json?${query.toString()}`
    );
    if (!response.ok) {
        const message = await getGoogleApiErrorMessage(response);
        throw new Error(`Place location lookup failed (${response.status}): ${message}`);
    }

    const result = await response.json() as {
        status?: string;
        error_message?: string;
        results?: {
            geometry?: {
                location?: {
                    lat?: number;
                    lng?: number;
                };
            };
        }[];
    };
    const location = result.results?.[0]?.geometry?.location;
    if (result.status !== 'OK' || location?.lat == null || location.lng == null) {
        throw new Error(
            `Place location lookup failed (${result.status ?? 'UNKNOWN_ERROR'}): ${
                result.error_message ?? `No coordinates returned for place ${placeId}`
            }`
        );
    }

    return {
        latitude: location.lat,
        longitude: location.lng,
    };
}
