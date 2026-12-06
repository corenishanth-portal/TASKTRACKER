import React, { useState } from 'react';
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleProp,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  TextStyle,
  View,
  ViewStyle,
} from 'react-native';
import { Check, ChevronDown, X } from 'lucide-react';
import { DESKTOP_CARD_SHADOW, RNThemePalette, RN_FONTS } from '../theme/rnTheme';

export function RNCard({
  theme,
  children,
  style,
  highlighted = false,
}: {
  theme: RNThemePalette;
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  highlighted?: boolean;
}) {
  return (
    <View
      style={[
        styles.card,
        DESKTOP_CARD_SHADOW,
        {
          backgroundColor: theme.bgSurface,
          borderColor: highlighted ? theme.amberBorder : theme.border,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function RNButton({
  theme,
  label,
  onPress,
  variant = 'primary',
  icon,
  disabled = false,
  compact = false,
  fullWidth = false,
  accessibilityLabel,
  style,
  textStyle,
  testID,
}: {
  theme: RNThemePalette;
  label?: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'success' | 'amber';
  icon?: React.ReactNode;
  disabled?: boolean;
  compact?: boolean;
  fullWidth?: boolean;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
  testID?: string;
}) {
  const paletteByVariant = {
    primary: {
      bg: theme.accent,
      bgHover: theme.accentHover,
      border: theme.accent,
      text: '#FFFFFF',
    },
    secondary: {
      bg: theme.bgSurface,
      bgHover: theme.bgSurfaceHover,
      border: theme.border,
      text: theme.textPrimary,
    },
    ghost: {
      bg: 'transparent',
      bgHover: theme.bgMuted,
      border: 'transparent',
      text: theme.accentText,
    },
    danger: {
      bg: theme.danger,
      bgHover: '#B91C1C',
      border: theme.danger,
      text: '#FFFFFF',
    },
    success: {
      bg: theme.success,
      bgHover: '#15803D',
      border: theme.success,
      text: '#FFFFFF',
    },
    amber: {
      bg: theme.amberSoft,
      bgHover: theme.amberBorder,
      border: theme.amberBorder,
      text: theme.amberText,
    },
  }[variant];

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel || label}
      accessibilityState={{ disabled }}
      style={({ pressed, hovered, focused }) => [
        styles.btnBase,
        compact ? styles.btnCompact : styles.btnStandard,
        fullWidth && { width: '100%' },
        {
          backgroundColor: hovered ? paletteByVariant.bgHover : paletteByVariant.bg,
          borderColor: focused ? theme.accent : paletteByVariant.border,
          opacity: disabled ? 0.48 : pressed ? 0.92 : 1,
          transform: pressed ? [{ scale: 0.97 }] : undefined,
        },
        Platform.OS === 'web' && ({
          cursor: disabled ? 'not-allowed' : 'pointer',
          outlineStyle: focused ? 'solid' : 'none',
          outlineWidth: focused ? 2 : 0,
          outlineColor: theme.accent,
        } as ViewStyle),
        style,
      ]}
    >
      {icon}
      {label ? (
        <Text
          numberOfLines={1}
          style={[
            styles.btnText,
            compact && { fontSize: 12 },
            { color: paletteByVariant.text },
            textStyle,
          ]}
        >
          {label}
        </Text>
      ) : null}
    </Pressable>
  );
}

export function RNInput({
  theme,
  label,
  leftIcon,
  rightSlot,
  containerStyle,
  inputStyle,
  inputRef,
  ...props
}: TextInputProps & {
  theme: RNThemePalette;
  label?: string;
  leftIcon?: React.ReactNode;
  rightSlot?: React.ReactNode;
  containerStyle?: StyleProp<ViewStyle>;
  inputStyle?: StyleProp<TextStyle>;
  inputRef?: React.Ref<{ focus: () => void; blur: () => void; clear: () => void }>;
}) {
  const [focused, setFocused] = useState(false);

  return (
    <View style={[{ gap: 6 }, containerStyle]}>
      {label ? (
        <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>{label}</Text>
      ) : null}
      <View
        style={[
          styles.inputWrap,
          {
            backgroundColor: theme.bgMuted,
            borderColor: focused ? theme.accent : theme.border,
          },
          Platform.OS === 'web' && focused
            ? ({
                outlineStyle: 'solid',
                outlineWidth: 2,
                outlineColor: 'rgba(234, 88, 12, 0.22)',
              } as ViewStyle)
            : undefined,
        ]}
      >
        {leftIcon ? <View style={styles.inputIcon}>{leftIcon}</View> : null}
        <TextInput
          ref={inputRef}
          {...(props as TextInputProps & { onFocus?: () => void; onBlur?: () => void })}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          placeholderTextColor={props.placeholderTextColor || theme.textMuted}
          style={[
            styles.inputControl,
            props.multiline && styles.inputMultiline,
            { color: theme.textPrimary },
            inputStyle,
          ]}
        />
        {rightSlot}
      </View>
    </View>
  );
}

export interface RNSelectOption {
  value: string;
  label: string;
  subtitle?: string;
}

export function RNSelect({
  theme,
  label,
  value,
  options,
  onValueChange,
  placeholder = 'Select...',
  disabled = false,
  compact = false,
  accessibilityLabel,
  style,
}: {
  theme: RNThemePalette;
  label?: string;
  value: string;
  options: RNSelectOption[];
  onValueChange: (val: string) => void;
  placeholder?: string;
  disabled?: boolean;
  compact?: boolean;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const [open, setOpen] = useState(false);
  const selected = options.find((o) => o.value === value);

  return (
    <View style={[{ gap: 6 }, style]}>
      {label ? (
        <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>{label}</Text>
      ) : null}
      <Pressable
        onPress={() => !disabled && setOpen(true)}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel || label || placeholder}
        style={({ hovered, pressed }) => [
          styles.selectTrigger,
          compact && styles.selectTriggerCompact,
          {
            backgroundColor: hovered ? theme.bgSurfaceHover : theme.bgSurface,
            borderColor: theme.border,
            opacity: disabled ? 0.55 : pressed ? 0.94 : 1,
          },
          Platform.OS === 'web' && ({ cursor: disabled ? 'not-allowed' : 'pointer' } as ViewStyle),
        ]}
      >
        <Text
          numberOfLines={1}
          style={[
            styles.selectValueText,
            compact && { fontSize: 12 },
            { color: selected ? theme.textPrimary : theme.textMuted },
          ]}
        >
          {selected?.label || placeholder}
        </Text>
        <ChevronDown size={15} color={theme.textMuted} />
      </Pressable>

      <Modal
        visible={open}
        transparent
        animationType="fade"
        onRequestClose={() => setOpen(false)}
      >
        <Pressable
          onPress={() => setOpen(false)}
          style={[styles.modalOverlay, { backgroundColor: theme.backdrop }]}
        >
          <Pressable
            onPress={() => undefined}
            style={[
              styles.selectSheet,
              { backgroundColor: theme.bgSurface, borderColor: theme.border },
            ]}
          >
            <View style={[styles.selectHeader, { borderBottomColor: theme.border }]}>
              <Text style={[styles.selectHeaderTitle, { color: theme.textPrimary }]}>
                {accessibilityLabel || label || placeholder}
              </Text>
              <Pressable
                onPress={() => setOpen(false)}
                accessibilityRole="button"
                accessibilityLabel="Close selection"
                style={[styles.closeChip, { borderColor: theme.border }]}
              >
                <X size={16} color={theme.textSecondary} />
              </Pressable>
            </View>
            <ScrollView style={styles.selectList} contentContainerStyle={{ padding: 8, gap: 4 }}>
              {options.map((opt) => {
                const isSelected = opt.value === value;
                return (
                  <Pressable
                    key={opt.value}
                    onPress={() => {
                      onValueChange(opt.value);
                      setOpen(false);
                    }}
                    accessibilityRole="button"
                    accessibilityState={{ selected: isSelected }}
                    style={({ hovered }) => [
                      styles.selectOptionRow,
                      {
                        backgroundColor: isSelected
                          ? theme.accentSoft
                          : hovered
                            ? theme.bgMuted
                            : 'transparent',
                        borderColor: isSelected ? theme.accentBorder : 'transparent',
                      },
                      Platform.OS === 'web' && ({ cursor: 'pointer' } as ViewStyle),
                    ]}
                  >
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text
                        style={[
                          styles.selectOptionLabel,
                          { color: isSelected ? theme.accentText : theme.textPrimary },
                        ]}
                      >
                        {opt.label}
                      </Text>
                      {opt.subtitle ? (
                        <Text style={{ fontSize: 11, color: theme.textMuted, marginTop: 2 }}>
                          {opt.subtitle}
                        </Text>
                      ) : null}
                    </View>
                    {isSelected ? <Check size={16} color={theme.accent} /> : null}
                  </Pressable>
                );
              })}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

export function RNSegmentedControl<T extends string>({
  theme,
  options,
  value,
  onChange,
  accessibilityLabel,
}: {
  theme: RNThemePalette;
  options: { value: T; label: string; count?: number; icon?: React.ReactNode }[];
  value: T;
  onChange: (val: T) => void;
  accessibilityLabel?: string;
}) {
  return (
    <View
      accessibilityRole="tablist"
      accessibilityLabel={accessibilityLabel}
      style={[
        styles.segmentTrack,
        { backgroundColor: theme.bgSurface, borderColor: theme.border },
      ]}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <Pressable
            key={opt.value}
            onPress={() => onChange(opt.value)}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            style={({ hovered, pressed }) => [
              styles.segmentTab,
              {
                backgroundColor: active
                  ? theme.accent
                  : hovered
                    ? theme.bgMuted
                    : 'transparent',
                opacity: pressed ? 0.92 : 1,
              },
              Platform.OS === 'web' && ({ cursor: 'pointer' } as ViewStyle),
            ]}
          >
            {opt.icon}
            <Text
              numberOfLines={1}
              style={[
                styles.segmentLabel,
                { color: active ? '#FFFFFF' : theme.textSecondary },
              ]}
            >
              {opt.label}
              {opt.count !== undefined ? ` (${opt.count})` : ''}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
  },
  btnBase: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    borderWidth: 1,
    borderRadius: 12,
  },
  btnStandard: {
    minHeight: 42,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  btnCompact: {
    minHeight: 36,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  btnText: {
    fontFamily: RN_FONTS.body,
    fontSize: 13,
    fontWeight: '600',
  },
  fieldLabel: {
    fontFamily: RN_FONTS.body,
    fontSize: 12,
    fontWeight: '600',
  },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    minHeight: 42,
    gap: 8,
  },
  inputIcon: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  inputControl: {
    flex: 1,
    minWidth: 0,
    fontFamily: RN_FONTS.body,
    fontSize: 14,
    paddingVertical: 9,
  },
  inputMultiline: {
    minHeight: 74,
    textAlignVertical: 'top',
  },
  selectTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    minHeight: 42,
  },
  selectTriggerCompact: {
    minHeight: 36,
    paddingHorizontal: 10,
    borderRadius: 10,
  },
  selectValueText: {
    flex: 1,
    fontFamily: RN_FONTS.body,
    fontSize: 13,
    fontWeight: '600',
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  selectSheet: {
    width: '100%',
    maxWidth: 420,
    maxHeight: '72%',
    borderRadius: 18,
    borderWidth: 1,
    overflow: 'hidden',
  },
  selectHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  selectHeaderTitle: {
    fontFamily: RN_FONTS.display,
    fontSize: 14,
    fontWeight: '700',
  },
  closeChip: {
    width: 32,
    height: 32,
    borderRadius: 9,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  selectList: {
    maxHeight: 360,
  },
  selectOptionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderRadius: 11,
    borderWidth: 1,
  },
  selectOptionLabel: {
    fontFamily: RN_FONTS.body,
    fontSize: 13,
    fontWeight: '600',
  },
  segmentTrack: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    padding: 4,
    gap: 4,
    borderRadius: 14,
    borderWidth: 1,
  },
  segmentTab: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 12,
    minHeight: 38,
    borderRadius: 10,
  },
  segmentLabel: {
    fontFamily: RN_FONTS.body,
    fontSize: 12,
    fontWeight: '600',
  },
});
