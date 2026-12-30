import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text, Icon } from './rne';
import supabase from '../config/supabase';
import { MAXIMUM_NOTES_PER_SIDE } from '../config/CONSTANTS';
import { useTranslation } from '../config/localization';
import { showAlert } from './ShowAlert';
import { theme, breakpoints } from '../styles/theme';

const MAX_NOTE_LENGTH = 400;
const NOTE_LINE_HEIGHT = 21;

const normalizeNotes = (raw) =>
  Array.isArray(raw)
    ? raw.map((note) => ({
        from:
          note?.from === 'client'
            ? 'client'
            : note?.from === 'agent'
            ? 'agent'
            : String(note?.from ?? ''),
        body: typeof note?.body === 'string' ? note.body : String(note?.body ?? ''),
        at: note?.at ?? null,
        edited_at: note?.edited_at ?? null,
      }))
    : [];

const formatNoteTime = (value, language) => {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  try {
    return date.toLocaleString(language === 'ar' ? 'ar' : 'en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  } catch (error) {
    return date.toLocaleString();
  }
};

const fetchLatestNotes = async (offerId) => {
  const { data, error } = await supabase
    .from('offers')
    .select('offer_notes')
    .eq('id', offerId)
    .single();
  if (error) throw error;
  return normalizeNotes(data?.offer_notes);
};

const NoteItem = ({
  note,
  index,
  isRTL,
  language,
  isOwnRole,
  canEdit,
  draftMode,
  submitting,
  onEdit,
  onRemove,
}) => {
  const { t } = useTranslation();
  const [expanded, setExpanded] = useState(false);
  const [canExpand, setCanExpand] = useState(false);

  useEffect(() => {
    setExpanded(false);
    setCanExpand(false);
  }, [note.body]);

  const isClient = note.from === 'client';
  const textAlign = isRTL ? styles.textRight : styles.textLeft;
  const fullTextStyle = [styles.noteBodyText, textAlign];

  return (
    <View
      style={[
        styles.noteCard,
        isClient ? styles.clientNoteCard : styles.agentNoteCard,
        isOwnRole && styles.ownNoteCard,
      ]}
    >
      <View style={[styles.noteHeader, isRTL && styles.rowReverse]}>
        <View style={[styles.noteHeaderLeft, isRTL && styles.rowReverse]}>
          <View
            style={[
              styles.rolePill,
              isClient ? styles.clientPill : styles.agentPill,
            ]}
          >
            <Text
              style={[
                styles.rolePillText,
                isClient ? styles.clientPillText : styles.agentPillText,
              ]}
            >
              {isOwnRole
                ? t('OfferNotes', 'you')
                : t('OfferNotes', isClient ? 'client' : 'agent')}
            </Text>
          </View>
          <Text style={styles.noteIndex}>
            {t('OfferNotes', 'noteNumber', { number: index + 1 })}
          </Text>
        </View>

        {canEdit && !submitting && (
          <View style={[styles.noteActions, isRTL && styles.rowReverse]}>
            <TouchableOpacity
              style={styles.iconAction}
              onPress={() => onEdit(index, note.body)}
              accessibilityRole="button"
              accessibilityLabel={t('OfferNotes', 'editNote')}
              activeOpacity={0.7}
            >
              <Icon
                name="create-outline"
                type="ionicon"
                size={theme.responsiveComponents.icon.small + 2}
                color={theme.colors.primary}
              />
            </TouchableOpacity>
            {draftMode && !!onRemove && (
              <TouchableOpacity
                style={[styles.iconAction, styles.dangerIconAction]}
                onPress={() => onRemove(index)}
                accessibilityRole="button"
                accessibilityLabel={t('OfferNotes', 'removeDraft')}
                activeOpacity={0.7}
              >
                <Icon
                  name="trash-outline"
                  type="ionicon"
                  size={theme.responsiveComponents.icon.small + 2}
                  color={theme.colors.error}
                />
              </TouchableOpacity>
            )}
          </View>
        )}
      </View>

      <View style={styles.noteBodyWrap}>
        {/* Hidden copy used only to detect whether the text exceeds 2 lines */}
        <Text
          pointerEvents="none"
          accessible={false}
          style={[fullTextStyle, styles.noteBodyMeasure]}
          onLayout={(event) => {
            const height = event?.nativeEvent?.layout?.height || 0;
            setCanExpand(height > NOTE_LINE_HEIGHT * 2 + 2);
          }}
        >
          {note.body}
        </Text>
        <Text
          selectable
          style={fullTextStyle}
          numberOfLines={expanded ? undefined : 2}
        >
          {note.body}
        </Text>
      </View>

      <View style={[styles.noteFooter, isRTL && styles.rowReverse]}>
        <View style={[styles.noteMetaRow, isRTL && styles.rowReverse]}>
          <Text style={[styles.noteMeta, textAlign]}>
            {formatNoteTime(note.at, language)}
          </Text>
          {!!note.edited_at && (
            <Text style={styles.editedTag}>{t('OfferNotes', 'edited')}</Text>
          )}
        </View>
        {canExpand && (
          <TouchableOpacity
            onPress={() => setExpanded((prev) => !prev)}
            accessibilityRole="button"
            activeOpacity={0.7}
          >
            <Text style={styles.seeMoreText}>
              {t('OfferNotes', expanded ? 'showLess' : 'seeMore')}
            </Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
};

const OfferNotes = ({
  role = 'agent',
  variant = 'card',
  compactCountOnly = false,
  offerId = null,
  notes,
  lastViewedAt = null,
  draftMode = false,
  onDraftNotesChange,
  onNotesUpdated,
  style,
}) => {
  const { t, language } = useTranslation();
  const insets = useSafeAreaInsets();
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const isRTL = language === 'ar';
  const isNarrowLayout = windowWidth < breakpoints.md;
  const isWideModal = windowWidth >= breakpoints.lg;

  const [modalVisible, setModalVisible] = useState(false);
  const [input, setInput] = useState('');
  const [editingIndex, setEditingIndex] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [locallyViewedAt, setLocallyViewedAt] = useState(null);
  const inputRef = useRef(null);

  const normalizedNotes = useMemo(() => normalizeNotes(notes), [notes]);

  useEffect(() => {
    setLocallyViewedAt(null);
  }, [offerId]);

  const clientCount = normalizedNotes.filter((n) => n.from === 'client').length;
  const agentCount = normalizedNotes.filter((n) => n.from === 'agent').length;
  const myCount = role === 'client' ? clientCount : agentCount;
  const remaining = Math.max(MAXIMUM_NOTES_PER_SIDE - myCount, 0);
  const isAtLimit = remaining <= 0;

  const lastViewedMs = useMemo(() => {
    const propMs = lastViewedAt ? new Date(lastViewedAt).getTime() : NaN;
    const localMs = locallyViewedAt ?? NaN;
    const values = [propMs, localMs].filter((value) => Number.isFinite(value));
    return values.length ? Math.max(...values) : null;
  }, [lastViewedAt, locallyViewedAt]);

  const unreadCount = useMemo(
    () =>
      normalizedNotes.filter((note) => {
        if (note.from === role) return false;
        if (!note.at) return false;
        const noteMs = new Date(note.at).getTime();
        if (!Number.isFinite(noteMs)) return false;
        return lastViewedMs === null || noteMs > lastViewedMs;
      }).length,
    [normalizedNotes, role, lastViewedMs]
  );
  const hasUnread = unreadCount > 0;

  const textAlign = isRTL ? styles.textRight : styles.textLeft;

  const resolveUpdatedNotes = async (rpcData) => {
    if (Array.isArray(rpcData)) return normalizeNotes(rpcData);
    if (rpcData && Array.isArray(rpcData.offer_notes)) {
      return normalizeNotes(rpcData.offer_notes);
    }
    return fetchLatestNotes(offerId);
  };

  const openModal = () => {
    setEditingIndex(null);
    setInput('');
    setLocallyViewedAt(Date.now());
    setModalVisible(true);
  };

  const closeModal = () => {
    if (submitting) return;
    setModalVisible(false);
    setEditingIndex(null);
    setInput('');
  };

  const startEditing = (index, body) => {
    if (submitting) return;
    setEditingIndex(index);
    setInput(body || '');
    setTimeout(() => inputRef.current?.focus?.(), 50);
  };

  const cancelEditing = () => {
    if (submitting) return;
    setEditingIndex(null);
    setInput('');
  };

  const removeDraftNote = (index) => {
    if (!draftMode || submitting) return;
    const next = normalizedNotes.filter((_, i) => i !== index);
    onDraftNotesChange?.(next);
    if (editingIndex === index) {
      setEditingIndex(null);
      setInput('');
    } else if (editingIndex !== null && editingIndex > index) {
      setEditingIndex(editingIndex - 1);
    }
  };

  const canEditNote = (note, index) => {
    if (note.from !== role) return false;
    if (draftMode) return true;
    // Only the latest note overall can be edited, so the other side
    // has not replied to it yet.
    return index === normalizedNotes.length - 1;
  };

  const submitNote = async () => {
    const body = input.trim();
    if (!body || submitting) return;
    if (body.length > MAX_NOTE_LENGTH) return;
    if (editingIndex === null && isAtLimit) return;

    setSubmitting(true);
    try {
      if (draftMode) {
        const next = [...normalizedNotes];
        if (editingIndex !== null) {
          next[editingIndex] = { ...next[editingIndex], body };
        } else {
          next.push({
            from: role,
            body,
            at: new Date().toISOString(),
            edited_at: null,
          });
        }
        onDraftNotesChange?.(next);
      } else {
        const rpcName =
          editingIndex !== null ? 'edit_offer_note' : 'add_offer_note';
        const { data, error } = await supabase.rpc(rpcName, {
          p_offer_id: offerId,
          p_body: body,
        });
        if (error) throw error;

        const updatedNotes = await resolveUpdatedNotes(data);
        onNotesUpdated?.(updatedNotes);
      }

      setInput('');
      setEditingIndex(null);
    } catch (error) {
      console.error(
        `Error ${editingIndex !== null ? 'editing' : 'adding'} offer note:`,
        error
      );
      showAlert(
        t('OfferNotes', 'error'),
        t('OfferNotes', editingIndex !== null ? 'updateError' : 'addError')
      );
    } finally {
      setSubmitting(false);
    }
  };

  const showComposer = !isAtLimit || editingIndex !== null;
  const canSubmit = !!input.trim() && !submitting;

  const unreadBadge = hasUnread ? (
    <View style={styles.unreadBadge}>
      <Text style={styles.unreadBadgeText}>{unreadCount}</Text>
    </View>
  ) : null;

  const countsRow = (stacked = false) => (
    <View
      style={[
        styles.triggerCounts,
        stacked && styles.triggerCountsStacked,
        isRTL && styles.rowReverse,
      ]}
    >
      <View style={[styles.countPill, styles.clientPill]}>
        <Text style={styles.clientPillText}>
          {t('OfferNotes', 'clientCount', {
            count: clientCount,
            max: MAXIMUM_NOTES_PER_SIDE,
          })}
        </Text>
      </View>
      <View style={[styles.countPill, styles.agentPill]}>
        <Text style={styles.agentPillText}>
          {t('OfferNotes', 'agentCount', {
            count: agentCount,
            max: MAXIMUM_NOTES_PER_SIDE,
          })}
        </Text>
      </View>
    </View>
  );

  return (
    <>
      {variant === 'compact' ? (
        compactCountOnly ? (
          <TouchableOpacity
            style={[
              styles.countOnlyTrigger,
              isRTL && styles.rowReverse,
              style,
            ]}
            onPress={openModal}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel={t('OfferNotes', 'title')}
          >
            <Text style={[styles.countOnlyText, textAlign]}>
              {t('OfferNotes', 'summaryCount', {
                count: normalizedNotes.length,
              })}
            </Text>
            {hasUnread && <View style={styles.unreadDot} />}
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            style={[
              styles.compactTrigger,
              hasUnread && styles.compactTriggerUnread,
              isNarrowLayout
                ? styles.compactTriggerStacked
                : isRTL && styles.rowReverse,
              style,
            ]}
            onPress={openModal}
            activeOpacity={0.75}
            accessibilityRole="button"
            accessibilityLabel={t('OfferNotes', 'title')}
          >
            <View
              style={[
                styles.compactTriggerLeft,
                isRTL && styles.rowReverse,
              ]}
            >
              <View style={styles.compactIconWrap}>
                <Icon
                  name="chatbubble-ellipses-outline"
                  type="ionicon"
                  size={theme.responsiveComponents.icon.small + 2}
                  color={theme.colors.primaryDark}
                />
              </View>
              <Text style={[styles.compactTriggerLabel, textAlign]}>
                {t('OfferNotes', 'title')}
              </Text>
              {unreadBadge}
            </View>
            <View
              style={[
                styles.compactTriggerRight,
                isNarrowLayout && styles.compactTriggerRightStacked,
                isRTL && styles.rowReverse,
              ]}
            >
              <Text style={styles.compactTriggerAction}>
                {`${t('OfferNotes', 'notesCount', {
                  count: normalizedNotes.length,
                })} • ${t('OfferNotes', 'viewOrAdd')}`}
              </Text>
              <Icon
                name={isRTL ? 'chevron-back' : 'chevron-forward'}
                type="ionicon"
                size={theme.responsiveComponents.icon.small}
                color={theme.colors.primaryDark}
              />
            </View>
          </TouchableOpacity>
        )
      ) : (
        <TouchableOpacity
          style={[
            styles.triggerCard,
            hasUnread && styles.triggerCardUnread,
            isNarrowLayout
              ? styles.triggerCardStacked
              : isRTL && styles.rowReverse,
            style,
          ]}
          onPress={openModal}
          activeOpacity={0.75}
          accessibilityRole="button"
          accessibilityLabel={t('OfferNotes', 'title')}
        >
          <View
            style={[styles.triggerLeft, isRTL && styles.rowReverse]}
          >
            <View style={styles.triggerIconWrap}>
              <Icon
                name="chatbubble-ellipses-outline"
                type="ionicon"
                size={theme.responsiveComponents.icon.medium}
                color={theme.colors.primaryDark}
              />
            </View>
            <View style={styles.triggerTextBox}>
              <View
                style={[
                  styles.triggerTitleRow,
                  isRTL && styles.rowReverse,
                ]}
              >
                <Text style={[styles.triggerTitle, textAlign]}>
                  {t('OfferNotes', 'title')}
                </Text>
                {unreadBadge}
              </View>
              <Text style={[styles.triggerSubtitle, textAlign]}>
                {t('OfferNotes', 'subtitle', {
                  max: MAXIMUM_NOTES_PER_SIDE,
                })}
              </Text>
            </View>
          </View>
          {countsRow(isNarrowLayout)}
        </TouchableOpacity>
      )}

      <Modal
        visible={modalVisible}
        transparent
        animationType="slide"
        onRequestClose={closeModal}
        statusBarTranslucent
      >
        <KeyboardAvoidingView
          style={[styles.modalRoot, isWideModal && styles.modalRootWide]}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <Pressable style={styles.backdrop} onPress={closeModal} />

          <View
            style={[
              styles.sheet,
              isWideModal && styles.sheetWide,
              {
                maxHeight: Math.min(
                  windowHeight * (isWideModal ? 0.85 : 0.88),
                  760
                ),
                paddingBottom: Math.max(insets.bottom, theme.spacing.md),
              },
            ]}
          >
            <View style={styles.dragHandle} />

            <View
              style={[styles.modalHeader, isRTL && styles.rowReverse]}
            >
              <View style={styles.modalTitleBox}>
                <Text style={[styles.modalTitle, textAlign]}>
                  {t('OfferNotes', 'title')}
                </Text>
                <Text style={[styles.modalSubtitle, textAlign]}>
                  {t('OfferNotes', 'subtitle', {
                    max: MAXIMUM_NOTES_PER_SIDE,
                  })}
                </Text>
              </View>
              <TouchableOpacity
                style={styles.closeButton}
                onPress={closeModal}
                accessibilityRole="button"
                accessibilityLabel={t('OfferNotes', 'close')}
                activeOpacity={0.7}
              >
                <Icon
                  name="close"
                  type="ionicon"
                  size={theme.responsiveComponents.icon.medium}
                  color={theme.colors.textSecondary}
                />
              </TouchableOpacity>
            </View>

            <View
              style={[styles.modalQuotas, isRTL && styles.rowReverse]}
            >
              {countsRow()}
            </View>

            <ScrollView
              style={styles.notesScroll}
              contentContainerStyle={styles.notesScrollContent}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              nestedScrollEnabled
            >
              {normalizedNotes.length === 0 ? (
                <View style={styles.emptyBox}>
                  <Icon
                    name="chatbubbles-outline"
                    type="ionicon"
                    size={theme.responsiveComponents.icon.large}
                    color={theme.colors.textLight}
                  />
                  <Text style={[styles.emptyTitle, textAlign]}>
                    {t('OfferNotes', 'noNotes')}
                  </Text>
                  <Text style={[styles.emptyHint, textAlign]}>
                    {t('OfferNotes', 'noNotesHint')}
                  </Text>
                </View>
              ) : (
                normalizedNotes.map((note, index) => (
                  <NoteItem
                    key={index}
                    note={note}
                    index={index}
                    isRTL={isRTL}
                    language={language}
                    isOwnRole={note.from === role}
                    canEdit={canEditNote(note, index)}
                    draftMode={draftMode}
                    submitting={submitting}
                    onEdit={startEditing}
                    onRemove={removeDraftNote}
                  />
                ))
              )}
            </ScrollView>

            {draftMode && (
              <Text style={[styles.draftHint, textAlign]}>
                {t('OfferNotes', 'draftHint')}
              </Text>
            )}

            {showComposer ? (
              <View style={styles.composer}>
                <View
                  style={[
                    styles.composerHeader,
                    isRTL && styles.rowReverse,
                  ]}
                >
                  <Text style={[styles.composerTitle, textAlign]}>
                    {t(
                      'OfferNotes',
                      editingIndex !== null ? 'editNoteTitle' : 'addNoteTitle'
                    )}
                  </Text>
                  <Text style={styles.composerRemaining}>
                    {editingIndex !== null
                      ? t('OfferNotes', 'savedHint')
                      : t('OfferNotes', 'remaining', {
                          remaining,
                          max: MAXIMUM_NOTES_PER_SIDE,
                        })}
                  </Text>
                </View>

                <TextInput
                  ref={inputRef}
                  style={[styles.input, textAlign]}
                  value={input}
                  onChangeText={setInput}
                  placeholder={t('OfferNotes', 'placeholder')}
                  placeholderTextColor={theme.colors.textLight}
                  maxLength={MAX_NOTE_LENGTH}
                  multiline
                  editable={!submitting}
                  textAlignVertical="top"
                />

                <View
                  style={[
                    styles.composerFooter,
                    isRTL && styles.rowReverse,
                  ]}
                >
                  <Text style={styles.charCount}>
                    {`${input.length}/${MAX_NOTE_LENGTH}`}
                  </Text>

                  <View
                    style={[
                      styles.composerActions,
                      isRTL && styles.rowReverse,
                    ]}
                  >
                    {editingIndex !== null && (
                      <TouchableOpacity
                        style={styles.cancelEditButton}
                        onPress={cancelEditing}
                        disabled={submitting}
                        accessibilityRole="button"
                        activeOpacity={0.7}
                      >
                        <Text style={styles.cancelEditText}>
                          {t('OfferNotes', 'cancel')}
                        </Text>
                      </TouchableOpacity>
                    )}
                    <TouchableOpacity
                      style={[
                        styles.submitButton,
                        !canSubmit && styles.submitButtonDisabled,
                      ]}
                      onPress={submitNote}
                      disabled={!canSubmit}
                      accessibilityRole="button"
                      accessibilityState={{ disabled: !canSubmit }}
                      activeOpacity={0.8}
                    >
                      {submitting ? (
                        <ActivityIndicator
                          size="small"
                          color={theme.colors.onPrimary}
                        />
                      ) : (
                        <Text style={styles.submitButtonText}>
                          {t(
                            'OfferNotes',
                            editingIndex !== null ? 'save' : 'add'
                          )}
                        </Text>
                      )}
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
            ) : (
              <View style={styles.limitBanner}>
                <Text style={[styles.limitText, textAlign]}>
                  {t('OfferNotes', 'limitReached', {
                    max: MAXIMUM_NOTES_PER_SIDE,
                  })}
                </Text>
              </View>
            )}
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </>
  );
};

const styles = StyleSheet.create({
  rowReverse: {
    flexDirection: 'row-reverse',
  },
  textLeft: {
    textAlign: 'left',
    writingDirection: 'ltr',
  },
  textRight: {
    textAlign: 'right',
    writingDirection: 'rtl',
  },

  // ---- Trigger card ----
  triggerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing.sm,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.borderLight,
    borderRadius: theme.borderRadius.xl,
    padding: theme.spacing.md,
    ...theme.shadows.sm,
  },
  triggerCardUnread: {
    borderColor: theme.colors.accent,
  },
  triggerCardStacked: {
    flexDirection: 'column',
    alignItems: 'stretch',
  },
  triggerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm + 2,
    flex: 1,
    minWidth: 0,
  },
  triggerIconWrap: {
    width: 38,
    height: 38,
    borderRadius: theme.borderRadius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.primaryLight,
    flexShrink: 0,
  },
  triggerTextBox: {
    flex: 1,
    minWidth: 0,
  },
  triggerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xs,
    minWidth: 0,
  },
  triggerTitle: {
    fontSize: theme.responsiveTypography.fontSize.sm,
    fontWeight: theme.typography.fontWeight.bold,
    color: theme.colors.text,
    flexShrink: 1,
  },
  triggerSubtitle: {
    fontSize: theme.responsiveTypography.fontSize.xs,
    color: theme.colors.textSecondary,
    marginTop: 2,
    lineHeight: 17,
  },
  triggerCounts: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xs,
    flexShrink: 0,
  },
  triggerCountsStacked: {
    marginTop: theme.spacing.sm,
  },
  countPill: {
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 4,
    borderRadius: theme.borderRadius.round,
    borderWidth: 1,
  },
  clientPill: {
    backgroundColor: theme.colors.primaryLight,
    borderColor: theme.colors.primary,
  },
  clientPillText: {
    fontSize: theme.responsiveTypography.fontSize.xs,
    fontWeight: theme.typography.fontWeight.bold,
    color: theme.colors.primaryDark,
  },
  agentPill: {
    backgroundColor: theme.colors.secondaryLight,
    borderColor: theme.colors.secondary,
  },
  agentPillText: {
    fontSize: theme.responsiveTypography.fontSize.xs,
    fontWeight: theme.typography.fontWeight.bold,
    color: theme.colors.secondaryDark,
  },

  // ---- Compact trigger row ----
  countOnlyTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xs,
    alignSelf: 'flex-start',
  },
  countOnlyText: {
    fontSize: theme.responsiveTypography.fontSize.sm,
    fontWeight: theme.typography.fontWeight.bold,
    color: theme.colors.text,
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: theme.borderRadius.round,
    backgroundColor: theme.colors.accentDark,
  },
  compactTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing.sm,
    backgroundColor: theme.colors.primaryLight,
    borderWidth: 1,
    borderColor: theme.colors.primary,
    borderRadius: theme.borderRadius.lg,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm + 2,
    ...theme.shadows.sm,
  },
  compactTriggerUnread: {
    borderColor: theme.colors.accent,
  },
  compactTriggerStacked: {
    flexDirection: 'column',
    alignItems: 'stretch',
  },
  compactTriggerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    flexShrink: 1,
    minWidth: 0,
  },
  compactIconWrap: {
    width: 34,
    height: 34,
    borderRadius: theme.borderRadius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.primary,
    flexShrink: 0,
  },
  compactTriggerLabel: {
    fontSize: theme.responsiveTypography.fontSize.sm,
    fontWeight: theme.typography.fontWeight.bold,
    color: theme.colors.primaryDark,
    flexShrink: 1,
  },
  compactTriggerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    flexShrink: 0,
  },
  compactTriggerRightStacked: {
    flexShrink: 1,
    flexWrap: 'wrap',
  },
  compactTriggerAction: {
    fontSize: theme.responsiveTypography.fontSize.xs,
    fontWeight: theme.typography.fontWeight.bold,
    color: theme.colors.primaryDark,
  },
  unreadBadge: {
    minWidth: 20,
    height: 20,
    paddingHorizontal: 6,
    borderRadius: theme.borderRadius.round,
    backgroundColor: theme.colors.accentDark,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  unreadBadgeText: {
    fontSize: theme.responsiveTypography.fontSize.xs,
    fontWeight: theme.typography.fontWeight.bold,
    color: theme.colors.textWhite,
    lineHeight: 16,
  },

  // ---- Modal ----
  modalRoot: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  modalRootWide: {
    justifyContent: 'center',
    padding: theme.spacing.lg,
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: theme.colors.overlay,
  },
  sheet: {
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
    backgroundColor: theme.colors.surface,
    borderTopLeftRadius: theme.borderRadius.xl + 6,
    borderTopRightRadius: theme.borderRadius.xl + 6,
    paddingHorizontal: theme.spacing.md,
    paddingTop: theme.spacing.sm,
    ...theme.shadows.lg,
  },
  sheetWide: {
    borderRadius: theme.borderRadius.xl + 6,
  },
  dragHandle: {
    width: 40,
    height: 4,
    borderRadius: theme.borderRadius.round,
    backgroundColor: theme.colors.border,
    alignSelf: 'center',
    marginBottom: theme.spacing.sm,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: theme.spacing.sm,
    marginBottom: theme.spacing.sm,
  },
  modalTitleBox: {
    flex: 1,
    minWidth: 0,
  },
  modalTitle: {
    fontSize: theme.responsiveTypography.fontSize.md,
    fontWeight: theme.typography.fontWeight.bold,
    color: theme.colors.text,
  },
  modalSubtitle: {
    fontSize: theme.responsiveTypography.fontSize.xs,
    color: theme.colors.textSecondary,
    marginTop: 2,
    lineHeight: 17,
  },
  closeButton: {
    width: 32,
    height: 32,
    borderRadius: theme.borderRadius.round,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.backgroundGray,
    flexShrink: 0,
  },
  modalQuotas: {
    flexDirection: 'row',
    marginBottom: theme.spacing.sm,
  },

  // ---- Notes list ----
  notesScroll: {
    flexGrow: 0,
    flexShrink: 1,
  },
  notesScrollContent: {
    paddingBottom: theme.spacing.xs,
  },
  noteCard: {
    borderRadius: theme.borderRadius.lg,
    borderWidth: 1,
    backgroundColor: theme.colors.surfaceAlt,
    padding: theme.spacing.md,
    marginBottom: theme.spacing.sm,
  },
  clientNoteCard: {
    borderColor: theme.colors.primaryLight,
  },
  agentNoteCard: {
    borderColor: theme.colors.secondaryLight,
  },
  ownNoteCard: {
    borderColor: theme.colors.borderDark,
  },
  noteHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing.sm,
    marginBottom: theme.spacing.xs + 2,
  },
  noteHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    flexShrink: 1,
    minWidth: 0,
  },
  rolePill: {
    paddingHorizontal: theme.spacing.sm + 1,
    paddingVertical: 3,
    borderRadius: theme.borderRadius.round,
  },
  rolePillText: {
    fontSize: theme.responsiveTypography.fontSize.xs,
    fontWeight: theme.typography.fontWeight.bold,
  },
  noteIndex: {
    fontSize: theme.responsiveTypography.fontSize.xs,
    fontWeight: theme.typography.fontWeight.semibold,
    color: theme.colors.textLight,
  },
  noteActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xs,
    flexShrink: 0,
  },
  iconAction: {
    width: 26,
    height: 26,
    borderRadius: theme.borderRadius.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.primaryLight,
  },
  dangerIconAction: {
    backgroundColor: theme.colors.errorLight,
  },
  noteBodyWrap: {
    position: 'relative',
  },
  noteBodyMeasure: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    opacity: 0,
  },
  noteBodyText: {
    fontSize: theme.responsiveTypography.fontSize.sm,
    lineHeight: NOTE_LINE_HEIGHT,
    color: theme.colors.text,
  },
  noteFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing.sm,
    marginTop: theme.spacing.sm,
    flexWrap: 'wrap',
  },
  noteMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    flexShrink: 1,
    minWidth: 0,
  },
  noteMeta: {
    fontSize: theme.responsiveTypography.fontSize.xs,
    color: theme.colors.textSecondary,
  },
  editedTag: {
    fontSize: theme.responsiveTypography.fontSize.xs,
    fontStyle: 'italic',
    color: theme.colors.textLight,
  },
  seeMoreText: {
    fontSize: theme.responsiveTypography.fontSize.xs,
    fontWeight: theme.typography.fontWeight.bold,
    color: theme.colors.primaryDark,
  },
  emptyBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: theme.spacing.xxl,
    paddingHorizontal: theme.spacing.lg,
    gap: theme.spacing.xs,
  },
  emptyTitle: {
    fontSize: theme.responsiveTypography.fontSize.sm,
    fontWeight: theme.typography.fontWeight.bold,
    color: theme.colors.textSecondary,
    marginTop: theme.spacing.xs,
  },
  emptyHint: {
    fontSize: theme.responsiveTypography.fontSize.xs,
    color: theme.colors.textLight,
    textAlign: 'center',
  },

  // ---- Composer ----
  draftHint: {
    fontSize: theme.responsiveTypography.fontSize.xs,
    color: theme.colors.textSecondary,
    marginTop: theme.spacing.xs,
  },
  composer: {
    borderTopWidth: 1,
    borderTopColor: theme.colors.borderLight,
    paddingTop: theme.spacing.md,
    marginTop: theme.spacing.xs,
  },
  composerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing.sm,
    marginBottom: theme.spacing.xs + 2,
  },
  composerTitle: {
    fontSize: theme.responsiveTypography.fontSize.sm,
    fontWeight: theme.typography.fontWeight.bold,
    color: theme.colors.text,
    flexShrink: 1,
  },
  composerRemaining: {
    fontSize: theme.responsiveTypography.fontSize.xs,
    color: theme.colors.textSecondary,
    flexShrink: 0,
  },
  input: {
    minHeight: 62,
    maxHeight: 120,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.backgroundGray,
    borderRadius: theme.borderRadius.lg,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    fontSize: theme.responsiveTypography.fontSize.sm,
    color: theme.colors.text,
    ...(Platform.OS === 'web' && {
      outlineWidth: 0,
      outlineStyle: 'none',
    }),
  },
  composerFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing.sm,
    marginTop: theme.spacing.sm,
  },
  charCount: {
    fontSize: theme.responsiveTypography.fontSize.xs,
    color: theme.colors.textLight,
  },
  composerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  cancelEditButton: {
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  cancelEditText: {
    fontSize: theme.responsiveTypography.fontSize.xs,
    fontWeight: theme.typography.fontWeight.bold,
    color: theme.colors.textSecondary,
  },
  submitButton: {
    minWidth: 74,
    minHeight: 40,
    paddingHorizontal: theme.spacing.lg,
    borderRadius: theme.borderRadius.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.primary,
  },
  submitButtonDisabled: {
    backgroundColor: theme.colors.disabled,
  },
  submitButtonText: {
    fontSize: theme.responsiveTypography.fontSize.sm,
    fontWeight: theme.typography.fontWeight.bold,
    color: theme.colors.onPrimary,
  },
  limitBanner: {
    marginTop: theme.spacing.xs,
    backgroundColor: theme.colors.warningLight,
    borderWidth: 1,
    borderColor: theme.colors.warningBorder,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing.md,
  },
  limitText: {
    fontSize: theme.responsiveTypography.fontSize.xs,
    fontWeight: theme.typography.fontWeight.bold,
    color: theme.colors.warningTitle,
    lineHeight: 18,
  },
});

export default OfferNotes;
