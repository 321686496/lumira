// src/components/layout/nav-icon.tsx
// 导航图标映射：navigation.ts 里只存图标键，这里统一映射为 Phosphor 图标组件。
'use client';

import type { IconWeight } from '@phosphor-icons/react';
import { ChartLineUp } from '@phosphor-icons/react/dist/csr/ChartLineUp';
import { DeviceMobile } from '@phosphor-icons/react/dist/csr/DeviceMobile';
import { Users } from '@phosphor-icons/react/dist/csr/Users';
import { Gift } from '@phosphor-icons/react/dist/csr/Gift';
import { ClipboardText } from '@phosphor-icons/react/dist/csr/ClipboardText';
import { ChatCircleText } from '@phosphor-icons/react/dist/csr/ChatCircleText';
import { SquaresFour } from '@phosphor-icons/react/dist/csr/SquaresFour';
import { MagicWand } from '@phosphor-icons/react/dist/csr/MagicWand';
import { ListChecks } from '@phosphor-icons/react/dist/csr/ListChecks';
import { GridFour } from '@phosphor-icons/react/dist/csr/GridFour';
import { Camera } from '@phosphor-icons/react/dist/csr/Camera';
import { Images } from '@phosphor-icons/react/dist/csr/Images';
import { Megaphone } from '@phosphor-icons/react/dist/csr/Megaphone';
import { Ticket } from '@phosphor-icons/react/dist/csr/Ticket';
import { Brain } from '@phosphor-icons/react/dist/csr/Brain';
import { CloudArrowUp } from '@phosphor-icons/react/dist/csr/CloudArrowUp';
import { Database } from '@phosphor-icons/react/dist/csr/Database';
import { UsersThree } from '@phosphor-icons/react/dist/csr/UsersThree';
import { ImageSquare } from '@phosphor-icons/react/dist/csr/ImageSquare';
import { Briefcase } from '@phosphor-icons/react/dist/csr/Briefcase';
import { GearSix } from '@phosphor-icons/react/dist/csr/GearSix';
import type { Icon } from '@phosphor-icons/react';

const ICON_MAP: Record<string, Icon> = {
  dashboard: ChartLineUp,
  devices: DeviceMobile,
  users: Users,
  gift: Gift,
  clipboard: ClipboardText,
  chat: ChatCircleText,
  templates: SquaresFour,
  wand: MagicWand,
  list: ListChecks,
  grid: GridFour,
  camera: Camera,
  images: Images,
  megaphone: Megaphone,
  ticket: Ticket,
  brain: Brain,
  cloud: CloudArrowUp,
  database: Database,
  groupUsers: UsersThree,
  groupContent: ImageSquare,
  groupTools: Briefcase,
  groupSystem: GearSix,
};

export function NavIcon({
  name,
  size = 18,
  weight = 'regular',
  className,
}: {
  name: string;
  size?: number;
  weight?: IconWeight;
  className?: string;
}) {
  const IconCmp = ICON_MAP[name] ?? ICON_MAP.dashboard;
  return <IconCmp size={size} weight={weight} className={className} aria-hidden />;
}
