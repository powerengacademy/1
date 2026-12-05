/**
 * @module components/ui
 * Base, accessible design-system primitives encoding the prototype's
 * "academy meets instrument panel" aesthetic. Phase 1 shipped the foundation set;
 * Phase 2 (module A) adds the Radix-backed interactive primitives + the supporting
 * domain components below, all built on the same tokens + patterns. Every primitive
 * the feature modules consume is re-exported here.
 */

/* ---- Phase-1 foundation primitives ---- */
export { GaugeDial, type GaugeDialProps } from './gauge-dial';
export { Button, buttonVariants, type ButtonProps } from './button';
export {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  cardVariants,
  type CardProps,
} from './card';
export { Badge, badgeVariants, type BadgeProps } from './badge';
export { ProgressBar, type ProgressBarProps } from './progress-bar';
export { ProgressRing, type ProgressRingProps } from './progress-ring';
export { Stat, type StatProps } from './stat';
export { Eyebrow, type EyebrowProps } from './eyebrow';
export { Callout, calloutVariants, type CalloutProps } from './callout';
export { Skeleton } from './skeleton';
export { Input, type InputProps } from './input';
export {
  LoadingState,
  EmptyState,
  ErrorState,
  type LoadingStateProps,
  type EmptyStateProps,
  type ErrorStateProps,
} from './state';

/* ---- Phase-2 Radix-backed primitives ---- */
export {
  Dialog,
  DialogTrigger,
  DialogClose,
  DialogPortal,
  DialogOverlay,
  DialogContent,
  DialogHeader,
  DialogFooter,
  DialogTitle,
  DialogDescription,
  Sheet,
  SheetTrigger,
  SheetClose,
  SheetContent,
  type DialogContentProps,
} from './dialog';
export { Tabs, TabsList, TabsTrigger, TabsContent } from './tabs';
export { Accordion, AccordionItem, AccordionTrigger, AccordionContent } from './accordion';
export { TooltipProvider, Tooltip, TooltipTrigger, TooltipContent } from './tooltip';
export {
  Select,
  SelectGroup,
  SelectValue,
  SelectTrigger,
  SelectContent,
  SelectItem,
  SelectLabel,
  SelectSeparator,
} from './select';
export {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuGroup,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuCheckboxItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from './dropdown-menu';
export { Avatar, AvatarImage, AvatarFallback } from './avatar';
export {
  Popover,
  PopoverTrigger,
  PopoverAnchor,
  PopoverClose,
  PopoverContent,
} from './popover';
export { Toaster, toast } from './toast';

/* ---- Phase-2 supporting domain primitives ---- */
export {
  OptionButton,
  OptionGroup,
  optionButtonVariants,
  type OptionButtonProps,
} from './option-button';
export { SuggestionChip, ChipRow, type SuggestionChipProps } from './chip';
export { Breadcrumb, type BreadcrumbProps, type BreadcrumbItem } from './breadcrumb';
export { ChatBubble, TypingIndicator, type ChatBubbleProps } from './chat';
export { SectionHeading, type SectionHeadingProps } from './section-heading';
export { Container, type ContainerProps } from './container';

/* ---- Brand V3 "Hi-Vis" signature primitives ---- */
export { Nameplate, type NameplateProps } from './nameplate';
export { PipeBand, type PipeBandProps } from './pipe-band';
export { HazardStripe, type HazardStripeProps } from './hazard-stripe';

/* ---- V2 shared motion language (the "animated" layer) ---- */
export {
  useReducedMotionSafe,
  reduce,
  EASE,
  DURATION,
  STAGGER,
  SPRING,
  INSTANT,
  tapPress,
  pressTap,
  liftHover,
  optionSelect,
  feedback,
  checkDraw,
  pageTransition,
  chunkTransition,
  listContainer,
  listItem,
  gaugeSpring,
  milestonePop,
  navIndicator,
  NAV_INDICATOR_LAYOUT_ID,
  type Bezier,
} from './motion';
export { useCountUp } from '@/lib/motion/use-count-up';
