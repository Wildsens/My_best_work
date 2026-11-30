import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ProjectLayout, openTelegram } from '../SiteChrome';

const endpoint = import.meta.env.VITE_TAIL_BOT_API_URL;
const botUrl = 'https://t.me/wildsen_henchman_bot';
const decisionLabels = {
  accept: 'Принят',
  reject: 'Отклонён',
  mute: 'Выдан мут',
  ban: 'Участник забанен',
  delete: 'Сообщение удалено',
};

function ReportCard({ report, busy, onDecide }) {
  const [decision, setDecision] = useState('');
  const [minutes, setMinutes] = useState('60');
  return (
    <article className="issue-card tail-report-card">
      <header><h3>{report.title}</h3><span>#{report.id}</span></header>
      <p>На участника {report.target}</p>
      <p className="tail-report-reason">{report.reason}</p>
      {report.link && <a href={report.link} target="_blank" rel="noreferrer">Открыть сообщение</a>}
      {report.decision ? (
        <p className="tail-report-status">{decisionLabels[report.decision]}
          {report.muteMinutes ? ` · ${report.muteMinutes} мин` : ''}
          {report.decidedAt ? ` · ${new Date(report.decidedAt * 1000).toLocaleDateString('ru-RU')}` : ''}
        </p>
      ) : (
        <form className="tail-actions" onSubmit={event => {
          event.preventDefault();
          onDecide(report.id, decision, Number(minutes));
        }}>
          <label>Действие
            <select value={decision} onChange={event => setDecision(event.target.value)} required>
              <option value="">Выбери действие</option>
              <option value="accept">Принять</option>
              <option value="reject">Отклонить</option>
              {report.canMute && <option value="mute">Выдать мут</option>}
              {report.canBan && <option value="ban">Забанить участника</option>}
              {report.canDelete && <option value="delete">Удалить сообщение</option>}
            </select>
          </label>
          {decision === 'mute' && <label>Минуты
            <input type="number" min="1" max="525600" step="1" value={minutes}
              onChange={event => setMinutes(event.target.value)} required />
          </label>}
          <button className="primary-link" disabled={busy || !decision}>Применить и архивировать</button>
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
      throw new Error('Сервер бота недоступен.');
    }
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'Не удалось загрузить данные.');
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
    <ProjectLayout embedded={Boolean(initData)}>
      <main className="shell issues-page tail-panel" id="main-content">
        {!initData && <Link className="back-link" to="/work/programs">← Back to tools</Link>}
        <h1 className="issues-title">Tail Bot</h1>
        {!initData && (
          <section className="tail-chat-panel">
            <p>Tail Bot помогает модерировать Telegram-группы и добавляет игру с хвостами.
              Участники растят хвосты и проверяют свои размеры, а администраторы разбирают репорты.</p>
            <a className="primary-link" href={botUrl} target="_blank" rel="noreferrer" onClick={openTelegram}>Открыть в Telegram</a>
          </section>
        )}
        {initData && !endpoint && <p>Mini App пока не подключена к серверу бота.</p>}
        {initData && endpoint && !data && !error && <p role="status">Загружаю данные…</p>}
        {error && <p role="alert">{error}</p>}
        {data?.isOwner && (
          <section className="tail-chat-panel">
            <div className="tail-section-heading"><h2>Мои чаты</h2><span>{data.chats.length}</span></div>
            {data.chats.length > 0 ? (
              <ul className="tail-chat-list">{data.chats.map(group => (
                <li key={group.id}>
                  <span className="tail-chat-avatar" aria-hidden="true">{group.title.trim().slice(0, 1).toUpperCase() || '•'}</span>
                  <div><strong>{group.title}</strong><small>{group.username ? '@' + group.username : group.id}</small></div>
                </li>
              ))}</ul>
            ) : <p>Чаты ещё не подключены.</p>}
            <form className="tail-chat-form" onSubmit={addChat}>
              <label>Подключить группу
                <input value={chat} onChange={event => setChat(event.target.value)}
                  placeholder="@username или ID из /chatid" maxLength={65} required />
              </label>
              <button className="primary-link" disabled={busy || !chat.trim()}>
                {busy ? 'Подключаю…' : 'Добавить чат'}
              </button>
            </form>
          </section>
        )}
        {data?.tails?.length > 0 && (
          <section>
            <h2>Мои хвосты</h2>
            <ul className="tail-chat-list">{data.tails.map(tail => (
              <li key={tail.id} className="tail-size"><strong>{tail.title}</strong><span>{tail.length} см</span></li>
            ))}</ul>
          </section>
        )}
        {data && (
          <section aria-labelledby="reports-title">
            <h2 id="reports-title">Репорты</h2>
            <div className="tail-report-tabs" role="group" aria-label="Список репортов">
              <button type="button" aria-pressed={!showArchive} onClick={() => setShowArchive(false)}>Новые</button>
              <button type="button" aria-pressed={showArchive} onClick={() => setShowArchive(true)}>Архив</button>
            </div>
            {reports.length ? (
              <div className="issues-grid">
                {reports.map(report => (
                  <ReportCard key={report.id} report={report} busy={busy} onDecide={decideReport} />
                ))}
              </div>
            ) : <p>{showArchive ? 'Архив пока пуст.' : 'Новых репортов пока нет.'}</p>}
          </section>
        )}
      </main>
    </ProjectLayout>
  );
}
