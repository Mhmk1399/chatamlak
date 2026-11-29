export function supervisorAnswer(value) {
  return Array.isArray(value?.activities) && Array.isArray(value?.performance) ? value : { activities: [], performance: [] };
}

export function supervisorIssue({ activities, performance }, metadata, required) {
  if (!activities.length && !performance.length) return required ? "Add at least one activity or advisor result." : null;
  const allowed = new Set(metadata?.advisors?.map(a => a.id));
  if (activities.some(row => !metadata?.kinds?.some(k => k.value === row.kind) ||
      (!row.actions.length && !row.note?.trim()))) return "Select an action or write a short note for each activity.";
  if (performance.some(row => !allowed.has(row.advisorId)) || activities.some(row => row.advisorIds.some(id => !allowed.has(id))))
    return "An advisor is no longer on this team. Remove that selection to continue.";
  if (performance.some(row => row.listings == null && row.promotions == null && !row.promoted))
    return "Enter a count or mark a promotion for each advisor.";
  return null;
}
