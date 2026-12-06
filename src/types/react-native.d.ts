declare module 'react-native' {
  import type * as React from 'react';

  export type DimensionValue = number | `${number}%` | 'auto';

  export interface ViewStyle {
    flex?: number;
    flexGrow?: number;
    flexShrink?: number;
    flexBasis?: DimensionValue;
    flexDirection?: 'row' | 'column' | 'row-reverse' | 'column-reverse';
    flexWrap?: 'wrap' | 'nowrap' | 'wrap-reverse';
    justifyContent?:
      | 'flex-start'
      | 'flex-end'
      | 'center'
      | 'space-between'
      | 'space-around'
      | 'space-evenly';
    alignItems?: 'flex-start' | 'flex-end' | 'center' | 'stretch' | 'baseline';
    alignSelf?: 'auto' | 'flex-start' | 'flex-end' | 'center' | 'stretch' | 'baseline';
    gap?: number;
    rowGap?: number;
    columnGap?: number;
    position?: 'relative' | 'absolute' | 'fixed' | 'sticky';
    top?: DimensionValue;
    right?: DimensionValue;
    bottom?: DimensionValue;
    left?: DimensionValue;
    zIndex?: number;
    width?: DimensionValue;
    height?: DimensionValue;
    minWidth?: DimensionValue;
    maxWidth?: DimensionValue;
    minHeight?: DimensionValue;
    maxHeight?: DimensionValue;
    padding?: DimensionValue;
    paddingHorizontal?: DimensionValue;
    paddingVertical?: DimensionValue;
    paddingTop?: DimensionValue;
    paddingRight?: DimensionValue;
    paddingBottom?: DimensionValue;
    paddingLeft?: DimensionValue;
    margin?: DimensionValue;
    marginHorizontal?: DimensionValue;
    marginVertical?: DimensionValue;
    marginTop?: DimensionValue;
    marginRight?: DimensionValue;
    marginBottom?: DimensionValue;
    marginLeft?: DimensionValue;
    backgroundColor?: string;
    borderWidth?: number;
    borderTopWidth?: number;
    borderRightWidth?: number;
    borderBottomWidth?: number;
    borderLeftWidth?: number;
    borderColor?: string;
    borderTopColor?: string;
    borderRightColor?: string;
    borderBottomColor?: string;
    borderLeftColor?: string;
    borderStyle?: 'solid' | 'dotted' | 'dashed';
    borderRadius?: number;
    borderTopLeftRadius?: number;
    borderTopRightRadius?: number;
    borderBottomLeftRadius?: number;
    borderBottomRightRadius?: number;
    opacity?: number;
    overflow?: 'visible' | 'hidden' | 'scroll';
    overflowX?: 'visible' | 'hidden' | 'scroll' | 'auto';
    overflowY?: 'visible' | 'hidden' | 'scroll' | 'auto';
    shadowColor?: string;
    shadowOffset?: { width: number; height: number };
    shadowOpacity?: number;
    shadowRadius?: number;
    elevation?: number;
    transform?: Array<Record<string, number | string>>;
    cursor?: string;
    boxShadow?: string;
    backdropFilter?: string;
    transitionProperty?: string;
    transitionDuration?: string;
    outlineStyle?: string;
    outlineWidth?: number;
    outlineColor?: string;
    userSelect?: 'auto' | 'none' | 'text';
  }

  export interface TextStyle extends ViewStyle {
    color?: string;
    fontFamily?: string;
    fontSize?: number;
    fontWeight?: 'normal' | 'bold' | '400' | '500' | '600' | '700' | '800';
    fontStyle?: 'normal' | 'italic';
    lineHeight?: number;
    letterSpacing?: number;
    textAlign?: 'auto' | 'left' | 'right' | 'center' | 'justify';
    textAlignVertical?: 'auto' | 'top' | 'bottom' | 'center';
    textDecorationLine?: 'none' | 'underline' | 'line-through' | 'underline line-through';
    textTransform?: 'none' | 'capitalize' | 'uppercase' | 'lowercase';
    fontVariant?: Array<'tabular-nums' | 'small-caps'>;
  }

  export type StyleProp<T> = T | T[] | false | null | undefined | ReadonlyArray<StyleProp<T>>;

  export interface PressableStateCallbackType {
    pressed: boolean;
    hovered?: boolean;
    focused?: boolean;
  }

  export interface ViewProps {
    children?: React.ReactNode;
    style?: StyleProp<ViewStyle>;
    testID?: string;
    nativeID?: string;
    accessibilityRole?: string;
    accessibilityLabel?: string;
    accessibilityState?: Record<string, boolean | undefined>;
    pointerEvents?: 'auto' | 'none' | 'box-none' | 'box-only';
    onLayout?: (event: { nativeEvent: { layout: { width: number; height: number; x: number; y: number } } }) => void;
    tabIndex?: number;
    className?: string;
  }

  export interface TextProps {
    children?: React.ReactNode;
    style?: StyleProp<TextStyle>;
    numberOfLines?: number;
    ellipsizeMode?: 'head' | 'middle' | 'tail' | 'clip';
    selectable?: boolean;
    accessibilityRole?: string;
    accessibilityLabel?: string;
    testID?: string;
    className?: string;
  }

  export interface PressableProps {
    children?: React.ReactNode | ((state: PressableStateCallbackType) => React.ReactNode);
    style?: StyleProp<ViewStyle> | ((state: PressableStateCallbackType) => StyleProp<ViewStyle>);
    onPress?: (event?: unknown) => void;
    onHoverIn?: (event?: unknown) => void;
    onHoverOut?: (event?: unknown) => void;
    disabled?: boolean;
    hitSlop?: number | { top?: number; bottom?: number; left?: number; right?: number };
    accessibilityRole?: string;
    accessibilityLabel?: string;
    accessibilityState?: Record<string, boolean | undefined>;
    testID?: string;
    title?: string;
  }

  export interface ScrollViewProps extends ViewProps {
    horizontal?: boolean;
    showsHorizontalScrollIndicator?: boolean;
    showsVerticalScrollIndicator?: boolean;
    contentContainerStyle?: StyleProp<ViewStyle>;
    keyboardShouldPersistTaps?: 'always' | 'never' | 'handled';
  }

  export interface TextInputProps {
    value?: string;
    defaultValue?: string;
    onChangeText?: (text: string) => void;
    onSubmitEditing?: () => void;
    placeholder?: string;
    placeholderTextColor?: string;
    multiline?: boolean;
    numberOfLines?: number;
    keyboardType?: 'default' | 'numeric' | 'email-address' | 'phone-pad' | 'decimal-pad';
    autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
    autoCorrect?: boolean;
    editable?: boolean;
    secureTextEntry?: boolean;
    style?: StyleProp<TextStyle>;
    accessibilityLabel?: string;
    testID?: string;
    nativeID?: string;
    inputMode?: 'none' | 'text' | 'decimal' | 'numeric' | 'tel' | 'search' | 'email' | 'url';
    returnKeyType?: 'done' | 'go' | 'next' | 'search' | 'send';
    onFocus?: () => void;
    onBlur?: () => void;
  }

  export interface FlatListProps<ItemT> {
    data: ReadonlyArray<ItemT> | null | undefined;
    renderItem: (info: { item: ItemT; index: number }) => React.ReactElement | null;
    keyExtractor?: (item: ItemT, index: number) => string;
    numColumns?: number;
    columnWrapperStyle?: StyleProp<ViewStyle>;
    contentContainerStyle?: StyleProp<ViewStyle>;
    ListEmptyComponent?: React.ReactElement | React.ComponentType | null;
    ListHeaderComponent?: React.ReactElement | React.ComponentType | null;
    ItemSeparatorComponent?: React.ComponentType | null;
    style?: StyleProp<ViewStyle>;
    scrollEnabled?: boolean;
  }

  export interface ModalProps {
    visible?: boolean;
    transparent?: boolean;
    animationType?: 'none' | 'slide' | 'fade';
    onRequestClose?: () => void;
    children?: React.ReactNode;
  }

  export interface SwitchProps {
    value?: boolean;
    onValueChange?: (value: boolean) => void;
    disabled?: boolean;
    trackColor?: { false?: string; true?: string };
    thumbColor?: string;
    accessibilityLabel?: string;
    style?: StyleProp<ViewStyle>;
  }

  export interface TextInputHandle {
    focus: () => void;
    blur: () => void;
    clear: () => void;
  }

  export interface ScrollViewHandle {
    scrollTo: (options: { x?: number; y?: number; animated?: boolean }) => void;
  }

  export const View: React.ComponentType<ViewProps>;
  export const SafeAreaView: React.ComponentType<ViewProps>;
  export const Text: React.ComponentType<TextProps>;
  export const Pressable: React.ComponentType<PressableProps>;
  export const TouchableOpacity: React.ComponentType<PressableProps & { activeOpacity?: number }>;
  export const ScrollView: React.ForwardRefExoticComponent<
    ScrollViewProps & React.RefAttributes<ScrollViewHandle>
  >;
  export const TextInput: React.ForwardRefExoticComponent<
    TextInputProps & React.RefAttributes<TextInputHandle>
  >;
  export function FlatList<ItemT>(props: FlatListProps<ItemT>): React.ReactElement;
  export const Modal: React.ComponentType<ModalProps>;
  export const Switch: React.ComponentType<SwitchProps>;
  export const ActivityIndicator: React.ComponentType<{ size?: 'small' | 'large' | number; color?: string }>;
  export const StatusBar: React.ComponentType<{ barStyle?: 'default' | 'light-content' | 'dark-content' }>;

  export const Platform: {
    OS: 'web' | 'ios' | 'android' | 'windows' | 'macos';
    select: <T>(specifics: { web?: T; ios?: T; android?: T; default?: T }) => T;
  };

  export const StyleSheet: {
    create: <T extends Record<string, ViewStyle | TextStyle>>(styles: T) => T;
    flatten: <T>(style: StyleProp<T>) => T;
    hairlineWidth: number;
  };

  export function useWindowDimensions(): { width: number; height: number; scale: number; fontScale: number };

  export const Linking: {
    openURL: (url: string) => Promise<void>;
    canOpenURL: (url: string) => Promise<boolean>;
  };

  export const Share: {
    share: (content: { title?: string; message: string; url?: string }) => Promise<{ action: string }>;
  };

  export const Alert: {
    alert: (title: string, message?: string) => void;
  };

  export const AppRegistry: {
    registerComponent: (appKey: string, getComponentFunc: () => React.ComponentType) => void;
    runApplication: (appKey: string, appParameters: { rootTag: HTMLElement | null }) => void;
  };

  export const AccessibilityInfo: {
    isReduceMotionEnabled: () => Promise<boolean>;
  };

  export interface AnimatedCompositeAnimation {
    start: (cb?: (result: { finished: boolean }) => void) => void;
    stop: () => void;
  }

  export const Easing: {
    linear: (value: number) => number;
    ease: (value: number) => number;
    inOut: (easing: (value: number) => number) => (value: number) => number;
    out: (easing: (value: number) => number) => (value: number) => number;
  };

  export const Animated: {
    Value: new (value: number) => {
      interpolate: (config: { inputRange: number[]; outputRange: (string | number)[] }) => unknown;
      setValue: (value: number) => void;
    };
    timing: (
      value: unknown,
      config: {
        toValue: number;
        duration?: number;
        delay?: number;
        easing?: (value: number) => number;
        useNativeDriver?: boolean;
      },
    ) => AnimatedCompositeAnimation;
    spring: (
      value: unknown,
      config: { toValue: number; tension?: number; friction?: number; useNativeDriver?: boolean },
    ) => AnimatedCompositeAnimation;
    loop: (animation: AnimatedCompositeAnimation) => AnimatedCompositeAnimation;
    sequence: (animations: AnimatedCompositeAnimation[]) => AnimatedCompositeAnimation;
    parallel: (animations: AnimatedCompositeAnimation[]) => AnimatedCompositeAnimation;
    View: React.ComponentType<ViewProps & { style?: unknown }>;
    Text: React.ComponentType<TextProps & { style?: unknown }>;
  };
}
