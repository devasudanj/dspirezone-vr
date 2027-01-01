import React, { useMemo, useState } from 'react';
import {
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

import Colors from '../theme/colors';
import Typography from '../theme/typography';
import type { PS5PricingProps } from '../navigation/types';
import { usePS5SessionStore, type PS5PackageSelection, type PS5PackageType } from '../store/ps5SessionStore';
import { addGst, GST_PERCENT } from '../utils/pricing';

type HourOption = 1 | 2 | 3 | 5;
type GroupOption = 1 | 2 | 3 | 4;
type RacingDuration = 30 | 60;

interface PricePoint {
  original: number;
  discounted: number;
  save: number;
}

const SOLO_HOURS: HourOption[] = [1, 2, 3, 5];
const GROUP_HOURS: Array<1 | 2> = [1, 2];
const GROUP_OPTIONS: GroupOption[] = [1, 2, 3, 4];
const EXTENSION_MINUTES = 30;
const EXTENSION_PRICE = 75;

const ALL_GAMES_SOLO_PRICING: Record<HourOption, PricePoint> = {
  1: { original: 219, discounted: 169, save: 50 },
  2: { original: 369, discounted: 319, save: 50 },
  3: { original: 569, discounted: 469, save: 100 },
  5: { original: 869, discounted: 719, save: 150 },
};

const ALL_GAMES_GROUP_PRICING: Record<Exclude<GroupOption, 1>, Record<1 | 2, PricePoint>> = {
  2: {
    1: { original: 319, discounted: 269, save: 50 },
    2: { original: 539, discounted: 439, save: 100 },
  },
  3: {
    1: { original: 479, discounted: 389, save: 90 },
    2: { original: 809, discounted: 639, save: 170 },
  },
  4: {
    1: { original: 639, discounted: 509, save: 130 },
    2: { original: 1079, discounted: 839, save: 240 },
  },
};

const GTA_SPECIAL_PRICING: Record<HourOption, PricePoint> = {
  1: { original: 299, discounted: 219, save: 80 },
  2: { original: 449, discounted: 349, save: 100 },
  3: { original: 599, discounted: 469, save: 120 },
  5: { original: 899, discounted: 759, save: 140 },
};

const RACING_PRICING: Record<RacingDuration, PricePoint> = {
  30: { original: 200, discounted: 150, save: 50 },
  60: { original: 350, discounted: 250, save: 100 },
};

const PACKAGE_LABELS: Record<PS5PackageType, string> = {
  ALL_GAMES: 'All Games Package',
  ALL_GAMES_EXTENSION: 'All Games Extra Time',
  GTA_V1: 'GTA VI - Ultimate Edition',
  RACING: 'Racing Experience',
};

function formatRs(value: number): string {
  return `Rs ${value.toLocaleString('en-IN')}`;
}

function PriceBreakdown({ offerPrice }: { offerPrice: number }) {
  const total = addGst(offerPrice);

  return (
    <View style={styles.priceBreakdown}>
      <Text style={styles.taxLine}>GST ({GST_PERCENT}%): {formatRs(total - offerPrice)}</Text>
      <Text style={styles.totalLine}>Total incl. GST: {formatRs(total)}</Text>
    </View>
  );
}

function PriceStrip({
  label,
  price,
  selected,
  disabled,
  accessibilityLabel,
  onPress,
}: {
  label: string;
  price: PricePoint;
  selected?: boolean;
  disabled?: boolean;
  accessibilityLabel?: string;
  onPress?: () => void;
}) {
  const content = (
    <>
      <Text style={styles.priceLabel}>{label}</Text>
      <View style={styles.priceNumbers}>
        <Text style={styles.oldPrice}>{formatRs(price.original)}</Text>
        <Text style={styles.newPrice}>{formatRs(price.discounted)}</Text>
        <View style={styles.saveBadge}>
          <Text style={styles.saveText}>SAVE {formatRs(price.save)}</Text>
        </View>
      </View>
      <PriceBreakdown offerPrice={price.discounted} />
    </>
  );

  if (onPress) {
    return (
      <TouchableOpacity
        style={[styles.priceStrip, selected && styles.priceStripSelected, disabled && styles.disabledPriceStrip]}
        onPress={onPress}
        disabled={disabled}
        activeOpacity={0.85}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        accessibilityState={{ selected: !!selected, disabled: !!disabled }}
      >
        {content}
      </TouchableOpacity>
    );
  }

  return (
    <View style={[styles.priceStrip, selected && styles.priceStripSelected]}>{content}</View>
  );
}

function AgeConsentCheckbox({
  label,
  checked,
  onToggle,
}: {
  label: string;
  checked: boolean;
  onToggle: () => void;
}) {
  return (
    <TouchableOpacity
      style={styles.ageConsent}
      onPress={onToggle}
      activeOpacity={0.8}
      accessibilityRole="checkbox"
      accessibilityLabel={label}
      accessibilityState={{ checked }}
    >
      <View style={[styles.checkbox, checked && styles.checkboxChecked]}>
        {checked && <Text style={styles.checkboxMark}>✓</Text>}
      </View>
      <Text style={styles.ageConsentText}>{label}</Text>
    </TouchableOpacity>
  );
}

function SelectorChip({
  label,
  active,
  onPress,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity
      style={[styles.chip, active && styles.chipActive]}
      onPress={onPress}
      activeOpacity={0.8}
      accessibilityRole="button"
    >
      <Text style={[styles.chipText, active && styles.chipTextActive]}>{label}</Text>
    </TouchableOpacity>
  );
}

export default function PS5PricingScreen(_props: PS5PricingProps) {
  const { navigation } = _props;
  const setSelectedPackage = usePS5SessionStore((s) => s.setSelectedPackage);
  const resetPS5Flow = usePS5SessionStore((s) => s.resetFlow);

  const [groupPlayers, setGroupPlayers] = useState<GroupOption>(1);
  const [selectedHour, setSelectedHour] = useState<HourOption>(1);
  const [selectedPackageType, setSelectedPackageType] = useState<PS5PackageType>('ALL_GAMES');
  const [racingDuration, setRacingDuration] = useState<RacingDuration>(30);
  const [extensionCount, setExtensionCount] = useState(1);
  const [hasConfirmedGTAAge, setHasConfirmedGTAAge] = useState(false);
  const [hasConfirmedRacingAge, setHasConfirmedRacingAge] = useState(false);

  const availableHours: HourOption[] = useMemo(() => {
    if (groupPlayers === 1) return SOLO_HOURS;
    return GROUP_HOURS;
  }, [groupPlayers]);

  const effectiveHour = availableHours.includes(selectedHour) ? selectedHour : availableHours[0];

  const selectedAllGamesPricing: PricePoint = useMemo(() => {
    if (groupPlayers === 1) return ALL_GAMES_SOLO_PRICING[effectiveHour];
    return ALL_GAMES_GROUP_PRICING[groupPlayers][effectiveHour as 1 | 2];
  }, [effectiveHour, groupPlayers]);

  const selectedGTAPricing = GTA_SPECIAL_PRICING[effectiveHour];

  const handleStartSession = () => {
    const selected: PS5PackageSelection = selectedPackageType === 'ALL_GAMES'
      ? {
          packageType: 'ALL_GAMES',
          packageLabel: 'All Games Package',
          gameName: 'PS5 All Games Package',
          players: groupPlayers,
          durationMinutes: effectiveHour * 60,
          originalPrice: selectedAllGamesPricing.original,
          discountedPrice: selectedAllGamesPricing.discounted,
          savings: selectedAllGamesPricing.save,
        }
      : selectedPackageType === 'ALL_GAMES_EXTENSION' ? {
          packageType: 'ALL_GAMES_EXTENSION',
          packageLabel: 'All Games Extra Time',
          gameName: 'PS5 All Games Extra Time',
          players: groupPlayers,
          durationMinutes: extensionCount * EXTENSION_MINUTES,
          originalPrice: extensionCount * EXTENSION_PRICE,
          discountedPrice: extensionCount * EXTENSION_PRICE,
          savings: 0,
        } : selectedPackageType === 'GTA_V1' ? {
          packageType: 'GTA_V1',
          packageLabel: 'GTA VI - Ultimate Edition',
          gameName: 'GTA VI - Ultimate Edition',
          players: 1,
          durationMinutes: effectiveHour * 60,
          originalPrice: selectedGTAPricing.original,
          discountedPrice: selectedGTAPricing.discounted,
          savings: selectedGTAPricing.save,
        } : {
          packageType: 'RACING',
          packageLabel: 'Racing Experience',
          gameName: 'Racing Experience',
          players: 1,
          durationMinutes: racingDuration,
          originalPrice: RACING_PRICING[racingDuration].original,
          discountedPrice: RACING_PRICING[racingDuration].discounted,
          savings: RACING_PRICING[racingDuration].save,
        };

    resetPS5Flow();
    setSelectedPackage(selected);
    navigation.navigate('PS5SessionContact');
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.heroCard}>
        <Text style={styles.heroTitle}>PS5 Gaming Packages</Text>
        <Text style={styles.heroSubtitle}>
          Choose a package, duration and group size to view offer pricing.
        </Text>
      </View>

      <View style={styles.sectionCard}>
        <View style={styles.packageLayout}>
          <Image source={require('../../assets/ps5-all-games.jpg')} style={styles.packageImage} resizeMode="contain" accessibilityLabel="All Games Package artwork" />
          <View style={styles.packageDetails}>
            <Text style={styles.sectionTitle}>All Games Package</Text>
            <Text style={styles.sectionSubtitle}>Play any game on PS5 with offer pricing.</Text>

            <Text style={styles.controlLabel}>Group Size</Text>
            <View style={styles.chipRow}>
              {GROUP_OPTIONS.map((players) => (
                <SelectorChip
                  key={players}
                  label={`${players}P`}
                  active={groupPlayers === players}
                  onPress={() => {
                    setSelectedPackageType('ALL_GAMES');
                    setGroupPlayers(players);
                    if (players > 1 && selectedHour > 2) setSelectedHour(1);
                  }}
                />
              ))}
            </View>

            <Text style={styles.controlLabel}>Hours</Text>
            <View style={styles.chipRow}>
              {availableHours.map((hour) => (
                <SelectorChip
                  key={hour}
                  label={`${hour} Hour${hour > 1 ? 's' : ''}`}
                  active={effectiveHour === hour}
                  onPress={() => {
                    setSelectedPackageType('ALL_GAMES');
                    setSelectedHour(hour);
                  }}
                />
              ))}
            </View>

            {groupPlayers > 1 && (
              <Text style={styles.noteText}>
                Group package pricing is available for 1-hour and 2-hour slots.
              </Text>
            )}

            <PriceStrip
              label={`${groupPlayers} Player${groupPlayers > 1 ? 's' : ''} - ${effectiveHour} Hour${effectiveHour > 1 ? 's' : ''}`}
              price={selectedAllGamesPricing}
              selected={selectedPackageType === 'ALL_GAMES'}
              onPress={() => setSelectedPackageType('ALL_GAMES')}
            />
          </View>
        </View>
      </View>

      <View style={[styles.sectionCard, styles.extensionCard]}>
        <Text style={styles.sectionTitle}>All Games Extra Time</Text>
        <Text style={styles.sectionSubtitle}>
          For an existing All Games session. Add 30 minutes at Rs 75 per increment.
        </Text>
        <Text style={styles.controlLabel}>Players: {groupPlayers} (change group size in All Games Package)</Text>
        <View style={styles.chipRow}>
          <TouchableOpacity
            style={[styles.chip, extensionCount === 1 && styles.disabledChip]}
            onPress={() => setExtensionCount((count) => Math.max(1, count - 1))}
            disabled={extensionCount === 1}
            accessibilityRole="button"
            accessibilityLabel="Remove 30 minutes"
          >
            <Text style={styles.chipText}>− 30 min</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.chip}
            onPress={() => setExtensionCount((count) => count + 1)}
            accessibilityRole="button"
            accessibilityLabel="Add 30 minutes"
          >
            <Text style={styles.chipText}>+ 30 min</Text>
          </TouchableOpacity>
        </View>
        <TouchableOpacity
          style={[styles.priceStrip, selectedPackageType === 'ALL_GAMES_EXTENSION' && styles.priceStripSelected]}
          onPress={() => setSelectedPackageType('ALL_GAMES_EXTENSION')}
          accessibilityRole="button"
          accessibilityState={{ selected: selectedPackageType === 'ALL_GAMES_EXTENSION' }}
        >
          <Text style={styles.priceLabel}>Select extra time: {extensionCount * EXTENSION_MINUTES} minutes</Text>
          <Text style={styles.newPrice}>{formatRs(extensionCount * EXTENSION_PRICE)}</Text>
          <PriceBreakdown offerPrice={extensionCount * EXTENSION_PRICE} />
        </TouchableOpacity>
      </View>

      <View style={[styles.sectionCard, styles.gtaCard]}>
        <View style={styles.packageLayout}>
          <Image source={require('../../assets/ps5-gta-vi.jpeg')} style={styles.packageImage} resizeMode="contain" accessibilityLabel="GTA VI package artwork" />
          <View style={styles.packageDetails}>
            <Text style={styles.sectionTitle}>GTA VI - Ultimate Edition Package</Text>
            <Text style={styles.sectionSubtitle}>
              Special GTA VI pricing with strike price, offer price, and total savings.
            </Text>
            <Text style={styles.noteText}>Age restriction: 18+ only.</Text>
            <AgeConsentCheckbox
              label="I confirm that I am 18 years or older."
              checked={hasConfirmedGTAAge}
              onToggle={() => {
                const nextValue = !hasConfirmedGTAAge;
                setHasConfirmedGTAAge(nextValue);
                if (!nextValue && selectedPackageType === 'GTA_V1') setSelectedPackageType('ALL_GAMES');
              }}
            />

            <View style={styles.listRows}>
              {SOLO_HOURS.map((hour) => (
                <PriceStrip
                  key={hour}
                  label={`${hour} Hour${hour > 1 ? 's' : ''}`}
                  price={GTA_SPECIAL_PRICING[hour]}
                  accessibilityLabel={`GTA VI, ${hour} Hour${hour > 1 ? 's' : ''}`}
                  disabled={!hasConfirmedGTAAge}
                  selected={selectedPackageType === 'GTA_V1' && effectiveHour === hour}
                  onPress={() => {
                    setSelectedPackageType('GTA_V1');
                    setSelectedHour(hour);
                    setGroupPlayers(1);
                  }}
                />
              ))}
            </View>
          </View>
        </View>
      </View>

      <View style={[styles.sectionCard, styles.racingCard]}>
        <View style={styles.packageLayout}>
          <Image source={require('../../assets/ps5-racing.jpg')} style={styles.packageImage} resizeMode="contain" accessibilityLabel="Racing Experience artwork" />
          <View style={styles.packageDetails}>
            <Text style={styles.sectionTitle}>Racing Experience</Text>
            <Text style={styles.sectionSubtitle}>Choose your racing session duration.</Text>
            <Text style={styles.noteText}>Minimum age: 15 years (15+ only).</Text>
            <AgeConsentCheckbox
              label="I confirm that I am 15 years or older."
              checked={hasConfirmedRacingAge}
              onToggle={() => {
                const nextValue = !hasConfirmedRacingAge;
                setHasConfirmedRacingAge(nextValue);
                if (!nextValue && selectedPackageType === 'RACING') setSelectedPackageType('ALL_GAMES');
              }}
            />
            <View style={styles.listRows}>
              {([30, 60] as RacingDuration[]).map((minutes) => (
                <PriceStrip
                  key={minutes}
                  label={minutes === 60 ? '1 Hour (60 Minutes)' : '30 Minutes'}
                  price={RACING_PRICING[minutes]}
                  accessibilityLabel={`Racing Experience, ${minutes} minutes`}
                  disabled={!hasConfirmedRacingAge}
                  selected={selectedPackageType === 'RACING' && racingDuration === minutes}
                  onPress={() => {
                    setSelectedPackageType('RACING');
                    setRacingDuration(minutes);
                  }}
                />
              ))}
            </View>
          </View>
        </View>
      </View>

      <View style={styles.footerCard}>
        <Text style={styles.footerText}>
          Selected: {PACKAGE_LABELS[selectedPackageType]}
        </Text>
        <TouchableOpacity
          style={styles.startButton}
          onPress={handleStartSession}
          accessibilityRole="button"
        >
          <Text style={styles.startButtonText}>Start Session</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  content: {
    padding: 16,
    gap: 14,
    paddingBottom: 28,
  },
  heroCard: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 16,
    padding: 16,
  },
  heroTitle: {
    fontSize: Typography.xl,
    fontWeight: Typography.bold,
    color: Colors.textPrimary,
  },
  heroSubtitle: {
    marginTop: 6,
    fontSize: Typography.sm,
    color: Colors.textSecondary,
    lineHeight: 20,
  },
  sectionCard: {
    backgroundColor: Colors.surfaceAlt,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 16,
    padding: 16,
    gap: 10,
  },
  gtaCard: {
    borderColor: Colors.warning,
  },
  extensionCard: {
    borderColor: Colors.primary,
  },
  racingCard: {
    borderColor: Colors.accent,
  },
  packageLayout: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'flex-start',
    gap: 16,
  },
  packageImage: {
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 300,
    width: '100%',
    aspectRatio: 16 / 9,
    borderRadius: 10,
    overflow: 'hidden',
  },
  packageDetails: {
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 280,
    gap: 10,
  },
  sectionTitle: {
    fontSize: Typography.lg,
    fontWeight: Typography.bold,
    color: Colors.textPrimary,
  },
  sectionSubtitle: {
    fontSize: Typography.sm,
    color: Colors.textSecondary,
    marginBottom: 4,
  },
  controlLabel: {
    color: Colors.textSecondary,
    fontSize: Typography.sm,
    fontWeight: Typography.semibold,
    marginTop: 4,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  chipActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  disabledChip: {
    opacity: 0.5,
  },
  chipText: {
    color: Colors.textSecondary,
    fontSize: Typography.sm,
    fontWeight: Typography.semibold,
  },
  chipTextActive: {
    color: Colors.textOnPrimary,
  },
  noteText: {
    color: Colors.warning,
    fontSize: Typography.xs,
    marginTop: 2,
  },
  ageConsent: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingVertical: 4,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderWidth: 1,
    borderColor: Colors.textSecondary,
    borderRadius: 5,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  checkboxChecked: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  checkboxMark: {
    color: Colors.textOnPrimary,
    fontSize: 16,
    fontWeight: Typography.bold,
    lineHeight: 18,
  },
  ageConsentText: {
    color: Colors.textSecondary,
    fontSize: Typography.sm,
    lineHeight: 20,
    flex: 1,
  },
  listRows: {
    gap: 8,
    marginTop: 4,
  },
  priceStrip: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 12,
    padding: 10,
    gap: 8,
  },
  priceStripSelected: {
    borderColor: Colors.accent,
    borderWidth: 1.5,
  },
  disabledPriceStrip: {
    opacity: 0.45,
  },
  priceLabel: {
    color: Colors.textPrimary,
    fontSize: Typography.base,
    fontWeight: Typography.semibold,
  },
  priceNumbers: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flexWrap: 'wrap',
  },
  priceBreakdown: {
    gap: 3,
  },
  taxLine: {
    color: Colors.textSecondary,
    fontSize: Typography.sm,
  },
  totalLine: {
    color: Colors.textPrimary,
    fontSize: Typography.sm,
    fontWeight: Typography.bold,
  },
  oldPrice: {
    color: Colors.textMuted,
    fontSize: Typography.sm,
    textDecorationLine: 'line-through',
  },
  newPrice: {
    color: Colors.warning,
    fontSize: Typography.lg,
    fontWeight: Typography.bold,
  },
  saveBadge: {
    backgroundColor: Colors.accent,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  saveText: {
    color: Colors.background,
    fontSize: Typography.xs,
    fontWeight: Typography.bold,
  },
  footerCard: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 14,
    padding: 12,
    gap: 10,
  },
  footerText: {
    color: Colors.textSecondary,
    fontSize: Typography.sm,
  },
  startButton: {
    backgroundColor: Colors.primary,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
  },
  startButtonText: {
    color: Colors.textOnPrimary,
    fontWeight: Typography.bold,
    fontSize: Typography.base,
  },
});
