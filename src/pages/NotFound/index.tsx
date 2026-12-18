import { useNavigate } from 'react-router-dom';
import Button from '../../components/Button';
import EmptyState from '../../components/EmptyState';

export default function NotFoundPage() {
  const navigate = useNavigate();
  return (
    <div className="mx-auto mt-16 max-w-md">
      <EmptyState
        title="Page not found"
        body="The link may be old, or you may not have access."
      />
      <div className="mt-4 flex justify-center">
        <Button variant="secondary" onClick={() => navigate('/')}>
          Go home
        </Button>
      </div>
    </div>
  );
}
