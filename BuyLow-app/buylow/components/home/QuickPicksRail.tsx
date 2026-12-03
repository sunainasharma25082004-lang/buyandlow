import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { useRouter } from 'expo-router';
import { Colors } from '../../constants/colors';
import RemoteImage from '../RemoteImage';
import { QUICK_PICKS, type QuickPick } from '../../constants/homeCards';
import useHomeCardImage from '../../hooks/useHomeCardImage';
import { keywordSearchHref } from '../../utils/searchRoute';

function PickImage({ item }: { item: QuickPick }) {
  const uri = useHomeCardImage(item);
  return <RemoteImage uri={uri} style={styles.avatarImage} contentFit="cover" />;
}

export default function QuickPicksRail() {
  const router = useRouter();

  return (
    <View style={styles.container}>
      <View style={styles.headerRow}>
        <View style={styles.bulletOrnament} />
        <Text style={styles.title}>Festive Quick Picks</Text>
        <View style={styles.bulletOrnament} />
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {QUICK_PICKS.map((item) => (
          <TouchableOpacity
            key={item.id}
            style={styles.pickItem}
            onPress={() => router.push(keywordSearchHref(item.keyword))}
            activeOpacity={0.8}
          >
            <View style={styles.avatarCircle}>
              <PickImage item={item} />
            </View>
            <Text style={styles.pickLabel} numberOfLines={1}>
              {item.label}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#FEF9EE',
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#FDE68A',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 12,
  },
  bulletOrnament: {
    width: 24,
    height: 1,
    backgroundColor: '#F59E0B',
  },
  title: {
    fontSize: 14,
    fontWeight: '800',
    color: '#92400E',
    letterSpacing: 0.3,
  },
  scrollContent: {
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  pickItem: {
    alignItems: 'center',
    width: 68,
  },
  avatarCircle: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: Colors.white,
    borderWidth: 1.5,
    borderColor: '#FCD34D',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  avatarImage: {
    width: '100%',
    height: '100%',
  },
  pickLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#78350F',
    textAlign: 'center',
  },
});
