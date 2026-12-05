export function calendarSegments(tasks, dayStart, dayEnd) {
  const boundaries = [...new Set(tasks.flatMap(task => [Math.max(dayStart, Date.parse(task.start_at)), Math.min(dayEnd, Date.parse(task.end_at))]))].sort((a, b) => a - b);
  return boundaries.slice(0, -1).map((start, i) => ({ start, end: boundaries[i + 1], tasks: tasks.filter(task => Date.parse(task.start_at) < boundaries[i + 1] && Date.parse(task.end_at) > start) })).filter(segment => segment.tasks.length);
}

