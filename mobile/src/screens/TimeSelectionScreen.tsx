/**
 * src/screens/TimeSelectionScreen.tsx
 * -------------------------------------
 * Player picks a session duration (15 / 30 minutes).
 * Available headsets are shown as informational chips – not selectable.
 * On confirmation → POST /sessions → SessionSummaryScreen.
 */
import React, { useEffect, useState } from 'react';
import {
  Alert,
  ActivityIndicator,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import axios from 'axios';

import { createSession } from '../api/sessions';
import { fetchGameInstallations } from '../api/games';
import DurationButton from '../components/DurationButton';
import Colors from '../theme/colors';
import Typography from '../theme/typography';
import { useSessionStore } from '../store/sessionStore';
import { buildSessionSlipHtml } from '../utils/sessionSlip';
import { buildSessionContactPayload } from '../utils/sessionContact';
import { printSessionSlip } from '../utils/print';
import {
  formatRs,
  applyDiscountToAmount,
  addGst,
  getBase15MinutePrice,
  getBasePriceForDuration,
  GST_PERCENT,
} from '../utils/pricing';
import { SESSION_DURATIONS, type SessionDuration, type Installation } from '../types';
import type { TimeSelectionProps } from '../navigation/types';

function statusColor(status: Installation['installation_status']) {
  if (status === 'ACTIVE') return Colors.success;
  if (status === 'EXPIRING_SOON') return Colors.warning;
  return Colors.danger;
}

interface SessionConfirmation {
  gameName: string;
  headsetList: string;
  duration: SessionDuration;
  price15Minutes: number;
  basePrice: number;
  discountCode: string;
  discountPercent: number;
  discountedBeforeGst: number;
  gstAmount: number;
  finalPriceInclGst: number;
  createdDate: string;
  createdTime: string;
}

function ConfirmationRow({
  label,
  value,
  emphasizeValue = false,
  testID,
}: {
  label: string;
  value: string;
  emphasizeValue?: boolean;
  testID?: string;
}) {
  return (
    <Text style={styles.confirmationRow}>
      <Text style={styles.confirmationLabel}>{label}: </Text>
      <Text
        testID={testID}
        style={emphasizeValue ? styles.confirmationValue : styles.confirmationRegularValue}
      >
        {value}
      </Text>
    </Text>
  );
}

export default function TimeSelectionScreen({ route, navigation }: TimeSelectionProps) {
  const { gameId } = route.params;
  const selectedGame = useSessionStore((s) => s.selectedGame);
  const playerContact = useSessionStore((s) => s.playerContact);
  const discountCode = useSessionStore((s) => s.discountCode);
  const discountPercent = useSessionStore((s) => s.discountPercent);
  const setSelectedDuration = useSessionStore((s) => s.setSelectedDuration);
  const setConfirmedSession = useSessionStore((s) => s.setConfirmedSession);

  const [installations, setInstallations] = useState<Installation[]>([]);
  const [selectedDuration, _setDuration] = useState<SessionDuration | null>(null);
  const [loading, setLoading] = useState(false);
  const [pendingConfirmation, setPendingConfirmation] = useState<SessionConfirmation | null>(null);

  const price15Minutes = getBase15MinutePrice(selectedGame);

  useEffect(() => {
    let cancelled = false;
    fetchGameInstallations(gameId, true)
      .then((data) => { if (!cancelled) setInstallations(data); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [gameId]);

  const chooseDuration = (d: SessionDuration) => {
    _setDuration(d);
    setSelectedDuration(d);
  };

  const confirmSession = () => {
    if (!selectedDuration) return;

    const headsetList = installations
      .map((i) => i.headset_code)
      .join(', ');
    const basePrice = getBasePriceForDuration(price15Minutes, selectedDuration);
    const discountedBeforeGst = applyDiscountToAmount(basePrice, discountPercent);
    const finalPriceInclGst = addGst(discountedBeforeGst);
    const gstAmount = finalPriceInclGst - discountedBeforeGst;
    const sessionInfoCreatedAt = new Date();
    const createdDate = sessionInfoCreatedAt.toLocaleDateString('en-US', {
      weekday: 'short',
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      timeZone: 'Asia/Kolkata',
    });
    const createdTime = sessionInfoCreatedAt.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      timeZone: 'Asia/Kolkata',
    });

    setPendingConfirmation({
      gameName: selectedGame?.name ?? 'VR Game',
      headsetList: headsetList || 'N/A',
      duration: selectedDuration,
      price15Minutes,
      basePrice,
      discountCode,
      discountPercent,
      discountedBeforeGst,
      gstAmount,
      finalPriceInclGst,
      createdDate,
      createdTime,
    });
  };

  const confirmPendingSession = async () => {
    if (!pendingConfirmation) return;

    const confirmation = pendingConfirmation;
    setPendingConfirmation(null);
    setLoading(true);
    try {
      const session = await createSession({
        game_id: gameId,
        duration_minutes: confirmation.duration,
      });

      if (playerContact) {
        const contactPayload = buildSessionContactPayload({
          name: playerContact.name,
          phone: playerContact.phone,
          selectedGameName: confirmation.gameName,
          selectedGameId: gameId,
          stationName: confirmation.headsetList || 'TV1',
          source: 'vr-app',
          originalGamePrice: confirmation.price15Minutes,
          selectedSessionTime: confirmation.duration,
          discountCode: confirmation.discountCode,
          discountPct: confirmation.discountPercent,
          finalPriceInclGst: confirmation.finalPriceInclGst,
        });

        await axios.post('https://dspirezone-app-dev.azurewebsites.net/api/vr/session-contacts', contactPayload, {
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          timeout: 8000,
        });
      }

      const confirmedSessionPayload = {
        ...session,
        pricing_category: selectedGame?.pricing_category ?? null,
        price_15_minutes: confirmation.price15Minutes,
        total_price: confirmation.finalPriceInclGst,
        discount_percent: confirmation.discountPercent,
        discount_code: confirmation.discountCode,
      };
      const html = buildSessionSlipHtml(confirmedSessionPayload, playerContact ?? undefined);
      await printSessionSlip(html);
      setConfirmedSession(confirmedSessionPayload);
      navigation.navigate('SessionSummary', { sessionId: session.id });
    } catch (e: any) {
      Alert.alert('Error', e.message ?? 'Could not create session. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.scroll} bounces={false}>
        {/* Context header */}
        <View style={styles.context}>
          <Text style={styles.contextTitle}>
            🎮 {selectedGame?.name ?? 'Game'}
          </Text>
        </View>

        {/* Available headsets — informational only */}
        <View style={styles.headsetsSection}>
          <Text style={styles.headsetsLabel}>
            <Ionicons name="hardware-chip-outline" size={14} color={Colors.textSecondary} />
            {'  '}Available Headsets
          </Text>
          {installations.length === 0 ? (
            <Text style={styles.headsetsEmpty}>Loading headsets…</Text>
          ) : (
            <View style={styles.chipsRow}>
              {installations.map((inst) => (
                <View
                  key={inst.id}
                  style={[styles.chip, { borderColor: statusColor(inst.installation_status) }]}
                >
                  <View
                    style={[styles.chipDot, { backgroundColor: statusColor(inst.installation_status) }]}
                  />
                  <Text style={styles.chipText}>{inst.headset_code}</Text>
                </View>
              ))}
            </View>
          )}
        </View>

        {/* Play Mode — removed for VR games (solo only) */}

        {/* Duration selection */}
        <View style={styles.body}>
          <Text style={styles.prompt}>How long would you like to play?</Text>

          <View style={styles.durationGrid}>
            {SESSION_DURATIONS.map((d) => (
              <DurationButton
                key={d}
                minutes={d}
                price15Minutes={price15Minutes}
                selected={selectedDuration === d}
                onPress={() => chooseDuration(d)}
                discountPercent={discountPercent}
                discountCode={discountCode}
                showGstBreakdown
              />
            ))}
          </View>

          {selectedGame?.pricing_category && (
            <Text style={styles.pricingMeta}>
              Pricing category: {selectedGame.pricing_category}
            </Text>
          )}

          {/* Discount note */}
          <View style={styles.discountNote}>
            <Ionicons name="pricetag-outline" size={15} color={Colors.warning} />
            <Text style={styles.discountNoteText}>
              Applied discount: {discountCode} • {discountPercent}% OFF. Final amount includes 18% GST.
            </Text>
          </View>
        </View>
      </ScrollView>

      {/* Confirm button */}
      <View style={styles.footer}>
        {loading ? (
          <ActivityIndicator size="large" color={Colors.primary} />
        ) : (
          <TouchableOpacity
            style={[styles.confirmButton, !selectedDuration && styles.confirmDisabled]}
            onPress={confirmSession}
            disabled={!selectedDuration}
            accessibilityRole="button"
            accessibilityLabel="Confirm session booking"
          >
            <Text style={styles.confirmText}>
              {selectedDuration
                ? `✅ Confirm – ${selectedDuration} min`
                : 'Select a duration above'}
            </Text>
          </TouchableOpacity>
        )}
      </View>

      <Modal
        visible={pendingConfirmation !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setPendingConfirmation(null)}
      >
        <View style={styles.confirmationBackdrop}>
          <View style={styles.confirmationCard}>
            <Text style={styles.confirmationTitle}>Confirm Session</Text>
            {pendingConfirmation && (
              <ScrollView
                style={styles.confirmationDetails}
                contentContainerStyle={styles.confirmationDetailsContent}
                showsVerticalScrollIndicator
              >
                <ConfirmationRow label="Game" value={pendingConfirmation.gameName} />
                <ConfirmationRow label="Headsets" value={pendingConfirmation.headsetList || 'N/A'} />
                <ConfirmationRow label="Duration" value={`${pendingConfirmation.duration} minutes`} />
                <ConfirmationRow
                  label="Actual Price"
                  value={`${formatRs(pendingConfirmation.basePrice)} per person`}
                  emphasizeValue
                />
                <ConfirmationRow label="Promo Code" value={pendingConfirmation.discountCode} />
                <ConfirmationRow label="Discount" value={`${pendingConfirmation.discountPercent}% OFF`} />
                <ConfirmationRow
                  label="Price after promo"
                  value={`${formatRs(pendingConfirmation.discountedBeforeGst)} per person`}
                  emphasizeValue
                  testID="confirmation-price-value"
                />
                <ConfirmationRow
                  label={`GST (${GST_PERCENT}%)`}
                  value={formatRs(pendingConfirmation.gstAmount)}
                  emphasizeValue
                  testID="confirmation-gst-value"
                />
                <ConfirmationRow
                  label="Final Price incl GST"
                  value={`${formatRs(pendingConfirmation.finalPriceInclGst)} per person`}
                  emphasizeValue
                />
                <ConfirmationRow
                  label="Session Info Created"
                  value={`${pendingConfirmation.createdDate} ${pendingConfirmation.createdTime} IST`}
                />
              </ScrollView>
            )}
            <View style={styles.confirmationActions}>
              <TouchableOpacity
                style={styles.confirmationCancelButton}
                onPress={() => setPendingConfirmation(null)}
                accessibilityRole="button"
              >
                <Text style={styles.confirmationCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.confirmationConfirmButton}
                onPress={confirmPendingSession}
                accessibilityRole="button"
              >
                <Text style={styles.confirmationConfirmText}>Confirm &amp; Print</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  scroll: { paddingBottom: 20 },

  context: {
    backgroundColor: Colors.surface,
    paddingHorizontal: 24,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  contextTitle: {
    color: Colors.textPrimary,
    fontSize: Typography.xl,
    fontWeight: Typography.bold,
  },

  headsetsSection: {
    paddingHorizontal: 24,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    gap: 10,
  },
  headsetsLabel: {
    color: Colors.textSecondary,
    fontSize: Typography.sm,
    fontWeight: Typography.semibold,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  headsetsEmpty: {
    color: Colors.textMuted,
    fontSize: Typography.sm,
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1.5,
    backgroundColor: Colors.surfaceAlt,
  },
  chipDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  chipText: {
    color: Colors.textPrimary,
    fontSize: Typography.sm,
    fontWeight: Typography.semibold,
    letterSpacing: 1,
  },

  playModeSection: {
    paddingHorizontal: 24,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    gap: 12,
  },
  playModeLabel: {
    color: Colors.textSecondary,
    fontSize: Typography.sm,
    fontWeight: Typography.semibold,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  playModeRow: {
    flexDirection: 'row',
    gap: 12,
  },
  playModeBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: Colors.border,
    backgroundColor: Colors.surfaceAlt,
  },
  playModeBtnActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  playModeBtnActiveMulti: {
    backgroundColor: Colors.accent,
    borderColor: Colors.accent,
  },
  playModeBtnText: {
    color: Colors.textSecondary,
    fontSize: Typography.base,
    fontWeight: Typography.semibold,
  },
  playModeBtnTextActive: {
    color: Colors.textOnPrimary,
  },
  multiplayerNote: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: 'rgba(0, 212, 255, 0.08)',
    borderWidth: 1,
    borderColor: Colors.accent,
    borderRadius: 10,
    padding: 12,
  },
  multiplayerNoteText: {
    flex: 1,
    color: Colors.accent,
    fontSize: Typography.sm,
    lineHeight: 18,
  },

  body: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 32,
  },
  prompt: {
    color: Colors.textPrimary,
    fontSize: Typography['2xl'],
    fontWeight: Typography.bold,
    textAlign: 'center',
  },
  durationGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 20,
  },
  discountNote: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: 'rgba(255, 179, 0, 0.08)',
    borderWidth: 1,
    borderColor: Colors.warning,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    maxWidth: 420,
  },
  discountNoteText: {
    flex: 1,
    color: Colors.warning,
    fontSize: Typography.sm,
    lineHeight: 18,
  },
  pricingMeta: {
    color: Colors.warning,
    fontSize: Typography.sm,
    fontWeight: Typography.semibold,
    textAlign: 'center',
    marginTop: -12,
  },

  footer: {
    backgroundColor: Colors.surface,
    padding: 20,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  confirmButton: {
    backgroundColor: Colors.primary,
    paddingVertical: 18,
    borderRadius: 14,
    alignItems: 'center',
  },
  confirmDisabled: {
    backgroundColor: Colors.disabled,
  },
  confirmText: {
    color: Colors.textOnPrimary,
    fontSize: Typography.lg,
    fontWeight: Typography.bold,
  },
  confirmationBackdrop: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
    backgroundColor: 'rgba(0, 0, 0, 0.72)',
  },
  confirmationCard: {
    width: '100%',
    maxWidth: 480,
    maxHeight: '90%',
    backgroundColor: Colors.surface,
    borderColor: Colors.border,
    borderWidth: 1,
    borderRadius: 18,
    padding: 20,
    gap: 16,
  },
  confirmationTitle: {
    color: Colors.textPrimary,
    fontSize: Typography.xl,
    fontWeight: Typography.bold,
  },
  confirmationDetails: {
    flexShrink: 1,
  },
  confirmationDetailsContent: {
    gap: 10,
  },
  confirmationRow: {
    color: Colors.textPrimary,
    fontSize: Typography.sm,
    lineHeight: 22,
  },
  confirmationLabel: {
    color: Colors.textSecondary,
  },
  confirmationRegularValue: {
    color: Colors.textPrimary,
  },
  confirmationValue: {
    color: Colors.textPrimary,
    fontWeight: Typography.bold,
  },
  confirmationActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
  },
  confirmationCancelButton: {
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  confirmationCancelText: {
    color: Colors.textSecondary,
    fontWeight: Typography.semibold,
  },
  confirmationConfirmButton: {
    backgroundColor: Colors.primary,
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  confirmationConfirmText: {
    color: Colors.textOnPrimary,
    fontWeight: Typography.bold,
  },
});
