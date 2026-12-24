/**
 * src/components/DurationButton.tsx
 * -----------------------------------
 * Large, accessible touch target for selecting a session duration.
 * Each duration has a distinct accent colour for quick visual identification.
 */
import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Colors from '../theme/colors';
import Typography from '../theme/typography';
import type { SessionDuration } from '../types';
import {
  formatRs,
  getBasePriceForDuration,
  applyDiscountToAmount,
  addGst,
  GST_PERCENT,
  INTRO_OFFER_DISCOUNT_PERCENT,
} from '../utils/pricing';

interface Props {
  minutes: SessionDuration;
  selected: boolean;
  onPress: () => void;
  price15Minutes?: number;
  discountPercent?: number;
  discountCode?: string;
  showGstBreakdown?: boolean;
}

const DURATION_META: Record<SessionDuration, { label: string; sublabel: string; multiplier: number; color: string }> = {
  15: { label: '15', sublabel: 'minutes', multiplier: 1, color: Colors.duration10 },
  30: { label: '30', sublabel: 'minutes', multiplier: 2, color: Colors.duration30 },
};

export default function DurationButton({
  minutes,
  selected,
  onPress,
  price15Minutes = 250,
  discountPercent = 0,
  discountCode,
  showGstBreakdown = false,
}: Props) {
  const meta = DURATION_META[minutes];
  const basePrice = getBasePriceForDuration(price15Minutes, minutes);
  const appliedDiscount = showGstBreakdown || discountPercent > 0
    ? discountPercent
    : INTRO_OFFER_DISCOUNT_PERCENT;
  const finalDiscountedPrice = applyDiscountToAmount(basePrice, appliedDiscount);
  const totalWithGst = addGst(finalDiscountedPrice);
  const displayedDiscountLabel = `${appliedDiscount}% OFF`;
  const displayCode = discountCode || 'DZVR-INTRO';

  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.8}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={`${minutes} minutes`}
    >
      <View
        style={[
          styles.button,
          { borderColor: meta.color },
          selected && { backgroundColor: meta.color },
        ]}
      >
        <View style={styles.contentWrap}>
          <Text style={[styles.label, selected && styles.labelSelected]}>
            {meta.label}
          </Text>
          <Text style={[styles.sublabel, selected && styles.sublabelSelected]}>
            {meta.sublabel}
          </Text>
          {(!showGstBreakdown || appliedDiscount > 0) && (
            <Text style={[styles.originalPrice, selected && styles.originalPriceSelected]}>
              {formatRs(basePrice)} per person
            </Text>
          )}
          <Text style={[styles.price, selected && styles.priceSelected]}>
            {showGstBreakdown ? 'After promo: ' : ''}{formatRs(finalDiscountedPrice)} per person
          </Text>
          <Text style={[styles.offerTag, selected && styles.offerTagSelected]}>
            {displayCode} • {displayedDiscountLabel}
          </Text>
          {showGstBreakdown && (
            <>
              <Text style={[styles.taxLine, selected && styles.priceSelected]}>
                GST ({GST_PERCENT}%): {formatRs(totalWithGst - finalDiscountedPrice)}
              </Text>
              <Text style={[styles.totalLine, selected && styles.priceSelected]}>
                Total incl. GST: {formatRs(totalWithGst)}
              </Text>
            </>
          )}
        </View>
        {selected && <View style={styles.selectedDot} />}
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  button: {
    width: 140,
    minHeight: 150,
    borderRadius: 20,
    borderWidth: 3,
    backgroundColor: Colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
    paddingVertical: 12,
    position: 'relative',
  },
  contentWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    gap: 3,
    paddingTop: 6,
    paddingBottom: 4,
  },
  label: {
    color: Colors.textPrimary,
    fontSize: Typography['3xl'],
    fontWeight: Typography.extrabold,
  },
  labelSelected: {
    color: Colors.background,
  },
  sublabel: {
    color: Colors.textMuted,
    fontSize: Typography.sm,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  sublabelSelected: {
    color: Colors.background,
    opacity: 0.8,
  },
  originalPrice: {
    color: Colors.textMuted,
    fontSize: Typography.xs,
    textDecorationLine: 'line-through',
    marginTop: 2,
    textAlign: 'center',
  },
  originalPriceSelected: {
    color: Colors.background,
    opacity: 0.75,
  },
  price: {
    color: Colors.textPrimary,
    fontSize: Typography.base,
    fontWeight: Typography.bold,
    marginTop: 1,
    textAlign: 'center',
  },
  priceSelected: {
    color: Colors.background,
  },
  offerTag: {
    color: Colors.warning,
    fontSize: Typography.xs,
    fontWeight: Typography.bold,
    marginTop: 2,
    textAlign: 'center',
    paddingHorizontal: 2,
  },
  offerTagSelected: {
    color: Colors.background,
  },
  taxLine: {
    color: Colors.textSecondary,
    fontSize: Typography.xs,
    marginTop: 4,
    textAlign: 'center',
  },
  totalLine: {
    color: Colors.textPrimary,
    fontSize: Typography.xs,
    fontWeight: Typography.bold,
    textAlign: 'center',
  },
  selectedDot: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: Colors.background,
  },
});
