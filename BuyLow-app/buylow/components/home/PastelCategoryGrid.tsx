import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, useWindowDimensions } from 'react-native';
import { useRouter } from 'expo-router';
import { Colors, Shadows } from '../../constants/colors';
import RemoteImage from '../RemoteImage';
import { ESSENTIALS_CARDS, type HomeCard } from '../../constants/homeCards';
import useHomeCardImage from '../../hooks/useHomeCardImage';
import { keywordSearchHref } from '../../utils/searchRoute';

function CardImage({ card }: { card: HomeCard }) {
  const uri = useHomeCardImage(card);
  return <RemoteImage uri={uri} style={styles.image} contentFit="contain" />;
}

export default function PastelCategoryGrid() {
  const router = useRouter();
  const { width } = useWindowDimensions();

  // 4 items per row layout
  const numColumns = 4;
  const containerPadding = 16;
  const gap = 10;
  const availableWidth = Math.min(width, 1100) - (containerPadding * 2) - (gap * (numColumns - 1));
  const cardWidth = Math.floor(availableWidth / numColumns);

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.sectionTitle}>Household & Kitchen Essentials</Text>
        <TouchableOpacity onPress={() => router.push('/(tabs)/categories')} activeOpacity={0.7}>
          <Text style={styles.seeAllText}>See all</Text>
        </TouchableOpacity>
      </View>

      <View style={[styles.grid, { gap }]}>
        {ESSENTIALS_CARDS.map((item) => (
          <TouchableOpacity
            key={item.id}
            style={[styles.itemWrap, { width: cardWidth }]}
            onPress={() => router.push(keywordSearchHref(item.keyword))}
            activeOpacity={0.82}
          >
            {/* Pastel rounded background card */}
            <View style={[styles.card, { backgroundColor: item.bgColor }]}>
              <CardImage card={item} />
            </View>

            {/* Label below */}
            <Text style={styles.label} numberOfLines={2}>
              {item.name}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: Colors.white,
    paddingVertical: 18,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.2,
  },
  seeAllText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.primary,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  itemWrap: {
    alignItems: 'center',
    marginBottom: 10,
  },
  card: {
    width: '100%',
    height: 78,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 6,
    marginBottom: 6,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.03)',
    ...Shadows.small,
  },
  image: {
    width: '100%',
    height: '100%',
  },
  label: {
    fontSize: 11,
    fontWeight: '700',
    color: '#1E293B',
    textAlign: 'center',
    lineHeight: 14,
  },
});
