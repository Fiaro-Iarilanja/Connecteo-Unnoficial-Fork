// Type declarations for modules without types

declare module 'expo-router' {
  export * from 'expo-router/build/index';
    export { Href, Link, Redirect, router, Stack, Tabs, useLocalSearchParams, useRouter, useSegments } from 'expo-router/build/index';
}

declare module 'expo-router/ui' {
  export * from 'expo-router/ui';
    export { TabList, TabListProps, Tabs, TabSlot, TabTrigger, TabTriggerSlotProps } from 'expo-router/ui';
}

declare module '@expo/vector-icons' {
  import { FC } from 'react';
    import { ColorValue, TextProps } from 'react-native';

  export interface IconProps extends TextProps {
    name: string | number;
    size?: number;
    color?: ColorValue;
  }

  export interface IconComponent extends FC<IconProps> {
    glyphMap: Record<string, number>;
  }

  export const Ionicons: IconComponent;
  export const MaterialIcons: IconComponent;
  export const MaterialCommunityIcons: IconComponent;
  export const FontAwesome: IconComponent;
  export const FontAwesome5: IconComponent;
  export const Entypo: IconComponent;
  export const EvilIcons: IconComponent;
  export const Foundation: IconComponent;
  export const Octicons: IconComponent;
  export const SimpleLineIcons: IconComponent;
  export const Zocial: IconComponent;

  export const glyphMaps: Record<string, Record<string, number>>;
}

declare module '@maplibre/maplibre-react-native' {
  import { ComponentType } from 'react';
    import { ViewProps } from 'react-native';

  export interface MapProps extends ViewProps {
    style?: any;
    mapStyle?: string;
    onRegionWillChange?: () => void;
    logo?: boolean;
    attribution?: boolean;
    ref?: any;
  }

  export interface CameraProps {
    ref?: any;
  }

  export interface MarkerProps {
    id: string;
    lngLat: [number, number];
    onPress?: () => void;
    children?: React.ReactNode;
  }

  export const Map: ComponentType<MapProps>;
  export const Camera: ComponentType<CameraProps>;
  export const Marker: ComponentType<MarkerProps>;
}

declare module '*.module.css' {
  const classes: Record<string, string>;
  export default classes;
}

declare module '@/global.css' {
  const content: string;
  export default content;
}