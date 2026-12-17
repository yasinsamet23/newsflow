import { Link } from 'react-router-dom';
import { StateMessage } from '../components/ArticleList.jsx';

export default function NotFoundPage() {
  return (
    <StateMessage emoji="🧭" title="Page not found" action={<Link className="btn btn--primary" to="/">Back to my feed</Link>}>
      The page you're looking for may have moved or never existed.
    </StateMessage>
  );
}
