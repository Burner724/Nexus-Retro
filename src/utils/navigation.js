/**
 * Navigation constants keep the shell wiring in one place.
 * Both the sidebar and the command ribbon import from here so labels stay aligned.
 */
import {
  Cpu,
  FolderOpen,
  Gamepad2,
  HardDriveDownload,
  Home,
  LibraryBig,
  MonitorPlay,
  Settings,
  Shield
} from "lucide-react";

export const PAGE_TITLES = {
  home: "Home",
  systems: "Systems",
  library: "Library",
  details: "Game",
  "now-playing": "Now Playing",
  "core-setup": "Core Setup",
  "bios-setup": "BIOS Setup",
  settings: "Settings",
  "controller-setup": "Controller"
};

export const COMMAND_TABS = [
  { id: "home", label: "Home", icon: Home },
  { id: "systems", label: "Systems", icon: Cpu },
  { id: "library", label: "Library", icon: LibraryBig },
  { id: "now-playing", label: "Now Playing", icon: MonitorPlay },
  { id: "core-setup", label: "Core Setup", icon: HardDriveDownload },
  { id: "bios-setup", label: "BIOS Setup", icon: Shield },
  { id: "settings", label: "Settings", icon: Settings },
  { id: "controller-setup", label: "Controller", icon: Gamepad2 }
];

export const SIDEBAR_SECTIONS = [
  {
    label: "Main",
    items: [
      { id: "home", label: "Home", icon: Home },
      { id: "systems", label: "Systems", icon: Cpu },
      { id: "library", label: "Library", icon: LibraryBig },
      { id: "details", label: "Game", icon: FolderOpen }
    ]
  },
  {
    label: "Play",
    items: [{ id: "now-playing", label: "Now Playing", icon: MonitorPlay }]
  },
  {
    label: "Configure",
    items: [
      { id: "core-setup", label: "Core Setup", icon: HardDriveDownload },
      { id: "bios-setup", label: "BIOS Setup", icon: Shield },
      { id: "settings", label: "Settings", icon: Settings },
      { id: "controller-setup", label: "Controller", icon: Gamepad2 }
    ]
  }
];
