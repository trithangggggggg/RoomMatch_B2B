import React from 'react';
import {
  Wifi,
  Wind,
  Thermometer,
  Tv,
  Snowflake,
  Layers,
  Car,
  Shield,
  Layout,
  ArrowUpDown,
  Sun,
  Fingerprint,
  Camera,
  Flame,
  WashingMachine,
  Bed,
  Bath,
  Utensils,
  DoorClosed,
  Check,
  type LucideIcon,
} from 'lucide-react';

const ICON_MAP: Record<string, LucideIcon> = {
  Wifi,
  Wind,
  Thermometer,
  Tv,
  Snowflake,
  Layers,
  Car,
  Shield,
  Layout,
  ArrowUpDown,
  Sun,
  Fingerprint,
  Camera,
  Flame,
  WashingMachine,
  Bed,
  Bath,
  Utensils,
  DoorClosed,
  Check,
};

const formatIconName = (str: string): string => {
  if (!str) return 'Check';
  return str
    .split(/[-_]/)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join('');
};

export const AmenityIcon: React.FC<{
  name: string;
  size?: number;
  className?: string;
  style?: React.CSSProperties;
}> = ({ name, size = 16, className = '', style }) => {
  const IconComponent = ICON_MAP[formatIconName(name)] || Check;
  return <IconComponent size={size} className={className} style={style} />;
};
