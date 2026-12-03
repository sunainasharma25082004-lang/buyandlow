import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { Colors, Shadows } from '../../constants/colors';
import RemoteImage from '../RemoteImage';
import { BESTSELLER_CARDS, type CollageCard } from '../../constants/homeCards';
import { useCategoryPreview } from '../../hooks/useHomeCardImage';

function Collage({ card, onPress }: { card: CollageCard; onPress: () => void }) {
  const { images, total } = useCategoryPreview(card.category, 4);
  const more = total - images.length;
  const slots = [0, 1, 2, 3];

  return (
    <TouchableOpacity style={styles.card} onPress={onPress} activeOpacity={0.88}>
      {/* 2x2 Collage Container */}
      <View style={styles.collageGrid}>
        <View style={styles.collageRow}>
          {slots.slice(0, 2).map((i) => (
            <View key={i} style={styles.miniBox}>
              <RemoteImage uri={images[i]} style={styles.miniImage} contentFit="contain" />
            </View>
          ))}
        </View>
        <View style={styles.collageRow}>
          {slots.slice(2).map((i) => (
            <View key={i} style={styles.miniBox}>
              <RemoteImage uri={images[i]} style={styles.miniImage} contentFit="contain" />
            </View>
          ))}
        </View>

        {/* Count Overlay Badge (real remaining product count) */}
        {more > 0 && (
          <View style={styles.countBadge}>
            <Text style={styles.countText}>+{more} more</Text>
          </View>
        )}
      </View>

      {/* Title */}
      <Text style={styles.cardTitle} numberOfLines={1}>
        {card.title}
      </Text>
    </TouchableOpacity>
  );
}

export default function BestsellerCollage() {
  const router = useRouter();

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View>
          <Text style={styles.sectionTitle}>Bestsellers</Text>
        </View>
        <TouchableOpacity
          style={styles.seeAllBtn}
          onPress={() => router.push('/(tabs)/categories')}
          activeOpacity={0.7}
        >
          <Text style={styles.seeAllText}>Explore</Text>
          <Feather name="chevron-right" size={13} color={Colors.primary} />
        </TouchableOpacity>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {BESTSELLER_CARDS.map((card) => (
          <Collage
            key={card.id}
            card={card}
            onPress={() => router.push(`/category/${encodeURIComponent(card.category)}` as any)}
          />
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: Colors.white,
    paddingVertical: 18,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    marginBottom: 14,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.2,
  },
  subtitle: {
    fontSize: 11.5,
    color: '#64748B',
    marginTop: 2,
  },
  seeAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  seeAllText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.primary,
  },
  scrollContent: {
    paddingHorizontal: 16,
    flexDirection: 'row',
    gap: 12,
  },
  card: {
    width: 142,
    backgroundColor: '#F8FAFC',
    borderRadius: 18,
    padding: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    ...Shadows.small,
  },
  collageGrid: {
    width: 124,
    height: 124,
    backgroundColor: Colors.white,
    borderRadius: 14,
    padding: 4,
    position: 'relative',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: '#F1F5F9',
  },
  collageRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    height: 56,
  },
  miniBox: {
    width: 56,
    height: 56,
    borderRadius: 8,
    backgroundColor: '#F8FAFC',
    padding: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniImage: {
    width: '100%',
    height: '100%',
  },
  countBadge: {
    position: 'absolute',
    bottom: 4,
    right: 4,
    backgroundColor: 'rgba(15, 23, 42, 0.75)',
    paddingHorizontal: 5,
    paddingVertical: 1.5,
    borderRadius: 6,
  },
  countText: {
    fontSize: 8.5,
    fontWeight: '800',
    color: Colors.white,
  },
  cardTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#1E293B',
    marginTop: 8,
    textAlign: 'center',
  },
});
