export const formatSlaCountdown = (deadlineMs, nowMs = Date.now()) => {
  const deadline = Number(deadlineMs);
  if (!Number.isFinite(deadline) || deadline <= 0) return 'No deadline';

  const difference = deadline - nowMs;
  const minutes = Math.floor(Math.abs(difference) / 60000);
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  const remainingMinutes = minutes % 60;
  const parts = [];
  if (days) parts.push(`${days}d`);
  if (hours || days) parts.push(`${hours}h`);
  if (!days) parts.push(`${remainingMinutes}m`);
  return difference < 0
    ? `Overdue by ${parts.join(' ')}`
    : `${parts.join(' ')} remaining`;
};
