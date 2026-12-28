// A function of Vercel, called by the timetable in vercel.json. A free server on Render falls asleep after a quarter of an hour, and
// a server that sleeps reminds nobody. One request wakes it up; it then looks by itself for what is due (server/src/modules/reminders).
// The hours in vercel.json are UTC: 0:00, 12:00, 13:00 and 14:00 are 7:00, 19:00, 20:00 and 21:00 in Vietnam.

export const config = { maxDuration: 60 }; // waking up takes most of a minute

export async function GET() {
  // It does not matter what the server says, or whether it is still waking up: it has been called
  await fetch(`${process.env.VITE_API_URL}/health`, { signal: AbortSignal.timeout(55_000) }).catch(() => {});
  return new Response(null, { status: 204 });
}
