import React from 'react';
import { Modal, Pressable, StyleSheet, Text, TouchableOpacity } from 'react-native';
import { Colors } from '../constants/colors';
import { useLanguage } from '../context/LanguageContext';

export type ReportReason = 'spam' | 'offensive' | 'harassment' | 'false_information' | 'other';

const REASONS: { value: ReportReason; key: string }[] = [
  { value: 'spam', key: 'product.reasonSpam' },
  { value: 'offensive', key: 'product.reasonOffensive' },
  { value: 'harassment', key: 'product.reasonHarassment' },
  { value: 'false_information', key: 'product.reasonFalse' },
  { value: 'other', key: 'product.reasonOther' },
];

type Props = {
  visible: boolean;
  submitting?: boolean;
  onSelect: (reason: ReportReason) => void;
  onClose: () => void;
};

export default function ReviewReportSheet({ visible, submitting, onSelect, onClose }: Props) {
  const { t } = useLanguage();

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.sheet} onPress={() => {}}>
          <Text style={styles.title}>{t('product.reportTitle')}</Text>
          <Text style={styles.subtitle}>{t('product.reportPrompt')}</Text>
          {REASONS.map((r) => (
            <TouchableOpacity
              key={r.value}
              style={styles.option}
              disabled={submitting}
              onPress={() => onSelect(r.value)}
              activeOpacity={0.7}
            >
              <Text style={styles.optionText}>{t(r.key)}</Text>
            </TouchableOpacity>
          ))}
          <TouchableOpacity style={styles.cancel} onPress={onClose} disabled={submitting}>
            <Text style={styles.cancelText}>{t('common.cancel')}</Text>
          </TouchableOpacity>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15,23,42,0.45)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: Colors.white,
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 28,
  },
  title: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0F172A',
  },
  subtitle: {
    fontSize: 13,
    color: '#64748B',
    marginTop: 4,
    marginBottom: 10,
  },
  option: {
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  optionText: {
    fontSize: 15,
    color: '#0F172A',
  },
  cancel: {
    marginTop: 14,
    alignItems: 'center',
    paddingVertical: 12,
  },
  cancelText: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.primary,
  },
});
