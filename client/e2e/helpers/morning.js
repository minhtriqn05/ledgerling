// The pictures of the app look the same whatever the hour they are taken at: for their pages it is half past nine in the
// morning in Vietnam, today (the Dashboard greets by the hour). The timers keep running, so the animations still end.
export async function setMorning(context) {
  const today = new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);
  await context.clock.setFixedTime(new Date(`${today}T09:30:00+07:00`));
}
