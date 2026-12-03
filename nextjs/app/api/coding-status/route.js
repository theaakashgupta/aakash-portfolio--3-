// Live "what am I using today" status for the hero. All data is real and public:
//  - GitHub public events (no key needed)
//  - LeetCode public profile (no key needed)
//  - WakaTime editor/time, only if WAKATIME_API_KEY is set (never sent to the browser)
// Claude usage has no public API, so it is not tracked.
export const dynamic = 'force-dynamic';

const GH_USER = 'theaakashgupta';
const LC_USER = 'Q7vpBn0k5Y';
const ACTIVE_WINDOW_S = 15 * 60;
const now = () => Date.now() / 1000;
const sameDayIST = (sec) => {
  const f = (t) => new Date(t * 1000 + 5.5 * 3600 * 1000).toISOString().slice(0, 10);
  return f(sec) === f(now());
};

async function github() {
  try {
    const r = await fetch(`https://api.github.com/users/${GH_USER}/events/public?per_page=50`, {
      headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'portfolio-status' },
      cache: 'no-store',
    });
    if (!r.ok) return null;
    const ev = await r.json();
    const times = ev.map((e) => Date.parse(e.created_at) / 1000);
    const commitsToday = ev.reduce(
      (n, e, i) =>
        e.type === 'PushEvent' && sameDayIST(times[i])
          ? n + ((e.payload && e.payload.commits && e.payload.commits.length) || 0)
          : n,
      0
    );
    return { last: times[0] || null, commitsToday };
  } catch {
    return null;
  }
}

async function leetcode() {
  try {
    const query = `query($u:String!){matchedUser(username:$u){submitStats:submitStatsGlobal{acSubmissionNum{difficulty count}}} recentAcSubmissionList(username:$u,limit:20){timestamp}}`;
    const r = await fetch('https://leetcode.com/graphql', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Referer: 'https://leetcode.com' },
      body: JSON.stringify({ query, variables: { u: LC_USER } }),
      cache: 'no-store',
    });
    if (!r.ok) return null;
    const d = (await r.json()).data;
    const all = d.matchedUser.submitStats.acSubmissionNum.find((x) => x.difficulty === 'All');
    const subs = (d.recentAcSubmissionList || []).map((s) => Number(s.timestamp));
    return {
      solved: all ? all.count : null,
      solvedToday: subs.filter(sameDayIST).length,
      last: subs[0] || null,
    };
  } catch {
    return null;
  }
}

async function wakatime() {
  const key = process.env.WAKATIME_API_KEY;
  if (!key) return null;
  const base = 'https://wakatime.com/api/v1/users/current';
  const headers = { Authorization: `Basic ${Buffer.from(key).toString('base64')}` };
  try {
    const date = new Date().toISOString().slice(0, 10);
    const [hb, bar, ua] = await Promise.all([
      fetch(`${base}/heartbeats?date=${date}`, { headers, cache: 'no-store' }).then((r) => r.json()),
      fetch(`${base}/status_bar/today`, { headers, cache: 'no-store' }).then((r) => r.json()),
      fetch(`${base}/user_agents`, { headers, cache: 'no-store' }).then((r) => r.json()),
    ]);
    const beats = Array.isArray(hb.data) ? hb.data : [];
    const last = beats[beats.length - 1];
    const active = !!last && now() - last.time < ACTIVE_WINDOW_S;
    const agent = (ua.data || []).find((a) => a.id === (last && last.user_agent_id));
    return {
      active,
      editor: active && agent ? agent.editor : null,
      today: bar.data && bar.data.grand_total ? bar.data.grand_total.text : null,
    };
  } catch {
    return null;
  }
}

export async function GET() {
  const [gh, lc, wk] = await Promise.all([github(), leetcode(), wakatime()]);
  let activeIn = null;
  if (wk && wk.active) activeIn = wk.editor || 'your IDE';
  else {
    const g = gh && gh.last ? gh.last : 0;
    const l = lc && lc.last ? lc.last : 0;
    if (Math.max(g, l) && now() - Math.max(g, l) < ACTIVE_WINDOW_S) activeIn = l > g ? 'LeetCode' : 'GitHub';
  }
  return Response.json({
    active: !!activeIn,
    editor: activeIn,
    today: wk && wk.today,
    github: gh && { commitsToday: gh.commitsToday },
    leetcode: lc && { solved: lc.solved, solvedToday: lc.solvedToday },
    wakatime: !!wk,
  });
}
