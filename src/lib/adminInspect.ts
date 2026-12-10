import type { AdminTab } from '../components/AdminPanelModal';
import type { InsideMediaCategory } from './insideMedia';

export interface AdminInspectTarget {
  tab: AdminTab;
  label: string;
  day?: number;
  insideSlotId?: string;
  insideCategory?: InsideMediaCategory;
  subTarget?: string;
}

export interface InspectFocusRequest extends AdminInspectTarget {
  seq: number;
}

export function inspectAttrs(
  target: AdminInspectTarget | null | undefined
): Record<string, string | undefined> {
  if (!target) return {};
  return {
    'data-admin-inspect-tab': target.tab,
    'data-admin-inspect-label': target.label,
    ...(typeof target.day === 'number'
      ? { 'data-admin-inspect-day': String(target.day) }
      : {}),
    ...(target.insideSlotId
      ? { 'data-admin-inspect-slot': target.insideSlotId }
      : {}),
    ...(target.insideCategory
      ? { 'data-admin-inspect-category': target.insideCategory }
      : {}),
    ...(target.subTarget ? { 'data-admin-inspect-sub': target.subTarget } : {}),
  };
}

const VALID_TABS = new Set<AdminTab>([
  'birthday',
  'checkpoints',
  'inside',
  'media',
  'preview',
  'activity',
  'share',
  'stickers',
  'desk',
  'inkwell',
  'mailbox',
  'reset',
]);

export function readInspectTargetFromElement(
  el: Element | null
): { element: HTMLElement; target: AdminInspectTarget } | null {
  if (!el) return null;
  if (el.closest('[data-inspect-ignore="true"]')) return null;

  const host = el.closest<HTMLElement>('[data-admin-inspect-tab]');
  if (!host) return null;

  const rawTab = host.getAttribute('data-admin-inspect-tab') as AdminTab | null;
  if (!rawTab || !VALID_TABS.has(rawTab)) return null;

  const label =
    host.getAttribute('data-admin-inspect-label')?.trim() || 'Section';
  const rawDay = host.getAttribute('data-admin-inspect-day');
  const parsedDay = rawDay ? Number(rawDay) : NaN;
  const insideSlotId =
    host.getAttribute('data-admin-inspect-slot')?.trim() || undefined;
  const insideCategory =
    (host.getAttribute('data-admin-inspect-category')?.trim() as
      | InsideMediaCategory
      | undefined) || undefined;
  const subTarget =
    host.getAttribute('data-admin-inspect-sub')?.trim() || undefined;

  return {
    element: host,
    target: {
      tab: rawTab,
      label,
      ...(Number.isInteger(parsedDay) && parsedDay >= 1 && parsedDay <= 12
        ? { day: parsedDay }
        : {}),
      ...(insideSlotId ? { insideSlotId } : {}),
      ...(insideCategory ? { insideCategory } : {}),
      ...(subTarget ? { subTarget } : {}),
    },
  };
}
