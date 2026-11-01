const SLA_STORAGE_KEY = 'ismp.sla-configuration.v1';
export const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
export const ALL_DAYS = [...WEEKDAYS, 'Saturday', 'Sunday'];

export type Holiday = { date: string; name: string };
export type SlaConfiguration = {
  timers: Record<'P1' | 'P2' | 'P3' | 'P4', string>;
  workingDays: string[];
  startTime: string;
  endTime: string;
  timeZone: string;
  holidays: Holiday[];
};

export const DEFAULT_SLA_CONFIGURATION: SlaConfiguration = {
  timers: { P1: '1', P2: '4', P3: '8', P4: '24' },
  workingDays: WEEKDAYS,
  startTime: '08:00',
  endTime: '17:00',
  timeZone: 'Africa/Kampala',
  holidays: [],
};

export const isSlaConfiguration = (value: unknown): value is SlaConfiguration => {
  if (!value || typeof value !== 'object') return false;
  const config = value as Partial<SlaConfiguration>;
  const validTime = (time: unknown): time is string =>
    typeof time === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(time);
  return Boolean(
    config.timers &&
      ['P1', 'P2', 'P3', 'P4'].every(
        (priority) => {
          const timer = config.timers?.[priority as keyof SlaConfiguration['timers']];
          return (
            typeof timer === 'string' &&
            Number.isFinite(Number(timer)) &&
            Number(timer) > 0
          );
        }
      ) &&
      Array.isArray(config.workingDays) &&
      config.workingDays.length > 0 &&
      config.workingDays.every(
        (day) => typeof day === 'string' && ALL_DAYS.includes(day)
      ) &&
      validTime(config.startTime) &&
      validTime(config.endTime) &&
      config.startTime < config.endTime &&
      config.timeZone === 'Africa/Kampala' &&
      Array.isArray(config.holidays) &&
      config.holidays.every(
        (holiday) =>
          holiday &&
          typeof holiday.date === 'string' &&
          /^\d{4}-\d{2}-\d{2}$/.test(holiday.date) &&
          typeof holiday.name === 'string'
      )
  );
};

export const readSlaConfiguration = (): {
  configuration: SlaConfiguration;
  error: string;
} => {
  try {
    const saved = window.localStorage.getItem(SLA_STORAGE_KEY);
    if (!saved) return { configuration: DEFAULT_SLA_CONFIGURATION, error: '' };
    const parsed: unknown = JSON.parse(saved);
    if (!isSlaConfiguration(parsed)) {
      return {
        configuration: DEFAULT_SLA_CONFIGURATION,
        error: 'Saved SLA settings are invalid. Review and save the settings again.',
      };
    }
    return { configuration: parsed, error: '' };
  } catch {
    return {
      configuration: DEFAULT_SLA_CONFIGURATION,
      error: 'Saved SLA settings could not be read. Review and save the settings again.',
    };
  }
};

export function saveSlaConfiguration(configuration: SlaConfiguration): void {
  window.localStorage.setItem(SLA_STORAGE_KEY, JSON.stringify(configuration));
}
