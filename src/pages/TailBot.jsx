import { t, language } from '../i18n';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ProjectLayout, openTelegram } from '../SiteChrome';
import dashboardScreenshot from '../IMAGES/tail-bot-dashboard.png';
import avatar from '../assets/tail-avatar-medium.webp';
import { ArrowUpRight } from 'lucide-react';

const endpoint = import.meta.env.VITE_TAIL_BOT_API_URL;
const botUrl = 'https://t.me/wildsen_henchman_bot';
const decisionLabels = {
  accept: 'Accepted',
  reject: 'Rejected',
  mute: 'Muted',
  ban: 'Member banned',
  delete: 'Message deleted',
};

function ReportCard({ report, busy, onDecide }) {
  const [decision, setDecision] = useState('');
  const [minutes, setMinutes] = useState('60');
  return (
    <article className="issue-card tail-report-card">
      <header><h3>{report.title}</h3><span>#{report.id}</span></header>
      <p>{t("Reported member:")} {report.target}</p>
      <p className="tail-report-reason">{report.reason}</p>
      {report.link && <a href={report.link} target="_blank" rel="noreferrer">{t("Open message")}</a>}
      {report.decision ? (
        <p className="tail-report-status">{t(decisionLabels[report.decision])}
          {report.muteMinutes ? ` · ${report.muteMinutes} ${t("min")}` : ''}
          {report.decidedAt ? ` · ${new Date(report.decidedAt * 1000).toLocaleDateString(language())}` : ''}
        </p>
      ) : (
        <form className="tail-actions" onSubmit={event => {
          event.preventDefault();
          onDecide(report.id, decision, Number(minutes));
        }}>
          <label>{t("Action")}
            <select value={decision} onChange={event => setDecision(event.target.value)} required>
              <option value="">{t("Choose an action")}</option>
              <option value="accept">{t("Accept")}</option>
              <option value="reject">{t("Reject")}</option>
              {report.canMute && <option value="mute">{t("Mute member")}</option>}
              {report.canBan && <option value="ban">{t("Ban member")}</option>}
              {report.canDelete && <option value="delete">{t("Delete message")}</option>}
            </select>
          </label>
          {decision === 'mute' && <label>{t("Minutes")}
            <input type="number" min="1" max="525600" step="1" value={minutes}
              onChange={event => setMinutes(event.target.value)} required />
          </label>}
          <button className="primary-link" disabled={busy || !decision}>{t("Apply and archive")}</button>
        </form>
      )}
    </article>
  );
}

export default function TailBot() {
  const telegram = window.Telegram?.WebApp;
  const initData = telegram?.initData;
  const [data, setData] = useState(null);
  const [chat, setChat] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [showArchive, setShowArchive] = useState(false);

  const request = useCallback(async (action, values = {}, signal) => {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, initData, ...values }),
      signal,
    });
    if (!response.headers.get('content-type')?.includes('application/json')) {
      throw new Error('The bot server is unavailable.');
    }
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'Could not load data.');
    return result;
  }, [initData]);

  useEffect(() => {
    if (!initData || !endpoint) return;
    telegram.ready();
    const controller = new AbortController();
    request('dashboard', {}, controller.signal).then(setData).catch(err => {
      if (!controller.signal.aborted) setError(err.message);
    });
    return () => controller.abort();
  }, [initData, request, telegram]);

  async function addChat(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await request('add', { chat: chat.trim() });
      setChat('');
      setData(await request('dashboard'));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function decideReport(reportId, decision, minutes) {
    setBusy(true);
    setError('');
    try {
      await request('report_decision', { reportId, decision, minutes });
      setData(await request('dashboard'));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const reports = showArchive ? data?.archive ?? [] : data?.reports ?? [];

  return (
    <ProjectLayout embedded={Boolean(initData)} className={initData ? '' : 'tail-public'}>
      <main className="shell issues-page tail-panel" id="main-content">
        {!initData && <Link className="back-link" to="/work/programs">{t("← Back to tools")}</Link>}
        {initData ? <h1 className="issues-title">Tail Bot</h1> : (
          <header className="tail-intro">
            <div>
              <h1>Tail <em>Bot</em></h1>
              <p>{t("A Telegram bot for group chats. Admins can review reports and manage group rules. Members can grow their tails and compete for the top spot.")}</p>
              <a className="primary-link" href={botUrl} target="_blank" rel="noreferrer" onClick={openTelegram}>{t("Open in Telegram")} <ArrowUpRight size={18}/></a>
            </div>
            <img src={avatar} alt={t("Henchman, the Tail Bot mascot")} width="680" height="680"/>
          </header>
        )}
        {!initData && (
          <section className="tail-demo" aria-labelledby="tail-demo-title">
            <h2 id="tail-demo-title">{t("Tail Bot in action")}</h2>
            <a href={dashboardScreenshot} target="_blank" rel="noreferrer"
              aria-label={t("Open full-size Tail Bot dashboard screenshot")}>
              <img src={dashboardScreenshot} width={1919} height={988} loading="lazy"
                alt={t("Tail Bot dashboard showing connected chats, tail length, and archived moderation reports")} />
            </a>
          </section>
        )}
        {initData && !endpoint && <p>{t("The Mini App is not connected to the bot server yet.")}</p>}
        {initData && endpoint && !data && !error && <p role="status">{t("Loading data…")}</p>}
        {error && <p role="alert">{t(error)}</p>}
        {data?.isOwner && (
          <section className="tail-chat-panel">
            <div className="tail-section-heading"><h2>{t("My chats")}</h2><span>{data.chats.length}</span></div>
            {data.chats.length > 0 ? (
              <ul className="tail-chat-list">{data.chats.map(group => (
                <li key={group.id}>
                  <span className="tail-chat-avatar" aria-hidden="true">{group.title.trim().slice(0, 1).toUpperCase() || '•'}</span>
                  <div><strong>{group.title}</strong><small>{group.username ? '@' + group.username : group.id}</small></div>
                </li>
              ))}</ul>
            ) : <p>{t("No chats connected yet.")}</p>}
            <form className="tail-chat-form" onSubmit={addChat}>
              <label>{t("Connect a group")}
                <input value={chat} onChange={event => setChat(event.target.value)}
                  placeholder={t("@username or ID from /chatid")} maxLength={65} required />
              </label>
              <button className="primary-link" disabled={busy || !chat.trim()}>
                {busy ? t("Connecting…") : t("Add chat")}
              </button>
            </form>
          </section>
        )}
        {data?.tails?.length > 0 && (
          <section>
            <h2>{t("My tails")}</h2>
            <ul className="tail-chat-list">{data.tails.map(tail => (
              <li key={tail.id} className="tail-size"><strong>{tail.title}</strong><span>{tail.length} {t("cm")}</span></li>
            ))}</ul>
          </section>
        )}
        {data && (
          <section aria-labelledby="reports-title">
            <h2 id="reports-title">{t("Reports")}</h2>
            <div className="tail-report-tabs" role="group" aria-label={t("Report list")}>
              <button type="button" aria-pressed={!showArchive} onClick={() => setShowArchive(false)}>{t("New")}</button>
              <button type="button" aria-pressed={showArchive} onClick={() => setShowArchive(true)}>{t("Archive")}</button>
            </div>
            {reports.length ? (
              <div className="issues-grid">
                {reports.map(report => (
                  <ReportCard key={report.id} report={report} busy={busy} onDecide={decideReport} />
                ))}
              </div>
            ) : <p>{showArchive ? t("The archive is empty.") : t("No new reports.")}</p>}
          </section>
        )}
      </main>
    </ProjectLayout>
  );
}
