import { Link } from 'react-router-dom';
import AdsCover from './AdsCover';
import FormatCover from './FormatCover';
import { openTelegram } from './SiteChrome';

function CardAction({ item }) {
  if (item.disabled) return <span className="inactive">{item.label}</span>;

  if (item.to) {
    return (
      <Link to={item.to} className="card-action" aria-label={item.label + ' — ' + item.name}>
        {item.label}
      </Link>
    );
  }

  return (
    <a href={item.url} target="_blank" rel="noreferrer" className="card-action"
      onClick={openTelegram} aria-label={item.name + ' on Telegram'}>
      <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor"
        strokeWidth="1.7" strokeLinejoin="round" strokeLinecap="round">
        <path d="m3 10 18-7-4 17-6-5-3 3v-5zM8 13l8-6-5 8" />
      </svg>
      {item.label}
    </a>
  );
}

export default function PortfolioGrid({ items, label }) {
  return (
    <ul className="project-grid" aria-label={label}>
      {items.map(item => (
        <li className="project-card" key={item.name} data-project={item.to.split('/')[1]}>
          {item.to === '/convertor/' ? <div className="project-card-image"><FormatCover /></div> : item.screens
            ? <div className="project-card-image"><AdsCover screens={item.screens} /></div>
            : <img className="project-card-image" src={item.img} alt="" loading="lazy" />}
          <div className="project-card-content">
            <h2>{item.name}</h2>
            {item.description && <p>{item.description}</p>}
            <div className="project-card-action"><CardAction item={item} /></div>
          </div>
        </li>
      ))}
    </ul>
  );
}
