import { COVERAGE_LAYERS, Tech } from '@/constants/coverage';
import { Fonts } from '@/theme';
import { StyleSheet, Text, View } from 'react-native';

type Props = {
    technologies: Tech[];
    loading?: boolean;
};

// À placer sous la section "Directions" du panneau d'informations.
export default function TechBadges({ technologies, loading }: Props) {
    const available = COVERAGE_LAYERS.filter((l) => technologies.includes(l.tech));

    return (
        <View style={styles.container}>
            <Text style={styles.title}>Réseau mobile</Text>
            {loading && available.length === 0 ? (
                <Text style={styles.empty}>Chargement de la couverture...</Text>
            ) : available.length === 0 ? (
                <Text style={styles.empty}>Aucune couverture trouvée à proximité</Text>
            ) : (
                <View style={styles.row}>
                    {available.map((l) => (
                        <View key={l.tech} style={[styles.badge, { borderColor: l.color }]}>
                            <View style={[styles.dot, { backgroundColor: l.color }]} />
                            <Text style={styles.badgeText}>{l.tech}</Text>
                        </View>
                    ))}
                </View>
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    container: { marginTop: 14, gap: 8 },
    title: { color: '#9CA3AF', fontSize: 12, fontFamily: Fonts.sans },
    row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    badge: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        borderWidth: 1,
        borderRadius: 14,
        paddingVertical: 4,
        paddingHorizontal: 10,
        backgroundColor: '#1B2420',
    },
    dot: { width: 10, height: 10, borderRadius: 5 },
    badgeText: { color: '#FFFFFF', fontSize: 13, fontFamily: Fonts.sans },
    empty: { color: '#FFFFFF', fontSize: 13, fontFamily: Fonts.sans },
});