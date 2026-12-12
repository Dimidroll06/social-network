import type { ReactElement } from 'react';
import { Link } from 'react-router-dom';

export function NotFoundPage(): ReactElement {
  return (
    <div className="full-page-center">
      <div className="state-card">
        <span className="state-badge">404</span>
        <h1>Страница не найдена</h1>
        <p>Такого адреса нет. Возможно, ссылка устарела.</p>
        <div className="state-card-actions">
          <Link className="button" to="/">
            На главную
          </Link>
        </div>
      </div>
    </div>
  );
}
