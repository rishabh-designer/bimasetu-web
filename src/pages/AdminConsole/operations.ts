import {
  BookOpenTextIcon,
  ListChecksIcon,
  RadarIcon,
  RefreshCwIcon,
  TicketIcon,
} from '@animateicons/react/lucide';
import { useMemo } from 'react';
import { useApi } from '../../hooks/useApi';
import homeService from '../../services/home';

export function useAdminConsole() {
  const { data, loading } = useApi(() => homeService.adminSummary(), []);
  const stats = useMemo(
    () => [
      { label: 'Accounts', value: data?.accounts ?? 0 },
      { label: 'Open Lines', value: data?.openLines ?? 0 },
      { label: 'Renewals Due (In Progress)', value: data?.renewalsDue ?? 0 },
      { label: 'Open Tickets (In Progress)', value: data?.openTickets ?? 0 },
      { label: 'Open Tasks', value: data?.openTasks ?? 0 },
    ],
    [data],
  );
  const views = [
    {
      label: 'Opportunities',
      desc: 'Every opportunity, every team, by stage',
      path: '/opportunities',
      icon: RadarIcon,
    },
    {
      label: 'Accounts',
      desc: 'Every customer company',
      path: '/accounts',
      icon: BookOpenTextIcon,
    },
    {
      label: 'Tasks',
      desc: 'Every open task',
      path: '/tasks',
      icon: ListChecksIcon,
    },
    {
      label: 'Renewals',
      desc: 'Arrives with post-purchase (phase 4)',
      path: '/admin',
      icon: RefreshCwIcon,
      disabled: true,
    },
    {
      label: 'Tickets',
      desc: 'Arrives with placement and payment (phase 3)',
      path: '/admin',
      icon: TicketIcon,
      disabled: true,
    },
  ];
  const masters = [
    {
      label: 'Users',
      desc: 'People, roles, reporting lines and sign-in links',
      path: '/masters?tab=users',
    },
    {
      label: 'Tasks',
      desc: 'Call tasks, to-dos and call outcomes',
      path: '/masters?tab=rules',
    },
    {
      label: 'RM Allocation',
      desc: 'Post-payment RM by band and region',
      path: '/masters?tab=rmalloc',
    },
    {
      label: 'Working Calendar',
      desc: 'Days, hours, holidays, re-check schedule',
      path: '/masters?tab=calendar',
    },
    {
      label: 'Thresholds',
      desc: 'PRD §15 operational constants',
      path: '/masters?tab=settings',
    },
    {
      label: 'Reference Lists',
      desc: 'Products, insurers, reasons, sources',
      path: '/masters?tab=reference',
    },
    {
      label: 'Lead Assignment',
      desc: 'Groups and value rules for website leads',
      path: '/masters?tab=leadassign',
    },
    {
      label: 'Lead Prioritisation',
      desc: 'Drop-off stages, priorities and raise rules',
      path: '/masters?tab=leadprio',
    },
  ];
  return { data, loading, stats, views, masters };
}
