import { COVERAGE_LAYERS } from '@/constants/coverage';
import { Fonts } from '@/theme';
import { StyleSheet, Text, View, ViewStyle } from 'react-native';

type Props = {
    visible: boolean;
    style?: ViewStyle;
};

export default function CoverageLegend({ visible, style }: Props) {
    if (!visible) return null;
    return (
        <View style={[styles.box, style]} pointerEvents="none">
            <Text style={styles.title}>Légende</Text>
            {COVERAGE_LAYERS.map((l) => (
                <View key={l.tech} style={styles.row}>
                    <View style={[styles.dot, { backgroundColor: l.color }]} />
                    <Text style={styles.label}>{l.tech}</Text>
                </View>
            ))}
        </View>
    );
}

const styles = StyleSheet.create({
    box: {
        position: 'absolute',
        top: 110,
        left: 12,
        backgroundColor: 'rgba(19,18,18,0.85)',
        borderRadius: 12,
        paddingVertical: 8,
        paddingHorizontal: 12,
        gap: 4,
        zIndex: 5,
    },
    title: { color: '#9CA3AF', fontSize: 11, fontFamily: Fonts.sans, marginBottom: 2 },
    row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    dot: { width: 12, height: 12, borderRadius: 6 },
    label: { color: '#FFFFFF', fontSize: 13, fontFamily: Fonts.sans },
});