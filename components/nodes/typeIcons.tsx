import { CalendarClock, Gem, Globe2, MapPin, Network, Shapes, Shield, Sparkles, User, type LucideIcon } from 'lucide-react';
import type { EntityType } from '@/lib/schemas/entities';

export const TYPE_ICONS: Record<EntityType, LucideIcon> = {
  world: Globe2,
  location: MapPin,
  character: User,
  magicSystem: Sparkles,
  event: CalendarClock,
  familyTree: Network,
  faction: Shield,
  item: Gem,
  custom: Shapes,
};
