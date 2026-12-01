import { Link } from 'react-router-dom';
import { PageDoodles } from '../components/PageDoodles';

export default function NotFound() {
  return (
    <div className="container-page relative py-20 text-center [&>*:not([aria-hidden])]:relative">
      <PageDoodles theme="lost" className="!block !w-full" />
      <p className="text-6xl font-extrabold text-teal-600">404</p>
      <h1 className="mt-2 text-2xl font-bold text-navy-900">This page took a wrong turn</h1>
      <p className="mt-2 text-slate-600">The page you are looking for doesn’t exist.</p>
      <Link to="/" className="btn-primary btn-lg mt-6">Take me home</Link>
    </div>
  );
}
