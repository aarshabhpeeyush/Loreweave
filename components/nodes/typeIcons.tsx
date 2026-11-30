import {
  CalendarClock,
  Gem,
  Globe2,
  Map as MapIcon,
  MapPin,
  Network,
  PawPrint,
  Shapes,
  Shield,
  Sparkles,
  User,
  UtensilsCrossed,
  type LucideIcon,
} from 'lucide-react';
import type { EntityType } from '@/lib/schemas/entities';

export const TYPE_ICONS: Record<EntityType, LucideIcon> = {
  world: Globe2,
  location: MapPin,
  character: User,
  species: PawPrint,
  magicSystem: Sparkles,
  event: CalendarClock,
  familyTree: Network,
  faction: Shield,
  item: Gem,
  food: UtensilsCrossed,
  map: MapIcon,
  custom: Shapes,
};
