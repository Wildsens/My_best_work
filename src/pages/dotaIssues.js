const repository = "ValveSoftware/Dota2-Gameplay";
const repositoryApi = `https://api.github.com/repos/${repository}`;
const repositoryWeb = `https://github.com/${repository}`;
const pageSize = 20;

function githubSearchTerms(query) {
    const label = query.match(/^label:\s*"?([^"]+?)"?$/i)?.[1].trim();
    if (label) return `is:issue label:"${label}"`;

    const words = query.replace(/[:"]/g, " ").trim();
    return `is:issue ${words}`;
}

export function getIssueRequest(query, page) {
    const issueNumber = query.match(/^#?(\d{1,10})$/)?.[1] ||
        query.match(/^https:\/\/github\.com\/ValveSoftware\/Dota2-Gameplay\/issues\/(\d{1,10})(?:\/?[?#].*|\/)?$/i)?.[1];

    if (issueNumber) {
        return {
            type: "issue",
            number: Number(issueNumber),
            url: `${repositoryApi}/issues/${Number(issueNumber)}`,
            githubUrl: `${repositoryWeb}/issues/${Number(issueNumber)}`,
        };
    }

    const pagination = { per_page: pageSize, page };
    if (query) {
        const terms = githubSearchTerms(query);
        const parameters = new URLSearchParams({ q: `repo:${repository} ${terms}`, ...pagination });
        return {
            type: "search",
            url: `https://api.github.com/search/issues?${parameters}`,
            githubUrl: `${repositoryWeb}/issues?${new URLSearchParams({ q: terms })}`,
        };
    }

    const parameters = new URLSearchParams({ state: "all", sort: "created", direction: "desc", ...pagination });
    return { type: "browse", url: `${repositoryApi}/issues?${parameters}`, githubUrl: `${repositoryWeb}/issues` };
}

export async function fetchIssuePage(request, signal) {
    let response;
    try {
        response = await fetch(request.url, { signal });
    } catch (error) {
        if (signal?.aborted) throw error;
        throw new Error("Couldn’t connect to GitHub. Please try again.");
    }
    if (request.type === "issue" && response.status === 404) {
        return { issues: [], hasMore: false, incomplete: false };
    }
    if (!response.ok) {
        if (response.status === 429 || response.headers.get("x-ratelimit-remaining") === "0" ||
            response.headers.has("retry-after")) {
            throw new Error("GitHub’s request limit was reached. Try again later or open the search on GitHub.");
        }
        if (request.type === "search" && response.status === 422) {
            throw new Error("GitHub could not use that query. Try simpler keywords.");
        }
        throw new Error("Couldn’t load reports from GitHub. Please try again.");
    }

    const data = await response.json();
    const results = request.type === "issue" ? [data] :
        request.type === "search" ? data.items : data;
    const issues = results.filter(issue => !issue.pull_request && issue.repository_url === repositoryApi &&
        (request.type !== "issue" || issue.number === request.number));
    return {
        issues,
        hasMore: request.type !== "issue" && Boolean(response.headers.get("link")?.includes('rel="next"')),
        incomplete: request.type === "search" && Boolean(data.incomplete_results),
    };
}
