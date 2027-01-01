import { t, language, formatText } from '../i18n';

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import ReactMarkdown from "react-markdown";
import { ProjectLayout } from "../SiteChrome";
import { fetchIssuePage, getIssueRequest } from "./dotaIssues";
import DotaUpdateHistory from "./DotaUpdateHistory";
import "./info-doter.css";

const telegram = globalThis.window?.Telegram?.WebApp;
const isTelegram = Boolean(telegram?.initData || (telegram?.platform && telegram.platform !== "unknown"));

function openGitHubLink(event, url) {
    if (isTelegram && telegram.openLink && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) {
        event.preventDefault();
        telegram.openLink(url);
    }
}

function getImages(body = "") {
    const markdown = [
        ...body.matchAll(/!\[[^\]]*\]\((https?:\/\/[^\s)]+)\)/g)
    ].map(match => match[1]);

    const html = [
        ...body.matchAll(/<img\b[^>]*src=["'](https?:\/\/[^"']+)["']/gi)
    ].map(match => match[1]);

    return [...new Set([...markdown, ...html])];
}

function IssueCard({ issue }) {
    const [expanded, setExpanded] = useState(false);

    const description = issue.body || t("No description provided.");
    const images = getImages(description);
    const text = description
        .replace(/<img\b[^>]*>|!\[[^\]]*\]\([^)]+\)/gi, "")
        .replace(/^#{1,6}\s+.*$/gm, "")
        .replace(/\s+/g, " ").trim();
    return (
        <article className={expanded ? "issue-card issue-card--expanded" : "issue-card"}>

            <div className="issue-header">
                <span className={`issue-status ${issue.state}`}>
                    ● {t(issue.state.toUpperCase())}
                </span>

                <span className="issue-number">
                    #{issue.number}
                </span>
            </div>

            <h2>{issue.title}</h2>
            {!expanded && images.length > 0 && (
                <button className="issue-image-preview" onClick={() => setExpanded(true)}
                    aria-label={t("Show attachments for") + ' ' + issue.title}>
                    <img src={images[0]} alt="" loading="lazy" />
                    {images.length > 1 && <span className="issue-image-count">+{images.length - 1}</span>}
                </button>
            )}
            <div className={`issue-description ${expanded ? "expanded" : ""}`}>
                {expanded ? (
                    <>
                        <ReactMarkdown skipHtml components={{ img: () => null }}>
                            {description}
                        </ReactMarkdown>
                        {images.map(url => <img className="attachment" key={url} src={url}
                            alt={t("Screenshot attached to the issue")} loading="lazy" />)}
                    </>
                ) : (
                    <p>{text.length > 180 ? text.slice(0, 180).trimEnd() + "…" : text || (images.length ? t("See attached screenshots.") : t("See full report."))}</p>
                )}
            </div>

            <div className="issue-labels">
                {issue.labels.map(label => (
                    <span key={label.id}>
                        {label.name}
                    </span>
                ))}
            </div>

            <div className="issue-meta">
                <span>💬 {issue.comments}</span>

                <span>
                    {new Date(issue.created_at).toLocaleDateString(language())}
                </span>
            </div>

            <div className="issue-actions">
                <button
                    className="issue-info-btn"
                    aria-expanded={expanded}
                    onClick={() => setExpanded(!expanded)}
                >
                    {expanded ? t("Hide info") : t("Full info")}
                </button>

                <a href={issue.html_url} target="_blank" rel="noopener noreferrer"
                    className="issue-original-btn"
                    onClick={event => openGitHubLink(event, issue.html_url)}
                >
                    {t("View on GitHub")}
                </a>
            </div>

        </article>
    );
}

function IssueGrid({ issues }) {
    const gridRef = useRef(null);

    useLayoutEffect(() => {
        if (typeof ResizeObserver === "undefined") return;

        const grid = gridRef.current;
        const cards = Array.from(grid.children);
        let frame;

        function layout() {
            const style = getComputedStyle(grid);
            const columns = Number(style.getPropertyValue("--issue-columns"));
            if (columns < 2 || cards.length === 0) {
                grid.classList.remove("issues-grid--packed");
                grid.style.removeProperty("height");
                return;
            }

            grid.classList.add("issues-grid--packed");
            const gap = Number.parseFloat(style.columnGap);
            const step = (grid.clientWidth + gap) / columns;
            const heights = cards.map(card => card.getBoundingClientRect().height);
            const nextTop = Array(columns).fill(0);

            cards.forEach((card, index) => {
                const column = nextTop.indexOf(Math.min(...nextTop));
                card.style.setProperty("--issue-left", `${column * step}px`);
                card.style.setProperty("--issue-top", `${nextTop[column]}px`);
                nextTop[column] += heights[index] + gap;
            });
            grid.style.height = `${Math.max(...nextTop) - gap}px`;
        }

        layout();
        const observer = new ResizeObserver(() => {
            cancelAnimationFrame(frame);
            frame = requestAnimationFrame(layout);
        });
        observer.observe(grid);
        cards.forEach(card => observer.observe(card));

        return () => {
            observer.disconnect();
            cancelAnimationFrame(frame);
        };
    }, [issues]);

    return (
        <div className="issues-grid" ref={gridRef}>
            {issues.map(issue => <IssueCard key={issue.id} issue={issue} />)}
        </div>
    );
}

function IssueFeed({ query = "", hidden = false }) {
    const [issues, setIssues] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [incomplete, setIncomplete] = useState(false);
    const [page, setPage] = useState(1);
    const [attempt, setAttempt] = useState(0);
    const [hasMore, setHasMore] = useState(false);

    const request = getIssueRequest(query, page);

    useEffect(() => {
        const controller = new AbortController();

        async function loadIssues() {
            setLoading(true);
            setError("");

            try {
                const data = await fetchIssuePage(getIssueRequest(query, page), controller.signal);
                if (controller.signal.aborted) return;
                setHasMore(data.hasMore);
                setIncomplete(data.incomplete);
                setIssues(previous => {
                    const combined = [
                        ...(page === 1 ? [] : previous),
                        ...data.issues
                    ];
                    return [...new Map(combined.map(issue => [issue.id, issue])).values()];
                });
            } catch (failure) {
                if (!controller.signal.aborted) setError(failure.message);
            } finally {
                if (!controller.signal.aborted) setLoading(false);
            }
        }

        loadIssues();

        return () => controller.abort();
    }, [query, page, attempt]);

    const single = request.type === "issue";
    const noReports = single
        ? `${t("Report #")}${request.number} ${t("wasn't found.")}`
        : query ? t("No matching reports.") : t("No reports on this page.");

    return (
        <div hidden={hidden} className={single ? "issue-feed--single" : undefined}>
            {loading && <p className="issues-message" role="status">{t("Loading reports…")}</p>}
            {error && (
                <div className="issues-message" role="status">
                    <p>{t(error)}</p>
                    <button type="button" className="issues-load-more" onClick={() => setAttempt(value => value + 1)}>{t("Retry")}</button>
                    {" "}<a href={request.githubUrl} target="_blank" rel="noopener noreferrer">{t("Open on GitHub")}</a>
                </div>
            )}
            {!loading && !error && incomplete && (
                <p className="issues-message" role="status">{t("GitHub returned partial results.")} <a href={request.githubUrl} target="_blank" rel="noopener noreferrer">{t("Continue on GitHub")}</a></p>
            )}
            {!loading && !error && !incomplete && !issues.length && (
                <p className="issues-message" role="status">{noReports}</p>
            )}
            {!loading && !error && !incomplete && query && issues.length > 0 && (
                <p className="sr-only" role="status">{formatText("Report count",{count:issues.length})}</p>
            )}
            {issues.length > 0 && <IssueGrid issues={issues} />}
            {!loading && !error && hasMore && (
                <button type="button" className="issues-load-more" onClick={() => setPage(page + 1)}>{t("Load more")}</button>
            )}
        </div>
    );
}

export default function Issues() {
    const [params, setParams] = useSearchParams();
    const query = (params.get("q") || "").trim().slice(0,160);
    const [input, setInput] = useState(query);
    useEffect(()=>{ setInput(query); },[query]);
    function setQuery(value) {
        const next = new URLSearchParams(params);
        if (value) next.set("q",value);
        else next.delete("q");
        setParams(next);
    }

    useEffect(() => {
        if (isTelegram) {
            telegram.ready();
            telegram.expand();
            if (telegram.isVersionAtLeast?.("6.1")) telegram.setBackgroundColor("#350b13");
            if (telegram.isVersionAtLeast?.("6.9")) telegram.setHeaderColor("#350b13");
        }
    }, []);

    function submitSearch(event) {
        event.preventDefault();
        setQuery(input.trim());
    }

    function clearSearch() {
        setInput("");
        setQuery("");
    }

    return (
        <ProjectLayout embedded={isTelegram} className={isTelegram ? "info-doter-theme" : "info-doter-theme tracker-public"}>
            <main className="shell issues-page" id="main-content">
                <header className="tracker-head">
                    {!isTelegram && (
                        <Link className="back-link" to="/work/programs" aria-label={t("Back to Programs and Scripts")}>
                            <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"
                                fill="none" stroke="currentColor" strokeWidth="2"
                                strokeLinecap="round" strokeLinejoin="round">
                                <path d="m14 6-6 6 6 6" />
                            </svg>
                            {t("Programs & Scripts")}
                        </Link>
                    )}
                    <p className="eyebrow">Info Doter</p>
                    <h1 className="issues-title">{t("Report heading first")} <em>{t("Report heading accent")}</em> {t("Report heading last")}</h1>
                    <form className="issue-search" role="search" aria-label={t("Bug reports")} onSubmit={submitSearch}>
                        <label className="search-label" htmlFor="issue-search">{t("Search all reports")}</label>
                        <div className="issue-search-controls">
                            <div className="search-label">
                                <input id="issue-search" type="search" enterKeyHint="search" maxLength={160}
                                    placeholder={t("Keywords or #123")} value={input} onChange={event => {
                                        setInput(event.target.value);
                                        if (!event.target.value) setQuery("");
                                    }} />
                            </div>
                            <button type="submit" className="card-action">{t("Search")}</button>
                            {query && <button type="button" className="issue-search-clear" onClick={clearSearch}>{t("Clear search")}</button>}
                        </div>
                    </form>
                </header>
                <div hidden={Boolean(query)}><DotaUpdateHistory openLink={openGitHubLink} /></div>
                <h2 className="reports-heading">{query ? t("Results for “") + query + (language()==='en'?'”':'»') : t("Recent reports")}</h2>
                <p className="issues-source-note">{t("Source language note")}</p>
                <IssueFeed query={query} key={query} />
            </main>
        </ProjectLayout>
    );
}
