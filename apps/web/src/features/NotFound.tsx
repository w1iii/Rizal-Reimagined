import { Link } from 'react-router';
import { PageHeader } from '../components/editorial/editorial';

export function NotFound() {
  return (
    <div className="wrap">
      <PageHeader eyebrow="Uncharted territory" title="This page is not on the map">
        No dispatch was filed at this address. The link may be mistyped, or the page may have moved.
      </PageHeader>
      <div className="flex flex-wrap gap-3">
        <Link className="btn btn-primary" to="/">
          Return to the journey
        </Link>
        <button type="button" className="btn" onClick={() => window.history.back()}>
          Go back
        </button>
      </div>
    </div>
  );
}
