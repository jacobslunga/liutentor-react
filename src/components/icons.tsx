/* oxlint-disable react/only-export-components -- createIcon returns a React component. */
// Keep app icon names stable and adapt the icon library here.
import {
  IconAlertCircle,
  IconAlertTriangle,
  IconAntennaBars2,
  IconAntennaBars3,
  IconAntennaBars4,
  IconArrowBackUp,
  IconArrowDown,
  IconArrowLeft,
  IconArrowRight,
  IconArrowsShuffle,
  IconArrowUp,
  IconArrowUpRight,
  IconBook,
  IconBook2,
  IconCheck,
  IconChevronDown,
  IconChevronLeft,
  IconChevronRight,
  IconChevronUp,
  IconCircleCheck,
  IconCircleX,
  IconClipboardText,
  IconCopy,
  IconCornerDownLeft,
  IconDeviceDesktop,
  IconDots,
  IconDownload,
  IconDropletHalf2,
  IconEdit,
  IconEye,
  IconEyeOff,
  IconFileText,
  IconFileZip,
  IconFolder,
  IconFolderFilled,
  IconGripVertical,
  IconHelpCircle,
  IconHistory,
  IconInbox,
  IconInfoCircle,
  IconLayoutSidebar,
  IconLoader2,
  IconLogout,
  IconMail,
  IconMessage,
  IconMessageCircle,
  IconMessageDots,
  IconMinus,
  IconMoon,
  IconPalette,
  IconPaperclip,
  IconPencil,
  IconPhoto,
  IconPlus,
  IconPointer,
  IconRefresh,
  IconRotateClockwise,
  IconSearch,
  IconSelector,
  IconSettings,
  IconSun,
  IconTrash,
  IconUpload,
  IconUser,
  IconWorld,
  IconX,
  type TablerIcon,
} from "@tabler/icons-react";
import type { ComponentProps } from "react";

type IconProps = ComponentProps<TablerIcon>;

function createIcon(Glyph: TablerIcon) {
  return function AppIcon(props: IconProps) {
    return <Glyph aria-hidden={true} {...props} />;
  };
}

export type Icon = ReturnType<typeof createIcon>;

export const ArrowBendUpLeftIcon = createIcon(IconArrowBackUp);
export const ArrowClockwiseIcon = createIcon(IconRotateClockwise);
export const ArrowDownIcon = createIcon(IconArrowDown);
export const ArrowElbowDownLeftIcon = createIcon(IconCornerDownLeft);
export const ArrowLeftIcon = createIcon(IconArrowLeft);
export const ArrowRightIcon = createIcon(IconArrowRight);
export const ShuffleIcon = createIcon(IconArrowsShuffle);
export const ArrowUpIcon = createIcon(IconArrowUp);
export const ArrowUpRightIcon = createIcon(IconArrowUpRight);
export const ArrowsClockwiseIcon = createIcon(IconRefresh);
export const BookIcon = createIcon(IconBook2);
export const BookOpenIcon = createIcon(IconBook);
export const CaretDownIcon = createIcon(IconChevronDown);
export const CaretLeftIcon = createIcon(IconChevronLeft);
export const CaretRightIcon = createIcon(IconChevronRight);
export const CaretUpDownIcon = createIcon(IconSelector);
export const CaretUpIcon = createIcon(IconChevronUp);
export const CellSignalHighIcon = createIcon(IconAntennaBars4);
export const CellSignalLowIcon = createIcon(IconAntennaBars2);
export const CellSignalMediumIcon = createIcon(IconAntennaBars3);
export const ChatCircleIcon = createIcon(IconMessageCircle);
export const ChatIcon = createIcon(IconMessageDots);
export const ChatTextIcon = createIcon(IconMessage);
export const CheckCircleIcon = createIcon(IconCircleCheck);
export const CheckIcon = createIcon(IconCheck);
export const CircleNotchIcon = createIcon(IconLoader2);
export const ClockCounterClockwiseIcon = createIcon(IconHistory);
export const CopyIcon = createIcon(IconCopy);
export const CursorIcon = createIcon(IconPointer);
export const DotsSixVerticalIcon = createIcon(IconGripVertical);
export const DotsThreeIcon = createIcon(IconDots);
export const DownloadSimpleIcon = createIcon(IconDownload);
export const DropletIcon = createIcon(IconDropletHalf2);
export const EnvelopeIcon = createIcon(IconMail);
export const ExamIcon = createIcon(IconClipboardText);
export const EyeIcon = createIcon(IconEye);
export const EyeSlashIcon = createIcon(IconEyeOff);
export const FileTextIcon = createIcon(IconFileText);
export const FileZipIcon = createIcon(IconFileZip);
export const FolderIcon = createIcon(IconFolder);
export const FolderFilledIcon = createIcon(IconFolderFilled);
export const GearIcon = createIcon(IconSettings);
export const GlobeIcon = createIcon(IconWorld);
export const ImageIcon = createIcon(IconPhoto);
export const InfoIcon = createIcon(IconInfoCircle);
export const MagnifyingGlassIcon = createIcon(IconSearch);
export const MinusIcon = createIcon(IconMinus);
export const MonitorIcon = createIcon(IconDeviceDesktop);
export const MoonIcon = createIcon(IconMoon);
export const NotePencilIcon = createIcon(IconEdit);
export const PaletteIcon = createIcon(IconPalette);
export const PaperclipIcon = createIcon(IconPaperclip);
export const PencilSimpleIcon = createIcon(IconPencil);
export const PlusIcon = createIcon(IconPlus);
export const QuestionIcon = createIcon(IconHelpCircle);
export const SidebarSimpleIcon = createIcon(IconLayoutSidebar);
export const SignOutIcon = createIcon(IconLogout);
export const SunIcon = createIcon(IconSun);
export const TrashIcon = createIcon(IconTrash);
export const TrayIcon = createIcon(IconInbox);
export const UploadSimpleIcon = createIcon(IconUpload);
export const UserIcon = createIcon(IconUser);
export const WarningCircleIcon = createIcon(IconAlertCircle);
export const WarningIcon = createIcon(IconAlertTriangle);
export const XCircleIcon = createIcon(IconCircleX);
export const XIcon = createIcon(IconX);
