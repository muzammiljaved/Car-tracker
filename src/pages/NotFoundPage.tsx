import { Link } from 'react-router-dom';

export default function NotFoundPage() {
  return (
    <section>
      <h1 className="text-2xl font-semibold text-white">Page not found</h1>
      <Link to="/" className="mt-2 inline-block text-accent hover:underline">
        Back to home
      </Link>
    </section>
  );
}
