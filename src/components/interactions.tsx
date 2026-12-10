import { Fonts } from "@/theme";
import { Ionicons } from "@expo/vector-icons";
import { Alert, Image, Linking, Pressable, ScrollView, StyleSheet, Text } from "react-native";

type InteractionsProps = {
    onGetDirections: () => void;
    phoneNumber?: string;
    websiteUri?: string;
}


export default function Interactions(props: InteractionsProps) {
    const { onGetDirections, phoneNumber, websiteUri } = props;

    async function openLink(url: string) {
        try {
            await Linking.openURL(url);
        } catch (error) {
            console.error('Unable to open place link:', error);
            Alert.alert('Unable to open link', 'The requested app or website could not be opened.');
        }
    }

    return (
        <ScrollView
            horizontal={true}
            style={styles.container}>
            <Pressable
                accessibilityRole="button"
                style={styles.interaction}
                onPress={onGetDirections}
            >
                <Image source={require("@/assets/images/direction.png")} />
                <Text style={styles.interactionText}>Directions</Text>
            </Pressable>
            {!!phoneNumber && (
                <Pressable
                    accessibilityRole="button"
                    style={styles.interaction}
                    onPress={() => void openLink(`tel:${phoneNumber.replace(/[^\d+]/g, '')}`)}
                >
                    <Ionicons name="call-outline" size={17} color="white" />
                    <Text style={styles.interactionText}>Call</Text>
                </Pressable>
            )}
            {!!websiteUri && (
                <Pressable
                    accessibilityRole="button"
                    style={styles.interaction}
                    onPress={() => void openLink(websiteUri)}
                >
                    <Image source={require("@/assets/images/website.png")} />
                    <Text style={styles.interactionText}>Website</Text>
                </Pressable>
            )}
        </ScrollView>
    )
}

const styles = StyleSheet.create({
    container: {
        paddingVertical: 5
    },
    interaction: {
        display: "flex",
        backgroundColor: "#0077b6",
        flexDirection: "row",
        alignItems: "center",
        height: 35,
        paddingHorizontal: 10,
        gap: 8,
        borderRadius: 20,
        marginRight: 10,
    },
    interactionText: {
        fontFamily: Fonts.sans,
        fontSize: 12
    }
});