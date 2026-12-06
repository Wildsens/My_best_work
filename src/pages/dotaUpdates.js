const repository = "SteamTracking/GameTracking-Dota2";
export const updateHistoryUrl = `https://github.com/${repository}/commits/master/`;

export async function fetchUpdatePage({ anchor = "master", page = 1, signal } = {}) {
    const query = new URLSearchParams({ sha: anchor, page: String(page), per_page: "10" });
    const response = await fetch(`https://api.github.com/repos/${repository}/commits?${query}`, { signal });
    if (!response.ok) throw new Error(`GitHub HTTP ${response.status}`);

    const entries = await response.json();
    const updates = [];
    for (const entry of entries) {
        const build = entry.commit?.message?.match(/^(\d+(?:\.\d+)*)\s*\|\s*\d+ files?\s*\|/)?.[1];
        const date = new Date(entry.commit?.committer?.date);
        if (build && /^[0-9a-f]{40}$/.test(entry.sha) && Number.isFinite(date.getTime())) {
            updates.push({ sha: entry.sha, build, date, url: `https://github.com/${repository}/commit/${entry.sha}` });
        }
    }

    return {
        anchor: entries[0]?.sha ?? null,
        updates,
        nextPage: (response.headers.get("link") || "").includes('rel="next"') ? page + 1 : null,
    };
}
